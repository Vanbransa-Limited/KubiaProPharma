import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, FieldValue, Timestamp } from "../lib/firebase";
import { requireActor, requireRole } from "../lib/auth";
import { taxOf, clampDiscount } from "../lib/money";

/**
 * Loyalty rules — CONFIRM with product owner before go-live.
 *   1 loyalty point is worth KES 1 (100 cents) when redeemed.
 *   Customers earn 1 point per KES 100 (10 000 cents) of the final total.
 */
const POINT_VALUE_CENTS = 100;
const EARN_PER_CENTS = 10_000;

// All money fields are integer minor units (cents). Totals are computed on the
// server; any client-supplied totals are ignored.
const SaleItem = z.object({
  productId: z.string().min(1),
  batchId: z.string().min(1),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().nonnegative(),
  discount: z.number().int().nonnegative().default(0), // per-line, cents
  taxRate: z.number().nonnegative().default(0), // percent
});

const Input = z.object({
  // Client-generated idempotency key; also becomes the sale document id.
  saleId: z.string().min(8).max(128),
  shiftId: z.string().min(1),
  customerId: z.string().min(1).optional(),
  paymentMethod: z.enum([
    "cash", "bank_transfer", "visa", "mastercard", "mpesa",
    "airtel_money", "a_card", "card", "insurance", "credit", "split",
  ]),
  paymentStatus: z.enum(["paid", "partial", "credit", "refunded"]).default("paid"),
  paymentReference: z.string().max(200).optional(),
  discountCode: z.string().max(64).optional(),
  loyaltyPointsRedeemed: z.number().int().nonnegative().default(0),
  notes: z.string().max(2000).optional(),
  // Sale channel + optional walk-in contact — the foundation for patient
  // categorization / loyalty perks for registered customers.
  saleChannel: z.enum(["walk_in", "online"]).optional(),
  customerContact: z
    .object({ name: z.string().max(120).optional(), phone: z.string().max(20).optional() })
    .optional(),
  items: z.array(SaleItem).min(1),
});

type Input = z.infer<typeof Input>;

export const processSale = onCall(async (req: CallableRequest) => {
  const actor = requireActor(req);
  requireRole(actor, "admin", "pharmacist", "cashier");

  const input = parse(req.data);
  const { orgId } = actor;

  // Resolve an optional cart discount by code OUTSIDE the transaction (queries
  // are awkward inside one); we re-read the doc by id inside the txn for
  // consistency and to increment usage atomically.
  const discountId = input.discountCode
    ? await resolveDiscountId(orgId, input.discountCode)
    : null;

  return db.runTransaction(async (t) => {
    const saleRef = db.collection("sales").doc(input.saleId);

    // ---- READS (all reads must precede writes) ----
    const existing = await t.get(saleRef);
    if (existing.exists) {
      // Idempotent replay: never process the same saleId twice.
      const data = existing.data()!;
      if (data.orgId !== orgId) {
        throw new HttpsError("already-exists", "Sale id already used.");
      }
      return { saleId: input.saleId, invoiceNumber: data.invoice_number, duplicate: true };
    }

    // Aggregate quantities per product/batch so each doc is written exactly once.
    const batchQty = new Map<string, number>();
    const productQty = new Map<string, number>();
    for (const it of input.items) {
      batchQty.set(it.batchId, (batchQty.get(it.batchId) ?? 0) + it.quantity);
      productQty.set(it.productId, (productQty.get(it.productId) ?? 0) + it.quantity);
    }

    const batchIds = [...batchQty.keys()];
    const productIds = [...productQty.keys()];
    const batchRefs = batchIds.map((id) => db.collection("batches").doc(id));
    const productRefs = productIds.map((id) => db.collection("products").doc(id));

    const counterRef = db.collection("counters").doc(`${orgId}_sales`);
    const shiftRef = db.collection("shifts").doc(input.shiftId);
    const customerRef = input.customerId
      ? db.collection("customers").doc(input.customerId)
      : null;
    const discountRef = discountId ? db.collection("discounts").doc(discountId) : null;

    const [batchSnaps, productSnaps] = await Promise.all([
      batchRefs.length ? t.getAll(...batchRefs) : Promise.resolve([]),
      productRefs.length ? t.getAll(...productRefs) : Promise.resolve([]),
    ]);
    const counterSnap = await t.get(counterRef);
    const shiftSnap = await t.get(shiftRef);
    const customerSnap = customerRef ? await t.get(customerRef) : null;
    const discountSnap = discountRef ? await t.get(discountRef) : null;

    // ---- VALIDATE ----
    const batches = indexById(batchSnaps, batchIds, "Batch", orgId);
    const products = indexById(productSnaps, productIds, "Product", orgId);

    if (!shiftSnap.exists || shiftSnap.data()!.orgId !== orgId) {
      throw new HttpsError("failed-precondition", "Shift not found.");
    }
    if (shiftSnap.data()!.status !== "open") {
      throw new HttpsError("failed-precondition", "Shift is closed.");
    }
    for (const [batchId, qty] of batchQty) {
      const available = Number(batches[batchId].quantity_available ?? 0);
      if (available < qty) {
        const name = batches[batchId].product_name ?? batchId;
        throw new HttpsError(
          "failed-precondition",
          `Insufficient stock for ${name}: need ${qty}, have ${available}.`,
        );
      }
    }

    // ---- COMPUTE TOTALS (server-authoritative, all in cents) ----
    let subtotal = 0;
    let totalDiscount = 0;
    let totalTax = 0;
    const itemLines = input.items.map((it) => {
      const net = it.unitPrice * it.quantity;
      const lineDiscount = clampDiscount(it.discount, net);
      const taxable = net - lineDiscount;
      const tax = taxOf(taxable, it.taxRate);
      subtotal += net;
      totalDiscount += lineDiscount;
      totalTax += tax;
      const b = batches[it.batchId];
      const p = products[it.productId];
      return {
        product_id: it.productId,
        product_name: p.name ?? "",
        batch_id: it.batchId,
        batch_no: b.batch_no ?? "",
        quantity: it.quantity,
        unit_price: it.unitPrice,
        discount: lineDiscount,
        tax_rate: it.taxRate,
        tax_amount: tax,
        total: taxable + tax,
      };
    });

    // Cart-level discount code.
    if (discountSnap) {
      totalDiscount += applyCartDiscount(discountSnap.data()!, subtotal - totalDiscount);
    }

    let grandTotal = subtotal - totalDiscount + totalTax;
    if (grandTotal < 0) grandTotal = 0;

    // Loyalty redemption.
    let pointsRedeemed = 0;
    if (input.loyaltyPointsRedeemed > 0) {
      if (!customerSnap) {
        throw new HttpsError("invalid-argument", "Cannot redeem points without a customer.");
      }
      const available = Number(customerSnap.data()!.loyalty_points ?? 0);
      const maxByTotal = Math.floor(grandTotal / POINT_VALUE_CENTS);
      pointsRedeemed = Math.min(input.loyaltyPointsRedeemed, available, maxByTotal);
      grandTotal -= pointsRedeemed * POINT_VALUE_CENTS;
    }
    const pointsEarned = Math.floor(grandTotal / EARN_PER_CENTS);

    // Invoice number (sequential per org).
    const nextSeq = Number(counterSnap.data()?.seq ?? 0) + 1;
    const invoiceNumber = `INV-${String(nextSeq).padStart(6, "0")}`;
    const now = Timestamp.now();

    // Patient identity: prefer a registered customer, else the walk-in contact.
    const patientName = customerSnap?.data()?.name ?? input.customerContact?.name ?? null;
    const patientPhone = input.customerContact?.phone ?? customerSnap?.data()?.phone ?? null;

    // ---- WRITES ----
    for (const [batchId, qty] of batchQty) {
      const remaining = Number(batches[batchId].quantity_available ?? 0) - qty;
      t.update(batchRefs[batchIds.indexOf(batchId)], {
        quantity_available: FieldValue.increment(-qty),
        quantity_sold: FieldValue.increment(qty),
        status: remaining <= 0 ? "depleted" : batches[batchId].status ?? "available",
        updatedAt: now,
      });
    }
    for (const [productId, qty] of productQty) {
      t.update(productRefs[productIds.indexOf(productId)], {
        current_stock: FieldValue.increment(-qty),
        updatedAt: now,
      });
      // Controlled-drug ledger entry (append-only) per controlled product.
      const p = products[productId];
      if (p.is_controlled) {
        const balanceAfter = Number(p.current_stock ?? 0) - qty;
        t.create(db.collection("controlledDrugLogs").doc(), {
          orgId,
          product_id: productId,
          product_name: p.name ?? "",
          cd_schedule: p.uk_cd_schedule ?? null,
          transaction_type: "dispensed",
          quantity: qty,
          balance_after: balanceAfter,
          pharmacist_name: actor.name,
          patient_name: patientName,
          transaction_date: now,
          reference: invoiceNumber,
          createdAt: now,
          createdBy: actor.uid,
        });
      }
    }

    if (customerRef) {
      t.update(customerRef, {
        total_purchases: FieldValue.increment(grandTotal),
        visit_count: FieldValue.increment(1),
        loyalty_points: FieldValue.increment(pointsEarned - pointsRedeemed),
        updatedAt: now,
      });
    }

    if (discountRef) {
      t.update(discountRef, { usage_count: FieldValue.increment(1), updatedAt: now });
    }

    // Shift running totals.
    const shiftUpdate: Record<string, unknown> = {
      total_sales: FieldValue.increment(grandTotal),
      transaction_count: FieldValue.increment(1),
      updatedAt: now,
    };
    if (input.paymentMethod === "cash") {
      shiftUpdate.cash_sales = FieldValue.increment(grandTotal);
      shiftUpdate.expected_cash = FieldValue.increment(grandTotal);
    } else if (input.paymentMethod === "mpesa" || input.paymentMethod === "airtel_money") {
      shiftUpdate.mpesa_sales = FieldValue.increment(grandTotal);
    } else {
      shiftUpdate.card_sales = FieldValue.increment(grandTotal);
    }
    t.update(shiftRef, shiftUpdate);

    t.set(counterRef, { orgId, seq: nextSeq, updatedAt: now }, { merge: true });

    t.create(saleRef, {
      orgId,
      invoice_number: invoiceNumber,
      customer_id: input.customerId ?? null,
      customer_name: patientName,
      customer_phone: patientPhone,
      sale_channel: input.saleChannel ?? "walk_in",
      items: itemLines,
      subtotal,
      total_discount: totalDiscount,
      total_tax: totalTax,
      grand_total: grandTotal,
      payment_method: input.paymentMethod,
      payment_status: input.paymentStatus,
      payment_reference: input.paymentReference ?? null,
      loyalty_points_earned: pointsEarned,
      loyalty_points_redeemed: pointsRedeemed,
      notes: input.notes ?? null,
      cashier_name: actor.name,
      shift_id: input.shiftId,
      status: "completed",
      createdAt: now,
      createdBy: actor.uid,
    });

    return { saleId: input.saleId, invoiceNumber, grandTotal, duplicate: false };
  });
});

// ---- helpers ----

function parse(data: unknown): Input {
  const result = Input.safeParse(data);
  if (!result.success) {
    throw new HttpsError("invalid-argument", result.error.issues.map((i) => i.message).join("; "));
  }
  return result.data;
}

async function resolveDiscountId(orgId: string, code: string): Promise<string> {
  const snap = await db
    .collection("discounts")
    .where("orgId", "==", orgId)
    .where("code", "==", code)
    .limit(1)
    .get();
  if (snap.empty) {
    throw new HttpsError("not-found", `Discount code "${code}" not found.`);
  }
  return snap.docs[0].id;
}

function indexById(
  snaps: FirebaseFirestore.DocumentSnapshot[],
  ids: string[],
  label: string,
  orgId: string,
): Record<string, FirebaseFirestore.DocumentData> {
  const out: Record<string, FirebaseFirestore.DocumentData> = {};
  snaps.forEach((snap, i) => {
    if (!snap.exists) throw new HttpsError("not-found", `${label} ${ids[i]} not found.`);
    const data = snap.data()!;
    if (data.orgId !== orgId) {
      throw new HttpsError("permission-denied", `${label} ${ids[i]} belongs to another org.`);
    }
    out[snap.id] = data;
  });
  return out;
}

function applyCartDiscount(d: FirebaseFirestore.DocumentData, base: number): number {
  if (d.status && d.status !== "active") {
    throw new HttpsError("failed-precondition", "Discount is not active.");
  }
  if (typeof d.usage_limit === "number" && Number(d.usage_count ?? 0) >= d.usage_limit) {
    throw new HttpsError("failed-precondition", "Discount usage limit reached.");
  }
  const minPurchase = Number(d.min_purchase ?? 0);
  if (base < minPurchase) {
    throw new HttpsError("failed-precondition", "Order below discount minimum.");
  }
  let amount: number;
  if (d.discount_type === "percentage") {
    amount = Math.round((base * Number(d.value ?? 0)) / 100);
    if (typeof d.max_discount_amount === "number") {
      amount = Math.min(amount, d.max_discount_amount);
    }
  } else {
    amount = Number(d.value ?? 0);
  }
  return clampDiscount(amount, base);
}

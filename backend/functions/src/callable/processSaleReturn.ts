import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, FieldValue, Timestamp } from "../lib/firebase";
import { requireActor, requireRole } from "../lib/auth";

const ReturnItem = z.object({
  productId: z.string().min(1),
  batchId: z.string().min(1),
  quantityReturned: z.number().int().positive(),
  unitPrice: z.number().int().nonnegative(), // cents
  reason: z.string().max(200).optional(),
});

const Input = z.object({
  returnId: z.string().min(8).max(128), // idempotency key / doc id
  saleId: z.string().min(1),
  reason: z.enum(["damaged", "expired", "wrong_item", "customer_request", "side_effect", "other"]),
  refundMethod: z.enum(["cash", "store_credit", "original_method"]).default("original_method"),
  notes: z.string().max(2000).optional(),
  items: z.array(ReturnItem).min(1),
});

/**
 * Process a sale return in a transaction: restock batches/products, record the
 * refund, and mark the sale returned. Idempotent on `returnId`. Replaces the
 * client-side SaleReturn.create + manual stock writes.
 */
export const processSaleReturn = onCall(async (req: CallableRequest) => {
  const actor = requireActor(req);
  requireRole(actor, "admin", "pharmacist", "cashier");
  const input = parse(req.data);
  const { orgId } = actor;

  return db.runTransaction(async (t) => {
    const returnRef = db.collection("saleReturns").doc(input.returnId);
    const existing = await t.get(returnRef);
    if (existing.exists) {
      const data = existing.data()!;
      if (data.orgId !== orgId) throw new HttpsError("already-exists", "Return id already used.");
      return { returnId: input.returnId, returnNumber: data.return_number, duplicate: true };
    }

    const saleRef = db.collection("sales").doc(input.saleId);
    const saleSnap = await t.get(saleRef);
    if (!saleSnap.exists || saleSnap.data()!.orgId !== orgId) {
      throw new HttpsError("not-found", "Original sale not found.");
    }
    const sale = saleSnap.data()!;

    // Aggregate restock per batch/product.
    const batchQty = new Map<string, number>();
    const productQty = new Map<string, number>();
    for (const it of input.items) {
      batchQty.set(it.batchId, (batchQty.get(it.batchId) ?? 0) + it.quantityReturned);
      productQty.set(it.productId, (productQty.get(it.productId) ?? 0) + it.quantityReturned);
    }
    const batchIds = [...batchQty.keys()];
    const productIds = [...productQty.keys()];
    const batchRefs = batchIds.map((id) => db.collection("batches").doc(id));
    const productRefs = productIds.map((id) => db.collection("products").doc(id));
    const counterRef = db.collection("counters").doc(`${orgId}_returns`);
    const customerRef = sale.customer_id
      ? db.collection("customers").doc(sale.customer_id)
      : null;

    const batchSnaps = batchRefs.length ? await t.getAll(...batchRefs) : [];
    const productSnaps = productRefs.length ? await t.getAll(...productRefs) : [];
    const counterSnap = await t.get(counterRef);

    const products: Record<string, FirebaseFirestore.DocumentData> = {};
    productSnaps.forEach((s, i) => {
      if (!s.exists || s.data()!.orgId !== orgId) throw new HttpsError("not-found", `Product ${productIds[i]} not found.`);
      products[s.id] = s.data()!;
    });
    batchSnaps.forEach((s, i) => {
      if (!s.exists || s.data()!.orgId !== orgId) throw new HttpsError("not-found", `Batch ${batchIds[i]} not found.`);
    });

    // Server-computed refund (cents).
    let totalRefund = 0;
    const itemLines = input.items.map((it) => {
      const refund = it.unitPrice * it.quantityReturned;
      totalRefund += refund;
      return {
        product_id: it.productId,
        product_name: products[it.productId]?.name ?? "",
        batch_id: it.batchId,
        quantity_returned: it.quantityReturned,
        unit_price: it.unitPrice,
        refund_amount: refund,
        reason: it.reason ?? input.reason,
      };
    });
    const allReturned = Array.isArray(sale.items)
      && input.items.length === sale.items.length
      && input.items.every((returned) => sale.items.some((sold: FirebaseFirestore.DocumentData) => (
        sold.product_id === returned.productId
        && sold.batch_id === returned.batchId
        && Number(sold.quantity ?? 0) === returned.quantityReturned
      )));

    const now = Timestamp.now();
    const nextSeq = Number(counterSnap.data()?.seq ?? 0) + 1;
    const returnNumber = `RET-${String(nextSeq).padStart(6, "0")}`;

    for (const [batchId, qty] of batchQty) {
      t.update(batchRefs[batchIds.indexOf(batchId)], {
        quantity_available: FieldValue.increment(qty),
        quantity_returned: FieldValue.increment(qty),
        updatedAt: now,
      });
    }
    for (const [productId, qty] of productQty) {
      t.update(productRefs[productIds.indexOf(productId)], {
        current_stock: FieldValue.increment(qty),
        updatedAt: now,
      });
    }
    if (customerRef) {
      t.update(customerRef, { total_purchases: FieldValue.increment(-totalRefund), updatedAt: now });
    }
    t.update(saleRef, {
      status: allReturned ? "returned" : "partially_returned",
      payment_status: allReturned ? "refunded" : "partial",
      updatedAt: now,
    });
    t.set(counterRef, { orgId, seq: nextSeq, updatedAt: now }, { merge: true });

    t.create(returnRef, {
      orgId,
      return_number: returnNumber,
      sale_id: input.saleId,
      invoice_number: sale.invoice_number ?? null,
      customer_id: sale.customer_id ?? null,
      customer_name: sale.customer_name ?? null,
      items: itemLines,
      total_refund: totalRefund,
      reason: input.reason,
      refund_method: input.refundMethod,
      notes: input.notes ?? null,
      processed_by: actor.name,
      status: "processed",
      createdAt: now,
      createdBy: actor.uid,
    });

    return { returnId: input.returnId, returnNumber, totalRefund, duplicate: false };
  });
});

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

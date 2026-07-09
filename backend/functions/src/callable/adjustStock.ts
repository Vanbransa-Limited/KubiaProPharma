import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, FieldValue, Timestamp } from "../lib/firebase";
import { requireActor, requireRole } from "../lib/auth";
import { writeAudit } from "../lib/audit";

const Input = z.object({
  productId: z.string().min(1),
  batchId: z.string().min(1),
  delta: z.number().int().refine((n) => n !== 0, "delta must be non-zero"),
  type: z.enum(["received", "adjusted", "returned", "destroyed"]).default("adjusted"),
  reason: z.string().max(500).optional(),
});

/**
 * Adjust the stock of a single batch by `delta` (positive or negative) inside a
 * transaction. Keeps batch.quantity_available, product.current_stock, the
 * controlled-drug ledger, and the audit log consistent. Replaces the client-side
 * AdjustStockDialog writes, which the security rules now forbid.
 */
export const adjustStock = onCall(async (req: CallableRequest) => {
  const actor = requireActor(req);
  requireRole(actor, "admin", "pharmacist");
  const input = parse(req.data);
  const { orgId } = actor;

  return db.runTransaction(async (t) => {
    const batchRef = db.collection("batches").doc(input.batchId);
    const productRef = db.collection("products").doc(input.productId);
    const [batchSnap, productSnap] = await t.getAll(batchRef, productRef);

    if (!batchSnap.exists || batchSnap.data()!.orgId !== orgId) {
      throw new HttpsError("not-found", "Batch not found.");
    }
    if (!productSnap.exists || productSnap.data()!.orgId !== orgId) {
      throw new HttpsError("not-found", "Product not found.");
    }
    const batch = batchSnap.data()!;
    const product = productSnap.data()!;

    const before = Number(batch.quantity_available ?? 0);
    const after = before + input.delta;
    if (after < 0) {
      throw new HttpsError("failed-precondition", `Adjustment would make stock negative (${after}).`);
    }
    const now = Timestamp.now();

    t.update(batchRef, {
      quantity_available: FieldValue.increment(input.delta),
      quantity_adjusted: FieldValue.increment(Math.abs(input.delta)),
      status: after <= 0 ? "depleted" : batch.status ?? "available",
      updatedAt: now,
    });
    t.update(productRef, {
      current_stock: FieldValue.increment(input.delta),
      updatedAt: now,
    });

    if (product.is_controlled) {
      t.create(db.collection("controlledDrugLogs").doc(), {
        orgId,
        product_id: input.productId,
        product_name: product.name ?? "",
        batch_no: batch.batch_no ?? null,
        cd_schedule: product.uk_cd_schedule ?? null,
        transaction_type: input.type,
        quantity: input.delta,
        balance_after: Number(product.current_stock ?? 0) + input.delta,
        pharmacist_name: actor.name,
        transaction_date: now,
        reference: input.reason ?? null,
        notes: input.reason ?? null,
        createdAt: now,
        createdBy: actor.uid,
      });
    }

    writeAudit(actor, {
      action: `stock_${input.type}`,
      entity_type: "Batch",
      entity_id: input.batchId,
      details: input.reason,
      old_value: { quantity_available: before },
      new_value: { quantity_available: after },
    }, t);

    return { batchId: input.batchId, productId: input.productId, quantityAvailable: after };
  });
});

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

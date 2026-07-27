import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, Timestamp } from "../lib/firebase";
import { requireActor, requireRole } from "../lib/auth";

const Input = z.object({
  product_id: z.string().max(128).optional(),
  product_name: z.string().min(1).max(200),
  batch_no: z.string().max(120).optional(),
  cd_schedule: z.string().max(20).optional(),
  transaction_type: z.enum(["dispensed", "received", "returned", "destroyed", "adjustment"]),
  quantity: z.number().int().positive(),
  patient_name: z.string().max(120).optional(),
  prescriber_name: z.string().max(120).optional(),
  reference: z.string().max(120).optional(),
  transaction_date: z.string().max(40).refine((s) => !isNaN(Date.parse(s)), "transaction_date must be a valid date").optional(),
  notes: z.string().max(1000).optional(),
});

/**
 * Append a MANUAL entry to the controlled-drug register. The register is an
 * immutable, append-only audit trail (Firestore rules deny all client writes),
 * so manual entries must come through here. Admins and pharmacists only.
 * (POS dispensing auto-logs inside processSale; this is for received stock,
 * destructions, returns, and corrections.)
 */
export const logControlledDrug = onCall(async (req: CallableRequest) => {
  const actor = requireActor(req);
  requireRole(actor, "admin", "pharmacist");
  const input = parse(req.data);

  const now = Timestamp.now();
  const ref = db.collection("controlledDrugLogs").doc();
  await ref.set({
    orgId: actor.orgId,
    product_id: input.product_id ?? null,
    product_name: input.product_name,
    batch_no: input.batch_no ?? null,
    cd_schedule: input.cd_schedule ?? null,
    transaction_type: input.transaction_type,
    quantity: input.quantity,
    patient_name: input.patient_name ?? null,
    prescriber_name: input.prescriber_name ?? null,
    pharmacist_name: actor.name,
    reference: input.reference ?? null,
    transaction_date: input.transaction_date ? new Date(input.transaction_date) : now.toDate(),
    notes: input.notes ?? null,
    entry_source: "manual",
    createdAt: now,
    createdBy: actor.uid,
  });

  return { id: ref.id };
});

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

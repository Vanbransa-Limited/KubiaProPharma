import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, FieldValue } from "../lib/firebase";
import { requireActor } from "../lib/auth";
import { chargeMobileMoney } from "../lib/paystack";
import { PAYSTACK_SECRET_KEY } from "../lib/secrets";

const Input = z.object({
  saleId: z.string().min(6).max(120),
  phone: z.string().min(9).max(16),
  amountCents: z.number().int().positive(),
});

/**
 * POS M-Pesa: fire an STK prompt to the customer's phone via Paystack for an
 * in-store sale. Writes a `posPayments/{saleId}` doc the POS client subscribes
 * to; the Paystack webhook flips it to `paid` (with the receipt) when the
 * customer approves, and the client then completes the sale via processSale.
 * The doc is org-scoped and server-written only (see firestore.rules).
 */
export const initiatePosPayment = onCall(
  { secrets: [PAYSTACK_SECRET_KEY] },
  async (req: CallableRequest) => {
    const actor = requireActor(req); // any staff role may take payment at the till
    const { saleId, phone, amountCents } = parse(req.data);
    const msisdn = normalizePhone(phone);
    if (!msisdn) {
      throw new HttpsError("invalid-argument", "Enter a valid Kenyan phone number, e.g. 0712 345 678.");
    }

    const ref = db.collection("posPayments").doc(saleId);
    const existing = await ref.get();
    if (existing.exists && existing.data()?.status === "paid") {
      // Idempotent re-entry: already paid, client can complete the sale.
      return { saleId, status: "paid", receipt: existing.data()?.receipt ?? null };
    }

    const reference = `pos_${saleId}`;
    await ref.set({
      orgId: actor.orgId,
      saleId,
      amount: amountCents,
      phone: msisdn,
      status: "pending",
      paystack_reference: reference,
      requestedBy: actor.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const email = ((req.auth?.token as { email?: string } | undefined)?.email) || "pos@vitakubia.com";
    try {
      const charge = await chargeMobileMoney({
        email,
        amountCents,
        phone: msisdn,
        reference,
        metadata: { orgId: actor.orgId, saleId, kind: "pos_sale", uid: actor.uid },
      });
      // Stub mode: no webhook will arrive locally, so simulate the confirmation
      // to keep the whole flow testable on the emulator without a key.
      if (charge.stub) {
        await ref.set({ status: "paid", receipt: "STUB-MPESA", updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        return { saleId, status: "paid", receipt: "STUB-MPESA", stub: true };
      }
      return { saleId, status: "prompt_sent", reference };
    } catch (err) {
      await ref.set({ status: "failed", error: String(err), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      throw new HttpsError("unavailable", "Could not send the M-Pesa prompt. Check the number and try again.");
    }
  },
);

/** Normalize Kenyan MSISDNs (07XX/01XX/254…/+254…) to +254 format. */
function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  if (/^\+254[17]\d{8}$/.test(digits)) return digits;
  if (/^254[17]\d{8}$/.test(digits)) return `+${digits}`;
  if (/^0[17]\d{8}$/.test(digits)) return `+254${digits.slice(1)}`;
  return null;
}

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

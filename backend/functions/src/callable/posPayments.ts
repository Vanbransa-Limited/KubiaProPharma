import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, FieldValue } from "../lib/firebase";
import { requireActor } from "../lib/auth";
import { chargeMobileMoney, verifyTransaction } from "../lib/paystack";
import { PAYSTACK_SECRET_KEY } from "../lib/secrets";
import { APP_TAG } from "../lib/config";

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
        metadata: { app: APP_TAG, orgId: actor.orgId, saleId, kind: "pos_sale", uid: actor.uid },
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

const VerifyInput = z.object({ saleId: z.string().min(6).max(120) });

/**
 * Poll Paystack for an in-store STK charge instead of waiting on the webhook.
 *
 * The Paystack business is shared with other products and Paystack allows only
 * one webhook URL per business, so our webhook may never receive these events.
 * Without this the till would wait forever on a payment the customer already
 * made. Writes the same `posPayments/{saleId}` doc the webhook writes, so the
 * POS client's existing listener completes the sale through one code path.
 */
export const verifyPosPayment = onCall(
  { secrets: [PAYSTACK_SECRET_KEY] },
  async (req: CallableRequest) => {
    const actor = requireActor(req);
    const r = VerifyInput.safeParse(req.data);
    if (!r.success) throw new HttpsError("invalid-argument", "A saleId is required.");
    const { saleId } = r.data;

    const ref = db.collection("posPayments").doc(saleId);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "No payment was started for this sale.");
    const doc = snap.data() ?? {};
    if (doc.orgId !== actor.orgId) {
      throw new HttpsError("permission-denied", "Payment belongs to another organization.");
    }
    if (doc.status === "paid") return { status: "paid", receipt: doc.receipt ?? null };

    const result = await verifyTransaction(String(doc.paystack_reference ?? `pos_${saleId}`));
    if (result.status !== "success") return { status: doc.status ?? "pending" };

    // Confirm the charge really is ours before crediting the sale — a shared
    // Paystack business means a reference could belong to a sibling product.
    const md = (result.metadata ?? {}) as Record<string, unknown>;
    if (md.app !== APP_TAG || (md.orgId && md.orgId !== actor.orgId)) {
      throw new HttpsError("permission-denied", "Payment does not belong to this application.");
    }

    await ref.set(
      { status: "paid", receipt: result.reference, channel: "mobile_money", updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
    return { status: "paid", receipt: result.reference };
  },
);

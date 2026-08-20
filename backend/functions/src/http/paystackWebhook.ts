import { onRequest } from "firebase-functions/v2/https";
import { logger } from "firebase-functions/v2";
import { verifyWebhookSignature } from "../lib/paystack";
import { applySubscriptionCharge } from "../core/subscriptions";
import { APP_TAG } from "../lib/config";
import { BillingCycle } from "../lib/plans";
import { PAYSTACK_SECRET_KEY } from "../lib/secrets";

/**
 * Paystack webhook receiver. Verifies the HMAC-SHA512 signature over the raw
 * body (keyed by the secret key), then records subscription payments. Idempotent
 * on the transaction reference. Replaces stripeWebhook.
 */
export const paystackWebhook = onRequest(
  { secrets: [PAYSTACK_SECRET_KEY] },
  async (req, res) => {
    const signature = req.headers["x-paystack-signature"] as string | undefined;
    if (!verifyWebhookSignature(req.rawBody, signature)) {
      logger.warn("Paystack signature verification failed");
      res.status(401).send("Invalid signature.");
      return;
    }

    let event: { event?: string; data?: Record<string, any> };
    try {
      event = JSON.parse(req.rawBody.toString("utf8"));
    } catch {
      res.status(400).send("Invalid payload.");
      return;
    }

    try {
      if (event.event === "charge.success" && event.data) {
        await handleChargeSuccess(event.data);
      } else if (event.event === "charge.failed" && event.data) {
        await handleChargeFailed(event.data);
      }
      res.json({ received: true });
    } catch (err) {
      logger.error("Paystack webhook handler error", { type: event.event, err: String(err) });
      res.status(500).send("Handler error.");
    }
  },
);

async function handleChargeSuccess(data: Record<string, any>): Promise<void> {
  const md = (data.metadata as Record<string, any>) || {};
  if (!isOurs(md, data.reference)) return;
  const orgId = md.orgId;
  const reference = data.reference as string | undefined;

  // In-store POS payment: flip the payment doc to paid; the POS client
  // (subscribed to it) then completes the sale via processSale.
  if (md.kind === "pos_sale" && md.saleId) {
    const { db, FieldValue } = await import("../lib/firebase");
    await db.collection("posPayments").doc(String(md.saleId)).set(
      {
        status: "paid",
        receipt: (data as { reference?: string }).reference ?? null,
        channel: (data as { channel?: string }).channel ?? "mobile_money",
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return;
  }

  if (md.kind !== "subscription" || !orgId || !md.plan_id || !reference) {
    logger.warn("charge.success missing orgId/plan_id/reference", { reference, md });
    return;
  }

  await applySubscriptionCharge({
    orgId: String(orgId),
    planId: String(md.plan_id),
    planName: String(md.plan_name ?? "Subscription"),
    maxUsers: Number(md.max_users ?? 0),
    billingCycle: (md.billing_cycle as BillingCycle) || "monthly",
    amountKes: Number(md.amount ?? Math.round((data.amount ?? 0) / 100)),
    reference,
    customerEmail: (data.customer?.email as string | undefined) ?? null,
  });
}

/** Mark a failed in-store STK attempt so the POS client can offer a retry. */
async function handleChargeFailed(data: Record<string, any>): Promise<void> {
  const md = (data.metadata as Record<string, any>) || {};
  if (!isOurs(md, data.reference)) return;
  if (md.kind !== "pos_sale" || !md.saleId) return;
  const { db, FieldValue } = await import("../lib/firebase");
  await db.collection("posPayments").doc(String(md.saleId)).set(
    {
      status: "failed",
      error: (data as { gateway_response?: string }).gateway_response ?? "Payment failed",
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
}

/**
 * The Paystack business is shared with other products and Paystack allows only
 * one webhook URL per business, so this endpoint receives their events too.
 * Act only on transactions this app created.
 *
 * `metadata.app` is the authoritative check; the reference-prefix fallback
 * covers charges created before the tag existed. Anything else is another
 * product's traffic and is silently ignored — it is not an error here.
 */
function isOurs(md: Record<string, any>, reference: unknown): boolean {
  if (md.app === APP_TAG) return true;
  if (md.app) return false; // tagged, but not ours
  const ref = typeof reference === "string" ? reference : "";
  return /^(pos|sub|renew)_/.test(ref);
}

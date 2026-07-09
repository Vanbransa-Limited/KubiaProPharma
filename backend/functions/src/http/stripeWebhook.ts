import { onRequest } from "firebase-functions/v2/https";
import { logger } from "firebase-functions/v2";
import type Stripe from "stripe";
import { db, FieldValue, Timestamp } from "../lib/firebase";
import { stripe } from "../lib/stripe";
import { sendEmail } from "../lib/email";
import { formatCurrency } from "../lib/format";
import { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY } from "../lib/secrets";

/**
 * Stripe webhook receiver. Signature is verified by the Stripe SDK over the raw
 * body (fixes the old hand-rolled HMAC that signed the wrong payload and had no
 * replay window). Subscription creation is idempotent on stripe_subscription_id.
 */
export const stripeWebhook = onRequest(
  { secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY] },
  async (req, res) => {
    const sig = req.headers["stripe-signature"];
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!sig || !secret) {
      res.status(400).send("Missing signature or webhook secret.");
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripe().webhooks.constructEvent(req.rawBody, sig as string, secret);
    } catch (err) {
      logger.warn("Stripe signature verification failed", { err: String(err) });
      res.status(400).send("Invalid signature.");
      return;
    }

    try {
      switch (event.type) {
        case "checkout.session.completed":
          await onCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
          break;
        case "customer.subscription.updated":
        case "customer.subscription.deleted":
          await onSubscriptionChanged(event);
          break;
        case "invoice.paid":
          await onInvoicePaid(event.data.object as Stripe.Invoice);
          break;
        default:
          break;
      }
      res.json({ received: true });
    } catch (err) {
      logger.error("Webhook handler error", { type: event.type, err: String(err) });
      res.status(500).send("Handler error.");
    }
  },
);

async function onCheckoutCompleted(session: Stripe.Checkout.Session): Promise<void> {
  const md = session.metadata ?? {};
  const orgId = md.orgId;
  const subscriptionId = session.subscription as string | null;
  if (!orgId || !md.plan_id || !subscriptionId) {
    logger.warn("checkout.session.completed missing orgId/plan_id/subscription", { md });
    return;
  }

  // Idempotency: skip if we already recorded this subscription.
  const existing = await db
    .collection("subscriptions")
    .where("stripe_subscription_id", "==", subscriptionId)
    .limit(1)
    .get();
  if (!existing.empty) return;

  await db.collection("subscriptions").add({
    orgId,
    plan_id: md.plan_id,
    plan_name: md.plan_name || "Subscription",
    max_users: parseInt(md.max_users || "0", 10),
    amount: parseInt(md.amount || "0", 10),
    stripe_customer_id: session.customer as string,
    stripe_subscription_id: subscriptionId,
    status: "active",
    current_period_start: Timestamp.now(),
    createdAt: FieldValue.serverTimestamp(),
  });
}

async function onSubscriptionChanged(event: Stripe.Event): Promise<void> {
  const sub = event.data.object as Stripe.Subscription;
  const snap = await db
    .collection("subscriptions")
    .where("stripe_subscription_id", "==", sub.id)
    .limit(1)
    .get();
  if (snap.empty) return;

  const status = event.type === "customer.subscription.deleted" ? "canceled" : sub.status;
  await snap.docs[0].ref.update({
    status,
    current_period_start: sub.current_period_start
      ? Timestamp.fromMillis(sub.current_period_start * 1000)
      : FieldValue.delete(),
    current_period_end: sub.current_period_end
      ? Timestamp.fromMillis(sub.current_period_end * 1000)
      : FieldValue.delete(),
    cancel_at_period_end: sub.cancel_at_period_end || false,
    updatedAt: FieldValue.serverTimestamp(),
  });
}

async function onInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
  const subId = (invoice as unknown as { subscription?: string }).subscription;
  if (!subId || (invoice.amount_paid ?? 0) <= 0) return;

  let email = invoice.customer_email ?? undefined;
  let name = invoice.customer_name ?? "";
  if (!email && invoice.customer) {
    const customer = await stripe().customers.retrieve(invoice.customer as string);
    if (!("deleted" in customer)) {
      email = customer.email ?? undefined;
      name = customer.name ?? "";
    }
  }
  if (!email) return;

  const line = invoice.lines?.data?.[0];
  const planDescription = line?.description || "Subscription Plan";
  const greeting = name ? `Hi ${name},` : "Hello,";
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
<h2 style="color:#ea580c;">Payment Receipt</h2>
<p>${greeting}</p>
<p>Thank you for your payment. Your KubiaProPharma subscription has been processed.</p>
<table style="width:100%;border-collapse:collapse;margin:20px 0;">
<tr style="border-bottom:1px solid #eee;"><td style="padding:12px 0;font-weight:bold;">Plan</td><td style="padding:12px 0;text-align:right;">${planDescription}</td></tr>
<tr style="border-bottom:1px solid #eee;"><td style="padding:12px 0;font-weight:bold;">Amount Paid</td><td style="padding:12px 0;text-align:right;">${formatCurrency(invoice.amount_paid, invoice.currency)}</td></tr>
<tr><td style="padding:12px 0;font-weight:bold;">Invoice</td><td style="padding:12px 0;text-align:right;">${invoice.number || "N/A"}</td></tr>
</table>
${invoice.hosted_invoice_url ? `<p><a href="${invoice.hosted_invoice_url}" style="display:inline-block;background:#ea580c;color:#fff;padding:10px 24px;text-decoration:none;border-radius:6px;font-weight:bold;">View Invoice</a></p>` : ""}
</div>`;

  await sendEmail({ to: email, subject: `Payment Receipt — ${planDescription}`, html, from: "KubiaProPharma <billing@vitakubia.com>" });
}

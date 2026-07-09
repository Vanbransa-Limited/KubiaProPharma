import { db } from "../lib/firebase";
import { stripe } from "../lib/stripe";
import { sendEmail } from "../lib/email";
import { formatKsh } from "../lib/format";
import { APP_BASE_URL } from "../lib/config";

/** Email a payment-update reminder to each past-due subscriber in one org. */
export async function notifyOverdue(orgId: string) {
  const snap = await db
    .collection("subscriptions")
    .where("orgId", "==", orgId)
    .where("status", "==", "past_due")
    .get();
  if (snap.empty) return { notified: 0 };

  let notified = 0;
  for (const doc of snap.docs) {
    const sub = doc.data();
    if (!sub.stripe_customer_id) continue;

    const customer = await stripe().customers.retrieve(sub.stripe_customer_id);
    if ("deleted" in customer || !customer.email) continue;

    let portalUrl = `${APP_BASE_URL.value()}/billing`;
    try {
      const session = await stripe().billingPortal.sessions.create({
        customer: sub.stripe_customer_id,
        return_url: `${APP_BASE_URL.value()}/billing`,
      });
      portalUrl = session.url;
    } catch { /* fall back to the plain billing URL */ }

    const greeting = customer.name ? `Hi ${customer.name},` : "Hello,";
    const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
<h2 style="color:#ea580c;">⚠️ Payment Overdue</h2>
<p>${greeting}</p>
<p>Your <strong>${sub.plan_name || "subscription"}</strong> payment is overdue. To avoid interruption to KubiaProPharma, please update your payment method.</p>
<table style="width:100%;border-collapse:collapse;margin:20px 0;">
<tr style="border-bottom:1px solid #eee;"><td style="padding:12px 0;font-weight:bold;">Plan</td><td style="padding:12px 0;text-align:right;">${sub.plan_name || "—"}</td></tr>
<tr style="border-bottom:1px solid #eee;"><td style="padding:12px 0;font-weight:bold;">Amount Due</td><td style="padding:12px 0;text-align:right;">${formatKsh(sub.amount || 0)}</td></tr>
</table>
<p style="margin:24px 0;"><a href="${portalUrl}" style="display:inline-block;background:#ea580c;color:#fff;padding:12px 32px;text-decoration:none;border-radius:6px;font-weight:bold;">Update Payment Method</a></p>
</div>`;

    await sendEmail({
      to: customer.email,
      subject: `⚠️ Action Required: ${sub.plan_name || "Subscription"} Payment Overdue`,
      html,
      from: "KubiaProPharma <billing@vitakubia.com>",
    });
    notified++;
  }
  return { notified, total_overdue: snap.size };
}

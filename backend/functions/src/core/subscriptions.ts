import { db, FieldValue, Timestamp } from "../lib/firebase";
import { sendEmail } from "../lib/email";
import { escapeHtml } from "../lib/format";
import { initializeTransaction } from "../lib/paystack";
import { CYCLE_MONTHS, BillingCycle } from "../lib/plans";
import { APP_BASE_URL, APP_TAG } from "../lib/config";
import { randomUUID } from "crypto";

const BILLING_FROM = "KubiaProPharma <billing@vitakubia.com>";
const RENEWAL_WINDOW_MS = 3 * 24 * 60 * 60 * 1000; // remind when a period ends within 3 days

function formatKes(kes: number): string {
  return `KSh ${Number(kes || 0).toLocaleString("en-KE")}`;
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  // Guard against month-length overflow (e.g. Jan 31 + 1mo).
  if (d.getDate() < day) d.setDate(0);
  return d;
}

export interface ChargeInput {
  orgId: string;
  planId: string;
  planName: string;
  maxUsers: number;
  billingCycle: BillingCycle;
  amountKes: number;
  reference: string;
  customerEmail: string | null;
}

/**
 * Record a successful subscription payment. Idempotent on the Paystack
 * `reference`, so the webhook and the redirect-verify path can both call it
 * safely. Supersedes any prior active/trial subscription for the org and starts
 * a fresh billing period. Shared by paystackWebhook and verifyPayment.
 */
export async function applySubscriptionCharge(input: ChargeInput): Promise<{ applied: boolean }> {
  const dup = await db.collection("subscriptions").where("paystack_reference", "==", input.reference).limit(1).get();
  if (!dup.empty) return { applied: false };

  const now = Timestamp.now();
  const months = CYCLE_MONTHS[input.billingCycle] ?? 1;
  const periodEnd = Timestamp.fromMillis(addMonths(now.toDate(), months).getTime());

  const existing = await db
    .collection("subscriptions")
    .where("orgId", "==", input.orgId)
    .where("status", "in", ["active", "trialing", "past_due"])
    .get();

  const batch = db.batch();
  for (const doc of existing.docs) {
    batch.update(doc.ref, { status: "superseded", updatedAt: FieldValue.serverTimestamp() });
  }

  const subRef = db.collection("subscriptions").doc();
  batch.set(subRef, {
    orgId: input.orgId,
    plan_id: input.planId,
    plan_name: input.planName,
    max_users: input.maxUsers,
    amount: input.amountKes, // whole KES
    billing_cycle: input.billingCycle,
    status: "active",
    is_trial: false,
    provider: "paystack",
    paystack_reference: input.reference,
    customer_email: input.customerEmail,
    current_period_start: now,
    current_period_end: periodEnd,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  batch.set(
    db.collection("organizations").doc(input.orgId),
    { subscription_status: "active", onboarding_status: "subscribed", updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );

  await batch.commit();

  if (input.customerEmail) {
    const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
<h2 style="color:#ea580c;">Payment Receipt</h2>
<p>Thank you for your payment. Your KubiaProPharma subscription is active.</p>
<table style="width:100%;border-collapse:collapse;margin:20px 0;">
<tr style="border-bottom:1px solid #eee;"><td style="padding:12px 0;font-weight:bold;">Plan</td><td style="padding:12px 0;text-align:right;">${escapeHtml(input.planName)}</td></tr>
<tr style="border-bottom:1px solid #eee;"><td style="padding:12px 0;font-weight:bold;">Amount Paid</td><td style="padding:12px 0;text-align:right;">${formatKes(input.amountKes)}</td></tr>
<tr><td style="padding:12px 0;font-weight:bold;">Reference</td><td style="padding:12px 0;text-align:right;">${escapeHtml(input.reference)}</td></tr>
</table>
<p>Next renewal: ${periodEnd.toDate().toLocaleDateString("en-GB")}.</p>
</div>`;
    await sendEmail({ to: input.customerEmail, subject: `Payment Receipt — ${input.planName}`, html, from: BILLING_FROM });
  }

  return { applied: true };
}

/**
 * Email a Paystack renewal link to each subscription in one org that is past due
 * or ends within the renewal window. Replaces the old Stripe billing-portal
 * reminder. Guarded so a given period is only reminded once.
 */
export async function notifyOverdue(orgId: string) {
  const snap = await db
    .collection("subscriptions")
    .where("orgId", "==", orgId)
    .where("status", "in", ["active", "past_due"])
    .get();
  if (snap.empty) return { notified: 0 };

  const now = Date.now();
  let notified = 0;

  for (const doc of snap.docs) {
    const sub = doc.data();
    const endMs = sub.current_period_end?.toMillis?.() ?? 0;
    const isPastDue = sub.status === "past_due";
    const isDueSoon = endMs > 0 && endMs - now <= RENEWAL_WINDOW_MS;
    if (!isPastDue && !isDueSoon) continue;

    // Only remind once per period.
    if (sub.renewal_reminded_for === endMs) continue;

    let email: string | null = sub.customer_email ?? null;
    if (!email) {
      const org = (await db.collection("organizations").doc(orgId).get()).data();
      email = (org?.reportEmail as string | undefined) ?? null;
    }
    if (!email) continue;

    const cycle = (sub.billing_cycle as BillingCycle) || "monthly";
    const amountKes = Number(sub.amount || 0);
    const reference = `renew_${orgId}_${randomUUID()}`;
    const init = await initializeTransaction({
      email,
      amountKes,
      reference,
      callbackUrl: `${APP_BASE_URL.value()}/billing?ref=${reference}`,
      metadata: {
        app: APP_TAG,
        orgId,
        plan_id: sub.plan_id,
        plan_name: sub.plan_name,
        max_users: sub.max_users,
        billing_cycle: cycle,
        amount: amountKes,
        kind: "renewal",
      },
    });

    const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
<h2 style="color:#ea580c;">${isPastDue ? "⚠️ Subscription Payment Overdue" : "Subscription Renewal Due"}</h2>
<p>Your <strong>${escapeHtml(sub.plan_name || "subscription")}</strong> ${isPastDue ? "is overdue" : "renews soon"}. To keep KubiaProPharma active, please complete payment.</p>
<table style="width:100%;border-collapse:collapse;margin:20px 0;">
<tr style="border-bottom:1px solid #eee;"><td style="padding:12px 0;font-weight:bold;">Plan</td><td style="padding:12px 0;text-align:right;">${escapeHtml(sub.plan_name || "—")}</td></tr>
<tr style="border-bottom:1px solid #eee;"><td style="padding:12px 0;font-weight:bold;">Amount Due</td><td style="padding:12px 0;text-align:right;">${formatKes(amountKes)}</td></tr>
</table>
<p style="margin:24px 0;"><a href="${init.authorization_url}" style="display:inline-block;background:#ea580c;color:#fff;padding:12px 32px;text-decoration:none;border-radius:6px;font-weight:bold;">Pay with M-Pesa or Card</a></p>
</div>`;

    await sendEmail({
      to: email,
      subject: `${isPastDue ? "⚠️ Action Required" : "Renewal Reminder"}: ${sub.plan_name || "Subscription"}`,
      html,
      from: BILLING_FROM,
    });

    await doc.ref.update({ renewal_reminded_for: endMs, renewal_reminded_at: FieldValue.serverTimestamp() });
    notified++;
  }

  return { notified, total: snap.size };
}

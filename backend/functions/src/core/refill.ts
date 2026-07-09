import { db, FieldValue } from "../lib/firebase";
import { sendEmail } from "../lib/email";
import { escapeHtml } from "../lib/format";

const DAY = 24 * 60 * 60 * 1000;

/**
 * Refill reminders for fulfilled prescriptions 25–35 days old, one org at a time.
 * Fixes the old duplicate-send bug: a `last_refill_reminder_at` stamp prevents
 * re-sending to the same patient on subsequent daily runs.
 */
export async function sendRefills(orgId: string) {
  const [rxSnap, custSnap] = await Promise.all([
    db.collection("prescriptions").where("orgId", "==", orgId).where("status", "==", "fulfilled").get(),
    db.collection("customers").where("orgId", "==", orgId).get(),
  ]);
  const customers = new Map(custSnap.docs.map((d) => [d.id, d.data()]));

  const now = Date.now();
  let sent = 0;
  let noEmail = 0;
  for (const doc of rxSnap.docs) {
    const rx = doc.data();
    const createdMs = tsToMs(rx.createdAt);
    if (createdMs == null) continue;
    const days = Math.floor((now - createdMs) / DAY);
    if (days < 25 || days > 35) continue;

    // Skip if we already reminded within the last 20 days.
    const lastMs = tsToMs(rx.last_refill_reminder_at);
    if (lastMs != null && now - lastMs < 20 * DAY) continue;

    const customer = rx.customer_id ? customers.get(rx.customer_id) : null;
    if (!customer || !customer.email) { noEmail++; continue; }

    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222;">
<div style="background:#007BFF;padding:16px 24px;border-radius:8px 8px 0 0;"><h1 style="color:#fff;margin:0;font-size:18px;">Prescription Refill Reminder</h1></div>
<div style="padding:24px;border:1px solid #ddd;border-top:none;border-radius:0 0 8px 8px;">
<p>Dear ${escapeHtml(customer.name)},</p>
<p>Your prescription${rx.prescribed_by ? ` from Dr. ${escapeHtml(rx.prescribed_by)}` : ""} is due for a refill.</p>
<p>Please visit KubiaProPharma to get your medication refilled. Bring your prescription ID for faster service.</p>
</div></div>`;

    await sendEmail({ to: customer.email, subject: "Prescription Refill Reminder — KubiaProPharma", html });
    await doc.ref.update({ last_refill_reminder_at: FieldValue.serverTimestamp() });
    sent++;
  }
  return { prescriptions_checked: rxSnap.size, reminders_sent: sent, no_email: noEmail };
}

function tsToMs(v: unknown): number | null {
  if (!v) return null;
  if (v instanceof Date) return v.getTime();
  const t = v as { toMillis?: () => number };
  if (typeof t.toMillis === "function") return t.toMillis();
  const parsed = Date.parse(String(v));
  return Number.isNaN(parsed) ? null : parsed;
}

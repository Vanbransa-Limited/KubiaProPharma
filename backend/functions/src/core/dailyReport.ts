import { db } from "../lib/firebase";
import { sendEmail } from "../lib/email";
import { formatKsh, escapeHtml } from "../lib/format";
import { Org } from "../lib/orgs";

type Doc = FirebaseFirestore.DocumentData;

/**
 * Build and send the end-of-day report for one org to organizations.reportEmail.
 * (The old Base44 version emailed the invoking user; a scheduled job has no user,
 * so the recipient now comes from org config.)
 */
export async function sendDailyReport(org: Org) {
  const recipient = org.reportEmail;
  if (!recipient) return { skipped: "no reportEmail configured" };
  const orgId = org.id;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [salesSnap, productSnap, batchSnap, alertSnap, shiftSnap] = await Promise.all([
    db.collection("sales").where("orgId", "==", orgId).where("createdAt", ">=", todayStart).get(),
    db.collection("products").where("orgId", "==", orgId).limit(2000).get(),
    db.collection("batches").where("orgId", "==", orgId).limit(2000).get(),
    db.collection("alerts").where("orgId", "==", orgId).where("is_resolved", "==", false).limit(200).get(),
    db.collection("shifts").where("orgId", "==", orgId).where("createdAt", ">=", todayStart).get(),
  ]);

  const sales: Doc[] = salesSnap.docs.map((d) => d.data());
  const products: Doc[] = productSnap.docs.map((d) => d.data());
  const batches: Doc[] = batchSnap.docs.map((d) => d.data());
  const shifts: Doc[] = shiftSnap.docs.map((d) => d.data());

  // Sales summary
  const totalRevenue = sales.reduce((s, x) => s + (x.grand_total || 0), 0);
  const itemsSold = sales.reduce((s, x) => s + (x.items?.length || 0), 0);
  const payment: Record<string, number> = {};
  sales.forEach((s) => {
    const m = s.payment_method || "cash";
    payment[m] = (payment[m] || 0) + (s.grand_total || 0);
  });

  // Shift totals
  const shiftSales = shifts.reduce((s, x) => s + (x.total_sales || 0), 0);
  const shiftTxn = shifts.reduce((s, x) => s + (x.transaction_count || 0), 0);
  const variance = shifts.filter((s) => s.status === "closed").reduce((s, x) => s + (x.variance || 0), 0);

  // Inventory
  const lowStock = products
    .filter((p) => p.status === "active" && (p.current_stock || 0) <= (p.reorder_level || 10))
    .sort((a, b) => (a.current_stock || 0) - (b.current_stock || 0));
  const expiring = batches
    .filter((b) => b.expiry_date && new Date(b.expiry_date) <= in30 && (b.quantity_available || 0) > 0)
    .sort((a, b) => +new Date(a.expiry_date) - +new Date(b.expiry_date));
  const expired = expiring.filter((b) => new Date(b.expiry_date) < now);

  const todayStr = now.toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  const stat = (value: string, label: string, color: string, bg: string) =>
    `<div style="flex:1;background:${bg};padding:12px;border-radius:8px;text-align:center;"><div style="font-size:20px;font-weight:bold;color:${color};">${value}</div><div style="font-size:11px;color:#666;">${label}</div></div>`;

  const paymentRows = Object.entries(payment)
    .map(([m, amt]) => `<tr><td style="padding:5px 8px;border:1px solid #e5e7eb;text-transform:capitalize;">${escapeHtml(m.replace(/_/g, " "))}</td><td style="padding:5px 8px;border:1px solid #e5e7eb;text-align:right;font-weight:bold;">${formatKsh(amt)}</td></tr>`)
    .join("") || `<tr><td colspan="2" style="padding:8px;color:#888;">No sales today.</td></tr>`;

  const lowRows = lowStock.length
    ? lowStock.map((p) => `<tr><td style="padding:6px;border:1px solid #e5e7eb;">${escapeHtml(p.name)}</td><td style="padding:6px;text-align:center;border:1px solid #e5e7eb;color:#dc2626;font-weight:bold;">${p.current_stock || 0}</td><td style="padding:6px;text-align:center;border:1px solid #e5e7eb;">${p.reorder_level || 10}</td></tr>`).join("")
    : `<tr><td colspan="3" style="padding:6px;color:#16a34a;">✓ All products above reorder level.</td></tr>`;

  const expRows = expiring.length
    ? expiring.map((b) => `<tr><td style="padding:6px;border:1px solid #e5e7eb;">${escapeHtml(b.product_name)}</td><td style="padding:6px;border:1px solid #e5e7eb;font-family:monospace;font-size:11px;">${escapeHtml(b.batch_no)}</td><td style="padding:6px;text-align:center;border:1px solid #e5e7eb;color:${new Date(b.expiry_date) < now ? "#dc2626" : "#d97706"};font-weight:bold;">${new Date(b.expiry_date).toLocaleDateString("en-GB")}</td><td style="padding:6px;text-align:center;border:1px solid #e5e7eb;">${b.quantity_available || 0}</td></tr>`).join("")
    : `<tr><td colspan="4" style="padding:6px;color:#16a34a;">✓ No batches expiring within 30 days.</td></tr>`;

  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
<div style="background:#2eac6e;padding:16px 24px;border-radius:8px 8px 0 0;"><h1 style="color:#fff;margin:0;font-size:20px;">📊 Daily Pharmacy Report</h1><p style="color:#d1fae5;margin:4px 0 0;font-size:13px;">${escapeHtml(org.name || "")} — ${todayStr}</p></div>
<div style="padding:24px;border:1px solid #ddd;border-top:none;border-radius:0 0 8px 8px;">
<h2 style="color:#2eac6e;font-size:16px;border-bottom:2px solid #e5e7eb;padding-bottom:6px;">💰 Sales Summary</h2>
<div style="display:flex;gap:12px;margin:12px 0;">${stat(formatKsh(totalRevenue), "Total Revenue", "#16a34a", "#f0fdf4")}${stat(String(sales.length), "Transactions", "#2563eb", "#eff6ff")}${stat(String(itemsSold), "Items Sold", "#ca8a04", "#fefce8")}</div>
<table style="width:100%;border-collapse:collapse;font-size:13px;"><tbody>${paymentRows}</tbody></table>
<h2 style="color:#7c3aed;font-size:16px;border-bottom:2px solid #e5e7eb;padding-bottom:6px;margin-top:24px;">🕒 Shift Totals (${shifts.length})</h2>
<p style="font-size:13px;">Sales: <strong>${formatKsh(shiftSales)}</strong> · Transactions: <strong>${shiftTxn}</strong> · Variance: <strong style="color:${variance === 0 ? "#16a34a" : "#dc2626"};">${formatKsh(variance)}</strong></p>
<h2 style="color:#d97706;font-size:16px;border-bottom:2px solid #e5e7eb;padding-bottom:6px;margin-top:24px;">⚠️ Low Stock ${lowStock.length ? `(${lowStock.length})` : ""}</h2>
<table style="width:100%;border-collapse:collapse;font-size:13px;"><thead><tr style="background:#fef3c7;"><th style="padding:6px;text-align:left;border:1px solid #e5e7eb;">Product</th><th style="padding:6px;border:1px solid #e5e7eb;">Stock</th><th style="padding:6px;border:1px solid #e5e7eb;">Reorder</th></tr></thead><tbody>${lowRows}</tbody></table>
<h2 style="color:#dc2626;font-size:16px;border-bottom:2px solid #e5e7eb;padding-bottom:6px;margin-top:24px;">📅 Expiring Batches ${expiring.length ? `(${expiring.length})` : ""}</h2>
${expired.length ? `<p style="color:#dc2626;font-weight:bold;font-size:12px;">⚠️ ${expired.length} batch(es) ALREADY EXPIRED — dispose immediately.</p>` : ""}
<table style="width:100%;border-collapse:collapse;font-size:13px;"><thead><tr style="background:#fee2e2;"><th style="padding:6px;text-align:left;border:1px solid #e5e7eb;">Product</th><th style="padding:6px;border:1px solid #e5e7eb;">Batch</th><th style="padding:6px;border:1px solid #e5e7eb;">Expiry</th><th style="padding:6px;border:1px solid #e5e7eb;">Qty</th></tr></thead><tbody>${expRows}</tbody></table>
<div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;text-align:center;font-size:11px;color:#888;"><p>Automated daily report from KubiaProPharma.</p><p>Active alerts: ${alertSnap.size} · Products: ${products.length} · Batches: ${batches.length}</p></div>
</div></div>`;

  await sendEmail({ to: recipient, subject: `📊 Daily Report — ${todayStr}`, html });
  return { sent_to: recipient, revenue: totalRevenue, transactions: sales.length, lowStock: lowStock.length, expiring: expiring.length };
}

import { db } from "../lib/firebase";
import { sendEmail } from "../lib/email";
import { formatKsh, escapeHtml } from "../lib/format";

/**
 * Email a purchase order to its supplier. Shared by the onPurchaseOrderSent
 * trigger and (indirectly) auto-reorder. All interpolated values are HTML-escaped
 * (fixes the old raw-HTML injection into supplier email).
 */
export async function emailSupplierPO(orgId: string, po: FirebaseFirestore.DocumentData): Promise<{ delivered: boolean; to?: string }> {
  if (!po.supplier_id) return { delivered: false };
  const supplierSnap = await db.collection("suppliers").doc(po.supplier_id).get();
  const supplier = supplierSnap.exists ? supplierSnap.data()! : null;
  if (!supplier || supplier.orgId !== orgId || !supplier.email) {
    return { delivered: false };
  }

  const items: FirebaseFirestore.DocumentData[] = po.items || [];
  const rows = items
    .map(
      (it) =>
        `<tr><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(it.product_name || "—")}</td>` +
        `<td style="padding:8px;border-bottom:1px solid #eee;text-align:center;">${escapeHtml(it.quantity)}</td>` +
        `<td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${formatKsh(it.unit_price || 0)}</td>` +
        `<td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${formatKsh(it.total || 0)}</td></tr>`,
    )
    .join("");

  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#222;">
<div style="background:#2eac6e;padding:16px 24px;border-radius:8px 8px 0 0;"><h2 style="color:#fff;margin:0;">Purchase Order: ${escapeHtml(po.po_number)}</h2></div>
<div style="padding:24px;border:1px solid #ddd;border-top:none;border-radius:0 0 8px 8px;">
<p>Dear ${escapeHtml(supplier.name)},</p>
<p>We would like to place the following purchase order. Please confirm receipt and expected delivery timeline.</p>
<table style="width:100%;border-collapse:collapse;margin:16px 0;">
<thead><tr style="background:#f5f5f5;"><th style="padding:8px;text-align:left;">Product</th><th style="padding:8px;text-align:center;">Qty</th><th style="padding:8px;text-align:right;">Unit Price</th><th style="padding:8px;text-align:right;">Total</th></tr></thead>
<tbody>${rows}</tbody>
<tfoot><tr><td colspan="3" style="padding:10px 8px;text-align:right;font-weight:bold;">Total Amount:</td><td style="padding:10px 8px;text-align:right;font-weight:bold;">${formatKsh(po.total_amount || 0)}</td></tr></tfoot>
</table>
${po.notes ? `<p><strong>Notes:</strong> ${escapeHtml(po.notes)}</p>` : ""}
<p style="margin-top:24px;">Best regards,<br/><strong>KubiaProPharma</strong></p>
</div></div>`;

  const result = await sendEmail({
    to: supplier.email,
    subject: `Purchase Order ${po.po_number} — KubiaProPharma`,
    html,
    from: "KubiaProPharma <orders@vitakubia.com>",
  });
  return { delivered: result.delivered, to: supplier.email };
}

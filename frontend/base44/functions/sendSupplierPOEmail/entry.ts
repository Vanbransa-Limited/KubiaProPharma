import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();

    const { po_id, po_number, supplier_id, supplier_name, items, total_amount, expected_date, notes } = body;

    // Look up supplier email
    let supplierEmail = null;
    let supplierPhone = null;
    if (supplier_id) {
      const supplier = await base44.asServiceRole.entities.Supplier.get(supplier_id);
      supplierEmail = supplier?.email;
      supplierPhone = supplier?.phone;
    }

    if (!supplierEmail) {
      return Response.json({ error: `No email found for supplier: ${supplier_name}`, po_number }, { status: 400 });
    }

    // Build email HTML
    const itemsHtml = (items || []).map(item =>
      `<tr><td style="padding:8px;border-bottom:1px solid #eee;">${item.product_name || "—"}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:center;">${item.quantity}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">KSh ${(item.unit_price || 0).toLocaleString()}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">KSh ${(item.total || 0).toLocaleString()}</td></tr>`
    ).join("");

    const emailBody = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#222;">
        <div style="background:#2eac6e;padding:16px 24px;border-radius:8px 8px 0 0;">
          <h2 style="color:#fff;margin:0;">Purchase Order: ${po_number}</h2>
        </div>
        <div style="padding:24px;border:1px solid #ddd;border-top:none;border-radius:0 0 8px 8px;">
          <p>Dear ${supplier_name},</p>
          <p>We would like to place the following purchase order. Please confirm receipt and expected delivery timeline at your earliest convenience.</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;">
            <thead>
              <tr style="background:#f5f5f5;">
                <th style="padding:8px;text-align:left;border-bottom:2px solid #ddd;">Product</th>
                <th style="padding:8px;text-align:center;border-bottom:2px solid #ddd;">Qty</th>
                <th style="padding:8px;text-align:right;border-bottom:2px solid #ddd;">Unit Price</th>
                <th style="padding:8px;text-align:right;border-bottom:2px solid #ddd;">Total</th>
              </tr>
            </thead>
            <tbody>${itemsHtml}</tbody>
            <tfoot>
              <tr><td colspan="3" style="padding:10px 8px;text-align:right;font-weight:bold;font-size:15px;">Total Amount:</td><td style="padding:10px 8px;text-align:right;font-weight:bold;font-size:15px;">KSh ${(total_amount || 0).toLocaleString()}</td></tr>
            </tfoot>
          </table>
          ${expected_date ? `<p><strong>Expected Delivery Date:</strong> ${expected_date}</p>` : ""}
          ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ""}
          <p style="margin-top:24px;">Please confirm this order by replying to this email or contacting us at ${supplierPhone ? supplierPhone : "our office"}.</p>
          <p>Best regards,<br/><strong>VitaKubia PharmTrack</strong></p>
        </div>
      </div>
    `;

    const resendResp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: "VitaKubia PharmTrack <orders@vitakubia.com>",
        to: [supplierEmail],
        subject: `Purchase Order ${po_number} — VitaKubia PharmTrack`,
        html: emailBody
      })
    });

    if (!resendResp.ok) {
      const errText = await resendResp.text();
      return Response.json({ error: `Resend API error: ${errText}`, po_number }, { status: 502 });
    }

    const resendData = await resendResp.json();
    return Response.json({ success: true, sent_to: supplierEmail, po_number, resend_id: resendData.id });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
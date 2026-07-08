import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const prescriptions = await base44.asServiceRole.entities.Prescription.filter({ status: 'fulfilled' });
    const customers = await base44.asServiceRole.entities.Customer.list();
    const customerMap = {};
    customers.forEach(c => { customerMap[c.id] = c; });

    const now = new Date();
    let remindersSent = 0;
    let noEmail = 0;

    // Get Gmail token
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');

    for (const rx of prescriptions) {
      const createdDate = new Date(rx.created_date);
      const daysSince = Math.floor((now - createdDate) / (1000 * 60 * 60 * 24));

      // Due for refill between 25-35 days after fulfillment
      if (daysSince < 25 || daysSince > 35) continue;

      const customer = customerMap[rx.customer_id];
      if (!customer || !customer.email) { noEmail++; continue; }

      const subject = `Prescription Refill Reminder — KubiaProPharma`;
      const htmlBody = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222;">
        <div style="background:#007BFF;padding:16px 24px;border-radius:8px 8px 0 0;">
          <h1 style="color:#fff;margin:0;font-size:18px;">Prescription Refill Reminder</h1>
        </div>
        <div style="padding:24px;border:1px solid #ddd;border-top:none;border-radius:0 0 8px 8px;">
          <p>Dear ${customer.name},</p>
          <p>Your prescription${rx.prescribed_by ? ` from Dr. ${rx.prescribed_by}` : ''} is due for a refill.</p>
          <p>Please visit KubiaProPharma to get your medication refilled. Bring your original prescription or prescription ID for faster service.</p>
          <div style="background:#E0F2FE;padding:12px;border-radius:8px;margin:16px 0;">
            <p style="margin:0;font-size:13px;"><strong>Prescription Date:</strong> ${new Date(rx.created_date).toLocaleDateString('en-GB')}</p>
            ${rx.prescribed_by ? `<p style="margin:4px 0 0;font-size:13px;"><strong>Prescribed by:</strong> Dr. ${rx.prescribed_by}</p>` : ''}
          </div>
          <p style="font-size:12px;color:#888;margin-top:24px;">This is an automated reminder from KubiaProPharma. If you have questions, please contact us.</p>
        </div>
      </div>`;

      const mimeMessage = [
        `From: KubiaProPharma <${customer.email}>`,
        `To: ${customer.email}`,
        `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
        `MIME-Version: 1.0`,
        `Content-Type: text/html; charset=UTF-8`,
        ``,
        htmlBody,
      ].join('\r\n');

      const encodedMessage = btoa(unescape(encodeURIComponent(mimeMessage)));

      const gmailResp = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encodedMessage }),
      });

      if (gmailResp.ok) remindersSent++;
    }

    return Response.json({
      success: true,
      prescriptions_checked: prescriptions.length,
      reminders_sent: remindersSent,
      no_email: noEmail,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
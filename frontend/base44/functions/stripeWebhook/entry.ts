import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

async function verifyStripeSignature(payload, signature, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const expectedSig = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  const expectedHex = Array.from(new Uint8Array(expectedSig))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
  return expectedHex === signature;
}

function formatCurrency(amount, currency) {
  const value = (amount / 100).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (currency === 'kes') return 'KSh ' + value;
  return currency.toUpperCase() + ' ' + value;
}

function formatDate(timestamp) {
  if (!timestamp) return '';
  return new Date(timestamp * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

Deno.serve(async (req) => {
  const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
  const STRIPE_WEBHOOK_SECRET = Deno.env.get("STRIPE_WEBHOOK_SECRET");

  try {
    const body = await req.text();
    const signature = req.headers.get("stripe-signature");

    if (!signature || !STRIPE_WEBHOOK_SECRET) {
      return Response.json({ error: "Missing signature or webhook secret" }, { status: 400 });
    }

    const sigParts = signature.split(",").reduce((acc, part) => {
      const [key, value] = part.split("=");
      acc[key] = value;
      return acc;
    }, {});

    const isValid = await verifyStripeSignature(body, sigParts.v1, STRIPE_WEBHOOK_SECRET);
    if (!isValid) {
      return Response.json({ error: "Invalid signature" }, { status: 400 });
    }

    const event = JSON.parse(body);
    const base44 = createClientFromRequest(req);

    // --- Create subscription record on checkout completion ---
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const planId = session.metadata?.plan_id;
      const planName = session.metadata?.plan_name || "Subscription";
      const maxUsers = parseInt(session.metadata?.max_users || "0", 10);
      const amount = parseInt(session.metadata?.amount || "0", 10);

      if (planId) {
        await base44.asServiceRole.entities.Subscription.create({
          plan_id: planId,
          plan_name: planName,
          max_users: maxUsers,
          amount: amount,
          stripe_customer_id: session.customer,
          stripe_subscription_id: session.subscription,
          status: "active",
          current_period_start: new Date().toISOString(),
        });
      }
    }

    // --- Update subscription on changes/deletion ---
    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      const sub = event.data.object;
      const existing = await base44.asServiceRole.entities.Subscription.filter({
        stripe_subscription_id: sub.id,
      });

      if (existing.length > 0) {
        const record = existing[0];
        const status = event.type === "customer.subscription.deleted" ? "canceled" : sub.status;

        await base44.asServiceRole.entities.Subscription.update(record.id, {
          status,
          current_period_start: sub.current_period_start ? new Date(sub.current_period_start * 1000).toISOString() : undefined,
          current_period_end: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : undefined,
          cancel_at_period_end: sub.cancel_at_period_end || false,
        });
      }
    }

    // --- Send receipt email on every successful payment (initial + renewals) ---
    if (event.type === "invoice.paid") {
      const invoice = event.data.object;

      // Only process subscription invoices with a non-zero amount
      if (invoice.subscription && invoice.amount_paid > 0) {
        let customerEmail = invoice.customer_email;
        let customerName = invoice.customer_name || "";

        // Fetch customer from Stripe if email not present on invoice
        if (!customerEmail && invoice.customer) {
          try {
            const customerResponse = await fetch(`https://api.stripe.com/v1/customers/${invoice.customer}`, {
              headers: { "Authorization": `Bearer ${STRIPE_SECRET_KEY}` },
            });
            const customer = await customerResponse.json();
            customerEmail = customer.email;
            customerName = customer.name || "";
          } catch (e) {
            console.error("Failed to fetch customer from Stripe:", e);
          }
        }

        if (customerEmail) {
          const lineItem = invoice.lines?.data?.[0];
          const planDescription = lineItem?.description || "Subscription Plan";
          const amountPaid = formatCurrency(invoice.amount_paid, invoice.currency);
          const periodStart = formatDate(lineItem?.period?.start);
          const periodEnd = formatDate(lineItem?.period?.end);
          const paymentDate = formatDate(invoice.status_transitions?.paid_at || Math.floor(Date.now() / 1000));
          const invoiceUrl = invoice.hosted_invoice_url || "";
          const greeting = customerName ? `Hi ${customerName},` : "Hello,";

          const emailBody = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
<h2 style="color: #ea580c;">Payment Receipt</h2>
<p>${greeting}</p>
<p>Thank you for your payment. Your PharmTrack subscription has been successfully processed.</p>
<table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
<tr style="border-bottom: 1px solid #eee;"><td style="padding: 12px 0; font-weight: bold;">Plan</td><td style="padding: 12px 0; text-align: right;">${planDescription}</td></tr>
<tr style="border-bottom: 1px solid #eee;"><td style="padding: 12px 0; font-weight: bold;">Amount Paid</td><td style="padding: 12px 0; text-align: right;">${amountPaid}</td></tr>
<tr style="border-bottom: 1px solid #eee;"><td style="padding: 12px 0; font-weight: bold;">Billing Period</td><td style="padding: 12px 0; text-align: right;">${periodStart} – ${periodEnd}</td></tr>
<tr style="border-bottom: 1px solid #eee;"><td style="padding: 12px 0; font-weight: bold;">Payment Date</td><td style="padding: 12px 0; text-align: right;">${paymentDate}</td></tr>
<tr><td style="padding: 12px 0; font-weight: bold;">Invoice Number</td><td style="padding: 12px 0; text-align: right;">${invoice.number || "N/A"}</td></tr>
</table>
${invoiceUrl ? `<p><a href="${invoiceUrl}" style="display: inline-block; background: #ea580c; color: white; padding: 10px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">View Invoice</a></p>` : ""}
<p style="margin-top: 30px; color: #666; font-size: 13px;">This is an automated receipt for your subscription payment. If you have any questions, please contact our support team.</p>
</div>`;

          try {
            await base44.asServiceRole.integrations.Core.SendEmail({
              to: customerEmail,
              subject: `Payment Receipt — ${planDescription}`,
              body: emailBody,
              from_name: "PharmTrack",
            });
          } catch (e) {
            console.error("Failed to send receipt email:", e);
          }
        }
      }
    }

    return Response.json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
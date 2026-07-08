import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Fetch all past-due subscriptions
    const overdueSubs = await base44.asServiceRole.entities.Subscription.filter({
      status: "past_due"
    });

    if (!overdueSubs.length) {
      return Response.json({ notified: 0, message: "No overdue subscriptions found" });
    }

    let notifiedCount = 0;
    const errors = [];

    for (const sub of overdueSubs) {
      try {
        // Fetch customer email from Stripe
        let customerEmail = null;
        let customerName = "";

        if (sub.stripe_customer_id) {
          const customerResponse = await fetch(
            `https://api.stripe.com/v1/customers/${sub.stripe_customer_id}`,
            { headers: { "Authorization": `Bearer ${STRIPE_SECRET_KEY}` } }
          );
          const customer = await customerResponse.json();
          customerEmail = customer.email;
          customerName = customer.name || "";
        }

        if (!customerEmail) {
          errors.push(`No email for subscription ${sub.id}`);
          continue;
        }

        const planName = sub.plan_name || "your plan";
        const amount = sub.amount || 0;
        const greeting = customerName ? `Hi ${customerName},` : "Hello,";

        // Build Stripe portal link for payment update
        const origin = req.headers.get("origin") || "https://app.base44.com";
        let portalUrl = `${origin}/billing`;
        try {
          const portalResponse = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${STRIPE_SECRET_KEY}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              "customer": sub.stripe_customer_id,
              "return_url": `${origin}/billing`,
            }),
          });
          const portalSession = await portalResponse.json();
          if (portalResponse.ok && portalSession.url) {
            portalUrl = portalSession.url;
          }
        } catch (e) {
          console.error("Portal session failed:", e);
        }

        const emailBody = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
<h2 style="color: #ea580c;">⚠️ Payment Overdue</h2>
<p>${greeting}</p>
<p>We noticed that your <strong>${planName}</strong> subscription payment is currently overdue. To avoid any interruption to your PharmTrack service, please update your payment method as soon as possible.</p>
<table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
<tr style="border-bottom: 1px solid #eee;"><td style="padding: 12px 0; font-weight: bold;">Plan</td><td style="padding: 12px 0; text-align: right;">${planName}</td></tr>
<tr style="border-bottom: 1px solid #eee;"><td style="padding: 12px 0; font-weight: bold;">Amount Due</td><td style="padding: 12px 0; text-align: right;">KSh ${amount.toLocaleString()}</td></tr>
</table>
<p style="margin: 24px 0;">
<a href="${portalUrl}" style="display: inline-block; background: #ea580c; color: white; padding: 12px 32px; text-decoration: none; border-radius: 6px; font-weight: bold;">Update Payment Method</a>
</p>
<p>If you've already updated your payment, please disregard this notice — your subscription will be reactivated automatically once payment succeeds.</p>
<p style="margin-top: 30px; color: #666; font-size: 13px;">This is an automated reminder from PharmTrack. Need help? Contact our support team.</p>
</div>`;

        await base44.asServiceRole.integrations.Core.SendEmail({
          to: customerEmail,
          subject: `⚠️ Action Required: ${planName} Payment Overdue`,
          body: emailBody,
          from_name: "PharmTrack Billing",
        });

        notifiedCount++;
      } catch (e) {
        console.error(`Failed to process subscription ${sub.id}:`, e);
        errors.push(`Subscription ${sub.id}: ${e.message}`);
      }
    }

    return Response.json({
      notified: notifiedCount,
      total_overdue: overdueSubs.length,
      errors: errors.length ? errors : undefined,
    });
  } catch (error) {
    console.error("Overdue check error:", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
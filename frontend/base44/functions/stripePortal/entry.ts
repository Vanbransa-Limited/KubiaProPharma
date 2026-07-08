import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { return_url } = body;

    const subs = await base44.asServiceRole.entities.Subscription.filter(
      { status: { $in: ["active", "trialing", "past_due"] } },
      "-created_date",
      1
    );

    if (!subs.length || !subs[0].stripe_customer_id) {
      return Response.json({ error: "No active subscription found" }, { status: 404 });
    }

    const customerId = subs[0].stripe_customer_id;
    const origin = req.headers.get("origin") || return_url || "https://app.base44.com";

    const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        "customer": customerId,
        "return_url": `${origin}/billing`,
      }),
    });

    const session = await response.json();

    if (!response.ok) {
      console.error("Stripe portal error:", session);
      return Response.json({ error: session.error?.message || "Failed to create portal session" }, { status: 500 });
    }

    return Response.json({ url: session.url });
  } catch (error) {
    console.error("Portal session error:", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
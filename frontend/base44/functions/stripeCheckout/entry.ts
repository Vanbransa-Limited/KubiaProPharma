import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");

const PLAN_CONFIG = {
  starter: {
    name: "Starter Plan",
    max_users: 3,
    prices: {
      monthly:     { price_id: "price_1TqwWYICZS71yWokjw170skn", amount: 4900 },
      quarterly:   { price_id: "price_1TqwapICZS71yWokdIL1lrAB", amount: 13230 },
      semi_annual: { price_id: "price_1TqwapICZS71yWokTFtSCkyQ", amount: 24990 },
      annual:      { price_id: "price_1TqwapICZS71yWok2Jo0iLuo", amount: 47040 },
    },
  },
  growth: {
    name: "Growth Plan",
    max_users: 10,
    prices: {
      monthly:     { price_id: "price_1TqwWYICZS71yWoky9TXFM5w", amount: 12000 },
      quarterly:   { price_id: "price_1TqwapICZS71yWok9fcMngTv", amount: 32400 },
      semi_annual: { price_id: "price_1TqwapICZS71yWokHjj1X4Wi", amount: 61200 },
      annual:      { price_id: "price_1TqwapICZS71yWokWiCy54we", amount: 115200 },
    },
  },
  business: {
    name: "Business Plan",
    max_users: 20,
    prices: {
      monthly:     { price_id: "price_1TqwWYICZS71yWokjG6smfYD", amount: 20000 },
      quarterly:   { price_id: "price_1TqwapICZS71yWokBYKr17Dw", amount: 54000 },
      semi_annual: { price_id: "price_1TqwapICZS71yWokKupWfAjk", amount: 102000 },
      annual:      { price_id: "price_1TqwapICZS71yWok0me6KuxM", amount: 192000 },
    },
  },
};

Deno.serve(async (req) => {
  try {
    const body = await req.json();
    const { plan_id, billing_cycle } = body;
    const cycle = billing_cycle || "monthly";

    if (!plan_id || !PLAN_CONFIG[plan_id]) {
      return Response.json({ error: "Invalid or missing plan_id" }, { status: 400 });
    }

    const plan = PLAN_CONFIG[plan_id];
    const priceConfig = plan.prices[cycle];

    if (!priceConfig) {
      return Response.json({ error: "Invalid billing_cycle" }, { status: 400 });
    }

    const origin = req.headers.get("origin") || "https://app.base44.com";

    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        "mode": "subscription",
        "line_items[0][price]": priceConfig.price_id,
        "line_items[0][quantity]": "1",
        "success_url": `${origin}/pricing?status=success`,
        "cancel_url": `${origin}/pricing?status=cancelled`,
        "metadata[base44_app_id]": Deno.env.get("BASE44_APP_ID") || "",
        "metadata[plan_id]": plan_id,
        "metadata[plan_name]": plan.name,
        "metadata[max_users]": String(plan.max_users),
        "metadata[billing_cycle]": cycle,
        "metadata[amount]": String(priceConfig.amount),
      }),
    });

    const session = await response.json();

    if (!response.ok) {
      console.error("Stripe error:", session);
      return Response.json({ error: session.error?.message || "Failed to create checkout session" }, { status: 500 });
    }

    return Response.json({ url: session.url });
  } catch (error) {
    console.error("Checkout error:", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});
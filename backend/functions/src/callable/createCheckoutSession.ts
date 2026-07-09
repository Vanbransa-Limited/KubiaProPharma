import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { requireActor, requireRole } from "../lib/auth";
import { stripe } from "../lib/stripe";
import { PLAN_CONFIG } from "../lib/plans";
import { STRIPE_SECRET_KEY } from "../lib/secrets";
import { APP_BASE_URL } from "../lib/config";

const Input = z.object({
  plan_id: z.enum(["starter", "growth", "business"]),
  billing_cycle: z.enum(["monthly", "quarterly", "semi_annual", "annual"]).default("monthly"),
});

/**
 * Create a Stripe Checkout session for a subscription. Now authenticated and
 * bound to the caller's org: orgId/uid are written to metadata so the webhook can
 * attribute the resulting subscription (fixes the old no-auth / no-tenant bug).
 * success/cancel URLs come from server config, never a request header.
 */
export const createCheckoutSession = onCall(
  { secrets: [STRIPE_SECRET_KEY] },
  async (req: CallableRequest) => {
    const actor = requireActor(req);
    requireRole(actor, "admin");
    const { plan_id, billing_cycle } = parse(req.data);

    const plan = PLAN_CONFIG[plan_id];
    const price = plan.prices[billing_cycle];
    if (!price) throw new HttpsError("invalid-argument", "Invalid billing cycle.");

    const base = APP_BASE_URL.value();
    const metadata = {
      orgId: actor.orgId,
      uid: actor.uid,
      plan_id,
      plan_name: plan.name,
      max_users: String(plan.max_users),
      billing_cycle,
      amount: String(price.amount),
    };

    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: price.price_id, quantity: 1 }],
      success_url: `${base}/pricing?status=success`,
      cancel_url: `${base}/pricing?status=cancelled`,
      metadata,
      subscription_data: { metadata },
    });

    return { url: session.url };
  },
);

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

import { onCall, HttpsError } from "firebase-functions/v2/https";
import { db } from "../lib/firebase";
import { requireActor, requireRole } from "../lib/auth";
import { stripe } from "../lib/stripe";
import { STRIPE_SECRET_KEY } from "../lib/secrets";
import { APP_BASE_URL } from "../lib/config";

/**
 * Create a Stripe billing-portal session for THIS org's subscription only.
 * Fixes the critical cross-tenant bug where the old function picked the globally
 * newest subscription regardless of caller.
 */
export const createBillingPortalSession = onCall(
  { secrets: [STRIPE_SECRET_KEY] },
  async (req) => {
    const actor = requireActor(req);
    requireRole(actor, "admin");

    const snap = await db
      .collection("subscriptions")
      .where("orgId", "==", actor.orgId)
      .where("status", "in", ["active", "trialing", "past_due"])
      .orderBy("createdAt", "desc")
      .limit(1)
      .get();

    const customerId = snap.empty ? null : (snap.docs[0].data().stripe_customer_id as string | undefined);
    if (!customerId) {
      throw new HttpsError("not-found", "No active subscription for this organization.");
    }

    const session = await stripe().billingPortal.sessions.create({
      customer: customerId,
      return_url: `${APP_BASE_URL.value()}/billing`,
    });

    return { url: session.url };
  },
);

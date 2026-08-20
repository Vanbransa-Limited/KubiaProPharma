import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { randomUUID } from "crypto";
import { requireActor, requireRole } from "../lib/auth";
import { adminAuth } from "../lib/firebase";
import { initializeTransaction, verifyTransaction } from "../lib/paystack";
import { applySubscriptionCharge } from "../core/subscriptions";
import { PLAN_CONFIG, BillingCycle } from "../lib/plans";
import { PAYSTACK_SECRET_KEY } from "../lib/secrets";
import { APP_BASE_URL, APP_TAG } from "../lib/config";

const InitInput = z.object({
  plan_id: z.enum(["starter", "growth", "business"]),
  billing_cycle: z.enum(["monthly", "quarterly", "semi_annual", "annual"]).default("monthly"),
});

/**
 * Start a Paystack subscription payment for the caller's org. Returns a hosted
 * checkout URL (M-Pesa / card / bank) the client redirects to. The subscription
 * itself is recorded when Paystack confirms payment (webhook or verifyPayment).
 * Replaces the old Stripe createCheckoutSession.
 */
export const initializeSubscriptionPayment = onCall(
  { secrets: [PAYSTACK_SECRET_KEY] },
  async (req: CallableRequest) => {
    const actor = requireActor(req);
    requireRole(actor, "admin");
    const { plan_id, billing_cycle } = parse(req.data);

    const plan = PLAN_CONFIG[plan_id];
    const amountKes = plan.prices[billing_cycle as BillingCycle];
    if (!amountKes) throw new HttpsError("invalid-argument", "Invalid billing cycle.");

    const email = await callerEmail(req, actor.uid);
    if (!email) throw new HttpsError("failed-precondition", "Your account has no email address for billing.");

    const reference = `sub_${actor.orgId}_${randomUUID()}`;
    const init = await initializeTransaction({
      email,
      amountKes,
      reference,
      callbackUrl: `${APP_BASE_URL.value()}/billing?ref=${reference}`,
      metadata: {
        app: APP_TAG,
        orgId: actor.orgId,
        uid: actor.uid,
        plan_id,
        plan_name: plan.name,
        max_users: plan.max_users,
        billing_cycle,
        amount: amountKes,
        kind: "subscription",
      },
    });

    return { authorization_url: init.authorization_url, reference, stub: init.stub ?? false };
  },
);

const VerifyInput = z.object({ reference: z.string().min(1) });

/**
 * Confirm a payment on redirect-return so the UI reflects the new subscription
 * immediately instead of waiting for the webhook. Idempotent via
 * applySubscriptionCharge. Scoped to the caller's org.
 */
export const verifyPayment = onCall(
  { secrets: [PAYSTACK_SECRET_KEY] },
  async (req: CallableRequest) => {
    const actor = requireActor(req);
    requireRole(actor, "admin");
    const { reference } = parseVerify(req.data);

    const result = await verifyTransaction(reference);
    if (result.status !== "success") {
      return { status: result.status, applied: false };
    }

    const md = result.metadata || {};
    if (md.orgId && md.orgId !== actor.orgId) {
      throw new HttpsError("permission-denied", "Payment belongs to another organization.");
    }
    // No plan metadata (e.g. stub mode or an unrelated charge) → nothing to record.
    // The webhook is the authoritative path for recording the subscription.
    if (!md.plan_id) {
      return { status: "success", applied: false };
    }

    const applied = await applySubscriptionCharge({
      orgId: actor.orgId,
      planId: String(md.plan_id ?? ""),
      planName: String(md.plan_name ?? "Subscription"),
      maxUsers: Number(md.max_users ?? 0),
      billingCycle: (md.billing_cycle as BillingCycle) || "monthly",
      amountKes: Number(md.amount ?? result.amountKes ?? 0),
      reference,
      customerEmail: result.customerEmail,
    });

    return { status: "success", applied: applied.applied };
  },
);

async function callerEmail(req: CallableRequest, uid: string): Promise<string | null> {
  const tokenEmail = (req.auth?.token as { email?: string } | undefined)?.email;
  if (tokenEmail) return tokenEmail;
  const user = await adminAuth.getUser(uid).catch(() => null);
  return user?.email ?? null;
}

function parse(data: unknown) {
  const r = InitInput.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

function parseVerify(data: unknown) {
  const r = VerifyInput.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

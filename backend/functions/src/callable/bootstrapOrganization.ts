import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, adminAuth, Timestamp } from "../lib/firebase";
import { PLAN_CONFIG } from "../lib/plans";
import { loadPlatformSettings } from "../lib/platformSettings";
import { claimReferralCode } from "./referrals";

const TRIAL_PLAN_ID = "business";

const Input = z.object({
  organizationName: z.string().min(2).max(120),
  fullName: z.string().min(2).max(120).optional(),
  // Optional: a marketer's code, validated before the org is created so a typo
  // fails loudly here rather than quietly losing the attribution.
  referralCode: z.string().max(24).optional(),
});

/**
 * Self-serve tenant bootstrap for brand-new signups. The first signed-in user
 * creates their own organization, becomes its admin, and receives a 7-day
 * premium trial without manual intervention from the Kubia team.
 */
export const bootstrapOrganization = onCall(async (req: CallableRequest) => {
  const auth = requireSignedIn(req);
  const input = parse(req.data);

  if (auth.token.orgId || auth.token.role) {
    throw new HttpsError("already-exists", "Account is already linked to an organization.");
  }

  const userRecord = await adminAuth.getUser(auth.uid).catch(() => null);
  if (!userRecord) {
    throw new HttpsError("not-found", "Signed-in user record could not be loaded.");
  }

  const existingUser = await db.collection("users").doc(auth.uid).get();
  if (existingUser.exists && existingUser.data()?.orgId) {
    throw new HttpsError("already-exists", "Account is already linked to an organization.");
  }

  const settings = await loadPlatformSettings();
  if (!settings.signups_enabled) {
    throw new HttpsError(
      "failed-precondition",
      "Self-serve signups are currently disabled. Please contact the Kubia team.",
    );
  }
  const trialDays = settings.default_trial_days;

  // Resolve before any writes: an unusable code should stop the signup at the form,
  // not leave a half-built organization behind.
  const referral = await claimReferralCode(input.referralCode);

  const orgRef = db.collection("organizations").doc();
  const slug = await uniqueSlug(input.organizationName);
  const plan = PLAN_CONFIG[TRIAL_PLAN_ID];
  const now = Timestamp.now();
  const trialEnd = Timestamp.fromMillis(now.toMillis() + trialDays * 24 * 60 * 60 * 1000);
  const fullName = input.fullName?.trim() || userRecord.displayName || auth.token.name || userRecord.email || auth.uid;

  const batch = db.batch();
  batch.set(orgRef, {
    name: input.organizationName.trim(),
    slug,
    status: "active",
    onboarding_status: "trial_active",
    referral_code: referral?.code ?? null,
    referred_by: referral?.marketerName ?? null,
    subscription_status: "trialing",
    owner_uid: auth.uid,
    reportEmail: userRecord.email ?? null,
    createdAt: now,
    createdBy: auth.uid,
    updatedAt: now,
    trial_ends_at: trialEnd,
  });

  batch.set(orgRef.collection("memberships").doc(auth.uid), {
    orgId: orgRef.id,
    uid: auth.uid,
    role: "admin",
    role_key: "org_admin",
    is_owner: true,
    permissions: ["*"],
    status: "active",
    full_name: fullName,
    email: userRecord.email ?? null,
    createdAt: now,
    createdBy: auth.uid,
    updatedAt: now,
  });

  batch.set(db.collection("users").doc(auth.uid), {
    orgId: orgRef.id,
    role: "admin",
    email: userRecord.email ?? null,
    full_name: fullName,
    updatedAt: now,
    createdAt: existingUser.exists ? existingUser.data()?.createdAt ?? now : now,
  }, { merge: true });

  batch.set(db.collection("subscriptions").doc(), {
    orgId: orgRef.id,
    plan_id: TRIAL_PLAN_ID,
    plan_name: plan.name,
    max_users: plan.max_users,
    amount: 0,
    billing_cycle: "trial",
    status: "trialing",
    is_trial: true,
    trial_days: trialDays,
    trial_start: now,
    trial_end: trialEnd,
    current_period_start: now,
    current_period_end: trialEnd,
    createdAt: now,
    updatedAt: now,
  });

  await batch.commit();
  await adminAuth.setCustomUserClaims(auth.uid, {
    ...(userRecord.customClaims ?? {}),
    orgId: orgRef.id,
    role: "admin",
  });

  return {
    orgId: orgRef.id,
    role: "admin",
    subscriptionStatus: "trialing",
    trialEndsAt: trialEnd.toDate().toISOString(),
  };
});

function parse(data: unknown) {
  const result = Input.safeParse(data);
  if (!result.success) {
    throw new HttpsError("invalid-argument", result.error.issues.map((issue) => issue.message).join("; "));
  }
  return result.data;
}

function requireSignedIn(req: CallableRequest) {
  if (!req.auth) {
    throw new HttpsError("unauthenticated", "You must be signed in.");
  }
  return {
    uid: req.auth.uid,
    token: req.auth.token as { orgId?: string; role?: string; name?: string; email?: string },
  };
}

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name);
  let attempt = base;
  let counter = 1;
  while (true) {
    const existing = await db.collection("organizations").where("slug", "==", attempt).limit(1).get();
    if (existing.empty) return attempt;
    counter += 1;
    attempt = `${base}-${counter}`;
  }
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || `org-${Math.random().toString(36).slice(2, 8)}`;
}

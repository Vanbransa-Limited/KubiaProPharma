import { onCall, CallableRequest } from "firebase-functions/v2/https";
import { db } from "../lib/firebase";
import { requirePlatformRole } from "../lib/auth";

type SubscriptionSummary = {
  status: string | null;
  plan_name: string | null;
  amount: number;
  trial_end: string | null;
  current_period_end: string | null;
};

type LooseDoc = Record<string, any> & { id: string };

/**
 * Platform-console read models. These intentionally expose cross-tenant
 * operational summaries without returning pharmacy transaction details.
 */
export const getPlatformOverview = onCall(async (req: CallableRequest) => {
  requirePlatformRole(req, "super_admin", "support_admin", "finance_admin", "ops_admin", "compliance_admin");

  const [orgSnap, subSnap, userSnap] = await Promise.all([
    db.collection("organizations").get(),
    db.collection("subscriptions").get(),
    db.collection("users").get(),
  ]);

  const organizations: LooseDoc[] = orgSnap.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .filter((org) => org.id !== "platform");
  const subscriptions: LooseDoc[] = subSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const users: LooseDoc[] = userSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

  const latestSubByOrg = latestSubscriptions(subscriptions);
  const now = Date.now();
  const tenantAdmins = users.filter((user) => user.orgId && user.orgId !== "platform" && user.role === "admin");
  const platformStaff = users.filter((user) => !!user.platformRole);

  const recentOrganizations = organizations
    .map((org) => {
      const sub = latestSubByOrg.get(org.id);
      const admins = tenantAdmins.filter((user) => user.orgId === org.id);
      return {
        orgId: org.id,
        name: stringOrFallback(org.name, org.id),
        status: stringOrFallback(org.status, "active"),
        onboardingStatus: stringOrFallback(org.onboarding_status, "unknown"),
        subscription: sub,
        adminCount: admins.length,
        tenantAdminEmails: admins.map((user) => user.email).filter(Boolean).slice(0, 3),
        createdAt: toIso(org.createdAt),
      };
    })
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
    .slice(0, 8);

  const trialsEndingSoon = organizations.filter((org) => {
    const sub = latestSubByOrg.get(org.id);
    if (!sub?.trial_end) return false;
    const end = Date.parse(sub.trial_end);
    return Number.isFinite(end) && end >= now && end - now <= 3 * 24 * 60 * 60 * 1000;
  }).length;

  const pastDue = Array.from(latestSubByOrg.values()).filter((sub) => sub.status === "past_due").length;
  const activePaid = Array.from(latestSubByOrg.values()).filter((sub) => sub.status === "active").length;
  const activeTrials = Array.from(latestSubByOrg.values()).filter((sub) => sub.status === "trialing").length;

  return {
    totals: {
      organizations: organizations.length,
      activePaid,
      activeTrials,
      pastDue,
      platformStaff: platformStaff.length,
      tenantAdmins: tenantAdmins.length,
      trialsEndingSoon,
    },
    recentOrganizations,
  };
});

export const listPlatformOrganizations = onCall(async (req: CallableRequest) => {
  requirePlatformRole(req, "super_admin", "support_admin", "finance_admin", "ops_admin", "compliance_admin");

  const [orgSnap, subSnap, userSnap] = await Promise.all([
    db.collection("organizations").get(),
    db.collection("subscriptions").get(),
    db.collection("users").get(),
  ]);

  const orgs: LooseDoc[] = orgSnap.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .filter((org) => org.id !== "platform");
  const subscriptions = latestSubscriptions(subSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as LooseDoc[]);
  const users: LooseDoc[] = userSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

  const items = orgs
    .map((org) => {
      const admins = users.filter((user) => user.orgId === org.id && user.role === "admin");
      const members = users.filter((user) => user.orgId === org.id);
      const subscription = subscriptions.get(org.id);
      return {
        orgId: org.id,
        name: stringOrFallback(org.name, org.id),
        slug: stringOrFallback(org.slug, null),
        status: stringOrFallback(org.status, "active"),
        onboardingStatus: stringOrFallback(org.onboarding_status, "unknown"),
        subscriptionStatus: stringOrFallback(subscription?.status ?? org.subscription_status, "unknown"),
        planName: stringOrFallback(subscription?.plan_name, null),
        amount: subscription?.amount ?? 0,
        trialEnd: subscription?.trial_end ?? null,
        currentPeriodEnd: subscription?.current_period_end ?? null,
        reportEmail: stringOrFallback(org.reportEmail, null),
        ownerUid: stringOrFallback(org.owner_uid, null),
        createdAt: toIso(org.createdAt),
        updatedAt: toIso(org.updatedAt),
        adminCount: admins.length,
        memberCount: members.length,
        tenantAdminEmails: admins.map((user) => user.email).filter(Boolean).slice(0, 5),
        supportLastContactedAt: toIso(org.support_last_contacted_at),
        supportLastNote: stringOrFallback(org.support_last_note, null),
        supportLastContactedBy: stringOrFallback(org.support_last_contacted_by, null),
      };
    })
    .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  return { organizations: items };
});

export const listPlatformStaff = onCall(async (req: CallableRequest) => {
  requirePlatformRole(req, "super_admin", "hr_admin", "ops_admin", "compliance_admin");

  const userSnap = await db.collection("users").get();
  const staff = (userSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as LooseDoc[])
    .filter((user) => !!user.platformRole)
    .map((user) => ({
      uid: user.id,
      email: stringOrFallback(user.email, null),
      fullName: stringOrFallback(user.full_name, null),
      platformRole: stringOrFallback(user.platformRole, null),
      orgId: stringOrFallback(user.orgId, null),
      role: stringOrFallback(user.role, null),
      updatedAt: toIso(user.updatedAt),
    }))
    .sort((a, b) => (a.email || "").localeCompare(b.email || ""));

  return { staff };
});

function latestSubscriptions(items: LooseDoc[]) {
  const map = new Map<string, SubscriptionSummary>();
  for (const item of items) {
    if (!item.orgId || item.orgId === "platform") continue;
    const current = map.get(item.orgId);
    const candidate: SubscriptionSummary = {
      status: stringOrFallback(item.status, null),
      plan_name: stringOrFallback(item.plan_name, null),
      amount: typeof item.amount === "number" ? item.amount : 0,
      trial_end: toIso(item.trial_end),
      current_period_end: toIso(item.current_period_end),
    };
    const currentDate = current?.current_period_end || current?.trial_end || "";
    const candidateDate = candidate.current_period_end || candidate.trial_end || "";
    if (!current || candidateDate >= currentDate) {
      map.set(item.orgId, candidate);
    }
  }
  return map;
}

function stringOrFallback(value: unknown, fallback: string | null) {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (typeof value === "object" && value && "toDate" in (value as Record<string, unknown>)) {
    try {
      const date = (value as { toDate: () => Date }).toDate();
      return date.toISOString();
    } catch {
      return null;
    }
  }
  return null;
}

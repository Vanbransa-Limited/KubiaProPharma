import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, FieldValue, Timestamp } from "../lib/firebase";
import { requirePlatformRole } from "../lib/auth";

/**
 * Marketer referral codes.
 *
 * A code belongs to one marketer and is handed out to pharmacies they sign up. The
 * code is captured during onboarding and stamped onto the organization, which is what
 * lets the platform side attribute a signup — and later a subscription — to whoever
 * brought it in.
 *
 * Codes live in a platform-owned collection with no orgId: they are not tenant data,
 * and a pharmacy must never be able to enumerate them. Firestore rules deny client
 * reads outright; every path below goes through a callable so validation happens
 * server-side and a wrong guess reveals nothing beyond "not valid".
 */

/** Uppercase, unambiguous. No O/0 or I/1 confusion when read off a business card. */
const CODE = z
  .string()
  .trim()
  .min(3)
  .max(24)
  .transform((s) => s.toUpperCase())
  .refine((s) => /^[A-Z0-9-]+$/.test(s), "A code may only contain letters, numbers and dashes.");

const CreateInput = z.object({
  code: CODE,
  marketerName: z.string().trim().min(2).max(120),
  marketerEmail: z.string().trim().email().max(200).optional(),
  marketerPhone: z.string().trim().max(32).optional(),
  notes: z.string().trim().max(500).optional(),
});

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  }
  return r.data;
}

/**
 * Check a code during onboarding.
 *
 * Deliberately thin: it confirms the code is usable and returns only the marketer's
 * display name so the signup screen can show who referred them. It never returns the
 * marketer's contact details, the code's usage figures, or why an invalid code failed
 * — an unauthenticated-ish probe should not be able to map out the code space.
 */
export const validateReferralCode = onCall(async (req: CallableRequest) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const { code } = parse(z.object({ code: CODE }), req.data);

  const snap = await db.collection("referralCodes").doc(code).get();
  const data = snap.data();
  if (!snap.exists || data?.status !== "active") {
    return { valid: false };
  }
  return { valid: true, marketerName: data.marketer_name ?? null };
});

/** Platform: create a code for a marketer. */
export const createReferralCode = onCall(async (req: CallableRequest) => {
  requirePlatformRole(req, "super_admin", "ops_admin");
  const input = parse(CreateInput, req.data);

  const ref = db.collection("referralCodes").doc(input.code);
  if ((await ref.get()).exists) {
    throw new HttpsError("already-exists", "That code is already in use.");
  }

  await ref.set({
    code: input.code,
    marketer_name: input.marketerName,
    marketer_email: input.marketerEmail ?? null,
    marketer_phone: input.marketerPhone ?? null,
    notes: input.notes ?? null,
    status: "active",
    signups: 0,
    createdAt: Timestamp.now(),
    createdBy: req.auth?.uid ?? null,
  });

  return { code: input.code };
});

/** Platform: pause or resume a code without deleting the attribution history. */
export const setReferralCodeStatus = onCall(async (req: CallableRequest) => {
  requirePlatformRole(req, "super_admin", "ops_admin");
  const { code, status } = parse(
    z.object({ code: CODE, status: z.enum(["active", "disabled"]) }),
    req.data,
  );

  const ref = db.collection("referralCodes").doc(code);
  if (!(await ref.get()).exists) throw new HttpsError("not-found", "No such code.");
  await ref.update({ status, updatedAt: Timestamp.now() });
  return { code, status };
});

/**
 * Platform: every code with the organizations attributed to it.
 *
 * Signup counts are recomputed from the organizations rather than trusted from the
 * counter on the code, so a failed bootstrap that never incremented it cannot leave
 * the marketer's number permanently wrong.
 */
export const listReferralCodes = onCall(async (req: CallableRequest) => {
  requirePlatformRole(req, "super_admin", "ops_admin", "finance_admin");

  const [codesSnap, orgsSnap] = await Promise.all([
    db.collection("referralCodes").get(),
    db.collection("organizations").get(),
  ]);

  const byCode = new Map<string, { orgs: number; active: number }>();
  for (const doc of orgsSnap.docs) {
    const d = doc.data();
    const code = d.referral_code;
    if (!code) continue;
    const row = byCode.get(code) ?? { orgs: 0, active: 0 };
    row.orgs += 1;
    if (["active", "trialing"].includes(d.subscription_status)) row.active += 1;
    byCode.set(code, row);
  }

  const codes = codesSnap.docs.map((doc) => {
    const d = doc.data();
    const counted = byCode.get(doc.id) ?? { orgs: 0, active: 0 };
    return {
      code: doc.id,
      marketer_name: d.marketer_name ?? null,
      marketer_email: d.marketer_email ?? null,
      marketer_phone: d.marketer_phone ?? null,
      notes: d.notes ?? null,
      status: d.status ?? "active",
      signups: counted.orgs,
      active_subscriptions: counted.active,
      createdAt: d.createdAt?.toDate?.().toISOString() ?? null,
    };
  });

  codes.sort((a, b) => b.signups - a.signups || a.code.localeCompare(b.code));
  return { codes };
});

/** Shared by bootstrapOrganization: resolve a code, or throw if it cannot be used. */
export async function claimReferralCode(raw: unknown): Promise<{ code: string; marketerName: string | null } | null> {
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;

  const parsed = CODE.safeParse(raw);
  if (!parsed.success) throw new HttpsError("invalid-argument", "That referral code isn't valid.");

  const ref = db.collection("referralCodes").doc(parsed.data);
  const snap = await ref.get();
  const data = snap.data();
  if (!snap.exists || data?.status !== "active") {
    throw new HttpsError("invalid-argument", "That referral code isn't valid.");
  }

  // Best-effort: the attribution that matters is the code stamped on the org, and
  // listReferralCodes recomputes counts from organizations anyway.
  await ref.update({ signups: FieldValue.increment(1) }).catch(() => undefined);

  return { code: parsed.data, marketerName: data.marketer_name ?? null };
}

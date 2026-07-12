import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, adminAuth, FieldValue } from "../lib/firebase";
import { requirePlatformRole } from "../lib/auth";

// Kept in sync with PlatformRole in lib/auth.ts.
const PLATFORM_ROLES = [
  "super_admin",
  "support_admin",
  "support_agent",
  "finance_admin",
  "hr_admin",
  "ops_admin",
  "compliance_admin",
] as const;

const AssignInput = z.object({
  email: z.string().email(),
  platformRole: z.enum(PLATFORM_ROLES),
});

/**
 * Grant (or change) a platform-staff role on an existing account. The target
 * must already have a Firebase Auth user — platform access is assigned to a
 * signed-up person, never provisioned blind. Only super admins may call this.
 */
export const setPlatformRole = onCall(async (req: CallableRequest) => {
  const actor = requirePlatformRole(req, "super_admin");
  const { email, platformRole } = parseAssign(req.data);

  const target = await adminAuth.getUserByEmail(email).catch(() => null);
  if (!target) {
    throw new HttpsError(
      "not-found",
      "No account with that email exists yet. Ask them to sign up first, then assign a role.",
    );
  }

  // Lockout guard: a super admin cannot demote themselves.
  if (target.uid === actor.uid && platformRole !== "super_admin") {
    throw new HttpsError("failed-precondition", "You cannot change your own super admin role.");
  }

  // Platform staff live under the shared `platform` org with an admin tenant
  // role, plus the specific platformRole the console guards on.
  const claims = { ...(target.customClaims ?? {}), orgId: "platform", role: "admin", platformRole };
  await adminAuth.setCustomUserClaims(target.uid, claims);

  await db.collection("users").doc(target.uid).set(
    {
      orgId: "platform",
      role: "admin",
      platformRole,
      email: target.email ?? null,
      full_name: target.displayName ?? null,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  // Force the target's ID token to refresh so the new claims take effect.
  await adminAuth.revokeRefreshTokens(target.uid);
  return { uid: target.uid, email: target.email ?? null, platformRole };
});

const RevokeInput = z.object({ uid: z.string().min(1) });

/**
 * Remove all platform access from a staff account. De-provisions custom claims
 * entirely (the person becomes an unlinked account again). Guards against
 * self-revocation and removing the last super admin.
 */
export const revokePlatformRole = onCall(async (req: CallableRequest) => {
  const actor = requirePlatformRole(req, "super_admin");
  const { uid } = parseRevoke(req.data);

  if (uid === actor.uid) {
    throw new HttpsError("failed-precondition", "You cannot revoke your own platform access.");
  }

  const target = await adminAuth.getUser(uid).catch(() => null);
  if (!target) throw new HttpsError("not-found", "Target user does not exist.");

  const currentRole = (target.customClaims as { platformRole?: string } | undefined)?.platformRole;
  if (!currentRole) throw new HttpsError("failed-precondition", "User is not a platform staff member.");

  if (currentRole === "super_admin") {
    const superAdmins = await db.collection("users").where("platformRole", "==", "super_admin").get();
    const remaining = superAdmins.docs.filter((d) => d.id !== uid).length;
    if (remaining === 0) {
      throw new HttpsError("failed-precondition", "Cannot revoke the last remaining super admin.");
    }
  }

  await adminAuth.setCustomUserClaims(uid, {});
  await db.collection("users").doc(uid).set(
    {
      platformRole: FieldValue.delete(),
      orgId: FieldValue.delete(),
      role: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  await adminAuth.revokeRefreshTokens(uid);
  return { uid, revoked: true };
});

function parseAssign(data: unknown) {
  const r = AssignInput.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

function parseRevoke(data: unknown) {
  const r = RevokeInput.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

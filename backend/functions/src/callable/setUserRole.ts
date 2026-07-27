import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, adminAuth, FieldValue } from "../lib/firebase";
import { requireActor, requireRole } from "../lib/auth";
import { requireOrgOwner } from "../lib/orgs";

const Input = z.object({
  targetUid: z.string().min(1),
  role: z.enum(["admin", "manager", "pharmacist", "cashier"]),
});

/**
 * Change an existing member's role. Restricted to the pharmacy OWNER (the
 * founding admin) — regular admins can invite new users but not re-role people —
 * and nobody may change their own role. Sets custom claims + mirrors records.
 */
export const setUserRole = onCall(async (req: CallableRequest) => {
  const actor = requireActor(req);
  requireRole(actor, "admin");
  const { targetUid, role } = parse(req.data);

  if (targetUid === actor.uid) {
    throw new HttpsError("failed-precondition", "You cannot change your own role.");
  }
  await requireOrgOwner(actor.orgId, actor.uid);

  // A target already claimed by a different org may not be reassigned here.
  const target = await adminAuth.getUser(targetUid).catch(() => null);
  if (!target) throw new HttpsError("not-found", "Target user does not exist.");
  const existingOrg = (target.customClaims as { orgId?: string } | undefined)?.orgId;
  if (existingOrg && existingOrg !== actor.orgId) {
    throw new HttpsError("permission-denied", "User belongs to another organization.");
  }

  await adminAuth.setCustomUserClaims(targetUid, { orgId: actor.orgId, role });
  await db.collection("users").doc(targetUid).set(
    {
      orgId: actor.orgId,
      role,
      email: target.email ?? null,
      full_name: target.displayName ?? null,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  await db.collection("organizations").doc(actor.orgId).collection("memberships").doc(targetUid).set(
    {
      orgId: actor.orgId,
      uid: targetUid,
      role,
      role_key: role,
      permissions: [],
      status: "active",
      email: target.email ?? null,
      full_name: target.displayName ?? null,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  // Force the target's ID token to refresh so the new claims take effect.
  await adminAuth.revokeRefreshTokens(targetUid);
  return { targetUid, orgId: actor.orgId, role };
});

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

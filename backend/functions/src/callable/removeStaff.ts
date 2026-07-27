import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, adminAuth, FieldValue } from "../lib/firebase";
import { requireActor, requireRole } from "../lib/auth";
import { requireOrgOwner } from "../lib/orgs";

const Input = z.object({ targetUid: z.string().min(1) });

/**
 * Remove a staff member from the org: revokes access (clears custom claims) and
 * marks their records inactive. Owner-only, and you can't remove yourself or the
 * last remaining admin.
 */
export const removeStaff = onCall(async (req: CallableRequest) => {
  const actor = requireActor(req);
  requireRole(actor, "admin");
  const { targetUid } = parse(req.data);

  if (targetUid === actor.uid) {
    throw new HttpsError("failed-precondition", "You cannot remove your own access.");
  }
  await requireOrgOwner(actor.orgId, actor.uid);

  const target = await adminAuth.getUser(targetUid).catch(() => null);
  if (!target) throw new HttpsError("not-found", "That user does not exist.");
  const claims = (target.customClaims as { orgId?: string; role?: string } | undefined) ?? {};
  if (claims.orgId !== actor.orgId) {
    throw new HttpsError("permission-denied", "That user is not in your organization.");
  }

  if (claims.role === "admin") {
    const admins = await db
      .collection("users")
      .where("orgId", "==", actor.orgId)
      .where("role", "==", "admin")
      .get();
    const remaining = admins.docs.filter((d) => d.id !== targetUid && d.data().status !== "removed").length;
    if (remaining === 0) {
      throw new HttpsError("failed-precondition", "Cannot remove the last admin.");
    }
  }

  await adminAuth.setCustomUserClaims(targetUid, {});
  const now = FieldValue.serverTimestamp();
  await db.collection("users").doc(targetUid).set({ status: "removed", role: FieldValue.delete(), updatedAt: now }, { merge: true });
  await db.collection("organizations").doc(actor.orgId).collection("memberships").doc(targetUid)
    .set({ status: "removed", updatedAt: now }, { merge: true });
  await adminAuth.revokeRefreshTokens(targetUid);

  return { uid: targetUid, removed: true };
});

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

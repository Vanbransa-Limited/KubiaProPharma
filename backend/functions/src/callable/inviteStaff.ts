import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, adminAuth, FieldValue } from "../lib/firebase";
import { requireActor, requireRole } from "../lib/auth";
import { requireOrgOwner } from "../lib/orgs";
import { sendEmail } from "../lib/email";
import { escapeHtml } from "../lib/format";
import { APP_BASE_URL } from "../lib/config";
import { RESEND_API_KEY } from "../lib/secrets";

const Input = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "manager", "pharmacist", "cashier"]),
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(20).optional(),
  /** Profile photo uploaded to Storage by the client (download URL). */
  photoUrl: z.string().url().max(1000).optional(),
});

/**
 * Admin invites a staff member into their org and assigns a role (which IS the
 * person's access). Creates the account if new, or adopts an unlinked account;
 * refuses accounts that belong to another org. Emails a set-password link.
 * Enforces the subscription seat limit for genuinely new members.
 */
export const inviteStaff = onCall(
  { secrets: [RESEND_API_KEY] },
  async (req: CallableRequest) => {
    const actor = requireActor(req);
    requireRole(actor, "admin");
    const { email, role, fullName, phone, photoUrl } = parse(req.data);

    const existing = await adminAuth.getUserByEmail(email).catch(() => null);
    const existingOrg = (existing?.customClaims as { orgId?: string } | undefined)?.orgId;
    if (existing && existingOrg && existingOrg !== actor.orgId) {
      throw new HttpsError("already-exists", "That email already belongs to another organization.");
    }

    const isNewMember = !(existing && existingOrg === actor.orgId);
    if (isNewMember) {
      await enforceSeatLimit(actor.orgId);
    } else {
      // Re-inviting an EXISTING member with a different role is a role change —
      // only the owner may do that, and never to your own account.
      const currentRole = (existing?.customClaims as { role?: string } | undefined)?.role;
      if (role !== currentRole) {
        if (existing?.uid === actor.uid) {
          throw new HttpsError("failed-precondition", "You cannot change your own role.");
        }
        await requireOrgOwner(actor.orgId, actor.uid);
      }
    }

    // Create the account if it doesn't exist yet (no password — set via the link).
    const user = existing ?? (await adminAuth.createUser({ email, displayName: fullName }));
    const displayName = fullName || user.displayName || null;

    await adminAuth.setCustomUserClaims(user.uid, { orgId: actor.orgId, role });

    const now = FieldValue.serverTimestamp();
    await db.collection("users").doc(user.uid).set(
      {
        orgId: actor.orgId, role, email, full_name: displayName, status: "active",
        phone: phone ?? null, photo_url: photoUrl ?? null, updatedAt: now,
      },
      { merge: true },
    );
    await db.collection("organizations").doc(actor.orgId).collection("memberships").doc(user.uid).set(
      {
        orgId: actor.orgId, uid: user.uid, role, role_key: role, permissions: [], status: "active",
        email, full_name: displayName, phone: phone ?? null, photo_url: photoUrl ?? null,
        invitedBy: actor.uid, updatedAt: now,
      },
      { merge: true },
    );

    // Force the target's token to refresh so the new claims take effect.
    await adminAuth.revokeRefreshTokens(user.uid);

    // Set-password link (works for brand-new accounts too).
    let inviteLink: string | null = null;
    try {
      inviteLink = await adminAuth.generatePasswordResetLink(email);
    } catch {
      inviteLink = null;
    }

    let emailDelivered = false;
    if (inviteLink) {
      const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
<h2 style="color:#ea580c;">You've been added to KubiaProPharma</h2>
<p>${escapeHtml(actor.name)} invited you to join their pharmacy as <strong>${escapeHtml(role)}</strong>.</p>
<p>Set your password to get started:</p>
<p style="margin:24px 0;"><a href="${inviteLink}" style="display:inline-block;background:#ea580c;color:#fff;padding:12px 32px;text-decoration:none;border-radius:8px;font-weight:bold;">Set my password</a></p>
<p style="color:#6b7280;font-size:13px;">Then sign in at ${escapeHtml(APP_BASE_URL.value())}.</p>
</div>`;
      const res = await sendEmail({ to: email, subject: "Your KubiaProPharma invitation", html });
      emailDelivered = res.delivered;
    }

    return {
      uid: user.uid,
      email,
      role,
      isNewMember,
      emailDelivered,
      // Returned so the admin can share the link manually when email isn't wired
      // (e.g. local dev with no email provider). Null once email delivers.
      inviteLink: emailDelivered ? null : inviteLink,
    };
  },
);

async function enforceSeatLimit(orgId: string): Promise<void> {
  const [membersSnap, subSnap] = await Promise.all([
    db.collection("users").where("orgId", "==", orgId).get(),
    db.collection("subscriptions").where("orgId", "==", orgId).where("status", "in", ["active", "trialing"]).get(),
  ]);
  const maxUsers = subSnap.docs
    .map((d) => Number(d.data().max_users))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => b - a)[0];
  if (maxUsers && membersSnap.size >= maxUsers) {
    throw new HttpsError(
      "failed-precondition",
      `Your plan includes ${maxUsers} users and they're all in use. Upgrade to add more staff.`,
    );
  }
}

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

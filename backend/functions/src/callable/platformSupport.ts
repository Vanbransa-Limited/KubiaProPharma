import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, FieldValue } from "../lib/firebase";
import { requirePlatformRole } from "../lib/auth";

const Input = z.object({
  orgId: z.string().min(1),
  note: z.string().min(1).max(1000),
});

/**
 * Record that platform staff reached out to a tenant. Denormalizes the latest
 * contact onto the organization doc so the operations table and support console
 * can show follow-up state without a separate read. Tenant-safe: it writes only
 * platform-side follow-up metadata, never pharmacy data.
 */
export const logOrgSupportContact = onCall(async (req: CallableRequest) => {
  const actor = requirePlatformRole(req, "super_admin", "support_admin", "support_agent", "ops_admin");
  const { orgId, note } = parse(req.data);

  const orgRef = db.collection("organizations").doc(orgId);
  const snap = await orgRef.get();
  if (!snap.exists) throw new HttpsError("not-found", "Organization not found.");

  await orgRef.set(
    {
      support_last_contacted_at: FieldValue.serverTimestamp(),
      support_last_note: note,
      support_last_contacted_by: actor.name,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  return { orgId, ok: true };
});

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

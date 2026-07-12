import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, FieldValue } from "../lib/firebase";
import { requirePlatformRole } from "../lib/auth";
import { loadPlatformSettings, PLATFORM_SETTINGS_PATH } from "../lib/platformSettings";

/** Any platform staff member may read the global platform configuration. */
export const getPlatformSettings = onCall(async (req: CallableRequest) => {
  requirePlatformRole(req);
  return { settings: await loadPlatformSettings() };
});

// An empty string clears an optional email; email() enforces shape otherwise.
const OptionalEmail = z.union([z.string().email().max(200), z.literal("")]).optional();

const UpdateInput = z.object({
  support_email: OptionalEmail,
  billing_email: OptionalEmail,
  default_trial_days: z.number().int().min(0).max(90).optional(),
  signups_enabled: z.boolean().optional(),
  announcement: z.string().max(500).optional(),
});

/** Only super admins may change platform-wide configuration. */
export const updatePlatformSettings = onCall(async (req: CallableRequest) => {
  const actor = requirePlatformRole(req, "super_admin");
  const input = parse(req.data);

  const patch: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: actor.uid,
  };
  if (input.support_email !== undefined) patch.support_email = input.support_email || null;
  if (input.billing_email !== undefined) patch.billing_email = input.billing_email || null;
  if (input.default_trial_days !== undefined) patch.default_trial_days = input.default_trial_days;
  if (input.signups_enabled !== undefined) patch.signups_enabled = input.signups_enabled;
  if (input.announcement !== undefined) patch.announcement = input.announcement.trim() || null;

  await db.doc(PLATFORM_SETTINGS_PATH).set(patch, { merge: true });
  return { settings: await loadPlatformSettings() };
});

function parse(data: unknown) {
  const r = UpdateInput.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

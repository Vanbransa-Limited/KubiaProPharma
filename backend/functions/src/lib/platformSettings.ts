import { db } from "./firebase";

// Global (single-doc) platform configuration owned by the operator team.
// Read by any platform role via `getPlatformSettings`; written only by
// super admins via `updatePlatformSettings`; consumed server-side by
// self-serve onboarding (`bootstrapOrganization`).
export const PLATFORM_SETTINGS_PATH = "platformConfig/global";

export interface PlatformSettings {
  support_email: string | null;
  billing_email: string | null;
  default_trial_days: number;
  signups_enabled: boolean;
  announcement: string | null;
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  support_email: null,
  billing_email: null,
  default_trial_days: 7,
  signups_enabled: true,
  announcement: null,
};

/** Load platform settings, falling back to defaults for any missing field. */
export async function loadPlatformSettings(): Promise<PlatformSettings> {
  const snap = await db.doc(PLATFORM_SETTINGS_PATH).get();
  if (!snap.exists) return { ...DEFAULT_PLATFORM_SETTINGS };
  const data = snap.data() ?? {};
  return {
    support_email: typeof data.support_email === "string" ? data.support_email : DEFAULT_PLATFORM_SETTINGS.support_email,
    billing_email: typeof data.billing_email === "string" ? data.billing_email : DEFAULT_PLATFORM_SETTINGS.billing_email,
    default_trial_days:
      typeof data.default_trial_days === "number" && Number.isFinite(data.default_trial_days)
        ? data.default_trial_days
        : DEFAULT_PLATFORM_SETTINGS.default_trial_days,
    signups_enabled:
      typeof data.signups_enabled === "boolean" ? data.signups_enabled : DEFAULT_PLATFORM_SETTINGS.signups_enabled,
    announcement: typeof data.announcement === "string" ? data.announcement : DEFAULT_PLATFORM_SETTINGS.announcement,
  };
}

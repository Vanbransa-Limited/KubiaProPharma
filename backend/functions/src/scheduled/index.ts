import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions/v2";
import { forEachOrg } from "../lib/orgs";
import { scanLowStock, scanExpiry } from "../core/alertScan";
import { runAutoReorder } from "../core/reorder";
import { notifyOverdue } from "../core/subscriptions";
import { sendDailyReport } from "../core/dailyReport";
import { sendRefills } from "../core/refill";
import { PAYSTACK_SECRET_KEY, RESEND_API_KEY } from "../lib/secrets";

const NAIROBI = "Africa/Nairobi";

// Cloud Scheduler has no africa-south1 location, so these cron jobs cannot live
// in the same region as the callables and Firestore. They are pinned to
// europe-west1 instead. Cross-region reads cost these jobs an extra hop, which
// is irrelevant for daily/hourly batch work — but do NOT copy this region onto
// request-path functions, which belong in africa-south1 with the database.
const SCHEDULE_REGION = "europe-west1";

// Each job runs across every org (the old single-tenant Base44 assumption is gone).

export const scheduledAutoReorder = onSchedule(
  { region: SCHEDULE_REGION, schedule: "0 8 * * *", timeZone: NAIROBI, secrets: [RESEND_API_KEY] },
  async () => { logger.info("autoReorder", { results: await forEachOrg((o) => runAutoReorder(o.id)) }); },
);

export const scheduledExpiryAlerts = onSchedule(
  { region: SCHEDULE_REGION, schedule: "0 8 * * *", timeZone: NAIROBI },
  async () => { logger.info("expiryAlerts", { results: await forEachOrg((o) => scanExpiry(o.id)) }); },
);

export const scheduledLowStockAlerts = onSchedule(
  { region: SCHEDULE_REGION, schedule: "every 60 minutes" },
  async () => { logger.info("lowStockAlerts", { results: await forEachOrg((o) => scanLowStock(o.id)) }); },
);

export const scheduledOverdueSubscriptions = onSchedule(
  { region: SCHEDULE_REGION, schedule: "0 8 * * *", timeZone: NAIROBI, secrets: [PAYSTACK_SECRET_KEY, RESEND_API_KEY] },
  async () => { logger.info("overdueSubs", { results: await forEachOrg((o) => notifyOverdue(o.id)) }); },
);

export const scheduledDailyReport = onSchedule(
  { region: SCHEDULE_REGION, schedule: "0 19 * * *", timeZone: NAIROBI, secrets: [RESEND_API_KEY] },
  async () => { logger.info("dailyReport", { results: await forEachOrg((o) => sendDailyReport(o)) }); },
);

export const scheduledRefillReminders = onSchedule(
  { region: SCHEDULE_REGION, schedule: "0 9 * * *", timeZone: NAIROBI, secrets: [RESEND_API_KEY] },
  async () => { logger.info("refillReminders", { results: await forEachOrg((o) => sendRefills(o.id)) }); },
);

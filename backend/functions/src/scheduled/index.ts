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

// Each job runs across every org (the old single-tenant Base44 assumption is gone).

export const scheduledAutoReorder = onSchedule(
  { schedule: "0 8 * * *", timeZone: NAIROBI, secrets: [RESEND_API_KEY] },
  async () => { logger.info("autoReorder", { results: await forEachOrg((o) => runAutoReorder(o.id)) }); },
);

export const scheduledExpiryAlerts = onSchedule(
  { schedule: "0 8 * * *", timeZone: NAIROBI },
  async () => { logger.info("expiryAlerts", { results: await forEachOrg((o) => scanExpiry(o.id)) }); },
);

export const scheduledLowStockAlerts = onSchedule(
  { schedule: "every 60 minutes" },
  async () => { logger.info("lowStockAlerts", { results: await forEachOrg((o) => scanLowStock(o.id)) }); },
);

export const scheduledOverdueSubscriptions = onSchedule(
  { schedule: "0 8 * * *", timeZone: NAIROBI, secrets: [PAYSTACK_SECRET_KEY, RESEND_API_KEY] },
  async () => { logger.info("overdueSubs", { results: await forEachOrg((o) => notifyOverdue(o.id)) }); },
);

export const scheduledDailyReport = onSchedule(
  { schedule: "0 19 * * *", timeZone: NAIROBI, secrets: [RESEND_API_KEY] },
  async () => { logger.info("dailyReport", { results: await forEachOrg((o) => sendDailyReport(o)) }); },
);

export const scheduledRefillReminders = onSchedule(
  { schedule: "0 9 * * *", timeZone: NAIROBI, secrets: [RESEND_API_KEY] },
  async () => { logger.info("refillReminders", { results: await forEachOrg((o) => sendRefills(o.id)) }); },
);

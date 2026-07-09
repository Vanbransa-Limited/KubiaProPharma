import { setGlobalOptions } from "firebase-functions/v2/options";

// europe-west1 is the closest low-latency region to Kenya with full Firestore +
// Functions support. Adjust if you provision Firestore in a different location.
setGlobalOptions({ region: "europe-west1", maxInstances: 10 });

// ---- Callable functions ----
export { processSale } from "./callable/processSale";
export { processSaleReturn } from "./callable/processSaleReturn";
export { adjustStock } from "./callable/adjustStock";
export { setUserRole } from "./callable/setUserRole";
export { invokeLLM } from "./callable/invokeLLM";
export { shareDocument } from "./callable/shareDocument";
export { createCheckoutSession } from "./callable/createCheckoutSession";
export { createBillingPortalSession } from "./callable/createBillingPortalSession";
export { runAutoReorderNow, runLowStockScanNow } from "./callable/runJobs";

// ---- HTTP (external webhook) ----
export { stripeWebhook } from "./http/stripeWebhook";

// ---- Scheduled ----
export {
  scheduledAutoReorder,
  scheduledExpiryAlerts,
  scheduledLowStockAlerts,
  scheduledOverdueSubscriptions,
  scheduledDailyReport,
  scheduledRefillReminders,
} from "./scheduled";

// ---- Firestore triggers ----
export { onPurchaseOrderSent } from "./triggers/onPurchaseOrderSent";

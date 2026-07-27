import { setGlobalOptions } from "firebase-functions/v2/options";

// europe-west1 is the closest low-latency region to Kenya with full Firestore +
// Functions support. Adjust if you provision Firestore in a different location.
setGlobalOptions({ region: "europe-west1", maxInstances: 10 });

// ---- Callable functions ----
export { processSale } from "./callable/processSale";
export { processSaleReturn } from "./callable/processSaleReturn";
export { adjustStock } from "./callable/adjustStock";
export { setUserRole } from "./callable/setUserRole";
export { inviteStaff } from "./callable/inviteStaff";
export { removeStaff } from "./callable/removeStaff";
export { bootstrapOrganization } from "./callable/bootstrapOrganization";
export { getPlatformOverview, listPlatformOrganizations, listPlatformStaff } from "./callable/platformConsole";
export { setPlatformRole, revokePlatformRole } from "./callable/platformStaff";
export { getPlatformSettings, updatePlatformSettings } from "./callable/platformSettings";
export { logOrgSupportContact } from "./callable/platformSupport";
export { invokeLLM } from "./callable/invokeLLM";
export { shareDocument } from "./callable/shareDocument";
export { initializeSubscriptionPayment, verifyPayment } from "./callable/subscriptionPayments";
export { initiatePosPayment } from "./callable/posPayments";
export { logControlledDrug } from "./callable/logControlledDrug";
export { runAutoReorderNow, runLowStockScanNow } from "./callable/runJobs";

// ---- HTTP (external webhook) ----
export { paystackWebhook } from "./http/paystackWebhook";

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
export {
  ledgerOnSale,
  ledgerOnReturn,
  ledgerOnExpense,
  ledgerOnSupplierPayment,
} from "./triggers/financeLedger";

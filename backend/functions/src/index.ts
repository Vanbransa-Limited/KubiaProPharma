import { setGlobalOptions } from "firebase-functions/v2/options";

// africa-south1 (Johannesburg) is the closest region to East Africa: ~52ms from
// Nairobi, versus ~134ms to europe-west1 and ~215ms+ to the US. Firestore lives
// in the same region, so callables do not pay a cross-continent hop per query.
// Keep this in sync with the Firestore database location and with the frontend's
// VITE_FIREBASE_FUNCTIONS_REGION.
setGlobalOptions({ region: "africa-south1", maxInstances: 10 });

// ---- Callable functions ----
export { processSale } from "./callable/processSale";
export { processSaleReturn } from "./callable/processSaleReturn";
export { adjustStock } from "./callable/adjustStock";
export { setUserRole } from "./callable/setUserRole";
export { inviteStaff } from "./callable/inviteStaff";
export { removeStaff } from "./callable/removeStaff";
export { bootstrapOrganization } from "./callable/bootstrapOrganization";
export { validateReferralCode, createReferralCode, setReferralCodeStatus, listReferralCodes } from "./callable/referrals";
export { getPlatformOverview, listPlatformOrganizations, listPlatformStaff } from "./callable/platformConsole";
export { setPlatformRole, revokePlatformRole } from "./callable/platformStaff";
export { getPlatformSettings, updatePlatformSettings } from "./callable/platformSettings";
export { logOrgSupportContact } from "./callable/platformSupport";
export { invokeLLM } from "./callable/invokeLLM";
export { shareDocument } from "./callable/shareDocument";
export { initializeSubscriptionPayment, verifyPayment } from "./callable/subscriptionPayments";
export { initiatePosPayment, verifyPosPayment } from "./callable/posPayments";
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

import { onCall } from "firebase-functions/v2/https";
import { requireActor, requireRole } from "../lib/auth";
import { runAutoReorder } from "../core/reorder";
import { scanLowStock } from "../core/alertScan";
import { RESEND_API_KEY } from "../lib/secrets";

/** Manual "Run auto-reorder now" from the Dashboard (admin only, own org). */
export const runAutoReorderNow = onCall({ secrets: [RESEND_API_KEY] }, async (req) => {
  const actor = requireActor(req);
  requireRole(actor, "admin");
  return runAutoReorder(actor.orgId);
});

/** Manual "Scan low stock now" from the Alerts page (admin only, own org). */
export const runLowStockScanNow = onCall(async (req) => {
  const actor = requireActor(req);
  requireRole(actor, "admin");
  return scanLowStock(actor.orgId);
});

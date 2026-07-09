import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions/v2";
import { emailSupplierPO } from "../core/supplierEmail";
import { RESEND_API_KEY } from "../lib/secrets";

/**
 * Emails the supplier when a purchase order transitions into "sent" — replaces
 * the Base44 SupplierPOEmail entity-trigger workflow. Fires for both manual
 * (admin changes a PO to sent) and auto-reorder paths.
 */
export const onPurchaseOrderSent = onDocumentUpdated(
  { document: "purchaseOrders/{poId}", secrets: [RESEND_API_KEY] },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!after) return;
    if (before?.status === "sent" || after.status !== "sent") return;

    const result = await emailSupplierPO(after.orgId, after);
    logger.info("supplier PO email", { poId: event.params.poId, ...result });
  },
);

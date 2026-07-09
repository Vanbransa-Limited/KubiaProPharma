import { db, FieldValue } from "../lib/firebase";

type Doc = FirebaseFirestore.DocumentData & { id: string };

/**
 * Auto-reorder for one org. Fixes the old over-ordering bug: products already on
 * an OPEN auto-PO (draft or sent) are skipped, so repeated runs never duplicate
 * line items or re-email the same order. A new draft PO is created for the
 * genuinely-new low-stock products, then flipped to "sent" — which fires the
 * onPurchaseOrderSent trigger to email the supplier (single email path).
 */
export async function runAutoReorder(orgId: string) {
  const [productSnap, supplierSnap, openPoSnap] = await Promise.all([
    db.collection("products").where("orgId", "==", orgId).where("status", "==", "active").get(),
    db.collection("suppliers").where("orgId", "==", orgId).where("status", "==", "active").get(),
    db.collection("purchaseOrders").where("orgId", "==", orgId).where("status", "in", ["draft", "sent"]).get(),
  ]);

  const products: Doc[] = productSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const suppliers: Doc[] = supplierSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (suppliers.length === 0) return { error: "No active suppliers", pos_created: 0 };

  // Products already covered by an open auto-PO.
  const covered = new Set<string>();
  for (const po of openPoSnap.docs) {
    const data = po.data();
    if (typeof data.notes === "string" && data.notes.includes("Auto-generated")) {
      for (const it of data.items || []) covered.add(it.product_id);
    }
  }

  const low = products.filter(
    (p) => (p.current_stock || 0) <= (p.reorder_level || 10) && !covered.has(p.id),
  );
  if (low.length === 0) return { pos_created: 0, message: "Nothing new to reorder" };

  // NOTE: like the original, all items go to suppliers[0]. Per-product supplier
  // routing is a known follow-up (review finding L16).
  const supplier = suppliers[0];
  const items = low.map((p) => ({
    product_id: p.id,
    product_name: p.name,
    quantity: p.reorder_quantity || 50,
    unit_price: p.purchase_price || 0,
    total: (p.reorder_quantity || 50) * (p.purchase_price || 0),
  }));
  const totalAmount = items.reduce((s, i) => s + i.total, 0);
  const poNumber = `PO-AUTO-${new Date().toISOString().slice(0, 10)}-${openPoSnap.size + 1}`;

  const poRef = await db.collection("purchaseOrders").add({
    orgId,
    po_number: poNumber,
    supplier_id: supplier.id,
    supplier_name: supplier.name,
    items,
    subtotal: totalAmount,
    tax_amount: 0,
    total_amount: totalAmount,
    status: "draft",
    notes: `Auto-generated reorder for ${low.length} low-stock products`,
    createdAt: FieldValue.serverTimestamp(),
  });
  // Flip to "sent" → onPurchaseOrderSent emails the supplier.
  await poRef.update({ status: "sent", updatedAt: FieldValue.serverTimestamp() });

  const writer = db.batch();
  for (const p of low) {
    writer.set(db.collection("alerts").doc(), {
      orgId,
      type: "order_update",
      title: `Auto-reorder: ${p.name}`,
      message: `Stock at ${p.current_stock || 0} (reorder level ${p.reorder_level || 10}). PO ${poNumber} created and queued to ${supplier.name}.`,
      severity: "info",
      reference_id: p.id,
      reference_type: "product",
      is_read: false,
      is_resolved: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  await writer.commit();

  return { pos_created: 1, po_number: poNumber, po_value: totalAmount, low_stock_count: low.length, supplier: supplier.name };
}

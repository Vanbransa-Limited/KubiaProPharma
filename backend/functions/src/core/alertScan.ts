import { db, FieldValue } from "../lib/firebase";

type Doc = FirebaseFirestore.DocumentData & { id: string };

async function orgDocs(collection: string, orgId: string, extra?: (q: FirebaseFirestore.Query) => FirebaseFirestore.Query): Promise<Doc[]> {
  let q: FirebaseFirestore.Query = db.collection(collection).where("orgId", "==", orgId);
  if (extra) q = extra(q);
  const snap = await q.get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function unresolvedAlertRefs(orgId: string, types: string[]): Promise<Set<string>> {
  const snap = await db
    .collection("alerts")
    .where("orgId", "==", orgId)
    .where("is_resolved", "==", false)
    .where("type", "in", types)
    .get();
  return new Set(snap.docs.map((d) => d.data().reference_id));
}

/** Low-stock / out-of-stock alerts for one org. Dedupes against unresolved alerts. */
export async function scanLowStock(orgId: string) {
  const products = await orgDocs("products", orgId, (q) => q.where("status", "==", "active"));
  const low = products.filter((p) => (p.current_stock || 0) <= (p.reorder_level || 10));
  const alerted = await unresolvedAlertRefs(orgId, ["low_stock", "out_of_stock"]);

  const writer = db.batch();
  let out = 0;
  let lowCount = 0;
  for (const p of low) {
    if (alerted.has(p.id)) continue;
    const stock = p.current_stock || 0;
    const threshold = p.reorder_level || 10;
    const isOut = stock === 0;
    writer.set(db.collection("alerts").doc(), {
      orgId,
      type: isOut ? "out_of_stock" : "low_stock",
      title: `${isOut ? "Out of Stock" : "Low Stock"}: ${p.name}`,
      message: isOut
        ? `${p.name} (${p.sku || "no SKU"}) is out of stock. Reorder quantity: ${p.reorder_quantity || 50} units.`
        : `${p.name} (${p.sku || "no SKU"}) is at ${stock} units, below threshold ${threshold}. Reorder quantity: ${p.reorder_quantity || 50}.`,
      severity: isOut ? "critical" : "warning",
      reference_id: p.id,
      reference_type: "product",
      is_read: false,
      is_resolved: false,
      createdAt: FieldValue.serverTimestamp(),
    });
    if (isOut) out++;
    else lowCount++;
  }
  const created = out + lowCount;
  if (created) await writer.commit();
  return { products_scanned: products.length, low_stock_found: low.length, alerts_created: created, out_of_stock: out, low_stock: lowCount };
}

/** Expiry alerts (expired or within 30 days) for one org. Dedupes against unresolved. */
export async function scanExpiry(orgId: string) {
  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const batches = await orgDocs("batches", orgId, (q) => q.where("expiry_date", "<=", in30).orderBy("expiry_date", "asc"));
  const alerted = await unresolvedAlertRefs(orgId, ["expiry"]);

  const writer = db.batch();
  let expired = 0;
  let expiring = 0;
  for (const b of batches) {
    if (!b.expiry_date) continue;
    if (b.status === "depleted" || b.status === "quarantined") continue;
    if ((b.quantity_available || 0) <= 0) continue;
    if (alerted.has(b.id)) continue;

    const days = Math.ceil((new Date(b.expiry_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const isExpired = days < 0;
    writer.set(db.collection("alerts").doc(), {
      orgId,
      type: "expiry",
      title: isExpired
        ? `Expired: ${b.product_name}`
        : `Expiring in ${days} day${days === 1 ? "" : "s"}: ${b.product_name}`,
      message: `Batch ${b.batch_no} ${isExpired ? "expired on" : "expires on"} ${b.expiry_date}. ${b.quantity_available} units in stock${b.location ? ` at ${b.location}` : ""}.`,
      severity: isExpired || days <= 7 ? "critical" : "warning",
      reference_id: b.id,
      reference_type: "batch",
      is_read: false,
      is_resolved: false,
      createdAt: FieldValue.serverTimestamp(),
    });
    if (isExpired) expired++;
    else expiring++;
  }
  const created = expired + expiring;
  if (created) await writer.commit();
  return { scanned: batches.length, created, expired, expiring };
}

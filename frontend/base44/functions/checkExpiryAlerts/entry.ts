import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // This is a scheduled maintenance task — use service role
    const batches = await base44.asServiceRole.entities.Batch.list('-created_date', 500);

    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Fetch existing unresolved expiry alerts to avoid duplicates
    const existingAlerts = await base44.asServiceRole.entities.Alert.filter({
      type: "expiry",
      is_resolved: false
    });

    const alertedBatchIds = new Set(existingAlerts.map(a => a.reference_id));

    const toCreate = [];
    let expiredCount = 0;
    let expiringCount = 0;

    for (const batch of batches) {
      if (!batch.expiry_date) continue;
      // Skip batches that are depleted or quarantined
      if (batch.status === "depleted" || batch.status === "quarantined") continue;
      // Skip if quantity available is 0
      if ((batch.quantity_available || 0) <= 0) continue;

      const expiry = new Date(batch.expiry_date);
      const daysUntilExpiry = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));

      // Only alert if expired or expiring within 30 days
      if (daysUntilExpiry > 30) continue;

      // Skip if we already have an unresolved alert for this batch
      if (alertedBatchIds.has(batch.id)) continue;

      const isExpired = daysUntilExpiry < 0;
      const severity = isExpired ? "critical" : (daysUntilExpiry <= 7 ? "critical" : "warning");
      const title = isExpired
        ? `Expired: ${batch.product_name}`
        : `Expiring in ${daysUntilExpiry} day${daysUntilExpiry === 1 ? "" : "s"}: ${batch.product_name}`;
      const message = `Batch ${batch.batch_no} ${isExpired ? "expired on" : "expires on"} ${batch.expiry_date}. ${batch.quantity_available} units in stock${batch.location ? ` at ${batch.location}` : ""}.`;

      toCreate.push({
        type: "expiry",
        title,
        message,
        severity,
        reference_id: batch.id,
        reference_type: "batch",
        is_read: false,
        is_resolved: false
      });

      if (isExpired) expiredCount++;
      else expiringCount++;
    }

    let created = [];
    if (toCreate.length > 0) {
      created = await base44.asServiceRole.entities.Alert.bulkCreate(toCreate);
    }

    return Response.json({
      scanned: batches.length,
      created: created.length || toCreate.length,
      expired: expiredCount,
      expiring: expiringCount,
      skipped_existing: alertedBatchIds.size
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
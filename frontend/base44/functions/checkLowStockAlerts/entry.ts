import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Allow manual trigger by admins; workflows use service role
    try {
      const user = await base44.auth.me();
      if (user && user.role !== 'admin') {
        return Response.json({ error: 'Admin access required' }, { status: 403 });
      }
    } catch { /* workflow call — no user context */ }

    const products = await base44.asServiceRole.entities.Product.filter({ status: 'active' });

    // Find low-stock products (at or below reorder threshold)
    const lowStock = products.filter(p =>
      (p.current_stock || 0) <= (p.reorder_level || 10)
    );

    // Fetch existing unresolved low_stock / out_of_stock alerts to avoid duplicates
    const existingAlerts = await base44.asServiceRole.entities.Alert.filter({
      type: { $in: ["low_stock", "out_of_stock"] },
      is_resolved: false
    });
    const alertedProductIds = new Set(existingAlerts.map(a => a.reference_id));

    const toCreate = [];
    let outOfStockCount = 0;
    let lowStockCount = 0;

    for (const p of lowStock) {
      // Skip if we already have an unresolved alert for this product
      if (alertedProductIds.has(p.id)) continue;

      const stock = p.current_stock || 0;
      const threshold = p.reorder_level || 10;
      const isOutOfStock = stock === 0;

      toCreate.push({
        type: isOutOfStock ? "out_of_stock" : "low_stock",
        title: isOutOfStock
          ? `Out of Stock: ${p.name}`
          : `Low Stock: ${p.name}`,
        message: isOutOfStock
          ? `${p.name} (${p.sku || 'no SKU'}) is completely out of stock. Reorder quantity: ${p.reorder_quantity || 50} units${p.manufacturer ? ` from ${p.manufacturer}` : ''}.`
          : `${p.name} (${p.sku || 'no SKU'}) is at ${stock} units, below the minimum threshold of ${threshold}. Reorder quantity: ${p.reorder_quantity || 50} units.`,
        severity: isOutOfStock ? "critical" : "warning",
        reference_id: p.id,
        reference_type: "product",
        is_read: false,
        is_resolved: false
      });

      if (isOutOfStock) outOfStockCount++;
      else lowStockCount++;
    }

    let created = [];
    if (toCreate.length > 0) {
      created = await base44.asServiceRole.entities.Alert.bulkCreate(toCreate);
    }

    return Response.json({
      success: true,
      products_scanned: products.length,
      low_stock_found: lowStock.length,
      alerts_created: created.length || toCreate.length,
      out_of_stock: outOfStockCount,
      low_stock: lowStockCount,
      skipped_existing: alertedProductIds.size
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
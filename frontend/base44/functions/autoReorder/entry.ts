import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Check if triggered by a user (manual) or workflow (automated)
    let isAuthorized = true;
    try {
      const user = await base44.auth.me();
      if (user && user.role !== 'admin') {
        return Response.json({ error: 'Admin access required' }, { status: 403 });
      }
    } catch { /* workflow call — no user context, proceed with service role */ }

    const products = await base44.asServiceRole.entities.Product.filter({ status: 'active' });
    const suppliers = await base44.asServiceRole.entities.Supplier.filter({ status: 'active' });

    if (suppliers.length === 0) {
      return Response.json({ error: 'No active suppliers configured' }, { status: 400 });
    }

    // Find low-stock products
    const lowStock = products.filter(p =>
      (p.current_stock || 0) <= (p.reorder_level || 10)
    );

    if (lowStock.length === 0) {
      return Response.json({ success: true, message: 'No products below reorder level', pos_created: 0 });
    }

    // Check for existing draft auto-POs to avoid duplicates
    const existingPOs = await base44.asServiceRole.entities.PurchaseOrder.filter({ status: 'draft' });
    const existingAutoPO = existingPOs.find(po => po.notes && po.notes.includes('Auto-generated'));

    const defaultSupplier = suppliers[0];
    const poNumber = `PO-AUTO-${Date.now()}`;
    const items = lowStock.map(p => ({
      product_id: p.id,
      product_name: p.name,
      quantity: p.reorder_quantity || 50,
      unit_price: p.purchase_price || 0,
      total: (p.reorder_quantity || 50) * (p.purchase_price || 0),
    }));
    const totalAmount = items.reduce((s, i) => s + i.total, 0);

    let poId = existingAutoPO?.id;
    if (existingAutoPO) {
      // Update existing auto PO
      await base44.asServiceRole.entities.PurchaseOrder.update(existingAutoPO.id, {
        items: [...(existingAutoPO.items || []), ...items],
        subtotal: (existingAutoPO.subtotal || 0) + totalAmount,
        total_amount: (existingAutoPO.total_amount || 0) + totalAmount,
        notes: `Auto-generated reorder for ${lowStock.length} low-stock products (updated)`,
      });
    } else {
      const po = await base44.asServiceRole.entities.PurchaseOrder.create({
        po_number: poNumber,
        supplier_id: defaultSupplier.id,
        supplier_name: defaultSupplier.name,
        items,
        subtotal: totalAmount,
        total_amount: totalAmount,
        status: 'draft',
        notes: `Auto-generated reorder for ${lowStock.length} low-stock products`,
      });
      poId = po.id;
    }

    // Send email to the supplier via the sendSupplierPOEmail function
    let emailSent = false;
    let emailError = null;
    try {
      const emailResp = await base44.asServiceRole.functions.invoke('sendSupplierPOEmail', {
        po_id: poId,
        po_number: poNumber,
        supplier_id: defaultSupplier.id,
        supplier_name: defaultSupplier.name,
        items,
        total_amount: totalAmount,
        notes: `Auto-generated reorder for ${lowStock.length} low-stock products`,
      });
      emailSent = emailResp?.success === true;
      if (!emailSent) emailError = emailResp?.error || 'Unknown email error';
    } catch (e) {
      emailError = e.message;
    }

    // Update PO status to "sent" if the email was delivered
    if (emailSent && poId) {
      await base44.asServiceRole.entities.PurchaseOrder.update(poId, { status: 'sent' });
    }

    // Create alerts — notify that reorder was triggered and email status
    const alerts = lowStock.map(p => ({
      type: 'order_update',
      title: `Auto-reorder: ${p.name}`,
      message: `Stock at ${p.current_stock || 0} (safety level: ${p.reorder_level || 10}). PO ${poNumber} created${emailSent ? ' & emailed to ' + defaultSupplier.name : ' (email pending)'}.`,
      severity: emailSent ? 'info' : 'warning',
      reference_id: p.id,
      reference_type: 'product',
      is_read: false,
      is_resolved: false,
    }));
    await base44.asServiceRole.entities.Alert.bulkCreate(alerts);

    return Response.json({
      success: true,
      products_checked: products.length,
      low_stock_count: lowStock.length,
      po_number: poNumber,
      po_value: totalAmount,
      supplier_emailed: emailSent,
      supplier_email: defaultSupplier.name,
      email_error: emailError,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
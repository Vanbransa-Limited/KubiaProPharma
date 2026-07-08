import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const recipientEmail = user.email;

    // Fetch today's data
    const [sales, products, batches, alerts, shifts, auditLogs] = await Promise.all([
      base44.asServiceRole.entities.Sale.list('-created_date', 500),
      base44.asServiceRole.entities.Product.list('-created_date', 500),
      base44.asServiceRole.entities.Batch.list('-created_date', 500),
      base44.asServiceRole.entities.Alert.filter({ is_resolved: false }, '-created_date', 100),
      base44.asServiceRole.entities.Shift.list('-created_date', 100),
      base44.asServiceRole.entities.AuditLog.filter({}, '-created_date', 500),
    ]);

    // --- Sales summary ---
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todaySales = sales.filter(s => new Date(s.created_date) >= todayStart);
    const totalRevenue = todaySales.reduce((sum, s) => sum + (s.grand_total || 0), 0);
    const transactionCount = todaySales.length;
    const itemsSold = todaySales.reduce((sum, s) => sum + (s.items?.length || 0), 0);

    // --- Payment method breakdown ---
    const paymentBreakdown = {};
    todaySales.forEach(s => {
      const method = s.payment_method || 'cash';
      paymentBreakdown[method] = (paymentBreakdown[method] || 0) + (s.grand_total || 0);
    });

    // --- Shift totals ---
    const todayShifts = shifts.filter(s => {
      const shiftDate = new Date(s.start_time || s.created_date);
      return shiftDate >= todayStart;
    });
    const openShifts = todayShifts.filter(s => s.status === 'open');
    const closedShifts = todayShifts.filter(s => s.status === 'closed');
    const shiftCashTotal = todayShifts.reduce((sum, s) => sum + (s.cash_sales || 0), 0);
    const shiftCardTotal = todayShifts.reduce((sum, s) => sum + (s.card_sales || 0), 0);
    const shiftMpesaTotal = todayShifts.reduce((sum, s) => sum + (s.mpesa_sales || 0), 0);
    const shiftSalesTotal = todayShifts.reduce((sum, s) => sum + (s.total_sales || 0), 0);
    const shiftTxnCount = todayShifts.reduce((sum, s) => sum + (s.transaction_count || 0), 0);
    let totalVariance = 0;
    closedShifts.forEach(s => { totalVariance += (s.variance || 0); });

    // --- Inventory changes today ---
    const todayBatches = batches.filter(b => new Date(b.created_date) >= todayStart);
    const batchesReceived = todayBatches.filter(b => (b.quantity_received || 0) > 0);
    const totalUnitsReceived = batchesReceived.reduce((sum, b) => sum + (b.quantity_received || 0), 0);
    const totalPurchaseValue = batchesReceived.reduce((sum, b) => sum + ((b.purchase_price || 0) * (b.quantity_received || 0)), 0);

    const todayAuditLogs = auditLogs.filter(a => new Date(a.created_date) >= todayStart);
    const stockAdjustments = todayAuditLogs.filter(a =>
      a.entity_type === 'Batch' || a.entity_type === 'Product' || a.action?.toLowerCase().includes('adjust')
    );
    const adjustmentsCount = stockAdjustments.length;

    // --- Low stock ---
    const lowStockProducts = products.filter(p =>
      p.status === 'active' && (p.current_stock || 0) <= (p.reorder_level || 10)
    ).sort((a, b) => (a.current_stock || 0) - (b.current_stock || 0));

    // --- Expiring batches (next 30 days) ---
    const now = new Date();
    const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const expiringBatches = batches.filter(b => {
      if (!b.expiry_date) return false;
      const exp = new Date(b.expiry_date);
      return exp <= thirtyDays && (b.quantity_available || 0) > 0;
    }).sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));

    const expiredBatches = expiringBatches.filter(b => new Date(b.expiry_date) < now);

    // --- Active alerts ---
    const activeAlerts = alerts.filter(a => !a.is_resolved);

    // --- Build HTML email ---
    const todayStr = now.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

    const lowStockHtml = lowStockProducts.length === 0
      ? '<p style="color:#16a34a;">✓ All products are above reorder levels.</p>'
      : `<table style="width:100%;border-collapse:collapse;font-size:13px;">
           <thead><tr style="background:#fef3c7;">
             <th style="padding:6px;text-align:left;border:1px solid #e5e7eb;">Product</th>
             <th style="padding:6px;text-align:center;border:1px solid #e5e7eb;">Current Stock</th>
             <th style="padding:6px;text-align:center;border:1px solid #e5e7eb;">Reorder Level</th>
           </tr></thead><tbody>
           ${lowStockProducts.map(p => `<tr>
             <td style="padding:6px;border:1px solid #e5e7eb;">${p.name}</td>
             <td style="padding:6px;text-align:center;border:1px solid #e5e7eb;color:#dc2626;font-weight:bold;">${p.current_stock || 0}</td>
             <td style="padding:6px;text-align:center;border:1px solid #e5e7eb;">${p.reorder_level || 10}</td>
           </tr>`).join('')}
         </tbody></table>`;

    const expiringHtml = expiringBatches.length === 0
      ? '<p style="color:#16a34a;">✓ No batches expiring within 30 days.</p>'
      : `<table style="width:100%;border-collapse:collapse;font-size:13px;">
           <thead><tr style="background:#fee2e2;">
             <th style="padding:6px;text-align:left;border:1px solid #e5e7eb;">Product</th>
             <th style="padding:6px;text-align:left;border:1px solid #e5e7eb;">Batch</th>
             <th style="padding:6px;text-align:center;border:1px solid #e5e7eb;">Expiry</th>
             <th style="padding:6px;text-align:center;border:1px solid #e5e7eb;">Qty</th>
           </tr></thead><tbody>
           ${expiringBatches.map(b => `<tr>
             <td style="padding:6px;border:1px solid #e5e7eb;">${b.product_name}</td>
             <td style="padding:6px;border:1px solid #e5e7eb;font-family:monospace;font-size:11px;">${b.batch_no}</td>
             <td style="padding:6px;text-align:center;border:1px solid #e5e7eb;color:${new Date(b.expiry_date) < now ? '#dc2626' : '#d97706'};font-weight:bold;">${new Date(b.expiry_date).toLocaleDateString('en-GB')}</td>
             <td style="padding:6px;text-align:center;border:1px solid #e5e7eb;">${b.quantity_available || 0}</td>
           </tr>`).join('')}
         </tbody></table>`;

    const paymentBreakdownHtml = Object.keys(paymentBreakdown).length === 0
      ? '<p style="color:#888;font-size:12px;">No sales recorded today.</p>'
      : `<table style="width:100%;border-collapse:collapse;font-size:13px;">
           <tbody>
           ${Object.entries(paymentBreakdown).map(([method, amount]) => `<tr>
             <td style="padding:5px 8px;border:1px solid #e5e7eb;text-transform:capitalize;">${method.replace(/_/g, ' ')}</td>
             <td style="padding:5px 8px;border:1px solid #e5e7eb;text-align:right;font-weight:bold;">KSh ${Number(amount).toLocaleString()}</td>
           </tr>`).join('')}
           </tbody>
         </table>`;

    const shiftsHtml = todayShifts.length === 0
      ? '<p style="color:#888;font-size:12px;">No shifts were opened today.</p>'
      : `<table style="width:100%;border-collapse:collapse;font-size:13px;">
           <thead><tr style="background:#ede9fe;">
             <th style="padding:6px;text-align:left;border:1px solid #e5e7eb;">Cashier</th>
             <th style="padding:6px;text-align:center;border:1px solid #e5e7eb;">Status</th>
             <th style="padding:6px;text-align:right;border:1px solid #e5e7eb;">Total Sales</th>
             <th style="padding:6px;text-align:right;border:1px solid #e5e7eb;">Txns</th>
             <th style="padding:6px;text-align:right;border:1px solid #e5e7eb;">Variance</th>
           </tr></thead><tbody>
           ${todayShifts.map(s => `<tr>
             <td style="padding:6px;border:1px solid #e5e7eb;">${s.cashier_name || '—'}</td>
             <td style="padding:6px;text-align:center;border:1px solid #e5e7eb;">
               <span style="padding:2px 8px;border-radius:4px;font-size:11px;font-weight:bold;color:${s.status === 'open' ? '#d97706' : '#16a34a'};background:${s.status === 'open' ? '#fef3c7' : '#f0fdf4'};">${(s.status || '—').toUpperCase()}</span>
             </td>
             <td style="padding:6px;text-align:right;border:1px solid #e5e7eb;font-weight:bold;">KSh ${(s.total_sales || 0).toLocaleString()}</td>
             <td style="padding:6px;text-align:center;border:1px solid #e5e7eb;">${s.transaction_count || 0}</td>
             <td style="padding:6px;text-align:right;border:1px solid #e5e7eb;color:${(s.variance || 0) === 0 ? '#16a34a' : '#dc2626'};font-weight:bold;">KSh ${(s.variance || 0).toLocaleString()}</td>
           </tr>`).join('')}
           <tr style="background:#f9fafb;font-weight:bold;">
             <td style="padding:6px;border:1px solid #e5e7eb;" colspan="2">TOTAL (${openShifts.length} open, ${closedShifts.length} closed)</td>
             <td style="padding:6px;text-align:right;border:1px solid #e5e7eb;">KSh ${shiftSalesTotal.toLocaleString()}</td>
             <td style="padding:6px;text-align:center;border:1px solid #e5e7eb;">${shiftTxnCount}</td>
             <td style="padding:6px;text-align:right;border:1px solid #e5e7eb;color:${totalVariance === 0 ? '#16a34a' : '#dc2626'};">KSh ${totalVariance.toLocaleString()}</td>
           </tr>
         </tbody></table>
         <div style="margin-top:8px;display:flex;gap:8px;font-size:11px;color:#666;">
           <span>💵 Cash: KSh ${shiftCashTotal.toLocaleString()}</span>
           <span>💳 Card: KSh ${shiftCardTotal.toLocaleString()}</span>
           <span>📱 M-Pesa: KSh ${shiftMpesaTotal.toLocaleString()}</span>
         </div>`;

    const inventoryHtml = (batchesReceived.length === 0 && adjustmentsCount === 0)
      ? '<p style="color:#888;font-size:12px;">No inventory changes recorded today.</p>'
      : `<table style="width:100%;border-collapse:collapse;font-size:13px;">
           <tbody>
           <tr style="background:#dbeafe;">
             <td style="padding:6px 8px;border:1px solid #e5e7eb;font-weight:bold;">📦 New Batches Received</td>
             <td style="padding:6px 8px;border:1px solid #e5e7eb;text-align:right;font-weight:bold;">${batchesReceived.length}</td>
           </tr>
           <tr>
             <td style="padding:6px 8px;border:1px solid #e5e7eb;font-weight:bold;">📊 Total Units Received</td>
             <td style="padding:6px 8px;border:1px solid #e5e7eb;text-align:right;font-weight:bold;">${totalUnitsReceived}</td>
           </tr>
           <tr>
             <td style="padding:6px 8px;border:1px solid #e5e7eb;font-weight:bold;">💰 Purchase Value</td>
             <td style="padding:6px 8px;border:1px solid #e5e7eb;text-align:right;font-weight:bold;">KSh ${totalPurchaseValue.toLocaleString()}</td>
           </tr>
           <tr>
             <td style="padding:6px 8px;border:1px solid #e5e7eb;font-weight:bold;">🔄 Stock Adjustments</td>
             <td style="padding:6px 8px;border:1px solid #e5e7eb;text-align:right;font-weight:bold;">${adjustmentsCount}</td>
           </tr>
         </tbody></table>
         ${batchesReceived.length > 0 ? `<table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:8px;">
           <thead><tr style="background:#f0fdf4;">
             <th style="padding:5px;text-align:left;border:1px solid #e5e7eb;">Product</th>
             <th style="padding:5px;text-align:left;border:1px solid #e5e7eb;">Batch No</th>
             <th style="padding:5px;text-align:center;border:1px solid #e5e7eb;">Qty</th>
             <th style="padding:5px;text-align:center;border:1px solid #e5e7eb;">Expiry</th>
           </tr></thead><tbody>
           ${batchesReceived.slice(0, 10).map(b => `<tr>
             <td style="padding:5px;border:1px solid #e5e7eb;">${b.product_name || '—'}</td>
             <td style="padding:5px;border:1px solid #e5e7eb;font-family:monospace;">${b.batch_no || '—'}</td>
             <td style="padding:5px;text-align:center;border:1px solid #e5e7eb;">${b.quantity_received || 0}</td>
             <td style="padding:5px;text-align:center;border:1px solid #e5e7eb;">${b.expiry_date ? new Date(b.expiry_date).toLocaleDateString('en-GB') : '—'}</td>
           </tr>`).join('')}
         </tbody></table>${batchesReceived.length > 10 ? `<p style="font-size:11px;color:#888;margin-top:4px;">+ ${batchesReceived.length - 10} more batch(es)...</p>` : ''}` : ''}`;

    const htmlBody = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <div style="background:#2eac6e;padding:16px 24px;border-radius:8px 8px 0 0;">
          <h1 style="color:#fff;margin:0;font-size:20px;">📊 Daily Pharmacy Report</h1>
          <p style="color:#d1fae5;margin:4px 0 0;font-size:13px;">${todayStr}</p>
        </div>

        <div style="padding:24px;border:1px solid #ddd;border-top:none;border-radius:0 0 8px 8px;">

          <!-- Sales Summary -->
          <h2 style="color:#2eac6e;font-size:16px;border-bottom:2px solid #e5e7eb;padding-bottom:6px;">💰 Sales Summary</h2>
          <div style="display:flex;gap:12px;margin:12px 0;">
            <div style="flex:1;background:#f0fdf4;padding:12px;border-radius:8px;text-align:center;">
              <div style="font-size:22px;font-weight:bold;color:#16a34a;">KSh ${totalRevenue.toLocaleString()}</div>
              <div style="font-size:11px;color:#666;">Total Revenue</div>
            </div>
            <div style="flex:1;background:#eff6ff;padding:12px;border-radius:8px;text-align:center;">
              <div style="font-size:22px;font-weight:bold;color:#2563eb;">${transactionCount}</div>
              <div style="font-size:11px;color:#666;">Transactions</div>
            </div>
            <div style="flex:1;background:#fefce8;padding:12px;border-radius:8px;text-align:center;">
              <div style="font-size:22px;font-weight:bold;color:#ca8a04;">${itemsSold}</div>
              <div style="font-size:11px;color:#666;">Items Sold</div>
            </div>
          </div>
          <div style="margin:12px 0;">${paymentBreakdownHtml}</div>

          <!-- Shift Totals -->
          <h2 style="color:#7c3aed;font-size:16px;border-bottom:2px solid #e5e7eb;padding-bottom:6px;margin-top:24px;">🕒 Shift Totals (${todayShifts.length})</h2>
          <div style="margin:12px 0;">${shiftsHtml}</div>

          <!-- Inventory Changes -->
          <h2 style="color:#2563eb;font-size:16px;border-bottom:2px solid #e5e7eb;padding-bottom:6px;margin-top:24px;">📦 Inventory Changes</h2>
          <div style="margin:12px 0;">${inventoryHtml}</div>

          <!-- Low Stock -->
          <h2 style="color:#d97706;font-size:16px;border-bottom:2px solid #e5e7eb;padding-bottom:6px;margin-top:24px;">
            ⚠️ Low Stock ${lowStockProducts.length > 0 ? `(${lowStockProducts.length})` : ''}
          </h2>
          <div style="margin:12px 0;">${lowStockHtml}</div>

          <!-- Expiring Items -->
          <h2 style="color:#dc2626;font-size:16px;border-bottom:2px solid #e5e7eb;padding-bottom:6px;margin-top:24px;">
            📅 Expiring Batches (Next 30 Days) ${expiringBatches.length > 0 ? `(${expiringBatches.length})` : ''}
          </h2>
          ${expiredBatches.length > 0 ? `<p style="color:#dc2626;font-weight:bold;font-size:12px;">⚠️ ${expiredBatches.length} batch(es) have ALREADY EXPIRED and need immediate disposal.</p>` : ''}
          <div style="margin:12px 0;">${expiringHtml}</div>

          <!-- Footer -->
          <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;text-align:center;font-size:11px;color:#888;">
            <p>This is an automated daily report from VitaKubia PharmTrack.</p>
            <p>Active alerts: ${activeAlerts.length} | Total products: ${products.length} | Total batches: ${batches.length}</p>
          </div>
        </div>
      </div>
    `;

    // --- Send via Gmail ---
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');

    // Build RFC 2822 MIME message using a jsdom-free approach
    const subject = `📊 Daily Report — ${todayStr}`;
    const mimeMessage = [
      `From: VitaKubia PharmTrack <${recipientEmail}>`,
      `To: ${recipientEmail}`,
      `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
      `MIME-Version: 1.0`,
      `Content-Type: text/html; charset=UTF-8`,
      ``,
      htmlBody,
    ].join('\r\n');

    const encodedMessage = btoa(unescape(encodeURIComponent(mimeMessage)));

    const gmailResp = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encodedMessage }),
    });

    if (!gmailResp.ok) {
      const errText = await gmailResp.text();
      return Response.json({ error: `Gmail API error: ${errText}` }, { status: 502 });
    }

    const gmailData = await gmailResp.json();
    return Response.json({
      success: true,
      sent_to: recipientEmail,
      gmail_id: gmailData.id,
      summary: { totalRevenue, transactionCount, itemsSold, shiftCount: todayShifts.length, totalVariance, batchesReceived: batchesReceived.length, stockAdjustments: adjustmentsCount, lowStockCount: lowStockProducts.length, expiringCount: expiringBatches.length }
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
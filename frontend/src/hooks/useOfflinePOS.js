import { useState, useEffect, useCallback, useRef } from "react";
import { base44 } from "@/api/base44Client";

const QUEUE_KEY = "pos_offline_sale_queue";
const CACHE_KEY = "pos_data_cache";

export function useOfflinePOS() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const syncLock = useRef(false);

  const refreshPending = useCallback(() => {
    try {
      const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
      setPendingCount(queue.length);
    } catch { setPendingCount(0); }
  }, []);

  const enqueueSale = useCallback((saleData) => {
    const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    queue.push({ ...saleData, _queuedAt: new Date().toISOString() });
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    refreshPending();
  }, [refreshPending]);

  const cacheData = useCallback((products, batches, customers) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        products, batches, customers, cachedAt: new Date().toISOString(),
      }));
    } catch (e) { console.error("Cache write failed", e); }
  }, []);

  const getCachedData = useCallback(() => {
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    } catch { return null; }
  }, []);

  // Process a single queued sale against the server
  const processSaleOnServer = useCallback(async (saleData) => {
    const user = await base44.auth.me();
    const invoiceNumber = saleData.invoice_number || `INV-${Date.now().toString(36).toUpperCase()}`;
    const cashierName = saleData.cashier_name || user?.full_name || "Staff";

    const sale = await base44.entities.Sale.create({
      ...saleData,
      invoice_number: invoiceNumber,
      cashier_name: cashierName,
      status: saleData.status || "completed",
      payment_status: saleData.payment_status || "paid",
    });

    for (const rxId of (saleData.linkedPrescriptionIds || [])) {
      await base44.entities.Prescription.update(rxId, {
        sale_id: sale.id,
        invoice_number: invoiceNumber,
        status: "fulfilled",
      });
    }

    for (const item of saleData.items) {
      const batch = await base44.entities.Batch.get(item.batch_id);
      if (batch) {
        await base44.entities.Batch.update(batch.id, {
          quantity_sold: (batch.quantity_sold || 0) + item.quantity,
          quantity_available: Math.max(0, batch.quantity_available - item.quantity),
          status: batch.quantity_available - item.quantity <= 0 ? "depleted" : "available",
        });
      }
      const product = await base44.entities.Product.get(item.product_id);
      if (product) {
        await base44.entities.Product.update(product.id, {
          current_stock: Math.max(0, (product.current_stock || 0) - item.quantity),
        });
      }
    }

    if (saleData.selectedCustomer) {
      const cust = await base44.entities.Customer.get(saleData.selectedCustomer.id);
      if (cust) {
        await base44.entities.Customer.update(cust.id, {
          total_purchases: (cust.total_purchases || 0) + saleData.grand_total,
          visit_count: (cust.visit_count || 0) + 1,
          loyalty_points: (cust.loyalty_points || 0) + Math.floor(saleData.grand_total / 100),
        });
      }
    }

    if (saleData.appliedDiscount) {
      try {
        const disc = await base44.entities.Discount.get(saleData.appliedDiscount.id);
        if (disc) {
          await base44.entities.Discount.update(disc.id, {
            usage_count: (disc.usage_count || 0) + 1,
          });
        }
      } catch (e) { console.error(e); }
    }

    return sale;
  }, []);

  const syncOfflineSales = useCallback(async () => {
    if (syncLock.current || !navigator.onLine) return;
    const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    if (queue.length === 0) return;

    syncLock.current = true;
    setSyncing(true);
    let failed = [];

    for (const saleData of queue) {
      try {
        await processSaleOnServer(saleData);
      } catch (e) {
        console.error("Sync failed for sale", saleData.invoice_number, e);
        failed.push(saleData);
      }
    }

    localStorage.setItem(QUEUE_KEY, JSON.stringify(failed));
    refreshPending();
    setSyncing(false);
    syncLock.current = false;
    return { synced: queue.length - failed.length, failed: failed.length };
  }, [processSaleOnServer, refreshPending]);

  // Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineSales();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    refreshPending();

    // Auto-sync on mount if online with pending
    if (navigator.onLine) syncOfflineSales();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncOfflineSales, refreshPending]);

  return { isOnline, pendingCount, syncing, enqueueSale, cacheData, getCachedData, syncOfflineSales };
}
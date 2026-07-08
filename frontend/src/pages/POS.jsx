import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Search, Plus, Minus, Trash2, ShoppingCart, CreditCard, Banknote, Smartphone, Receipt, User, Scan, Landmark, Wallet } from "lucide-react";
import DiscountInput from "@/components/shared/DiscountInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import QRScanner from "@/components/shared/QRScanner";
import PrescriptionPanel from "@/components/shared/PrescriptionPanel";
import InvoiceDialog from "@/components/shared/InvoiceDialog";
import { useOfflinePOS } from "@/hooks/useOfflinePOS";
import OfflineBanner from "@/components/pos/OfflineBanner";
import { getEffectiveTaxRate } from "@/utils/vat";

export default function POS() {
  const [products, setProducts] = useState([]);
  const [batches, setBatches] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastSale, setLastSale] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [prescriptions, setPrescriptions] = useState([]);
  const [linkedPrescriptionIds, setLinkedPrescriptionIds] = useState([]);
  const [appliedDiscount, setAppliedDiscount] = useState(null);
  const [paymentReference, setPaymentReference] = useState("");
  const [activeShift, setActiveShift] = useState(null);
  const searchRef = useRef(null);
  const { toast } = useToast();
  const { isOnline, pendingCount, syncing, enqueueSale, cacheData, getCachedData, syncOfflineSales } = useOfflinePOS();

  useEffect(() => {
    const load = async () => {
      try {
        const [p, b, c] = await Promise.all([
          base44.entities.Product.filter({ status: "active" }, "name", 200),
          base44.entities.Batch.filter({ status: "available" }, "expiry_date", 200),
          base44.entities.Customer.filter({ status: "active" }, "name", 200),
        ]);
        setProducts(p);
        setBatches(b);
        setCustomers(c);
        cacheData(p, b, c);
        const rx = await base44.entities.Prescription.list("-created_date", 100);
        setPrescriptions(rx);
        const openShift = (await base44.entities.Shift.filter({ status: "open" }, "-created_date", 1))[0];
        setActiveShift(openShift || null);
      } catch (e) {
        console.error(e);
        const cached = getCachedData();
        if (cached) {
          setProducts(cached.products || []);
          setBatches(cached.batches || []);
          setCustomers(cached.customers || []);
          toast({ title: "Offline mode", description: "Using cached product data." });
        }
      }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const onPrescriptionAdded = (rx) => {
    setPrescriptions(prev => [rx, ...prev]);
    setLinkedPrescriptionIds(prev => [...prev, rx.id]);
  };

  const onPrescriptionRemoved = (id) => {
    setPrescriptions(prev => prev.filter(p => p.id !== id));
    setLinkedPrescriptionIds(prev => prev.filter(pid => pid !== id));
  };

  const filteredProducts = products.filter(p =>
    !search || p.name?.toLowerCase().includes(search.toLowerCase()) || p.sku?.toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (product) => {
    const productBatches = batches
      .filter(b => b.product_id === product.id && b.quantity_available > 0)
      .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));

    if (productBatches.length === 0) {
      toast({ title: "Out of stock", description: `${product.name} has no available batches.`, variant: "destructive" });
      return;
    }

    const batch = productBatches[0]; // FEFO — first expiry, first out
    const existing = cart.find(c => c.batch_id === batch.id);

    if (existing) {
      if (existing.quantity >= batch.quantity_available) {
        toast({ title: "Max quantity reached", variant: "destructive" });
        return;
      }
      setCart(cart.map(c => c.batch_id === batch.id ? {
        ...c,
        quantity: c.quantity + 1,
        total: (c.quantity + 1) * c.unit_price * (1 - (c.discount || 0) / 100)
      } : c));
    } else {
      const taxRate = getEffectiveTaxRate(product);
      setCart([...cart, {
        product_id: product.id,
        product_name: product.name,
        batch_id: batch.id,
        batch_no: batch.batch_no,
        quantity: 1,
        unit_price: product.selling_price,
        discount: 0,
        tax_rate: taxRate,
        tax_amount: (product.selling_price * taxRate) / 100,
        total: product.selling_price,
      }]);
    }
    setSearch("");
    searchRef.current?.focus();
  };

  const updateQuantity = (batchId, delta) => {
    setCart(cart.map(c => {
      if (c.batch_id !== batchId) return c;
      const batch = batches.find(b => b.id === batchId);
      const newQty = Math.max(1, Math.min(c.quantity + delta, batch?.quantity_available || 999));
      return { ...c, quantity: newQty, total: newQty * c.unit_price * (1 - (c.discount || 0) / 100) };
    }));
  };

  const removeFromCart = (batchId) => {
    setCart(cart.filter(c => c.batch_id !== batchId));
  };

  const handleScan = (scannedValue) => {
    setScannerOpen(false);
    const product = products.find(p =>
      p.sku?.toLowerCase() === scannedValue.toLowerCase() ||
      p.name?.toLowerCase() === scannedValue.toLowerCase()
    );
    if (product) {
      addToCart(product);
      toast({ title: "Product found", description: product.name });
    } else {
      toast({ title: "Product not found", description: `No match for: ${scannedValue}`, variant: "destructive" });
    }
  };

  const subtotal = cart.reduce((s, c) => s + c.total, 0);
  const discountAmount = appliedDiscount ? appliedDiscount.calculated_amount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const totalTax = cart.reduce((s, c) => s + (c.tax_amount || 0) * c.quantity, 0);
  const grandTotal = discountedSubtotal + totalTax;

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (!activeShift) {
      toast({ title: "No active shift", description: "Please open a shift before processing sales.", variant: "destructive" });
      return;
    }
    setProcessing(true);
    try {
      const user = await base44.auth.me();
      const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;
      const cashierName = activeShift?.cashier_name || user?.full_name || "Staff";

      // If offline, save to local queue and update local state only
      if (!isOnline) {
        enqueueSale({
          invoice_number: invoiceNumber,
          customer_id: selectedCustomer?.id || "",
          customer_name: selectedCustomer?.name || "Walk-in",
          items: cart,
          subtotal,
          total_discount: discountAmount,
          total_tax: totalTax,
          grand_total: grandTotal,
          payment_method: paymentMethod,
          payment_reference: paymentReference || undefined,
          payment_status: "paid",
          cashier_name: cashierName,
          shift_id: activeShift?.id || undefined,
          status: "completed",
          prescription_id: linkedPrescriptionIds.join(","),
          linkedPrescriptionIds,
          selectedCustomer: selectedCustomer ? { id: selectedCustomer.id } : null,
          appliedDiscount: appliedDiscount ? { id: appliedDiscount.id } : null,
        });

        // Optimistically decrement local stock so subsequent sales reflect availability
        const updatedBatches = batches.map(b => {
          const item = cart.find(c => c.batch_id === b.id);
          if (!item) return b;
          const newQty = Math.max(0, b.quantity_available - item.quantity);
          return {
            ...b,
            quantity_available: newQty,
            quantity_sold: (b.quantity_sold || 0) + item.quantity,
            status: newQty <= 0 ? "depleted" : "available",
          };
        });
        setBatches(updatedBatches);
        const updatedProducts = products.map(p => {
          const soldQty = cart.filter(c => c.product_id === p.id).reduce((s, c) => s + c.quantity, 0);
          if (soldQty === 0) return p;
          return { ...p, current_stock: Math.max(0, (p.current_stock || 0) - soldQty) };
        });
        setProducts(updatedProducts);

        setLastSale({
          invoice_number: invoiceNumber,
          items: cart,
          grand_total: grandTotal,
          customer_name: selectedCustomer?.name || "Walk-in",
          payment_method: paymentMethod,
          payment_status: "paid",
          _offline: true,
        });
        setShowReceipt(true);
        setCart([]);
        setSelectedCustomer(null);
        setLinkedPrescriptionIds([]);
        setAppliedDiscount(null);
        setPaymentReference("");
        toast({ title: "Sale saved offline", description: `Invoice ${invoiceNumber} will sync when back online.` });
        return;
      }

      // --- Online checkout (original flow) ---
      const sale = await base44.entities.Sale.create({
        invoice_number: invoiceNumber,
        customer_id: selectedCustomer?.id || "",
        customer_name: selectedCustomer?.name || "Walk-in",
        items: cart,
        subtotal,
        total_discount: discountAmount,
        total_tax: totalTax,
        grand_total: grandTotal,
        payment_method: paymentMethod,
        payment_reference: paymentReference || undefined,
        payment_status: "paid",
        cashier_name: cashierName,
        shift_id: activeShift?.id || undefined,
        status: "completed",
        prescription_id: linkedPrescriptionIds.join(","),
      });

      for (const rxId of linkedPrescriptionIds) {
        await base44.entities.Prescription.update(rxId, {
          sale_id: sale.id,
          invoice_number: invoiceNumber,
          status: "fulfilled",
        });
      }

      for (const item of cart) {
        const batch = batches.find(b => b.id === item.batch_id);
        if (batch) {
          await base44.entities.Batch.update(batch.id, {
            quantity_sold: (batch.quantity_sold || 0) + item.quantity,
            quantity_available: batch.quantity_available - item.quantity,
            status: batch.quantity_available - item.quantity <= 0 ? "depleted" : "available",
          });
        }
        const product = products.find(p => p.id === item.product_id);
        if (product) {
          await base44.entities.Product.update(product.id, {
            current_stock: Math.max(0, (product.current_stock || 0) - item.quantity),
          });
        }
      }

      if (selectedCustomer) {
        await base44.entities.Customer.update(selectedCustomer.id, {
          total_purchases: (selectedCustomer.total_purchases || 0) + grandTotal,
          visit_count: (selectedCustomer.visit_count || 0) + 1,
          loyalty_points: (selectedCustomer.loyalty_points || 0) + Math.floor(grandTotal / 100),
        });
      }

      setLastSale({ ...sale, items: cart, grand_total: grandTotal });
      setShowReceipt(true);
      setCart([]);
      setSelectedCustomer(null);
      setLinkedPrescriptionIds([]);
      setAppliedDiscount(null);
      setPaymentReference("");

      if (appliedDiscount) {
        try {
          await base44.entities.Discount.update(appliedDiscount.id, {
            usage_count: (appliedDiscount.usage_count || 0) + 1,
          });
        } catch (e) { console.error(e); }
      }
      toast({ title: "Sale completed", description: `Invoice ${invoiceNumber}` });

      // Also drain any pending offline sales
      if (pendingCount > 0) syncOfflineSales();

      // Refresh data
      const [p, b] = await Promise.all([
        base44.entities.Product.filter({ status: "active" }, "name", 200),
        base44.entities.Batch.filter({ status: "available" }, "expiry_date", 200),
      ]);
      setProducts(p);
      setBatches(b);
      cacheData(p, b, customers);
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally { setProcessing(false); }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="h-screen flex flex-col lg:flex-row">
      <OfflineBanner isOnline={isOnline} pendingCount={pendingCount} syncing={syncing} onSync={syncOfflineSales} />
      {/* Product Grid */}
      <div className="flex-1 flex flex-col overflow-hidden border-r">
        <div className="p-4 border-b bg-card">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                ref={searchRef}
                placeholder="Search products or scan QR code..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 h-11 text-base"
                autoFocus
              />
            </div>
            <Button variant="outline" size="icon" className="h-11 w-11 flex-shrink-0" onClick={() => setScannerOpen(true)}>
              <Scan className="w-5 h-5" />
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredProducts.map(p => {
              const available = batches.filter(b => b.product_id === p.id && b.quantity_available > 0).reduce((s, b) => s + b.quantity_available, 0);
              return (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  disabled={available <= 0}
                  className={`p-4 rounded-xl border text-left transition-all hover:shadow-md hover:border-primary/30 ${
                    available <= 0 ? "opacity-40 cursor-not-allowed" : "bg-card cursor-pointer"
                  }`}
                >
                  <p className="font-medium text-sm leading-tight line-clamp-2">{p.name}</p>
                  <p className="text-xs text-muted-foreground mt-1">{p.sku}</p>
                  <div className="flex items-center justify-between mt-3">
                    <span className="font-bold text-primary">KSh {(p.selling_price || 0).toLocaleString()}</span>
                    <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                      available > 10 ? "bg-emerald-50 text-emerald-700" : available > 0 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-600"
                    }`}>{available}</span>
                  </div>
                </button>
              );
            })}
          </div>
          {filteredProducts.length === 0 && (
            <div className="text-center text-muted-foreground py-20">
              <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No products found</p>
            </div>
          )}
        </div>
      </div>

      {/* Cart */}
      <div className="w-full lg:w-[380px] flex flex-col bg-card border-t lg:border-t-0">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold flex items-center gap-2"><ShoppingCart className="w-4 h-4" /> Cart ({cart.length})</h2>
            {cart.length > 0 && (
              <button onClick={() => setCart([])} className="text-xs text-red-500 font-medium">Clear</button>
            )}
          </div>
          {/* Customer select */}
          <div className="mt-3">
            <Select value={selectedCustomer?.id || "walk-in"} onValueChange={v => {
              if (v === "walk-in") setSelectedCustomer(null);
              else setSelectedCustomer(customers.find(c => c.id === v));
            }}>
              <SelectTrigger className="h-9 text-sm">
                <User className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue placeholder="Walk-in Customer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="walk-in">Walk-in Customer</SelectItem>
                {customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {/* Prescription upload */}
          <div className="mt-3">
            <PrescriptionPanel
              customer={selectedCustomer}
              prescriptions={prescriptions}
              onPrescriptionAdded={onPrescriptionAdded}
              onPrescriptionRemoved={onPrescriptionRemoved}
              linkedPrescriptionIds={linkedPrescriptionIds}
              products={products}
              onAddToCart={(product, qty) => {
                for (let i = 0; i < (qty || 1); i++) addToCart(product);
              }}
            />
          </div>
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {cart.length === 0 ? (
            <div className="text-center text-muted-foreground py-12 text-sm">Cart is empty</div>
          ) : cart.map(item => (
            <div key={item.batch_id} className="p-3 rounded-lg border bg-muted/30">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{item.product_name}</p>
                  <p className="text-xs text-muted-foreground">Batch: {item.batch_no}</p>
                </div>
                <button onClick={() => removeFromCart(item.batch_id)} className="p-1 hover:bg-red-50 rounded">
                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                </button>
              </div>
              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center gap-2">
                  <button onClick={() => updateQuantity(item.batch_id, -1)} className="w-7 h-7 rounded-md border flex items-center justify-center hover:bg-muted">
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-sm font-semibold w-8 text-center">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.batch_id, 1)} className="w-7 h-7 rounded-md border flex items-center justify-center hover:bg-muted">
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
                <span className="font-semibold text-sm">KSh {item.total.toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Totals & Checkout */}
        <div className="p-4 border-t space-y-3">
         {/* Discount code */}
         <DiscountInput
           subtotal={subtotal}
           appliedDiscount={appliedDiscount}
           onApply={setAppliedDiscount}
           onRemove={() => setAppliedDiscount(null)}
         />
         <div className="space-y-1 text-sm">
           <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>KSh {subtotal.toLocaleString()}</span></div>
           {discountAmount > 0 && (
             <div className="flex justify-between text-emerald-600"><span>Discount</span><span>-KSh {discountAmount.toLocaleString()}</span></div>
           )}
           <div className="flex justify-between text-muted-foreground"><span>Tax</span><span>KSh {totalTax.toLocaleString()}</span></div>
           <div className="flex justify-between font-bold text-lg pt-1 border-t"><span>Total</span><span>KSh {grandTotal.toLocaleString()}</span></div>
         </div>
          {/* Payment method */}
           <div className="grid grid-cols-4 gap-1.5">
             {[
               { value: "cash", icon: Banknote, label: "Cash" },
               { value: "bank_transfer", icon: Landmark, label: "Bank" },
               { value: "visa", icon: CreditCard, label: "Visa" },
               { value: "mastercard", icon: CreditCard, label: "Mastercard" },
               { value: "mpesa", icon: Smartphone, label: "M-Pesa" },
               { value: "airtel_money", icon: Smartphone, label: "Airtel" },
               { value: "a_card", icon: Wallet, label: "A-Card" },
             ].map(pm => (
               <button
                 key={pm.value}
                 onClick={() => setPaymentMethod(pm.value)}
                 className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-[11px] font-medium transition-all ${
                   paymentMethod === pm.value ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"
                 }`}
               >
                 <pm.icon className="w-4 h-4" />
                 {pm.label}
               </button>
             ))}
           </div>
           {paymentMethod !== "cash" && (
             <Input
               placeholder="Transaction reference (optional)"
               value={paymentReference}
               onChange={e => setPaymentReference(e.target.value)}
               className="h-9 text-sm"
             />
           )}
           <Button
             onClick={handleCheckout}
            disabled={cart.length === 0 || processing}
            className="w-full h-12 text-base font-semibold gap-2"
          >
            {processing ? "Processing..." : `Charge KSh ${grandTotal.toLocaleString()}`}
          </Button>
        </div>
      </div>

      {/* QR Scanner */}
      <QRScanner open={scannerOpen} onScan={handleScan} onClose={() => setScannerOpen(false)} />

      {/* Invoice Dialog */}
      <InvoiceDialog sale={lastSale} open={showReceipt} onOpenChange={setShowReceipt} />
    </div>
  );
}
import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/api/adapter";
import { firestore } from "@/api/firebase";
import {
  Search, Minus, Plus, Trash2, ShoppingCart, CreditCard, Banknote, Smartphone,
  User, Scan, Wallet, Pill, LayoutDashboard, Loader2, CheckCircle2, X, Clock3, ShieldAlert
} from "lucide-react";
import DiscountInput from "@/components/shared/DiscountInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { canAccess } from "@/lib/roles";
import QRScanner from "@/components/shared/QRScanner";
import PrescriptionPanel from "@/components/shared/PrescriptionPanel";
import InvoiceDialog from "@/components/shared/InvoiceDialog";
import { useOfflinePOS } from "@/hooks/useOfflinePOS";
import OfflineBanner from "@/components/pos/OfflineBanner";
import { getEffectiveTaxRate } from "@/utils/vat";
import { toUserMessage } from "@/lib/errors";

const makeId = (prefix) => `${prefix}_${crypto.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`}`;
const ksh = (v) => `KSh ${(v || 0).toLocaleString()}`;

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
  // M-Pesa STK state: idle | sending | waiting | paid | failed
  const [stk, setStk] = useState({ status: "idle" });
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState("walk_in"); // walk_in | online
  const [showContact, setShowContact] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const stkUnsub = useRef(null);
  const stkPoll = useRef(null);
  const searchRef = useRef(null);
  const { toast } = useToast();
  const { user } = useAuth();
  const { isOnline, pendingCount, syncing, enqueueSale, cacheData, getCachedData, syncOfflineSales } = useOfflinePOS();
  const canBackToDashboard = canAccess(user?.role, "/dashboard");

  useEffect(() => {
    const load = async () => {
      try {
        const [p, b, c] = await Promise.all([
          db.entities.Product.filter({ status: "active" }, "name", 200),
          db.entities.Batch.filter({ status: "available" }, "expiry_date", 200),
          db.entities.Customer.filter({ status: "active" }, "name", 200),
        ]);
        setProducts(p);
        setBatches(b);
        setCustomers(c);
        cacheData(p, b, c);
        const rx = await db.entities.Prescription.list("-created_date", 100);
        setPrescriptions(rx);
        const openShift = (await db.entities.Shift.filter({ status: "open" }, "-created_date", 1))[0];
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
    return () => {
      if (stkUnsub.current) stkUnsub.current();
      if (stkPoll.current) clearInterval(stkPoll.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPrescriptionAdded = (rx) => {
    setPrescriptions(prev => [rx, ...prev]);
    setLinkedPrescriptionIds(prev => [...prev, rx.id]);
  };
  const onPrescriptionRemoved = (id) => {
    setPrescriptions(prev => prev.filter(p => p.id !== id));
    setLinkedPrescriptionIds(prev => prev.filter(pid => pid !== id));
  };

  const availableFor = (productId) =>
    batches.filter(b => b.product_id === productId && b.quantity_available > 0)
      .reduce((s, b) => s + b.quantity_available, 0);

  const fefoBatch = (productId) =>
    batches.filter(b => b.product_id === productId && b.quantity_available > 0)
      .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date))[0];

  const filteredProducts = products.filter(p =>
    !search || p.name?.toLowerCase().includes(search.toLowerCase()) || p.sku?.toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (product, qty = 1) => {
    const batch = fefoBatch(product.id); // FEFO — first expiry, first out
    if (!batch) {
      toast({ title: "Out of stock", description: `${product.name} has no available batches.`, variant: "destructive" });
      return;
    }
    const existing = cart.find(c => c.batch_id === batch.id);
    if (existing) {
      const newQty = Math.min(existing.quantity + qty, batch.quantity_available);
      if (newQty === existing.quantity) { toast({ title: "Max quantity reached", variant: "destructive" }); return; }
      setCart(cart.map(c => c.batch_id === batch.id ? {
        ...c, quantity: newQty, total: newQty * c.unit_price * (1 - (c.discount || 0) / 100)
      } : c));
    } else {
      const taxRate = getEffectiveTaxRate(product);
      const q = Math.min(qty, batch.quantity_available);
      setCart([...cart, {
        product_id: product.id,
        product_name: product.name,
        batch_id: batch.id,
        batch_no: batch.batch_no,
        quantity: q,
        unit_price: product.selling_price,
        discount: 0,
        tax_rate: taxRate,
        tax_amount: (product.selling_price * taxRate) / 100,
        total: q * product.selling_price,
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
  const removeFromCart = (batchId) => setCart(cart.filter(c => c.batch_id !== batchId));

  const handleScan = (scannedValue) => {
    setScannerOpen(false);
    const product = products.find(p =>
      p.sku?.toLowerCase() === scannedValue.toLowerCase() || p.name?.toLowerCase() === scannedValue.toLowerCase()
    );
    if (product) { addToCart(product); toast({ title: "Product found", description: product.name }); }
    else toast({ title: "Product not found", description: `No match for: ${scannedValue}`, variant: "destructive" });
  };

  const subtotal = cart.reduce((s, c) => s + c.total, 0);
  const discountAmount = appliedDiscount ? appliedDiscount.calculated_amount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const totalTax = cart.reduce((s, c) => s + (c.tax_amount || 0) * c.quantity, 0);
  const grandTotal = discountedSubtotal + totalTax;

  // Prescription gate: any controlled / prescription-only item in the bill must
  // have a prescription attached before the sale can complete.
  const rxItems = cart.filter(c => {
    const p = products.find(x => x.id === c.product_id);
    return p && (p.is_controlled || p.is_prescription_required);
  });
  const requiresRx = rxItems.length > 0;
  const rxMissing = requiresRx && linkedPrescriptionIds.length === 0;

  const resetAfterSale = () => {
    setCart([]);
    setSelectedCustomer(null);
    setLinkedPrescriptionIds([]);
    setAppliedDiscount(null);
    setPaymentReference("");
    setPhone("");
    setStk({ status: "idle" });
    setShowContact(false);
    setContactName("");
    setContactPhone("");
  };

  /** Server-authoritative completion (online). Idempotent on saleId. */
  const completeSale = useCallback(async (saleId, method, reference, cartSnapshot, ctx) => {
    const result = await db.functions.invoke("processSale", {
      saleId,
      shiftId: ctx.shiftId,
      customerId: ctx.customerId || undefined,
      paymentMethod: method,
      paymentStatus: "paid",
      paymentReference: reference || undefined,
      discountCode: ctx.discountCode || undefined,
      saleChannel: ctx.channel,
      customerContact: ctx.contact,
      notes: ctx.rxIds.length ? `Prescriptions: ${ctx.rxIds.join(",")}` : undefined,
      items: cartSnapshot.map((item) => ({
        productId: item.product_id,
        batchId: item.batch_id,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        discount: item.discount || 0,
        taxRate: item.tax_rate || 0,
      })),
    });
    const invoice = result?.invoiceNumber || `INV-${Date.now().toString(36).toUpperCase()}`;
    for (const rxId of ctx.rxIds) {
      await db.entities.Prescription.update(rxId, { sale_id: saleId, invoice_number: invoice, status: "fulfilled" });
    }
    setLastSale({
      id: saleId,
      invoice_number: invoice,
      customer_name: ctx.customerName || "Walk-in",
      items: cartSnapshot,
      grand_total: result?.grandTotal ?? ctx.grandTotal,
      payment_method: method,
      payment_status: "paid",
    });
    setShowReceipt(true);
    resetAfterSale();
    toast({ title: "Sale completed", description: `Invoice ${invoice}` });
    if (pendingCount > 0) syncOfflineSales();
    const [p, b] = await Promise.all([
      db.entities.Product.filter({ status: "active" }, "name", 200),
      db.entities.Batch.filter({ status: "available" }, "expiry_date", 200),
    ]);
    setProducts(p);
    setBatches(b);
    cacheData(p, b, customers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, pendingCount]);

  const contactPayload = () => {
    const name = (contactName || "").trim();
    const ph = (contactPhone || "").trim();
    return !selectedCustomer && (name || ph) ? { name: name || undefined, phone: ph || undefined } : undefined;
  };
  const saleContext = () => ({
    shiftId: activeShift?.id,
    customerId: selectedCustomer?.id,
    customerName: selectedCustomer?.name || contactName.trim() || undefined,
    discountCode: appliedDiscount?.code,
    rxIds: linkedPrescriptionIds,
    grandTotal,
    channel,
    contact: contactPayload(),
  });

  /** Tear down both the Firestore listener and the polling fallback together. */
  const stopStkWatch = () => {
    stkUnsub.current?.();
    stkUnsub.current = null;
    if (stkPoll.current) clearInterval(stkPoll.current);
    stkPoll.current = null;
  };

  /**
   * M-Pesa: STK prompt via Paystack. The webhook normally flips posPayments →
   * paid, but the Paystack business is shared with other products and Paystack
   * allows only one webhook URL per business, so those events may never reach
   * us. We also poll verifyPosPayment, which writes the same doc — the listener
   * below stays the single path that completes the sale either way.
   */
  const startStkPayment = async () => {
    if (!phone.trim()) { toast({ title: "Enter the customer's phone number", variant: "destructive" }); return; }
    const saleId = makeId("sale");
    const cartSnapshot = [...cart];
    const ctx = saleContext();
    setProcessing(true);
    setStk({ status: "sending", saleId });
    try {
      const res = await db.functions.invoke("initiatePosPayment", {
        saleId, phone: phone.trim(), amountCents: grandTotal,
      });
      if (res.status === "paid") {
        // Stub/dev mode or instant confirmation.
        setStk({ status: "paid", saleId, receipt: res.receipt });
        await completeSale(saleId, "mpesa", res.receipt, cartSnapshot, ctx);
        setProcessing(false);
        return;
      }
      setStk({ status: "waiting", saleId });
      stkPoll.current = setInterval(() => {
        // Fire-and-forget: this only flips the doc; the listener completes the sale.
        db.functions.invoke("verifyPosPayment", { saleId }).catch(() => {});
      }, 5000);
      stkUnsub.current = onSnapshot(doc(firestore, "posPayments", saleId), async (snap) => {
        const d = snap.data();
        if (!d) return;
        if (d.status === "paid") {
          stopStkWatch();
          setStk({ status: "paid", saleId, receipt: d.receipt });
          try {
            await completeSale(saleId, "mpesa", d.receipt, cartSnapshot, ctx);
          } catch (e) {
            toast({ title: "Payment received but sale failed to record", description: `${toUserMessage(e)}. Retry — payment ref ${d.receipt}.`, variant: "destructive" });
          }
          setProcessing(false);
        } else if (d.status === "failed") {
          stopStkWatch();
          setStk({ status: "failed", error: d.error || "Customer did not complete payment." });
          setProcessing(false);
        }
      });
    } catch (e) {
      stopStkWatch();
      setStk({ status: "failed", error: e.message });
      setProcessing(false);
      toast({ title: "Could not send M-Pesa prompt", description: toUserMessage(e), variant: "destructive" });
    }
  };

  const cancelStk = () => {
    stopStkWatch();
    setStk({ status: "idle" });
    setProcessing(false);
  };

  const handleCheckout = async () => {
    // No open shift / missing Rx → the button is disabled; silent backstop.
    if (cart.length === 0 || !activeShift || rxMissing) return;
    if (paymentMethod === "mpesa") {
      if (!isOnline) { toast({ title: "M-Pesa needs a connection", description: "STK prompts can't be sent offline — take cash or reconnect.", variant: "destructive" }); return; }
      await startStkPayment();
      return;
    }
    setProcessing(true);
    try {
      const me = await db.auth.me();
      const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;
      const cashierName = activeShift?.cashier_name || me?.full_name || "Staff";

      if (!isOnline) {
        // Offline: queue locally + optimistic stock (unchanged behaviour).
        enqueueSale({
          invoice_number: invoiceNumber,
          customer_id: selectedCustomer?.id || "",
          customer_name: selectedCustomer?.name || contactName.trim() || "Walk-in",
          customer_phone: contactPhone.trim() || undefined,
          sale_channel: channel,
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
        setBatches(batches.map(b => {
          const item = cart.find(c => c.batch_id === b.id);
          if (!item) return b;
          const newQty = Math.max(0, b.quantity_available - item.quantity);
          return { ...b, quantity_available: newQty, quantity_sold: (b.quantity_sold || 0) + item.quantity, status: newQty <= 0 ? "depleted" : "available" };
        }));
        setProducts(products.map(p => {
          const soldQty = cart.filter(c => c.product_id === p.id).reduce((s, c) => s + c.quantity, 0);
          return soldQty === 0 ? p : { ...p, current_stock: Math.max(0, (p.current_stock || 0) - soldQty) };
        }));
        setLastSale({
          invoice_number: invoiceNumber, items: cart, grand_total: grandTotal,
          customer_name: selectedCustomer?.name || "Walk-in", payment_method: paymentMethod, payment_status: "paid", _offline: true,
        });
        setShowReceipt(true);
        resetAfterSale();
        toast({ title: "Sale saved offline", description: `Invoice ${invoiceNumber} will sync when back online.` });
        return;
      }

      await completeSale(makeId("sale"), paymentMethod, paymentReference, [...cart], saleContext());
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally { setProcessing(false); }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  const stockTone = (n) => n <= 0 ? "bg-danger/10 text-danger" : n <= 10 ? "bg-warning/10 text-warning" : "bg-success/10 text-success";
  const RAILS = [
    { value: "cash", icon: Banknote, label: "Cash", sub: "record & change" },
    { value: "mpesa", icon: Smartphone, label: "M-Pesa", sub: "STK via Paystack" },
    { value: "card", icon: CreditCard, label: "Card", sub: "terminal" },
    { value: "other", icon: Wallet, label: "Other", sub: "bank / airtel" },
  ];

  return (
    <div className="h-screen flex flex-col bg-background">
      <OfflineBanner isOnline={isOnline} pendingCount={pendingCount} syncing={syncing} onSync={syncOfflineSales} />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Products — this column owns its top bar so it runs to the top of the screen */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 px-4 pt-3 pb-2.5 flex-shrink-0">
            {canBackToDashboard ? (
              <Link
                to="/dashboard"
                title="Dashboard"
                className="w-10 h-10 rounded-xl border grid place-items-center text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" />
              </Link>
            ) : <span />}

            <div className="relative w-full max-w-xl mx-auto">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                ref={searchRef}
                placeholder="Search product here…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10 h-11 rounded-xl"
                autoFocus
              />
            </div>

            <div className="flex items-center gap-2">
              <span className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${activeShift ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                <Clock3 className="w-3 h-3" />
                {activeShift ? (activeShift.cashier_name || "Shift open") : "No shift"}
              </span>
              <Button variant="outline" size="icon" className="h-10 w-10 rounded-xl flex-shrink-0" onClick={() => setScannerOpen(true)} title="Scan QR">
                <Scan className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3">
              {filteredProducts.map(p => {
                const available = availableFor(p.id);
                const batch = fefoBatch(p.id);
                const line = batch ? cart.find(c => c.batch_id === batch.id) : null;
                const out = available <= 0;
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border bg-card p-2.5 flex flex-col transition-all ${
                      out ? "opacity-40" : line ? "border-primary shadow-md" : "hover:border-primary/40 hover:shadow-sm"
                    }`}
                  >
                    <div className="relative aspect-square rounded-xl overflow-hidden bg-gradient-to-br from-primary/15 to-primary/5 grid place-items-center text-primary mb-2">
                      {p.image_url
                        ? <img src={p.image_url} alt={p.name} loading="lazy" className="w-full h-full object-cover" />
                        : <Pill className="w-9 h-9 opacity-60" />}
                      {(p.is_prescription_required || p.is_controlled) && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-warning text-warning-foreground text-[9.5px] font-bold tracking-wide">
                          Rx
                        </span>
                      )}
                    </div>

                    <p className="font-semibold text-[12.5px] leading-tight line-clamp-2 min-h-[32px]">{p.name}</p>

                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span className="font-extrabold text-[13px] text-primary tabular-nums">{ksh(p.selling_price)}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap ${stockTone(available)}`}>
                        {out ? "Out" : `${available} left`}
                      </span>
                    </div>

                    {/* FEFO batch the sale will draw from — kept visible now the tile no longer expands. */}
                    <p className="text-[10px] text-muted-foreground mt-0.5 truncate min-h-[14px]">
                      {batch?.expiry_date ? `Exp ${batch.expiry_date}` : ""}
                    </p>

                    <div className="mt-2">
                      {line ? (
                        <div className="flex items-center justify-between gap-2 h-9 px-1.5 rounded-xl border border-primary/50 bg-primary/5">
                          <button
                            onClick={() => (line.quantity <= 1 ? removeFromCart(batch.id) : updateQuantity(batch.id, -1))}
                            disabled={processing}
                            className="w-6 h-6 rounded-full grid place-items-center bg-card border hover:bg-secondary disabled:opacity-50"
                            aria-label={`Reduce ${p.name}`}
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-extrabold text-[13px] tabular-nums">{line.quantity}</span>
                          <button
                            onClick={() => updateQuantity(batch.id, 1)}
                            disabled={processing || line.quantity >= available}
                            className="w-6 h-6 rounded-full grid place-items-center bg-primary text-primary-foreground disabled:opacity-50"
                            aria-label={`Add another ${p.name}`}
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => addToCart(p, 1)}
                          disabled={out || processing}
                          className="w-full h-9 rounded-xl bg-primary/10 text-primary text-[12px] font-bold hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-50 disabled:hover:bg-primary/10 disabled:hover:text-primary"
                        >
                          {out ? "Out of stock" : "Add to cart"}
                        </button>
                      )}
                    </div>
                  </div>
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

        {/* Bill rail */}
        <aside className="w-full lg:w-[400px] flex flex-col bg-card border-t lg:border-t-0 lg:border-l min-h-0">
          <div className="flex items-baseline justify-between px-4 pt-3.5 pb-2">
            <h2 className="font-extrabold text-[15px] font-heading">Total Bill</h2>
            <div className="flex items-center gap-3">
              {cart.length > 0 && <button onClick={() => setCart([])} className="text-xs text-danger font-semibold">Clear</button>}
              <span className="text-[11px] text-muted-foreground tabular-nums">{new Date().toLocaleDateString("en-GB")}</span>
            </div>
          </div>

          {/* Channel + customer + prescriptions */}
          <div className="px-4 pb-2 space-y-2">
            {/* Walk-in vs Online */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-secondary/70">
              {[{ v: "walk_in", l: "Walk-in" }, { v: "online", l: "Online" }].map(c => (
                <button
                  key={c.v}
                  onClick={() => setChannel(c.v)}
                  className={`h-8 rounded-lg text-[12.5px] font-bold transition-colors ${channel === c.v ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {c.l}
                </button>
              ))}
            </div>
            <Select value={selectedCustomer?.id || "walk-in"} onValueChange={v => {
              if (v === "walk-in") setSelectedCustomer(null);
              else { setSelectedCustomer(customers.find(c => c.id === v)); setShowContact(false); }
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
            {/* Optional contact capture for walk-ins (patient-categorization foundation) */}
            {!selectedCustomer && (
              showContact ? (
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="Name (optional)" value={contactName} onChange={e => setContactName(e.target.value)} className="h-9 text-sm" />
                  <Input placeholder="Phone (optional)" value={contactPhone} onChange={e => setContactPhone(e.target.value)} className="h-9 text-sm" />
                </div>
              ) : (
                <button onClick={() => setShowContact(true)} className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Add contact
                </button>
              )
            )}
            <PrescriptionPanel
              customer={selectedCustomer}
              prescriptions={prescriptions}
              onPrescriptionAdded={onPrescriptionAdded}
              onPrescriptionRemoved={onPrescriptionRemoved}
              linkedPrescriptionIds={linkedPrescriptionIds}
              products={products}
              onAddToCart={(product, qty) => addToCart(product, qty || 1)}
            />
          </div>

          {/* Column headers */}
          <div className="grid grid-cols-[1fr_64px_56px_58px_24px] gap-1.5 px-4 py-1.5 border-y bg-secondary/60 text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Description</span><span className="text-center">Qty</span><span className="text-right">Rate</span><span className="text-right">Total</span><span></span>
          </div>

          {/* Compact bill rows */}
          <div className="flex-1 overflow-y-auto min-h-[90px]">
            {cart.length === 0 ? (
              <div className="text-center text-muted-foreground py-10 text-sm">No items yet — tap a product</div>
            ) : cart.map(item => (
              <div key={item.batch_id} className="grid grid-cols-[1fr_64px_56px_58px_24px] gap-1.5 items-center px-4 py-2 border-b text-[11.5px]">
                <span className="font-bold text-[11px] uppercase tracking-wide truncate" title={`${item.product_name} · ${item.batch_no}`}>{item.product_name}</span>
                <span className="flex items-center justify-center gap-1">
                  <button onClick={() => updateQuantity(item.batch_id, -1)} disabled={processing} className="w-5 h-5 rounded-full border grid place-items-center hover:bg-secondary"><Minus className="w-2.5 h-2.5" /></button>
                  <span className="font-extrabold w-4 text-center tabular-nums">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.batch_id, 1)} disabled={processing} className="w-5 h-5 rounded-full grid place-items-center bg-primary text-primary-foreground"><Plus className="w-2.5 h-2.5" /></button>
                </span>
                <span className="text-right text-muted-foreground tabular-nums">{(item.unit_price || 0).toLocaleString()}</span>
                <span className="text-right font-bold tabular-nums">{(item.total || 0).toLocaleString()}</span>
                <button onClick={() => removeFromCart(item.batch_id)} disabled={processing} className="w-5 h-5 grid place-items-center rounded text-muted-foreground hover:text-danger hover:bg-danger/10">
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Totals + payment */}
          <div className="border-t px-4 pt-2.5 pb-3 space-y-2.5 flex-shrink-0">
            <DiscountInput subtotal={subtotal} appliedDiscount={appliedDiscount} onApply={setAppliedDiscount} onRemove={() => setAppliedDiscount(null)} />
            <div className="text-[12.5px] space-y-0.5">
              <div className="flex justify-between text-muted-foreground"><span>Sub Total</span><span className="tabular-nums">{ksh(subtotal)}</span></div>
              {discountAmount > 0 && <div className="flex justify-between text-success"><span>Discount</span><span className="tabular-nums">-{ksh(discountAmount)}</span></div>}
              <div className="flex justify-between text-muted-foreground"><span>VAT</span><span className="tabular-nums">{ksh(totalTax)}</span></div>
              <div className="flex justify-between items-baseline font-extrabold pt-1.5 mt-1 border-t border-dashed"><span>Total</span><span className="text-primary text-lg tabular-nums">{ksh(grandTotal)}</span></div>
            </div>

            {/* Payment rails */}
            <div className="grid grid-cols-4 gap-1.5">
              {RAILS.map(pm => (
                <button
                  key={pm.value}
                  onClick={() => { setPaymentMethod(pm.value); if (stk.status === "failed") setStk({ status: "idle" }); }}
                  disabled={processing}
                  className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl border text-center transition-all ${
                    paymentMethod === pm.value ? "border-primary bg-primary/10" : "hover:bg-secondary"
                  }`}
                >
                  <pm.icon className={`w-4 h-4 ${paymentMethod === pm.value ? "text-primary" : "text-muted-foreground"}`} />
                  <span className={`text-[11px] font-bold ${paymentMethod === pm.value ? "text-primary" : ""}`}>{pm.label}</span>
                  <span className="text-[8.5px] text-muted-foreground leading-none">{pm.sub}</span>
                </button>
              ))}
            </div>

            {/* M-Pesa STK */}
            {paymentMethod === "mpesa" && (
              <div className="space-y-1.5">
                <Input
                  placeholder="Customer phone — 07XX XXX XXX"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  disabled={processing}
                  className="h-9 text-sm"
                />
                {(stk.status === "sending" || stk.status === "waiting") && (
                  <div className="flex items-center gap-2 text-[11.5px] font-semibold text-warning bg-warning/10 rounded-lg px-2.5 py-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" />
                    <span className="flex-1">{stk.status === "sending" ? "Sending M-Pesa prompt…" : "Prompt sent — waiting for customer PIN…"}</span>
                    <button onClick={cancelStk} className="p-0.5 rounded hover:bg-warning/20" title="Cancel"><X className="w-3.5 h-3.5" /></button>
                  </div>
                )}
                {stk.status === "paid" && (
                  <div className="flex items-center gap-2 text-[11.5px] font-semibold text-success bg-success/10 rounded-lg px-2.5 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Paid — ref {stk.receipt}
                  </div>
                )}
                {stk.status === "failed" && (
                  <div className="text-[11.5px] font-semibold text-danger bg-danger/10 rounded-lg px-2.5 py-2">
                    {stk.error || "Payment failed."} Try again.
                  </div>
                )}
              </div>
            )}
            {(paymentMethod === "card" || paymentMethod === "other") && (
              <Input placeholder="Transaction reference (optional)" value={paymentReference} onChange={e => setPaymentReference(e.target.value)} className="h-9 text-sm" />
            )}

            {!activeShift && (
              <Link to="/shifts" className="block text-center text-[11.5px] font-semibold text-warning bg-warning/10 rounded-lg px-2.5 py-2 hover:bg-warning/20 transition-colors">
                No open shift — open one in Shifts &amp; Till to sell
              </Link>
            )}
            {activeShift && rxMissing && (
              <div className="flex items-start gap-2 text-[11.5px] font-semibold text-danger bg-danger/10 rounded-lg px-2.5 py-2">
                <ShieldAlert className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                <span>Prescription required for {rxItems.map(i => i.product_name).join(", ")}. Attach one above to continue.</span>
              </div>
            )}
            <Button
              onClick={handleCheckout}
              disabled={cart.length === 0 || processing || !activeShift || rxMissing}
              className="w-full h-12 text-base font-bold gap-2 rounded-xl shadow-[0_12px_24px_-12px_hsl(24_95%_53%/0.8)]"
            >
              {!activeShift ? "Open a shift to sell"
                : rxMissing ? "Attach prescription to continue"
                : processing
                ? (paymentMethod === "mpesa" && stk.status === "waiting" ? "Waiting for M-Pesa…" : "Processing…")
                : paymentMethod === "mpesa" ? `Send prompt & charge ${ksh(grandTotal)}` : `Complete Sale — ${ksh(grandTotal)}`}
            </Button>
          </div>
        </aside>
      </div>

      <QRScanner open={scannerOpen} onScan={handleScan} onClose={() => setScannerOpen(false)} />
      <InvoiceDialog sale={lastSale} open={showReceipt} onOpenChange={setShowReceipt} />
    </div>
  );
}

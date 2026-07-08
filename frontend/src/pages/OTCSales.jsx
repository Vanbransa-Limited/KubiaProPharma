import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Search, Scan, Plus, Minus, Trash2, ShoppingCart, Banknote, Check, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import QRScanner from "@/components/shared/QRScanner";
import PageHeader from "@/components/shared/PageHeader";
import { getEffectiveTaxRate } from "@/utils/vat";
import moment from "moment";

export default function OTCSales() {
  const [products, setProducts] = useState([]);
  const [batches, setBatches] = useState([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastSale, setLastSale] = useState(null);
  const searchRef = useRef(null);
  const { toast } = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const [p, b] = await Promise.all([
          base44.entities.Product.filter({ status: "active" }, "name", 500),
          base44.entities.Batch.filter({ status: "available" }, "expiry_date", 500),
        ]);
        // OTC products: non-prescription items
        setProducts(p.filter(prod => !prod.is_prescription_required));
        setBatches(b);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const otcProducts = products;
  const filtered = otcProducts.filter(p =>
    !search || p.name?.toLowerCase().includes(search.toLowerCase()) || p.sku?.toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (product) => {
    const productBatches = batches
      .filter(b => b.product_id === product.id && b.quantity_available > 0)
      .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));

    if (productBatches.length === 0) {
      toast({ title: "Out of stock", description: product.name, variant: "destructive" });
      return;
    }

    const batch = productBatches[0];
    const existing = cart.find(c => c.batch_id === batch.id);

    if (existing) {
      if (existing.quantity >= batch.quantity_available) {
        toast({ title: "Max quantity reached", variant: "destructive" });
        return;
      }
      setCart(cart.map(c => c.batch_id === batch.id ? {
        ...c, quantity: c.quantity + 1,
        total: (c.quantity + 1) * c.unit_price
      } : c));
    } else {
      const taxRate = getEffectiveTaxRate(product);
      setCart([...cart, {
        product_id: product.id, product_name: product.name,
        batch_id: batch.id, batch_no: batch.batch_no,
        quantity: 1, unit_price: product.selling_price,
        tax_rate: taxRate,
        tax_amount: (product.selling_price * taxRate) / 100,
        total: product.selling_price,
      }]);
    }
    setSearch("");
    searchRef.current?.focus();
  };

  const updateQty = (batchId, delta) => {
    setCart(cart.map(c => {
      if (c.batch_id !== batchId) return c;
      const batch = batches.find(b => b.id === batchId);
      const newQty = Math.max(1, Math.min(c.quantity + delta, batch?.quantity_available || 999));
      return { ...c, quantity: newQty, total: newQty * c.unit_price };
    }));
  };

  const handleScan = (val) => {
    setScannerOpen(false);
    const product = products.find(p => p.sku?.toLowerCase() === val.toLowerCase());
    if (product) { addToCart(product); toast({ title: "Product found", description: product.name }); }
    else toast({ title: "Not found", description: val, variant: "destructive" });
  };

  const subtotal = cart.reduce((s, c) => s + c.total, 0);
  const totalTax = cart.reduce((s, c) => s + (c.tax_amount || 0) * c.quantity, 0);
  const grandTotal = subtotal + totalTax;

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setProcessing(true);
    try {
      const user = await base44.auth.me();
      const invoiceNumber = `OTC-${Date.now().toString(36).toUpperCase()}`;
      const sale = await base44.entities.Sale.create({
        invoice_number: invoiceNumber, customer_id: "", customer_name: "OTC Walk-in",
        items: cart, subtotal, total_tax: totalTax, grand_total: grandTotal,
        payment_method: "cash", payment_status: "paid",
        cashier_name: user?.full_name || "Staff", status: "completed",
        notes: "Over-the-counter sale",
      });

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

      setLastSale({ ...sale, items: cart, grand_total: grandTotal });
      setShowReceipt(true);
      setCart([]);
      toast({ title: "OTC Sale completed", description: invoiceNumber });

      const [p, b] = await Promise.all([
        base44.entities.Product.filter({ status: "active" }, "name", 500),
        base44.entities.Batch.filter({ status: "available" }, "expiry_date", 500),
      ]);
      setProducts(p.filter(prod => !prod.is_prescription_required));
      setBatches(b);
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally { setProcessing(false); }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="h-screen flex flex-col">
      <div className="px-6 pt-6 pb-3 border-b bg-card">
        <PageHeader title="OTC Sales Counter" subtitle="Quick over-the-counter sales — no prescription required">
          <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-medium flex items-center gap-1">
            <Zap className="w-3.5 h-3.5" /> Express Checkout
          </span>
        </PageHeader>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Product Grid */}
        <div className="flex-1 flex flex-col overflow-hidden border-r">
          <div className="p-4 border-b bg-card">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input ref={searchRef} placeholder="Search OTC products or scan..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-11 text-base" autoFocus />
              </div>
              <Button variant="outline" size="icon" className="h-11 w-11" onClick={() => setScannerOpen(true)}>
                <Scan className="w-5 h-5" />
              </Button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
              {filtered.map(p => {
                const available = batches.filter(b => b.product_id === p.id && b.quantity_available > 0).reduce((s, b) => s + b.quantity_available, 0);
                return (
                  <button key={p.id} onClick={() => addToCart(p)} disabled={available <= 0}
                    className={`p-3 rounded-xl border text-left transition-all hover:shadow-md hover:border-primary/30 ${available <= 0 ? "opacity-40 cursor-not-allowed" : "bg-card cursor-pointer"}`}>
                    <p className="font-medium text-sm leading-tight line-clamp-2">{p.name}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="font-bold text-primary text-sm">KSh {(p.selling_price || 0).toLocaleString()}</span>
                      <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${available > 10 ? "bg-emerald-50 text-emerald-700" : available > 0 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-600"}`}>{available}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            {filtered.length === 0 && (
              <div className="text-center text-muted-foreground py-20">
                <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No OTC products found</p>
              </div>
            )}
          </div>
        </div>

        {/* Cart */}
        <div className="w-[340px] flex flex-col bg-card border-l">
          <div className="p-4 border-b">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold flex items-center gap-2"><ShoppingCart className="w-4 h-4" /> Cart ({cart.length})</h2>
              {cart.length > 0 && <button onClick={() => setCart([])} className="text-xs text-red-500 font-medium">Clear</button>}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {cart.length === 0 ? (
              <div className="text-center text-muted-foreground py-12 text-sm">Cart is empty</div>
            ) : cart.map(item => (
              <div key={item.batch_id} className="p-3 rounded-lg border bg-muted/30">
                <div className="flex items-start justify-between">
                  <p className="font-medium text-sm truncate flex-1">{item.product_name}</p>
                  <button onClick={() => setCart(cart.filter(c => c.batch_id !== item.batch_id))} className="p-1 hover:bg-red-50 rounded ml-1">
                    <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  </button>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-2">
                    <button onClick={() => updateQty(item.batch_id, -1)} className="w-7 h-7 rounded-md border flex items-center justify-center hover:bg-muted"><Minus className="w-3 h-3" /></button>
                    <span className="text-sm font-semibold w-8 text-center">{item.quantity}</span>
                    <button onClick={() => updateQty(item.batch_id, 1)} className="w-7 h-7 rounded-md border flex items-center justify-center hover:bg-muted"><Plus className="w-3 h-3" /></button>
                  </div>
                  <span className="font-semibold text-sm">KSh {item.total.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="p-4 border-t space-y-3">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>KSh {subtotal.toLocaleString()}</span></div>
              <div className="flex justify-between text-muted-foreground"><span>Tax</span><span>KSh {totalTax.toLocaleString()}</span></div>
              <div className="flex justify-between font-bold text-lg pt-1 border-t"><span>Total</span><span>KSh {grandTotal.toLocaleString()}</span></div>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-amber-50 p-2.5 rounded-lg">
              <Banknote className="w-4 h-4 text-amber-600" /> Cash payment — express checkout
            </div>
            <Button onClick={handleCheckout} disabled={cart.length === 0 || processing} className="w-full h-12 text-base font-semibold gap-2">
              {processing ? "Processing..." : <><Check className="w-4 h-4" /> Complete Sale</>}
            </Button>
          </div>
        </div>
      </div>

      <QRScanner open={scannerOpen} onScan={handleScan} onClose={() => setScannerOpen(false)} />

      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-center">OTC Sale Complete ✓</DialogTitle></DialogHeader>
          {lastSale && (
            <div className="text-center space-y-4 mt-2">
              <div className="p-4 bg-muted/30 rounded-xl space-y-2 text-sm">
                <p className="font-mono font-bold text-lg">{lastSale.invoice_number}</p>
                <p className="text-muted-foreground">OTC Walk-in · {moment(lastSale.created_date).format("h:mm A")}</p>
                <div className="border-t pt-2 mt-2 space-y-1">
                  {lastSale.items?.map((item, i) => (
                    <div key={i} className="flex justify-between"><span>{item.product_name} × {item.quantity}</span><span>KSh {item.total.toLocaleString()}</span></div>
                  ))}
                </div>
                <div className="border-t pt-2 flex justify-between font-bold text-base"><span>Total</span><span>KSh {lastSale.grand_total?.toLocaleString()}</span></div>
              </div>
              <Button onClick={() => setShowReceipt(false)} className="w-full">New Sale</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
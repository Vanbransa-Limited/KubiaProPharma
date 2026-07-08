import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Truck, Plus, Search, Eye, Check, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import PageHeader from "@/components/shared/PageHeader";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";

export default function Purchases() {
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [form, setForm] = useState({ supplier_id: "", items: [], expected_date: "", notes: "" });
  const [currentItem, setCurrentItem] = useState({ product_id: "", quantity: 0, unit_price: 0 });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    try {
      const [o, s, p] = await Promise.all([
        base44.entities.PurchaseOrder.list("-created_date", 200),
        base44.entities.Supplier.filter({ status: "active" }, "name", 200),
        base44.entities.Product.filter({ status: "active" }, "name", 200),
      ]);
      setOrders(o);
      setSuppliers(s);
      setProducts(p);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtered = orders.filter(o =>
    !search || o.po_number?.toLowerCase().includes(search.toLowerCase()) || o.supplier_name?.toLowerCase().includes(search.toLowerCase())
  );

  const addItemToOrder = () => {
    if (!currentItem.product_id || !currentItem.quantity) return;
    const product = products.find(p => p.id === currentItem.product_id);
    const item = {
      product_id: currentItem.product_id,
      product_name: product?.name || "",
      quantity: currentItem.quantity,
      unit_price: currentItem.unit_price || product?.purchase_price || 0,
      total: currentItem.quantity * (currentItem.unit_price || product?.purchase_price || 0),
    };
    setForm(prev => ({ ...prev, items: [...prev.items, item] }));
    setCurrentItem({ product_id: "", quantity: 0, unit_price: 0 });
  };

  const handleCreate = async () => {
    const supplier = suppliers.find(s => s.id === form.supplier_id);
    if (!form.supplier_id || form.items.length === 0) {
      toast({ title: "Select a supplier and add items", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const total = form.items.reduce((s, i) => s + i.total, 0);
      await base44.entities.PurchaseOrder.create({
        po_number: `PO-${Date.now().toString(36).toUpperCase()}`,
        supplier_id: form.supplier_id,
        supplier_name: supplier?.name || "",
        items: form.items,
        subtotal: total,
        total_amount: total,
        expected_date: form.expected_date,
        notes: form.notes,
        status: "draft",
      });
      toast({ title: "Purchase order created" });
      setShowForm(false);
      setForm({ supplier_id: "", items: [], expected_date: "", notes: "" });
      load();
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const markSent = async (order) => {
    if (!confirm(`Send PO ${order.po_number} to ${order.supplier_name}? An email will be sent to the supplier.`)) return;
    try {
      await base44.entities.PurchaseOrder.update(order.id, { status: "sent" });
      toast({ title: "PO sent to supplier", description: "Email will be delivered shortly" });
      load();
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const markReceived = async (order) => {
    if (!confirm("Mark this order as received? This will add stock.")) return;
    try {
      await base44.entities.PurchaseOrder.update(order.id, { status: "received" });
      toast({ title: "Order marked as received" });
      load();
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="p-6 space-y-5 max-w-[1400px]">
      <PageHeader title="Purchase Orders" subtitle={`${orders.length} orders`}>
        <Button onClick={() => { setForm({ supplier_id: "", items: [], expected_date: "", notes: "" }); setShowForm(true); }} className="gap-2">
          <Plus className="w-4 h-4" /> New Order
        </Button>
      </PageHeader>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search orders..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <div className="bg-card rounded-xl border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left p-3 font-medium text-muted-foreground">PO Number</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Supplier</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Date</th>
                <th className="text-right p-3 font-medium text-muted-foreground">Items</th>
                <th className="text-right p-3 font-medium text-muted-foreground">Total</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                <th className="text-right p-3 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No orders found</td></tr>
              ) : filtered.map(o => (
                <tr key={o.id} className="border-b last:border-0 hover:bg-muted/20">
                  <td className="p-3 font-mono text-xs font-medium">{o.po_number}</td>
                  <td className="p-3">{o.supplier_name}</td>
                  <td className="p-3 text-muted-foreground">{moment(o.created_date).format("DD MMM YYYY")}</td>
                  <td className="p-3 text-right">{o.items?.length || 0}</td>
                  <td className="p-3 text-right font-semibold">KSh {(o.total_amount || 0).toLocaleString()}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      o.status === "received" ? "bg-emerald-50 text-emerald-700" :
                      o.status === "sent" || o.status === "confirmed" ? "bg-blue-50 text-blue-700" :
                      o.status === "cancelled" ? "bg-red-50 text-red-700" :
                      "bg-gray-100 text-gray-600"
                    }`}>{o.status}</span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => setSelectedOrder(o)} className="p-1.5 rounded-lg hover:bg-muted"><Eye className="w-3.5 h-3.5 text-muted-foreground" /></button>
                      {o.status === "draft" && (
                        <button onClick={() => markSent(o)} className="p-1.5 rounded-lg hover:bg-blue-50" title="Send to supplier"><Mail className="w-3.5 h-3.5 text-blue-600" /></button>
                      )}
                      {o.status !== "received" && o.status !== "cancelled" && (
                        <button onClick={() => markReceived(o)} className="p-1.5 rounded-lg hover:bg-emerald-50" title="Mark received"><Check className="w-3.5 h-3.5 text-emerald-600" /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create PO Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>New Purchase Order</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Supplier *</Label>
              <Select value={form.supplier_id} onValueChange={v => setForm(prev => ({ ...prev, supplier_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                <SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Expected Date</Label>
              <Input type="date" value={form.expected_date} onChange={e => setForm(prev => ({ ...prev, expected_date: e.target.value }))} />
            </div>

            {/* Add items */}
            <div className="border rounded-lg p-3 space-y-3">
              <p className="text-sm font-medium">Add Items</p>
              <div className="grid grid-cols-3 gap-2">
                <Select value={currentItem.product_id} onValueChange={v => setCurrentItem(prev => ({ ...prev, product_id: v }))}>
                  <SelectTrigger className="text-sm"><SelectValue placeholder="Product" /></SelectTrigger>
                  <SelectContent>{products.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
                <Input type="number" placeholder="Qty" value={currentItem.quantity || ""} onChange={e => setCurrentItem(prev => ({ ...prev, quantity: Number(e.target.value) }))} />
                <Button variant="outline" size="sm" onClick={addItemToOrder}>Add</Button>
              </div>
              {form.items.length > 0 && (
                <div className="space-y-1">
                  {form.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm p-2 bg-muted/30 rounded">
                      <span>{item.product_name} × {item.quantity}</span>
                      <span className="font-medium">KSh {item.total.toLocaleString()}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-semibold text-sm pt-2 border-t">
                    <span>Total</span>
                    <span>KSh {form.items.reduce((s, i) => s + i.total, 0).toLocaleString()}</span>
                  </div>
                </div>
              )}
            </div>
            <div><Label>Notes</Label><Input value={form.notes} onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))} /></div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving}>{saving ? "Creating..." : "Create Order"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={!!selectedOrder} onOpenChange={() => setSelectedOrder(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Order Details</DialogTitle></DialogHeader>
          {selectedOrder && (
            <div className="space-y-3 mt-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">PO Number</span><span className="font-mono">{selectedOrder.po_number}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Supplier</span><span>{selectedOrder.supplier_name}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Status</span><span className="capitalize">{selectedOrder.status}</span></div>
              <div className="border-t pt-3 space-y-2">
                {selectedOrder.items?.map((item, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{item.product_name} × {item.quantity}</span>
                    <span>KSh {(item.total || 0).toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="border-t pt-2 flex justify-between font-bold"><span>Total</span><span>KSh {(selectedOrder.total_amount || 0).toLocaleString()}</span></div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
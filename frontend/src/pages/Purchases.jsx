import React, { useState, useEffect } from "react";
import DataTable, { facetOptions } from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { Truck, Plus, Search, Eye, Check, Mail, Clock, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";
import { toUserMessage } from "@/lib/errors";


const statusTone = (s) =>
  s === "received" ? "success" :
  s === "sent" || s === "confirmed" ? "primary" :
  s === "cancelled" ? "danger" : "muted";

export default function Purchases() {
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState([]);
  const [supplierFilter, setSupplierFilter] = useState([]);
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
        db.entities.PurchaseOrder.list("-created_date", 200),
        db.entities.Supplier.filter({ status: "active" }, "name", 200),
        db.entities.Product.filter({ status: "active" }, "name", 200),
      ]);
      setOrders(o);
      setSuppliers(s);
      setProducts(p);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtered = orders.filter(o =>
    (!statusFilter.length || statusFilter.includes(o.status)) &&
    (!supplierFilter.length || supplierFilter.includes(o.supplier_name)) &&
    (!search || o.po_number?.toLowerCase().includes(search.toLowerCase()) || o.supplier_name?.toLowerCase().includes(search.toLowerCase()))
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
      await db.entities.PurchaseOrder.create({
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
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally { setSaving(false); }
  };

  const markSent = async (order) => {
    if (!confirm(`Send PO ${order.po_number} to ${order.supplier_name}? An email will be sent to the supplier.`)) return;
    try {
      await db.entities.PurchaseOrder.update(order.id, { status: "sent" });
      toast({ title: "PO sent to supplier", description: "Email will be delivered shortly" });
      load();
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    }
  };

  const markReceived = async (order) => {
    if (!confirm("Mark this order as received? This will add stock.")) return;
    try {
      await db.entities.PurchaseOrder.update(order.id, { status: "received" });
      toast({ title: "Order marked as received" });
      load();
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  const draftCount = orders.filter(o => o.status === "draft").length;
  const receivedCount = orders.filter(o => o.status === "received").length;
  const totalValue = orders.filter(o => o.status !== "cancelled").reduce((s, o) => s + (o.total_amount || 0), 0);

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Purchase Orders" subtitle={`${orders.length} orders`}>
        <Button onClick={() => { setForm({ supplier_id: "", items: [], expected_date: "", notes: "" }); setShowForm(true); }} className="gap-2">
          <Plus className="w-4 h-4" /> New Order
        </Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Total orders", value: orders.length, icon: Truck, chip: "bg-primary/10 text-primary" },
        { label: "Draft", value: draftCount, icon: Clock, chip: "bg-warning/10 text-warning" },
        { label: "Received", value: receivedCount, icon: Check, chip: "bg-success/10 text-success" },
        { label: "Order value", value: `KSh ${totalValue.toLocaleString()}`, icon: Coins, chip: "bg-primary/10 text-primary" },
      ]} />


      <DataTable
        search={
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search orders..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
        }
        rows={filtered}
        columns={[
          { key: "po", header: "PO Number", className: "font-mono text-xs font-medium", render: (o) => o.po_number },
          {
            key: "supplier", grow: true,
            header: "Supplier",
            render: (o) => o.supplier_name,
            filter: {
              label: "Supplier",
              values: supplierFilter,
              onValuesChange: setSupplierFilter,
              searchable: true,
              options: facetOptions(orders, (o) => o.supplier_name),
            },
          },
          { key: "date", header: "Date", className: "text-muted-foreground", render: (o) => moment(o.created_date).format("DD MMM YYYY") },
          { key: "items", header: "Items", headClassName: "text-right", className: "text-right tabular-nums", render: (o) => o.items?.length || 0 },
          { key: "total", header: "Total", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (o) => "KSh " + (o.total_amount || 0).toLocaleString() },
          {
            key: "status",
            header: "Status",
            render: (o) => <Pill tone={statusTone(o.status)}>{o.status}</Pill>,
            filter: {
              label: "Status",
              values: statusFilter,
              onValuesChange: setStatusFilter,
              options: facetOptions(orders, (o) => o.status),
            },
          },
          {
            key: "actions",
            header: "Actions",
            headClassName: "text-right",
            className: "text-right",
            render: (o) => (
              <div className="flex items-center justify-end gap-1">
                <button onClick={() => setSelectedOrder(o)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors" title="View"><Eye className="w-3.5 h-3.5 text-muted-foreground" /></button>
                {o.status === "draft" && (
                  <button onClick={() => markSent(o)} className="p-1.5 rounded-lg hover:bg-primary/10 transition-colors" title="Send to supplier"><Mail className="w-3.5 h-3.5 text-primary" /></button>
                )}
                {o.status !== "received" && o.status !== "cancelled" && (
                  <button onClick={() => markReceived(o)} className="p-1.5 rounded-lg hover:bg-success/10 transition-colors" title="Mark received"><Check className="w-3.5 h-3.5 text-success" /></button>
                )}
              </div>
            ),
          },
        ]}
        renderCard={(o) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[12.5px] font-semibold truncate">{o.po_number}</p>
              <p className="text-[12.5px] truncate">{o.supplier_name}</p>
              <p className="text-[11.5px] text-muted-foreground">{moment(o.created_date).format("DD MMM YYYY")} · {o.items?.length || 0} items</p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-bold tabular-nums">KSh {(o.total_amount || 0).toLocaleString()}</p>
              <Pill tone={statusTone(o.status)}>{o.status}</Pill>
            </div>
          </div>
        )}
        empty={<div className="p-8 text-center text-muted-foreground">No orders found</div>}
      />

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
            <div className="border rounded-xl p-3 space-y-3">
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
                    <div key={i} className="flex justify-between text-sm p-2 bg-secondary/60 rounded-lg">
                      <span>{item.product_name} × {item.quantity}</span>
                      <span className="font-medium tabular-nums">KSh {item.total.toLocaleString()}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-semibold text-sm pt-2 border-t">
                    <span>Total</span>
                    <span className="tabular-nums">KSh {form.items.reduce((s, i) => s + i.total, 0).toLocaleString()}</span>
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
              <div className="flex justify-between items-center"><span className="text-muted-foreground">Status</span><Pill tone={statusTone(selectedOrder.status)}>{selectedOrder.status}</Pill></div>
              <div className="border-t pt-3 space-y-2">
                {selectedOrder.items?.map((item, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{item.product_name} × {item.quantity}</span>
                    <span className="tabular-nums">KSh {(item.total || 0).toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="border-t pt-2 flex justify-between font-bold"><span>Total</span><span className="tabular-nums">KSh {(selectedOrder.total_amount || 0).toLocaleString()}</span></div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

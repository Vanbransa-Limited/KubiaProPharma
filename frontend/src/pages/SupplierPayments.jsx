import React, { useState, useEffect } from "react";
import DataTable, { facetOptions } from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { Plus, Trash2, CreditCard, TrendingDown, AlertCircle, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";
import { toUserMessage } from "@/lib/errors";

const card = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

export default function SupplierPayments() {
  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [payMethodFilter, setPayMethodFilter] = useState([]);
  const [paySupplierFilter, setPaySupplierFilter] = useState([]);
  const [form, setForm] = useState({ supplier_id: "", supplier_name: "", amount: "", payment_date: moment().format("YYYY-MM-DD"), payment_method: "bank", reference: "", po_id: "", po_number: "", notes: "" });
  const { toast } = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const [p, o, s] = await Promise.all([
        db.entities.SupplierPayment.list("-payment_date", 200),
        db.entities.PurchaseOrder.list("-created_date", 200),
        db.entities.Supplier.list("-created_date", 100),
      ]);
      setPayments(p); setOrders(o); setSuppliers(s);
    } catch (e) { toast({ title: "Error", description: toUserMessage(e), variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const create = async () => {
    try {
      const supplier = suppliers.find(s => s.id === form.supplier_id);
      await db.entities.SupplierPayment.create({
        ...form,
        supplier_name: supplier?.name || form.supplier_name,
        amount: parseFloat(form.amount),
      });
      toast({ title: "Payment recorded" });
      setShowAdd(false);
      setForm({ supplier_id: "", supplier_name: "", amount: "", payment_date: moment().format("YYYY-MM-DD"), payment_method: "bank", reference: "", po_id: "", po_number: "", notes: "" });
      load();
    } catch (e) { toast({ title: "Error", description: toUserMessage(e), variant: "destructive" }); }
  };

  const remove = async (id) => {
    await db.entities.SupplierPayment.delete(id);
    setPayments(payments.filter(p => p.id !== id));
    toast({ title: "Payment deleted" });
  };

  // Calculate outstanding per supplier
  const outstanding = suppliers.map(s => {
    const poTotal = orders.filter(o => o.supplier_id === s.id && o.status !== "cancelled").reduce((sum, o) => sum + (o.total_amount || 0), 0);
    const paidTotal = payments.filter(p => p.supplier_id === s.id).reduce((sum, p) => sum + (p.amount || 0), 0);
    return { name: s.name, outstanding: poTotal - paidTotal, poTotal, paidTotal };
  }).filter(s => s.outstanding > 0).sort((a, b) => b.outstanding - a.outstanding);

  const totalOutstanding = outstanding.reduce((s, o) => s + o.outstanding, 0);
  const totalPaid = payments.reduce((s, p) => s + (p.amount || 0), 0);

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Supplier Payments" subtitle="Track payables and payment status per supplier">
        <Button className="gap-2" onClick={() => setShowAdd(true)}><Plus className="w-4 h-4" /> Record Payment</Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Total outstanding", value: `KSh ${totalOutstanding.toLocaleString()}`, icon: AlertCircle, chip: "bg-danger/10 text-danger" },
        { label: "Total paid", value: `KSh ${totalPaid.toLocaleString()}`, icon: CreditCard, chip: "bg-success/10 text-success" },
        { label: "Suppliers owed", value: outstanding.length, icon: TrendingDown, chip: "bg-warning/10 text-warning" },
        { label: "Payments recorded", value: payments.length, icon: Receipt, chip: "bg-primary/10 text-primary" },
      ]} />

      {outstanding.length > 0 && (
        <DataTable
          rows={outstanding}
          rowKey={(o) => o.name}
          columns={[
            { key: "name", header: "Supplier", className: "font-medium", render: (o) => o.name },
            { key: "po", header: "PO Total", headClassName: "text-right", className: "text-right tabular-nums", render: (o) => "KSh " + o.poTotal.toLocaleString() },
            { key: "paid", header: "Paid", headClassName: "text-right", className: "text-right text-success tabular-nums", render: (o) => "KSh " + o.paidTotal.toLocaleString() },
            { key: "out", header: "Outstanding", headClassName: "text-right", className: "text-right font-semibold text-danger tabular-nums", render: (o) => "KSh " + o.outstanding.toLocaleString() },
          ]}
          renderCard={(o) => (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold truncate">{o.name}</p>
                <p className="text-[11.5px] text-muted-foreground">PO KSh {o.poTotal.toLocaleString()} · paid KSh {o.paidTotal.toLocaleString()}</p>
              </div>
              <p className="font-bold text-danger tabular-nums shrink-0">KSh {o.outstanding.toLocaleString()}</p>
            </div>
          )}
          empty={<div className="p-8 text-center text-muted-foreground">Nothing outstanding</div>}
        />
      )}

      <div className={`${card} overflow-hidden`}>
        <div className="p-4 border-b"><h3 className="text-sm font-semibold">Payment History</h3></div>
        <DataTable
          className="rounded-none border-0"
          rows={payments.filter((p) =>
            (!payMethodFilter.length || payMethodFilter.includes(p.payment_method)) &&
            (!paySupplierFilter.length || paySupplierFilter.includes(p.supplier_name)))}
          columns={[
            { key: "date", header: "Date", render: (p) => moment(p.payment_date).format("DD MMM YYYY") },
            {
              key: "supplier", grow: true,
              header: "Supplier",
              className: "font-medium",
              render: (p) => p.supplier_name,
              filter: {
                label: "Supplier",
                values: paySupplierFilter,
                onValuesChange: setPaySupplierFilter,
                searchable: true,
                options: facetOptions(payments, (p) => p.supplier_name),
              },
            },
            { key: "po", header: "PO Ref", className: "text-muted-foreground", render: (p) => p.po_number || "—" },
            { key: "amount", header: "Amount", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (p) => "KSh " + (p.amount || 0).toLocaleString() },
            {
              key: "method",
              header: "Method",
              className: "capitalize text-muted-foreground",
              render: (p) => p.payment_method,
              filter: {
                label: "Method",
                values: payMethodFilter,
                onValuesChange: setPayMethodFilter,
                options: facetOptions(payments, (p) => p.payment_method, (v) => String(v).charAt(0).toUpperCase() + String(v).slice(1)),
              },
            },
            { key: "ref", header: "Reference", className: "text-muted-foreground", render: (p) => p.reference || "—" },
            {
              key: "actions",
              header: "",
              headClassName: "w-[52px]",
              render: (p) => (
                <button onClick={() => remove(p.id)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-danger/10 hover:text-danger transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
              ),
            },
          ]}
          renderCard={(p) => (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold truncate">{p.supplier_name}</p>
                <p className="text-[11.5px] text-muted-foreground">{moment(p.payment_date).format("DD MMM YYYY")} · <span className="capitalize">{p.payment_method}</span></p>
                <p className="text-[11.5px] text-muted-foreground truncate">{p.po_number || "—"}</p>
              </div>
              <p className="font-bold tabular-nums shrink-0">KSh {(p.amount || 0).toLocaleString()}</p>
            </div>
          )}
          empty={<div className="p-8 text-center text-muted-foreground">No payments recorded</div>}
        />
      </div>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record Supplier Payment</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Label className="text-xs">Supplier</Label>
              <Select value={form.supplier_id} onValueChange={v => setForm({...form, supplier_id: v})}>
                <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                <SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Amount (KSh)</Label><Input type="number" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} /></div>
            <div><Label className="text-xs">Payment Date</Label><Input type="date" value={form.payment_date} onChange={e => setForm({...form, payment_date: e.target.value})} /></div>
            <div><Label className="text-xs">Payment Method</Label>
              <Select value={form.payment_method} onValueChange={v => setForm({...form, payment_method: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["cash","bank","mpesa","cheque","card"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Reference</Label><Input value={form.reference} onChange={e => setForm({...form, reference: e.target.value})} /></div>
            <div className="col-span-2"><Label className="text-xs">PO Number (optional)</Label><Input value={form.po_number} onChange={e => setForm({...form, po_number: e.target.value})} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button><Button onClick={create}>Record Payment</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

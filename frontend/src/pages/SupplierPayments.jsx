import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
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

const card = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

export default function SupplierPayments() {
  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ supplier_id: "", supplier_name: "", amount: "", payment_date: moment().format("YYYY-MM-DD"), payment_method: "bank", reference: "", po_id: "", po_number: "", notes: "" });
  const { toast } = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const [p, o, s] = await Promise.all([
        base44.entities.SupplierPayment.list("-payment_date", 200),
        base44.entities.PurchaseOrder.list("-created_date", 200),
        base44.entities.Supplier.list("-created_date", 100),
      ]);
      setPayments(p); setOrders(o); setSuppliers(s);
    } catch (e) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const create = async () => {
    try {
      const supplier = suppliers.find(s => s.id === form.supplier_id);
      await base44.entities.SupplierPayment.create({
        ...form,
        supplier_name: supplier?.name || form.supplier_name,
        amount: parseFloat(form.amount),
      });
      toast({ title: "Payment recorded" });
      setShowAdd(false);
      setForm({ supplier_id: "", supplier_name: "", amount: "", payment_date: moment().format("YYYY-MM-DD"), payment_method: "bank", reference: "", po_id: "", po_number: "", notes: "" });
      load();
    } catch (e) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
  };

  const remove = async (id) => {
    await base44.entities.SupplierPayment.delete(id);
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
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px]">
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
        <div className={`${card} overflow-hidden`}>
          <div className="p-4 border-b"><h3 className="text-sm font-semibold">Outstanding Balances</h3></div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-secondary/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground"><th className="p-3 font-semibold">Supplier</th><th className="p-3 font-semibold text-right">PO Total</th><th className="p-3 font-semibold text-right">Paid</th><th className="p-3 font-semibold text-right">Outstanding</th></tr></thead>
              <tbody>
                {outstanding.map((o, i) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-background">
                    <td className="p-3 font-medium">{o.name}</td>
                    <td className="p-3 text-right tabular-nums">KSh {o.poTotal.toLocaleString()}</td>
                    <td className="p-3 text-right text-success tabular-nums">KSh {o.paidTotal.toLocaleString()}</td>
                    <td className="p-3 text-right font-semibold text-danger tabular-nums">KSh {o.outstanding.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className={`${card} overflow-hidden`}>
        <div className="p-4 border-b"><h3 className="text-sm font-semibold">Payment History</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-secondary/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground"><th className="p-3 font-semibold">Date</th><th className="p-3 font-semibold">Supplier</th><th className="p-3 font-semibold">PO Ref</th><th className="p-3 font-semibold text-right">Amount</th><th className="p-3 font-semibold">Method</th><th className="p-3 font-semibold">Reference</th><th className="p-3"></th></tr></thead>
            <tbody>
              {payments.length === 0 ? <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No payments recorded</td></tr> :
                payments.map(p => (
                  <tr key={p.id} className="border-b last:border-0 hover:bg-background">
                    <td className="p-3">{moment(p.payment_date).format("DD MMM YYYY")}</td>
                    <td className="p-3 font-medium">{p.supplier_name}</td>
                    <td className="p-3 text-muted-foreground">{p.po_number || "—"}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">KSh {(p.amount || 0).toLocaleString()}</td>
                    <td className="p-3 capitalize text-muted-foreground">{p.payment_method}</td>
                    <td className="p-3 text-muted-foreground">{p.reference || "—"}</td>
                    <td className="p-3"><button onClick={() => remove(p.id)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-danger/10 hover:text-danger transition-colors"><Trash2 className="w-3.5 h-3.5" /></button></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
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

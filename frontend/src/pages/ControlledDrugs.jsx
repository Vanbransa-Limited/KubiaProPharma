import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Trash2, ShieldCheck, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import PageHeader from "@/components/shared/PageHeader";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";

const TXN_TYPES = ["received", "dispensed", "destroyed", "returned", "adjusted"];

export default function ControlledDrugs() {
  const [logs, setLogs] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState({ product_id: "", product_name: "", batch_no: "", cd_schedule: "", transaction_type: "dispensed", quantity: "", patient_name: "", prescriber_name: "", pharmacist_name: "", transaction_date: moment().format("YYYY-MM-DDTHH:mm"), reference: "", notes: "" });
  const { toast } = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const [l, p] = await Promise.all([
        base44.entities.ControlledDrugLog.list("-transaction_date", 200),
        base44.entities.Product.filter({ is_controlled: true }),
      ]);
      setLogs(l); setProducts(p);
    } catch (e) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const create = async () => {
    try {
      const product = products.find(p => p.id === form.product_id);
      // Calculate running balance
      const productLogs = logs.filter(l => l.product_id === form.product_id);
      const currentBalance = productLogs.reduce((s, l) => {
        const q = l.quantity || 0;
        if (l.transaction_type === "received" || l.transaction_type === "returned") return s + q;
        if (l.transaction_type === "dispensed" || l.transaction_type === "destroyed") return s - q;
        return s; // adjusted — manual entry
      }, 0);
      
      const qty = parseInt(form.quantity);
      const isAdd = form.transaction_type === "received" || form.transaction_type === "returned";
      const balanceAfter = isAdd ? currentBalance + qty : currentBalance - qty;

      await base44.entities.ControlledDrugLog.create({
        ...form,
        product_name: product?.name || form.product_name,
        cd_schedule: product?.uk_cd_schedule && product.uk_cd_schedule !== "none" ? product.uk_cd_schedule : form.cd_schedule,
        quantity: qty,
        balance_after: balanceAfter,
        transaction_date: new Date(form.transaction_date).toISOString(),
      });
      toast({ title: "Transaction logged" });
      setShowAdd(false);
      setForm({ product_id: "", product_name: "", batch_no: "", cd_schedule: "", transaction_type: "dispensed", quantity: "", patient_name: "", prescriber_name: "", pharmacist_name: "", transaction_date: moment().format("YYYY-MM-DDTHH:mm"), reference: "", notes: "" });
      load();
    } catch (e) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
  };

  const remove = async (id) => {
    await base44.entities.ControlledDrugLog.delete(id);
    setLogs(logs.filter(l => l.id !== id));
    toast({ title: "Entry deleted" });
  };

  const filtered = filter === "all" ? logs : logs.filter(l => l.product_id === filter);
  const controlledProducts = products.filter(p => p.is_controlled);

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  return (
    <div className="p-6 space-y-4 max-w-[1200px]">
      <PageHeader title="Controlled Drug Register" subtitle="Mandatory logging for controlled substances — regulatory compliance">
        <Button className="gap-2" onClick={() => setShowAdd(true)}><Plus className="w-4 h-4" /> Log Transaction</Button>
      </PageHeader>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-center gap-2 text-sm text-amber-800">
        <ShieldCheck className="w-4 h-4 flex-shrink-0" />
        All controlled drug transactions are permanently logged for regulatory compliance. Every entry includes pharmacist name, patient, and prescriber details.
      </div>

      <div className="rounded-xl border">
        <div className="flex items-center gap-2 p-4 border-b">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Controlled Products</SelectItem>
              {controlledProducts.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <span className="text-sm text-muted-foreground">{filtered.length} entries</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground">
              <th className="p-3 font-medium">Date/Time</th><th className="p-3 font-medium">Product</th><th className="p-3 font-medium">Schedule</th><th className="p-3 font-medium">Type</th>
              <th className="p-3 font-medium text-right">Qty</th><th className="p-3 font-medium text-right">Balance</th>
              <th className="p-3 font-medium">Patient</th><th className="p-3 font-medium">Prescriber</th><th className="p-3 font-medium">Pharmacist</th><th className="p-3"></th>
            </tr></thead>
            <tbody>
              {filtered.length === 0 ? <tr><td colSpan={10} className="p-8 text-center text-muted-foreground">No controlled drug transactions logged</td></tr> :
                filtered.map(l => (
                  <tr key={l.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="p-3 whitespace-nowrap">{moment(l.transaction_date).format("DD MMM YYYY HH:mm")}</td>
                    <td className="p-3 font-medium">{l.product_name}</td>
                    <td className="p-3">{l.cd_schedule ? <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-foreground text-card">{l.cd_schedule.toUpperCase()}</span> : "—"}</td>
                    <td className="p-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      l.transaction_type === "received" || l.transaction_type === "returned" ? "bg-emerald-100 text-emerald-700" :
                      l.transaction_type === "dispensed" ? "bg-blue-100 text-blue-700" :
                      l.transaction_type === "destroyed" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                    }`}>{l.transaction_type}</span></td>
                    <td className="p-3 text-right font-semibold">{l.quantity}</td>
                    <td className="p-3 text-right font-mono">{l.balance_after ?? "—"}</td>
                    <td className="p-3 text-muted-foreground">{l.patient_name || "—"}</td>
                    <td className="p-3 text-muted-foreground">{l.prescriber_name || "—"}</td>
                    <td className="p-3 text-muted-foreground">{l.pharmacist_name || "—"}</td>
                    <td className="p-3"><button onClick={() => remove(l.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500"><Trash2 className="w-3.5 h-3.5" /></button></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Log Controlled Drug Transaction</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Label className="text-xs">Product</Label>
              <Select value={form.product_id} onValueChange={v => setForm({...form, product_id: v})}>
                <SelectTrigger><SelectValue placeholder="Select controlled drug" /></SelectTrigger>
                <SelectContent>{controlledProducts.map(p => <SelectItem key={p.id} value={p.id}>{p.name} {p.strength}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Transaction Type</Label>
              <Select value={form.transaction_type} onValueChange={v => setForm({...form, transaction_type: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TXN_TYPES.map(t => <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Quantity</Label><Input type="number" value={form.quantity} onChange={e => setForm({...form, quantity: e.target.value})} /></div>
            <div><Label className="text-xs">Batch No</Label><Input value={form.batch_no} onChange={e => setForm({...form, batch_no: e.target.value})} /></div>
            <div><Label className="text-xs">CD Schedule</Label>
              <Select value={form.cd_schedule} onValueChange={v => setForm({...form, cd_schedule: v})}>
                <SelectTrigger><SelectValue placeholder="Auto from product" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={null}>Auto from product</SelectItem>
                  {["cd1","cd2","cd3","cd4","cd5"].map(s => <SelectItem key={s} value={s}>{s.toUpperCase()}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Date/Time</Label><Input type="datetime-local" value={form.transaction_date} onChange={e => setForm({...form, transaction_date: e.target.value})} /></div>
            <div><Label className="text-xs">Patient Name</Label><Input value={form.patient_name} onChange={e => setForm({...form, patient_name: e.target.value})} /></div>
            <div><Label className="text-xs">Prescriber Name</Label><Input value={form.prescriber_name} onChange={e => setForm({...form, prescriber_name: e.target.value})} /></div>
            <div><Label className="text-xs">Pharmacist Name</Label><Input value={form.pharmacist_name} onChange={e => setForm({...form, pharmacist_name: e.target.value})} /></div>
            <div><Label className="text-xs">Reference</Label><Input value={form.reference} onChange={e => setForm({...form, reference: e.target.value})} /></div>
            <div className="col-span-2"><Label className="text-xs">Notes</Label><Input value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button><Button onClick={create}>Log Transaction</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
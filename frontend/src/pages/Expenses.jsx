import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Trash2, Wallet, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import PageHeader from "@/components/shared/PageHeader";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";

const CATEGORIES = ["rent", "utilities", "salaries", "supplies", "marketing", "maintenance", "insurance", "fees", "other"];

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState({ category: "rent", description: "", amount: "", date: moment().format("YYYY-MM-DD"), vendor: "", payment_method: "cash", reference: "", notes: "" });
  const { toast } = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const data = await base44.entities.Expense.list("-date", 200);
      setExpenses(data);
    } catch (e) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const create = async () => {
    try {
      await base44.entities.Expense.create({ ...form, amount: parseFloat(form.amount) });
      toast({ title: "Expense added" });
      setShowAdd(false);
      setForm({ category: "rent", description: "", amount: "", date: moment().format("YYYY-MM-DD"), vendor: "", payment_method: "cash", reference: "", notes: "" });
      load();
    } catch (e) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
  };

  const remove = async (id) => {
    await base44.entities.Expense.delete(id);
    setExpenses(expenses.filter(e => e.id !== id));
    toast({ title: "Expense deleted" });
  };

  const filtered = filter === "all" ? expenses : expenses.filter(e => e.category === filter);
  const thisMonth = expenses.filter(e => moment(e.date).isSame(moment(), "month"));
  const monthTotal = thisMonth.reduce((s, e) => s + (e.amount || 0), 0);
  const byCategory = CATEGORIES.map(c => ({ cat: c, total: thisMonth.filter(e => e.category === c).reduce((s, e) => s + (e.amount || 0), 0) })).filter(c => c.total > 0);

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  return (
    <div className="p-6 space-y-4 max-w-[1200px]">
      <PageHeader title="Expenses" subtitle="Track operational costs and overheads">
        <Button className="gap-2" onClick={() => setShowAdd(true)}><Plus className="w-4 h-4" /> Add Expense</Button>
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border p-4 bg-red-50"><div className="flex items-center gap-2 text-red-600 mb-1"><TrendingDown className="w-4 h-4" /><span className="text-xs">This Month</span></div><p className="text-xl font-bold text-red-700">KSh {monthTotal.toLocaleString()}</p></div>
        <div className="rounded-lg border p-4"><div className="flex items-center gap-2 mb-1"><Wallet className="w-4 h-4 text-primary" /><span className="text-xs text-muted-foreground">Total Records</span></div><p className="text-xl font-bold">{expenses.length}</p></div>
        {byCategory.slice(0, 2).map(c => (
          <div key={c.cat} className="rounded-lg border p-4"><span className="text-xs text-muted-foreground capitalize">{c.cat}</span><p className="text-xl font-bold">KSh {c.total.toLocaleString()}</p></div>
        ))}
      </div>

      <div className="rounded-xl border">
        <div className="flex items-center gap-2 p-4 border-b">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground">
              <th className="p-3 font-medium">Date</th><th className="p-3 font-medium">Category</th><th className="p-3 font-medium">Description</th>
              <th className="p-3 font-medium">Vendor</th><th className="p-3 font-medium text-right">Amount</th><th className="p-3 font-medium">Method</th><th className="p-3"></th>
            </tr></thead>
            <tbody>
              {filtered.length === 0 ? <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No expenses recorded</td></tr> :
                filtered.map(e => (
                  <tr key={e.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="p-3">{moment(e.date).format("DD MMM YYYY")}</td>
                    <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium capitalize">{e.category}</span></td>
                    <td className="p-3">{e.description || "—"}</td>
                    <td className="p-3 text-muted-foreground">{e.vendor || "—"}</td>
                    <td className="p-3 text-right font-semibold text-red-600">KSh {(e.amount || 0).toLocaleString()}</td>
                    <td className="p-3 capitalize text-muted-foreground">{e.payment_method}</td>
                    <td className="p-3"><button onClick={() => remove(e.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500"><Trash2 className="w-3.5 h-3.5" /></button></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Expense</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Category</Label>
              <Select value={form.category} onValueChange={v => setForm({...form, category: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Amount (KSh)</Label><Input type="number" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} /></div>
            <div><Label className="text-xs">Date</Label><Input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} /></div>
            <div><Label className="text-xs">Vendor</Label><Input value={form.vendor} onChange={e => setForm({...form, vendor: e.target.value})} /></div>
            <div className="col-span-2"><Label className="text-xs">Description</Label><Input value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
            <div><Label className="text-xs">Payment Method</Label>
              <Select value={form.payment_method} onValueChange={v => setForm({...form, payment_method: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["cash","bank","mpesa","cheque","card"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Reference</Label><Input value={form.reference} onChange={e => setForm({...form, reference: e.target.value})} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button><Button onClick={create}>Save Expense</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
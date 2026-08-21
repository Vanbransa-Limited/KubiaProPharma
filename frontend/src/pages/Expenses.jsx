import React, { useState, useEffect } from "react";
import DataTable, { facetOptions } from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { Plus, Trash2, Wallet, TrendingDown, Receipt } from "lucide-react";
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

const CATEGORIES = ["rent", "utilities", "salaries", "supplies", "marketing", "maintenance", "insurance", "fees", "other"];

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [catFilter, setCatFilter] = useState([]);
  const [methodFilter, setMethodFilter] = useState([]);
  const [form, setForm] = useState({ category: "rent", description: "", amount: "", date: moment().format("YYYY-MM-DD"), vendor: "", payment_method: "cash", reference: "", notes: "" });
  const { toast } = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const data = await db.entities.Expense.list("-date", 200);
      setExpenses(data);
    } catch (e) { toast({ title: "Error", description: toUserMessage(e), variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const create = async () => {
    try {
      await db.entities.Expense.create({ ...form, amount: parseFloat(form.amount) });
      toast({ title: "Expense added" });
      setShowAdd(false);
      setForm({ category: "rent", description: "", amount: "", date: moment().format("YYYY-MM-DD"), vendor: "", payment_method: "cash", reference: "", notes: "" });
      load();
    } catch (e) { toast({ title: "Error", description: toUserMessage(e), variant: "destructive" }); }
  };

  const remove = async (id) => {
    await db.entities.Expense.delete(id);
    setExpenses(expenses.filter(e => e.id !== id));
    toast({ title: "Expense deleted" });
  };

  const filtered = expenses.filter(e =>
    (!catFilter.length || catFilter.includes(e.category)) &&
    (!methodFilter.length || methodFilter.includes(e.payment_method)),
  );
  const thisMonth = expenses.filter(e => moment(e.date).isSame(moment(), "month"));
  const monthTotal = thisMonth.reduce((s, e) => s + (e.amount || 0), 0);
  const byCategory = CATEGORIES.map(c => ({ cat: c, total: thisMonth.filter(e => e.category === c).reduce((s, e) => s + (e.amount || 0), 0) })).filter(c => c.total > 0);

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Expenses" subtitle="Track operational costs and overheads">
        <Button className="gap-2" onClick={() => setShowAdd(true)}><Plus className="w-4 h-4" /> Add Expense</Button>
      </PageHeader>

      <StatStrip items={[
        { label: "This month", value: `KSh ${monthTotal.toLocaleString()}`, icon: TrendingDown, chip: "bg-danger/10 text-danger" },
        { label: "Total records", value: expenses.length, icon: Wallet, chip: "bg-primary/10 text-primary" },
        ...byCategory.slice(0, 2).map(c => ({
          label: c.cat.charAt(0).toUpperCase() + c.cat.slice(1),
          value: `KSh ${c.total.toLocaleString()}`,
          icon: Receipt,
          chip: "bg-warning/10 text-warning",
        })),
      ]} />

      <DataTable
        rows={filtered}
        columns={[
          { key: "date", header: "Date", render: (e) => moment(e.date).format("DD MMM YYYY") },
          {
            key: "category",
            header: "Category",
            render: (e) => <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium capitalize">{e.category}</span>,
            filter: {
              label: "Category",
              values: catFilter,
              onValuesChange: setCatFilter,
              searchable: true,
              options: facetOptions(expenses, (e) => e.category, (v) => v.charAt(0).toUpperCase() + v.slice(1)),
            },
          },
          { key: "description", grow: true, header: "Description", render: (e) => e.description || "—" },
          { key: "vendor", header: "Vendor", className: "text-muted-foreground", render: (e) => e.vendor || "—" },
          {
            key: "amount",
            header: "Amount",
            headClassName: "text-right",
            className: "text-right font-semibold text-danger tabular-nums",
            render: (e) => `KSh ${(e.amount || 0).toLocaleString()}`,
          },
          {
            key: "method",
            header: "Method",
            className: "capitalize text-muted-foreground",
            render: (e) => e.payment_method,
            filter: {
              label: "Method",
              values: methodFilter,
              onValuesChange: setMethodFilter,
              options: facetOptions(expenses, (e) => e.payment_method, (v) => String(v).charAt(0).toUpperCase() + String(v).slice(1)),
            },
          },
          {
            key: "actions",
            header: "",
            headClassName: "w-[52px]",
            render: (e) => (
              <button onClick={() => remove(e.id)} className="p-1.5 rounded-lg text-danger hover:bg-danger/10 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
            ),
          },
        ]}
        renderCard={(e) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold truncate">{e.description || "—"}</p>
              <p className="text-[12.5px] text-muted-foreground">{moment(e.date).format("DD MMM YYYY")} · <span className="capitalize">{e.category}</span></p>
              <p className="text-[12.5px] text-muted-foreground truncate">{e.vendor || "—"} · <span className="capitalize">{e.payment_method}</span></p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-bold text-danger tabular-nums">KSh {(e.amount || 0).toLocaleString()}</p>
              <button onClick={() => remove(e.id)} className="mt-1 p-1.5 rounded-lg text-danger hover:bg-danger/10"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        )}
        empty={<div className="p-8 text-center text-muted-foreground">No expenses recorded</div>}
      />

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
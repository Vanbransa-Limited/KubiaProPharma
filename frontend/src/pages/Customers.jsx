import React, { useState, useEffect } from "react";
import { db } from "@/api/adapter";
import { Users, Plus, Search, Edit2, Trash2, Award, TrendingUp, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

const emptyCustomer = { name: "", phone: "", email: "", address: "", notes: "" };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editCustomer, setEditCustomer] = useState(null);
  const [form, setForm] = useState(emptyCustomer);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    try {
      const data = await db.entities.Customer.list("-created_date", 200);
      setCustomers(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtered = customers.filter(c =>
    !search || c.name?.toLowerCase().includes(search.toLowerCase()) || c.phone?.includes(search)
  );

  const openNew = () => { setEditCustomer(null); setForm(emptyCustomer); setShowForm(true); };
  const openEdit = (c) => { setEditCustomer(c); setForm({ ...emptyCustomer, ...c }); setShowForm(true); };

  const handleSave = async () => {
    if (!form.name) { toast({ title: "Name is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      if (editCustomer) {
        await db.entities.Customer.update(editCustomer.id, form);
        toast({ title: "Customer updated" });
      } else {
        await db.entities.Customer.create(form);
        toast({ title: "Customer added" });
      }
      setShowForm(false);
      load();
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this customer?")) return;
    await db.entities.Customer.delete(id);
    toast({ title: "Customer deleted" });
    load();
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  const totalSpend = customers.reduce((s, c) => s + (c.total_purchases || 0), 0);
  const totalPoints = customers.reduce((s, c) => s + (c.loyalty_points || 0), 0);
  const repeatCustomers = customers.filter(c => (c.visit_count || 0) > 1).length;

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Customers" subtitle={`${customers.length} customers`}>
        <Button onClick={openNew} className="gap-2"><Plus className="w-4 h-4" /> Add Customer</Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Customers", value: customers.length, icon: Users, chip: "bg-primary/10 text-primary" },
        { label: "Repeat", value: repeatCustomers, icon: Repeat, chip: "bg-success/10 text-success" },
        { label: "Loyalty points", value: totalPoints.toLocaleString(), icon: Award, chip: "bg-warning/10 text-warning" },
        { label: "Lifetime value", value: `KSh ${totalSpend.toLocaleString()}`, icon: TrendingUp, chip: "bg-success/10 text-success" },
      ]} />

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search customers..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full text-center text-muted-foreground py-12">No customers found</div>
        ) : filtered.map(c => (
          <div key={c.id} className="bg-card rounded-2xl border p-5 hover:shadow-sm transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <span className="text-sm font-bold text-primary">{c.name?.[0]?.toUpperCase()}</span>
                </div>
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-muted-foreground">{c.phone || "No phone"}</p>
                </div>
              </div>
              <div className="flex gap-1">
                <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg hover:bg-secondary"><Edit2 className="w-3.5 h-3.5 text-muted-foreground" /></button>
                <button onClick={() => handleDelete(c.id)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-xl bg-secondary/70">
                <p className="text-xs text-muted-foreground">Purchases</p>
                <p className="font-bold text-sm tabular-nums">KSh {(c.total_purchases || 0).toLocaleString()}</p>
              </div>
              <div className="p-2 rounded-xl bg-secondary/70">
                <p className="text-xs text-muted-foreground">Visits</p>
                <p className="font-bold text-sm tabular-nums">{c.visit_count || 0}</p>
              </div>
              <div className="p-2 rounded-xl bg-warning/10">
                <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Award className="w-3 h-3" /> Points</p>
                <p className="font-bold text-sm text-warning tabular-nums">{c.loyalty_points || 0}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editCustomer ? "Edit Customer" : "Add Customer"}</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))} /></div>
            <div><Label>Phone</Label><Input value={form.phone} onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))} /></div>
            <div><Label>Email</Label><Input value={form.email} onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))} /></div>
            <div><Label>Address</Label><Input value={form.address} onChange={e => setForm(prev => ({ ...prev, address: e.target.value }))} /></div>
            <div><Label>Notes</Label><Input value={form.notes} onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))} /></div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : editCustomer ? "Update" : "Add"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
import React, { useState, useEffect } from "react";
import { db } from "@/api/adapter";
import { Truck, Plus, Search, Edit2, Trash2, Users, Mail, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import DataTable, { facetOptions } from "@/components/data/DataTable";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

const emptySupplier = { name: "", contact_person: "", phone: "", email: "", address: "", gst_number: "", payment_terms: "" };

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editSupplier, setEditSupplier] = useState(null);
  const [form, setForm] = useState(emptySupplier);
  const [saving, setSaving] = useState(false);
  const [termsFilter, setTermsFilter] = useState([]);
  const { toast } = useToast();

  const load = async () => {
    try {
      const data = await db.entities.Supplier.list("-created_date", 200);
      setSuppliers(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtered = suppliers.filter(s =>
    (!termsFilter.length || termsFilter.includes(s.payment_terms || "—")) &&
    (!search || s.name?.toLowerCase().includes(search.toLowerCase()) || s.contact_person?.toLowerCase().includes(search.toLowerCase()))
  );

  const openNew = () => { setEditSupplier(null); setForm(emptySupplier); setShowForm(true); };
  const openEdit = (s) => { setEditSupplier(s); setForm({ ...emptySupplier, ...s }); setShowForm(true); };

  const handleSave = async () => {
    if (!form.name || !form.phone) { toast({ title: "Name and phone are required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      if (editSupplier) {
        await db.entities.Supplier.update(editSupplier.id, form);
        toast({ title: "Supplier updated" });
      } else {
        await db.entities.Supplier.create(form);
        toast({ title: "Supplier added" });
      }
      setShowForm(false);
      load();
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this supplier?")) return;
    await db.entities.Supplier.delete(id);
    toast({ title: "Supplier deleted" });
    load();
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  const withContact = suppliers.filter(s => s.contact_person).length;
  const withEmail = suppliers.filter(s => s.email).length;
  const withTerms = suppliers.filter(s => s.payment_terms).length;

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Suppliers" subtitle={`${suppliers.length} suppliers`}>
        <Button onClick={openNew} className="gap-2"><Plus className="w-4 h-4" /> Add Supplier</Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Suppliers", value: suppliers.length, icon: Truck, chip: "bg-primary/10 text-primary" },
        { label: "With contact", value: withContact, icon: Users, chip: "bg-success/10 text-success" },
        { label: "With email", value: withEmail, icon: Mail, chip: "bg-primary/10 text-primary" },
        { label: "Payment terms set", value: withTerms, icon: FileText, chip: "bg-warning/10 text-warning" },
      ]} />


      <DataTable
        search={
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search suppliers..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
        }
        rows={filtered}
        columns={[
          { key: "name", grow: true, header: "Supplier", className: "font-medium", render: (s) => s.name },
          { key: "contact", header: "Contact", className: "text-muted-foreground", render: (s) => s.contact_person || "—" },
          { key: "phone", header: "Phone", render: (s) => s.phone },
          { key: "email", header: "Email", className: "text-muted-foreground", render: (s) => s.email || "—" },
          {
            key: "terms",
            header: "Terms",
            className: "text-muted-foreground",
            render: (s) => s.payment_terms || "—",
            filter: {
              label: "Terms",
              values: termsFilter,
              onValuesChange: setTermsFilter,
              options: facetOptions(suppliers, (s) => s.payment_terms || "—"),
            },
          },
          {
            key: "actions",
            header: "Actions",
            headClassName: "text-right",
            className: "text-right",
            render: (s) => (
              <div className="flex items-center justify-end gap-1">
                <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-secondary"><Edit2 className="w-3.5 h-3.5 text-muted-foreground" /></button>
                <button onClick={() => handleDelete(s.id)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ),
          },
        ]}
        renderCard={(s) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold truncate">{s.name}</p>
              <p className="text-[12.5px] text-muted-foreground truncate">{s.contact_person || "—"} · {s.phone}</p>
              <p className="text-[12.5px] text-muted-foreground truncate">{s.email || "—"}</p>
              {s.payment_terms && <p className="text-[11.5px] text-muted-foreground mt-1">Terms: {s.payment_terms}</p>}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-secondary"><Edit2 className="w-3.5 h-3.5 text-muted-foreground" /></button>
              <button onClick={() => handleDelete(s.id)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-danger/10 hover:text-danger"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        )}
        empty={<div className="p-8 text-center text-muted-foreground">No suppliers found</div>}
      />

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editSupplier ? "Edit Supplier" : "Add Supplier"}</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))} /></div>
            <div><Label>Contact Person</Label><Input value={form.contact_person} onChange={e => setForm(prev => ({ ...prev, contact_person: e.target.value }))} /></div>
            <div><Label>Phone *</Label><Input value={form.phone} onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))} /></div>
            <div><Label>Email</Label><Input value={form.email} onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))} /></div>
            <div><Label>Address</Label><Input value={form.address} onChange={e => setForm(prev => ({ ...prev, address: e.target.value }))} /></div>
            <div><Label>GST/Tax Number</Label><Input value={form.gst_number} onChange={e => setForm(prev => ({ ...prev, gst_number: e.target.value }))} /></div>
            <div><Label>Payment Terms</Label><Input value={form.payment_terms} onChange={e => setForm(prev => ({ ...prev, payment_terms: e.target.value }))} placeholder="e.g. Net 30" /></div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : editSupplier ? "Update" : "Add"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
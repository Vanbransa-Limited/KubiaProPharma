import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Package, Plus, Search, Filter, Edit2, Trash2, AlertTriangle, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import PageHeader from "@/components/shared/PageHeader";
import { useToast } from "@/components/ui/use-toast";
import QRCodeDisplay from "@/components/shared/QRCodeDisplay";
import { getVatPercentage, UK_VAT_LABELS } from "@/utils/vat";

const CATEGORIES = ["Tablets", "Capsules", "Syrups", "Injections", "Ointments", "Drops", "Surgical", "OTC", "Supplements", "Personal Care", "Baby Care", "Other"];

const emptyProduct = {
  sku: "", name: "", generic_name: "", brand: "", category: "Tablets",
  form: "", strength: "", pack_size: 1, mrp: 0, purchase_price: 0,
  selling_price: 0, tax_rate: 0, uk_vat_rate: "standard", hsn_code: "", manufacturer: "",
  is_controlled: false, uk_cd_schedule: "none", uk_legal_classification: "GSL",
  is_prescription_required: false,
  reorder_level: 10, reorder_quantity: 50, location: "", notes: "", status: "active"
};

const UK_VAT_RATES = Object.entries(UK_VAT_LABELS).map(([value, label]) => ({ value, label }));
const UK_CD_SCHEDULES = ["none", "cd1", "cd2", "cd3", "cd4", "cd5"];
const UK_LEGAL_CLASSIFICATIONS = ["POM", "P", "GSL"];

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [form, setForm] = useState(emptyProduct);
  const [saving, setSaving] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrValue, setQrValue] = useState("");
  const [qrTitle, setQrTitle] = useState("");
  const { toast } = useToast();

  const load = async () => {
    try {
      const data = await base44.entities.Product.list("-created_date", 200);
      setProducts(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtered = products.filter(p => {
    const matchSearch = !search || p.name?.toLowerCase().includes(search.toLowerCase()) || p.sku?.toLowerCase().includes(search.toLowerCase()) || p.generic_name?.toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === "all" || p.category === categoryFilter;
    return matchSearch && matchCat;
  });

  const openNew = () => { setEditProduct(null); setForm(emptyProduct); setShowForm(true); };
  const openEdit = (p) => { setEditProduct(p); setForm({ ...emptyProduct, ...p }); setShowForm(true); };

  const handleSave = async () => {
    if (!form.name || !form.sku || !form.selling_price) {
      toast({ title: "Missing fields", description: "Name, SKU, and selling price are required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      if (editProduct) {
        await base44.entities.Product.update(editProduct.id, form);
        toast({ title: "Product updated" });
      } else {
        await base44.entities.Product.create(form);
        toast({ title: "Product created" });
      }
      setShowForm(false);
      load();
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this product?")) return;
    await base44.entities.Product.delete(id);
    toast({ title: "Product deleted" });
    load();
  };

  const updateField = (key, value) => setForm(prev => {
    const next = { ...prev, [key]: value };
    if (key === "uk_vat_rate") next.tax_rate = getVatPercentage(value);
    return next;
  });

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="p-6 space-y-5 max-w-[1400px]">
      <PageHeader title="Products" subtitle={`${products.length} products in catalog`}>
        <Button onClick={openNew} className="gap-2"><Plus className="w-4 h-4" /> Add Product</Button>
      </PageHeader>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left p-3 font-medium text-muted-foreground">Product</th>
                <th className="text-left p-3 font-medium text-muted-foreground">SKU</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Category</th>
                <th className="text-right p-3 font-medium text-muted-foreground">MRP</th>
                <th className="text-right p-3 font-medium text-muted-foreground">Price</th>
                <th className="text-right p-3 font-medium text-muted-foreground">Stock</th>
                <th className="text-left p-3 font-medium text-muted-foreground">UK Class</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                <th className="text-right p-3 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={9} className="p-8 text-center text-muted-foreground">No products found</td></tr>
              ) : filtered.map(p => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                  <td className="p-3">
                    <div>
                      <p className="font-medium">{p.name}</p>
                      {p.generic_name && <p className="text-xs text-muted-foreground">{p.generic_name}</p>}
                    </div>
                  </td>
                  <td className="p-3 font-mono text-xs">{p.sku}</td>
                  <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-muted text-xs font-medium">{p.category}</span></td>
                  <td className="p-3 text-right">KSh {(p.mrp || 0).toLocaleString()}</td>
                  <td className="p-3 text-right font-medium">KSh {(p.selling_price || 0).toLocaleString()}</td>
                  <td className="p-3 text-right">
                    <span className={`font-medium ${p.current_stock <= (p.reorder_level || 10) ? "text-amber-600" : "text-emerald-600"}`}>
                      {p.current_stock || 0}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-col gap-1">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold w-fit ${
                        p.uk_legal_classification === "POM" ? "bg-red-50 text-red-700" :
                        p.uk_legal_classification === "P" ? "bg-amber-50 text-amber-700" :
                        "bg-emerald-50 text-emerald-700"
                      }`}>{p.uk_legal_classification || "GSL"}</span>
                      {p.uk_cd_schedule && p.uk_cd_schedule !== "none" && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold w-fit bg-foreground text-card">
                          {(p.uk_cd_schedule || "").toUpperCase()}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      p.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"
                    }`}>{p.status}</span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => { setQrValue(p.sku); setQrTitle(`${p.name} — ${p.sku}`); setShowQr(true); }} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
                        <QrCode className="w-3.5 h-3.5 text-primary" />
                      </button>
                      <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
                        <Edit2 className="w-3.5 h-3.5 text-muted-foreground" />
                      </button>
                      <button onClick={() => handleDelete(p.id)} className="p-1.5 rounded-lg hover:bg-red-50 transition-colors">
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editProduct ? "Edit Product" : "Add Product"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 mt-4">
            <div className="col-span-2 sm:col-span-1">
              <Label>Product Name *</Label>
              <Input value={form.name} onChange={e => updateField("name", e.target.value)} />
            </div>
            <div>
              <Label>SKU *</Label>
              <Input value={form.sku} onChange={e => updateField("sku", e.target.value)} />
            </div>
            <div>
              <Label>Generic Name</Label>
              <Input value={form.generic_name} onChange={e => updateField("generic_name", e.target.value)} />
            </div>
            <div>
              <Label>Brand</Label>
              <Input value={form.brand} onChange={e => updateField("brand", e.target.value)} />
            </div>
            <div>
              <Label>Category *</Label>
              <Select value={form.category} onValueChange={v => updateField("category", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Form</Label>
              <Input value={form.form} onChange={e => updateField("form", e.target.value)} placeholder="e.g. Tablet, Syrup" />
            </div>
            <div>
              <Label>Strength</Label>
              <Input value={form.strength} onChange={e => updateField("strength", e.target.value)} placeholder="e.g. 500mg" />
            </div>
            <div>
              <Label>Pack Size</Label>
              <Input type="number" value={form.pack_size} onChange={e => updateField("pack_size", Number(e.target.value))} />
            </div>
            <div>
              <Label>MRP *</Label>
              <Input type="number" value={form.mrp} onChange={e => updateField("mrp", Number(e.target.value))} />
            </div>
            <div>
              <Label>Purchase Price</Label>
              <Input type="number" value={form.purchase_price} onChange={e => updateField("purchase_price", Number(e.target.value))} />
            </div>
            <div>
              <Label>Selling Price *</Label>
              <Input type="number" value={form.selling_price} onChange={e => updateField("selling_price", Number(e.target.value))} />
            </div>
            <div>
              <Label>Tax Rate (%)</Label>
              <Input type="number" value={form.tax_rate} onChange={e => updateField("tax_rate", Number(e.target.value))} />
            </div>
            <div>
              <Label>UK VAT Rate</Label>
              <Select value={form.uk_vat_rate || "standard"} onValueChange={v => updateField("uk_vat_rate", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{UK_VAT_RATES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>HSN Code</Label>
              <Input value={form.hsn_code} onChange={e => updateField("hsn_code", e.target.value)} />
            </div>
            <div>
              <Label>Manufacturer</Label>
              <Input value={form.manufacturer} onChange={e => updateField("manufacturer", e.target.value)} />
            </div>
            <div>
              <Label>Reorder Level</Label>
              <Input type="number" value={form.reorder_level} onChange={e => updateField("reorder_level", Number(e.target.value))} />
            </div>
            <div>
              <Label>Location</Label>
              <Input value={form.location} onChange={e => updateField("location", e.target.value)} placeholder="Shelf/Bin" />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={form.is_controlled} onCheckedChange={v => updateField("is_controlled", v)} />
              <Label>Controlled Substance</Label>
            </div>
            <div>
              <Label>UK CD Schedule</Label>
              <Select value={form.uk_cd_schedule || "none"} onValueChange={v => updateField("uk_cd_schedule", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{UK_CD_SCHEDULES.map(s => <SelectItem key={s} value={s}>{s === "none" ? "Not controlled" : s.toUpperCase()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>UK Legal Classification</Label>
              <Select value={form.uk_legal_classification || "GSL"} onValueChange={v => updateField("uk_legal_classification", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{UK_LEGAL_CLASSIFICATIONS.map(c => <SelectItem key={c} value={c}>{c === "POM" ? "POM — Prescription-Only" : c === "P" ? "P — Pharmacy-Only" : "GSL — General Sales List"}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={form.is_prescription_required} onCheckedChange={v => updateField("is_prescription_required", v)} />
              <Label>Prescription Required</Label>
            </div>
            <div className="col-span-2">
              <Label>Notes</Label>
              <Input value={form.notes} onChange={e => updateField("notes", e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : editProduct ? "Update" : "Create"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <QRCodeDisplay open={showQr} onClose={() => setShowQr(false)} value={qrValue} title={qrTitle} />
    </div>
  );
}
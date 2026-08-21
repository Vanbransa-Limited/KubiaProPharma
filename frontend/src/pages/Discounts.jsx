import React, { useState, useEffect } from "react";
import { db } from "@/api/adapter";
import PageHeader from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import StatStrip from "@/components/shared/StatStrip";
import { Plus, Tag, Percent, Banknote, Pencil, Trash2, Copy, CheckCircle2, Clock } from "lucide-react";
import { toUserMessage } from "@/lib/errors";

const CATEGORIES = ["Tablets", "Capsules", "Syrups", "Injections", "Ointments", "Drops", "Surgical", "OTC", "Supplements", "Personal Care", "Baby Care", "Other"];

const emptyForm = {
  name: "",
  code: "",
  description: "",
  discount_type: "percentage",
  value: 0,
  applicability: "cart",
  category: "",
  min_purchase: 0,
  max_discount_amount: 0,
  usage_limit: 0,
  start_date: "",
  end_date: "",
  status: "active",
};

export default function Discounts() {
  const [discounts, setDiscounts] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const { toast } = useToast();

  const load = async () => {
    try {
      const [d, p] = await Promise.all([
        db.entities.Discount.list("-created_date", 200),
        db.entities.Product.list("-name", 200),
      ]);
      setDiscounts(d);
      setProducts(p);
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setForm({ ...emptyForm, code: `PROMO${Math.random().toString(36).slice(2, 7).toUpperCase()}` });
    setEditingId(null);
    setDialogOpen(true);
  };

  const openEdit = (discount) => {
    setForm({
      name: discount.name || "",
      code: discount.code || "",
      description: discount.description || "",
      discount_type: discount.discount_type || "percentage",
      value: discount.value || 0,
      applicability: discount.applicability || "cart",
      category: discount.category || "",
      product_id: discount.product_id || "",
      min_purchase: discount.min_purchase || 0,
      max_discount_amount: discount.max_discount_amount || 0,
      usage_limit: discount.usage_limit || 0,
      start_date: discount.start_date || "",
      end_date: discount.end_date || "",
      status: discount.status || "active",
    });
    setEditingId(discount.id);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.code || !form.value) {
      toast({ title: "Missing fields", description: "Name, code, and value are required.", variant: "destructive" });
      return;
    }
    try {
      const data = {
        ...form,
        value: Number(form.value),
        min_purchase: Number(form.min_purchase) || 0,
        max_discount_amount: Number(form.max_discount_amount) || 0,
        usage_limit: Number(form.usage_limit) || 0,
        product_name: form.applicability === "product"
          ? products.find(p => p.id === form.product_id)?.name || ""
          : "",
      };
      if (editingId) {
        await db.entities.Discount.update(editingId, data);
        toast({ title: "Discount updated" });
      } else {
        await db.entities.Discount.create(data);
        toast({ title: "Discount created" });
      }
      setDialogOpen(false);
      load();
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this discount?")) return;
    try {
      await db.entities.Discount.delete(id);
      toast({ title: "Discount deleted" });
      load();
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    }
  };

  const toggleStatus = async (discount) => {
    try {
      await db.entities.Discount.update(discount.id, {
        status: discount.status === "active" ? "inactive" : "active",
      });
      load();
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    toast({ title: "Code copied", description: code });
  };

  const isExpired = (d) => {
    if (!d.end_date) return false;
    return new Date().toISOString().split("T")[0] > d.end_date;
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  const activeCount = discounts.filter(d => d.status === "active" && !isExpired(d)).length;
  const expiredCount = discounts.filter(d => isExpired(d)).length;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto">
      <PageHeader title="Discounts & Promotions" subtitle="Create and manage promo codes for checkout">
        <Button onClick={openCreate} className="gap-2"><Plus className="w-4 h-4" /> New Discount</Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Total promos", value: discounts.length, icon: Tag, chip: "bg-primary/10 text-primary" },
        { label: "Active", value: activeCount, icon: CheckCircle2, chip: "bg-success/10 text-success" },
        { label: "Expired", value: expiredCount, icon: Clock, chip: "bg-danger/10 text-danger" },
      ]} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {discounts.map(d => {
          const expired = isExpired(d);
          const inactive = d.status !== "active" || expired;
          return (
            <div key={d.id} className={`rounded-2xl border p-4 bg-card shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)] ${inactive ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${d.discount_type === "percentage" ? "bg-primary/10 text-primary" : "bg-success/10 text-success"}`}>
                    {d.discount_type === "percentage" ? <Percent className="w-4 h-4" /> : <Banknote className="w-4 h-4" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold leading-tight">{d.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {d.discount_type === "percentage" ? `${d.value}% off` : `KSh ${d.value} off`}
                      {d.applicability !== "cart" && ` · ${d.applicability}`}
                    </p>
                  </div>
                </div>
                <Switch checked={d.status === "active" && !expired} onCheckedChange={() => toggleStatus(d)} />
              </div>

              <div className="mt-3 flex items-center gap-2">
                <code className="flex-1 text-xs font-mono bg-secondary rounded px-2 py-1.5 truncate">{d.code}</code>
                <button onClick={() => copyCode(d.code)} className="p-1.5 hover:bg-secondary rounded transition-colors"><Copy className="w-3.5 h-3.5 text-muted-foreground" /></button>
              </div>

              {(d.min_purchase || d.max_discount_amount || d.usage_limit) && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {d.min_purchase > 0 && <span className="text-[11px] bg-warning/10 text-warning px-1.5 py-0.5 rounded tabular-nums">Min KSh {d.min_purchase}</span>}
                  {d.max_discount_amount > 0 && <span className="text-[11px] bg-primary/10 text-primary px-1.5 py-0.5 rounded tabular-nums">Max KSh {d.max_discount_amount}</span>}
                  {d.usage_limit > 0 && <span className="text-[11px] bg-secondary text-muted-foreground px-1.5 py-0.5 rounded tabular-nums">{d.usage_count || 0}/{d.usage_limit} used</span>}
                  {expired && <span className="text-[11px] bg-danger/10 text-danger px-1.5 py-0.5 rounded">Expired</span>}
                </div>
              )}

              {d.start_date && d.end_date && (
                <p className="text-[11px] text-muted-foreground mt-2">{d.start_date} → {d.end_date}</p>
              )}

              <div className="mt-3 flex gap-2">
                <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={() => openEdit(d)}><Pencil className="w-3.5 h-3.5" /> Edit</Button>
                <Button variant="ghost" size="sm" className="text-danger" onClick={() => handleDelete(d.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
            </div>
          );
        })}

        {discounts.length === 0 && (
          <div className="col-span-full text-center py-20">
            <Tag className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground">No discounts yet. Create your first promotion!</p>
          </div>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Discount" : "New Discount"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label>Name *</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Summer Sale 10% Off" />
              </div>
              <div>
                <Label>Promo Code *</Label>
                <Input value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="SUMMER10" className="font-mono" />
              </div>
              <div>
                <Label>Description</Label>
                <Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Optional details" />
              </div>
              <div>
                <Label>Discount Type *</Label>
                <Select value={form.discount_type} onValueChange={v => setForm({ ...form, discount_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="flat">Flat Rate (KSh)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Value * {form.discount_type === "percentage" ? "(%)" : "(KSh)"}</Label>
                <Input type="number" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} placeholder={form.discount_type === "percentage" ? "10" : "500"} />
              </div>
              <div>
                <Label>Applies To</Label>
                <Select value={form.applicability} onValueChange={v => setForm({ ...form, applicability: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cart">Entire Cart</SelectItem>
                    <SelectItem value="category">Specific Category</SelectItem>
                    <SelectItem value="product">Specific Product</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.applicability === "category" && (
                <div>
                  <Label>Category</Label>
                  <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                    <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {form.applicability === "product" && (
                <div>
                  <Label>Product</Label>
                  <Select value={form.product_id} onValueChange={v => setForm({ ...form, product_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                    <SelectContent>
                      {products.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Min Purchase (KSh)</Label>
                <Input type="number" value={form.min_purchase} onChange={e => setForm({ ...form, min_purchase: e.target.value })} placeholder="0" />
              </div>
              {form.discount_type === "percentage" && (
                <div>
                  <Label>Max Discount (KSh)</Label>
                  <Input type="number" value={form.max_discount_amount} onChange={e => setForm({ ...form, max_discount_amount: e.target.value })} placeholder="No cap" />
                </div>
              )}
              <div>
                <Label>Usage Limit</Label>
                <Input type="number" value={form.usage_limit} onChange={e => setForm({ ...form, usage_limit: e.target.value })} placeholder="0 = unlimited" />
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={v => setForm({ ...form, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Start Date</Label>
                <Input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} />
              </div>
              <div>
                <Label>End Date</Label>
                <Input type="date" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>{editingId ? "Update" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
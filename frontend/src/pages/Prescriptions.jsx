import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { Upload, Camera, Search, Loader2, FileText, CheckCircle2, Clock, XCircle, Link2, Trash2, Eye, X } from "lucide-react";

const STATUS_CONFIG = {
  pending: { label: "Pending", icon: Clock, className: "bg-amber-100 text-amber-700" },
  verified: { label: "Verified", icon: CheckCircle2, className: "bg-blue-100 text-blue-700" },
  fulfilled: { label: "Fulfilled", icon: CheckCircle2, className: "bg-green-100 text-green-700" },
  rejected: { label: "Rejected", icon: XCircle, className: "bg-red-100 text-red-700" },
};

const STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "verified", label: "Verified" },
  { id: "fulfilled", label: "Fulfilled" },
  { id: "rejected", label: "Rejected" },
];

export default function Prescriptions() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showUpload, setShowUpload] = useState(false);
  const [detailRx, setDetailRx] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [form, setForm] = useState({ customer_id: "", prescribed_by: "", prescription_date: "", notes: "" });
  const [linking, setLinking] = useState(false);
  const [saleSearch, setSaleSearch] = useState("");
  const fileRef = useRef(null);
  const { toast } = useToast();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [rx, c, s] = await Promise.all([
        base44.entities.Prescription.list("-created_date", 200),
        base44.entities.Customer.filter({ status: "active" }, "name", 200),
        base44.entities.Sale.list("-created_date", 100),
      ]);
      setPrescriptions(rx);
      setCustomers(c);
      setSales(s);
    } catch (e) {
      toast({ title: "Load failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setPreviewImage(file_url);
    } catch (e) {
      toast({ title: "Upload failed", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!previewImage) {
      toast({ title: "No image", description: "Upload or capture a prescription first.", variant: "destructive" });
      return;
    }
    if (!form.customer_id) {
      toast({ title: "Customer required", description: "Select a customer for this prescription.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const customer = customers.find(c => c.id === form.customer_id);
      const rx = await base44.entities.Prescription.create({
        customer_id: customer.id,
        customer_name: customer.name,
        image_url: previewImage,
        prescribed_by: form.prescribed_by,
        prescription_date: form.prescription_date || new Date().toISOString().slice(0, 10),
        notes: form.notes,
        status: "pending",
      });
      setPrescriptions(prev => [rx, ...prev]);
      toast({ title: "Prescription saved", description: `Linked to ${customer.name}` });
      resetForm();
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const resetForm = () => {
    setShowUpload(false);
    setPreviewImage(null);
    setForm({ customer_id: "", prescribed_by: "", prescription_date: "", notes: "" });
  };

  const updateStatus = async (rx, status) => {
    try {
      const updated = await base44.entities.Prescription.update(rx.id, { status });
      setPrescriptions(prev => prev.map(p => p.id === rx.id ? updated : p));
      setDetailRx(updated);
      toast({ title: `Marked as ${status}` });
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const linkToSale = async (rx, sale) => {
    setLinking(true);
    try {
      const updated = await base44.entities.Prescription.update(rx.id, {
        sale_id: sale.id,
        invoice_number: sale.invoice_number,
        status: "fulfilled",
      });
      setPrescriptions(prev => prev.map(p => p.id === rx.id ? updated : p));
      setDetailRx(updated);
      toast({ title: "Linked to sale", description: `Invoice ${sale.invoice_number}` });
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setLinking(false);
    }
  };

  const handleDelete = async (rx) => {
    if (!confirm("Delete this prescription?")) return;
    try {
      await base44.entities.Prescription.delete(rx.id);
      setPrescriptions(prev => prev.filter(p => p.id !== rx.id));
      setDetailRx(null);
      toast({ title: "Prescription deleted" });
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const filtered = prescriptions.filter(p => {
    const matchStatus = statusFilter === "all" || p.status === statusFilter;
    const matchSearch = !search ||
      p.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
      p.prescribed_by?.toLowerCase().includes(search.toLowerCase()) ||
      p.invoice_number?.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  const filteredSales = saleSearch
    ? sales.filter(s =>
        s.invoice_number?.toLowerCase().includes(saleSearch.toLowerCase()) ||
        s.customer_name?.toLowerCase().includes(saleSearch.toLowerCase()))
    : sales.slice(0, 5);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1200px] mx-auto">
      <PageHeader title="Prescription Management" subtitle="Upload, scan, track, and link prescriptions to customer sales">
        <Button onClick={() => setShowUpload(true)} className="gap-2">
          <Upload className="w-4 h-4" /> New Prescription
        </Button>
      </PageHeader>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {["pending", "verified", "fulfilled", "rejected"].map(status => {
          const count = prescriptions.filter(p => p.status === status).length;
          const cfg = STATUS_CONFIG[status];
          const Icon = cfg.icon;
          return (
            <div key={status} className="bg-card rounded-xl border border-border p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">{cfg.label}</span>
                <Icon className="w-4 h-4 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold mt-1">{count}</p>
            </div>
          );
        })}
      </div>

      {/* Filters + search */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map(f => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === f.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-muted-foreground hover:bg-accent"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search customer, doctor, invoice..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 sm:w-72"
          />
        </div>
      </div>

      {/* Prescription list */}
      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FileText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
          <p className="text-sm">No prescriptions found</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(rx => {
            const cfg = STATUS_CONFIG[rx.status] || STATUS_CONFIG.pending;
            const StatusIcon = cfg.icon;
            return (
              <div
                key={rx.id}
                onClick={() => setDetailRx(rx)}
                className="bg-card rounded-xl border border-border overflow-hidden cursor-pointer hover:shadow-md hover:border-primary/40 transition-all group"
              >
                <div className="relative h-40 bg-muted">
                  {rx.image_url ? (
                    <img src={rx.image_url} alt="Prescription" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"><FileText className="w-8 h-8 text-muted-foreground/40" /></div>
                  )}
                  <div className="absolute top-2 right-2">
                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold ${cfg.className}`}>
                      <StatusIcon className="w-3 h-3" /> {cfg.label}
                    </span>
                  </div>
                </div>
                <div className="p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold truncate">{rx.customer_name || "Unknown"}</p>
                  </div>
                  {rx.prescribed_by && (
                    <p className="text-xs text-muted-foreground">Dr. {rx.prescribed_by}</p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-muted-foreground">
                      {rx.prescription_date ? new Date(rx.prescription_date).toLocaleDateString() : "No date"}
                    </span>
                    {rx.invoice_number && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-primary font-medium">
                        <Link2 className="w-3 h-3" /> {rx.invoice_number}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={showUpload} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>New Prescription</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            {/* Upload / capture */}
            {!previewImage ? (
              <div className="flex gap-2">
                <button
                  onClick={() => fileRef.current?.click()}
                  className="flex-1 flex flex-col items-center gap-2 py-8 border-2 border-dashed border-border rounded-xl hover:border-primary/50 hover:bg-accent/30 transition-colors"
                >
                  <Upload className="w-6 h-6 text-muted-foreground" />
                  <span className="text-xs font-medium">Upload Image</span>
                </button>
                <label className="flex-1 flex flex-col items-center gap-2 py-8 border-2 border-dashed border-border rounded-xl hover:border-primary/50 hover:bg-accent/30 transition-colors cursor-pointer">
                  <Camera className="w-6 h-6 text-muted-foreground" />
                  <span className="text-xs font-medium">Scan / Camera</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={e => e.target.files[0] && handleFileUpload(e.target.files[0])}
                  />
                </label>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => e.target.files[0] && handleFileUpload(e.target.files[0])}
                />
              </div>
            ) : (
              <div className="relative">
                <img src={previewImage} alt="Prescription preview" className="w-full h-56 object-cover rounded-lg border" />
                <button onClick={() => setPreviewImage(null)} className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 flex items-center justify-center">
                  <X className="w-4 h-4 text-white" />
                </button>
              </div>
            )}

            {uploading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Uploading...</div>
            )}

            <div>
              <Label>Customer *</Label>
              <select
                value={form.customer_id}
                onChange={e => setForm(prev => ({ ...prev, customer_id: e.target.value }))}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              >
                <option value="">Select customer...</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Prescribed By</Label>
                <Input value={form.prescribed_by} onChange={e => setForm(prev => ({ ...prev, prescribed_by: e.target.value }))} placeholder="Doctor name" />
              </div>
              <div>
                <Label>Rx Date</Label>
                <Input type="date" value={form.prescription_date} onChange={e => setForm(prev => ({ ...prev, prescription_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))} placeholder="Dosage instructions, refills, etc." rows={2} />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={resetForm}>Cancel</Button>
            <Button onClick={handleSave} disabled={uploading || !previewImage}>{uploading ? "Saving..." : "Save Prescription"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={!!detailRx} onOpenChange={(open) => !open && setDetailRx(null)}>
        <DialogContent className="max-w-2xl">
          {detailRx && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between">
                  <span>Prescription Details</span>
                  <button onClick={() => handleDelete(detailRx)} className="text-destructive hover:bg-destructive/10 p-1.5 rounded-lg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </DialogTitle>
              </DialogHeader>
              <div className="grid sm:grid-cols-2 gap-4 mt-2">
                {/* Image */}
                <div className="rounded-lg border border-border overflow-hidden bg-muted">
                  {detailRx.image_url && <img src={detailRx.image_url} alt="Prescription" className="w-full h-72 object-cover" />}
                </div>
                {/* Details */}
                <div className="space-y-3">
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground font-medium">Customer</p>
                    <p className="text-sm font-semibold">{detailRx.customer_name}</p>
                  </div>
                  {detailRx.prescribed_by && (
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground font-medium">Prescribed By</p>
                      <p className="text-sm">Dr. {detailRx.prescribed_by}</p>
                    </div>
                  )}
                  {detailRx.prescription_date && (
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground font-medium">Date</p>
                      <p className="text-sm">{new Date(detailRx.prescription_date).toLocaleDateString()}</p>
                    </div>
                  )}
                  {detailRx.notes && (
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground font-medium">Notes</p>
                      <p className="text-sm text-muted-foreground">{detailRx.notes}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground font-medium mb-1">Status</p>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(STATUS_CONFIG).map(([status, cfg]) => {
                        const Icon = cfg.icon;
                        const isActive = detailRx.status === status;
                        return (
                          <button
                            key={status}
                            onClick={() => updateStatus(detailRx, status)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
                              isActive ? cfg.className + " ring-1 ring-offset-1" : "bg-muted text-muted-foreground hover:bg-accent"
                            }`}
                          >
                            <Icon className="w-3 h-3" /> {cfg.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Linked Sale */}
              <div className="mt-3 border-t pt-3">
                <p className="text-[10px] uppercase text-muted-foreground font-medium mb-2">Linked Sale</p>
                {detailRx.sale_id ? (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-green-50 border border-green-200">
                    <Link2 className="w-4 h-4 text-green-600" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-green-800">Invoice {detailRx.invoice_number}</p>
                      <p className="text-[10px] text-green-600">Prescription fulfilled & linked to sale</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Not linked to any sale yet. Search for a sale to link:</p>
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Search by invoice or customer..."
                        value={saleSearch}
                        onChange={e => setSaleSearch(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {linking ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground p-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Linking...</div>
                      ) : filteredSales.map(sale => (
                        <button
                          key={sale.id}
                          onClick={() => linkToSale(detailRx, sale)}
                          className="w-full flex items-center justify-between p-2 rounded-lg border border-border hover:border-primary/40 hover:bg-accent/30 transition-colors text-left"
                        >
                          <div>
                            <p className="text-xs font-medium">{sale.invoice_number}</p>
                            <p className="text-[10px] text-muted-foreground">{sale.customer_name} · KSh {sale.grand_total?.toLocaleString()}</p>
                          </div>
                          <Link2 className="w-3.5 h-3.5 text-primary" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 mt-3">
                {detailRx.image_url && (
                  <Button variant="outline" asChild>
                    <a href={detailRx.image_url} target="_blank" rel="noopener noreferrer" className="gap-2">
                      <Eye className="w-4 h-4" /> View Full Image
                    </a>
                  </Button>
                )}
                <Button variant="outline" onClick={() => setDetailRx(null)}>Close</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
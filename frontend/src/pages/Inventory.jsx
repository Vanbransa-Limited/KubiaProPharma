import React, { useState, useEffect } from "react";
import DataTable, { facetOptions } from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { ClipboardList, Plus, Search, AlertTriangle, Scan, QrCode, SlidersHorizontal, XCircle, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import { useToast } from "@/components/ui/use-toast";
import QRScanner from "@/components/shared/QRScanner";
import QRCodeDisplay from "@/components/shared/QRCodeDisplay";
import AdjustStockDialog from "@/components/shared/AdjustStockDialog";
import InventoryAuditLog from "@/components/shared/InventoryAuditLog";
import moment from "moment";
import { toUserMessage } from "@/lib/errors";

export default function Inventory() {
  const [batches, setBatches] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState([]);
  const [expiryFilter, setExpiryFilter] = useState([]);
  const [locationFilter, setLocationFilter] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ product_id: "", batch_no: "", expiry_date: "", manufacture_date: "", purchase_price: 0, mrp: 0, quantity_received: 0, location: "", supplier_name: "" });
  const [saving, setSaving] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrValue, setQrValue] = useState("");
  const [qrTitle, setQrTitle] = useState("");
  const [verifiedBatch, setVerifiedBatch] = useState(null);
  const [adjustBatch, setAdjustBatch] = useState(null);
  const [auditRefresh, setAuditRefresh] = useState(0);
  const { toast } = useToast();

  const load = async () => {
    try {
      const [b, p] = await Promise.all([
        db.entities.Batch.list("-created_date", 200),
        db.entities.Product.list("-created_date", 200),
      ]);
      setBatches(b);
      setProducts(p);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const getExpiryStatus = (expiry) => {
    if (!expiry) return "ok";
    const days = moment(expiry).diff(moment(), "days");
    if (days < 0) return "expired";
    if (days <= 30) return "critical";
    if (days <= 90) return "warning";
    return "ok";
  };

  const handleScan = (scannedValue) => {
    setScannerOpen(false);
    const batch = batches.find(b => b.batch_no?.toLowerCase() === scannedValue.toLowerCase());
    if (batch) {
      setVerifiedBatch(batch);
      toast({ title: "Batch verified", description: `${batch.product_name} — ${batch.batch_no}` });
    } else {
      toast({ title: "Batch not found", description: `No batch: ${scannedValue}`, variant: "destructive" });
    }
  };

  const filtered = batches.filter(b => {
    const matchSearch = !search || b.product_name?.toLowerCase().includes(search.toLowerCase()) || b.batch_no?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter.length || statusFilter.includes(b.status);
    const matchExpiry = !expiryFilter.length || expiryFilter.includes(getExpiryStatus(b.expiry_date));
    const matchLocation = !locationFilter.length || locationFilter.includes(b.location || "—");
    return matchSearch && matchStatus && matchExpiry && matchLocation;
  });

  const handleAddBatch = async () => {
    if (!form.product_id || !form.batch_no || !form.expiry_date || !form.quantity_received) {
      toast({ title: "Missing fields", description: "Product, batch number, expiry date, and quantity are required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const product = products.find(p => p.id === form.product_id);
      await db.entities.Batch.create({
        ...form,
        product_name: product?.name || "",
        quantity_available: form.quantity_received,
        mrp: form.mrp || product?.mrp || 0,
        purchase_price: form.purchase_price || product?.purchase_price || 0,
      });
      // Update product stock
      if (product) {
        await db.entities.Product.update(product.id, {
          current_stock: (product.current_stock || 0) + form.quantity_received
        });
      }
      toast({ title: "Batch added" });
      setShowForm(false);
      load();
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally { setSaving(false); }
  };

  const statusTone = (s) => ({ available: "success", low: "warning", expired: "danger", quarantined: "warning", depleted: "muted" }[s] || "muted");
  const expiringSoon = batches.filter(b => ["warning", "critical"].includes(getExpiryStatus(b.expiry_date))).length;
  const expiredCount = batches.filter(b => getExpiryStatus(b.expiry_date) === "expired").length;
  const availableUnits = batches.reduce((s, b) => s + (b.quantity_available || 0), 0);

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Inventory & Batches" subtitle={`${batches.length} batches tracked`}>
        <Button onClick={() => setShowForm(true)} className="gap-2"><Plus className="w-4 h-4" /> Add Batch</Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Batches", value: batches.length, icon: ClipboardList, chip: "bg-primary/10 text-primary" },
        { label: "Expiring ≤90d", value: expiringSoon, icon: AlertTriangle, chip: "bg-warning/10 text-warning" },
        { label: "Expired", value: expiredCount, icon: XCircle, chip: "bg-danger/10 text-danger" },
        { label: "Units available", value: availableUnits.toLocaleString(), icon: Package, chip: "bg-success/10 text-success" },
      ]} />

      <div className="space-y-5">
      <div className="space-y-5">

      <div className="flex flex-col sm:flex-row gap-3">
        <Button variant="outline" className="gap-2" onClick={() => setScannerOpen(true)}>
          <Scan className="w-4 h-4" /> Scan QR
        </Button>
      </div>

      <DataTable
        search={
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search batches..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
        }
        rows={filtered}
        columns={[
          { key: "product", grow: true, header: "Product", className: "font-medium", render: (b) => b.product_name },
          {
            key: "batch",
            header: "Batch No",
            className: "font-mono text-xs",
            render: (b) => (
              <div className="flex items-center gap-1.5">
                {b.batch_no}
                <button onClick={() => { setQrValue(b.batch_no); setQrTitle(`${b.product_name} — Batch ${b.batch_no}`); setShowQr(true); }} className="p-1 rounded hover:bg-muted">
                  <QrCode className="w-3.5 h-3.5 text-primary" />
                </button>
              </div>
            ),
          },
          {
            key: "expiry",
            header: "Expiry",
            render: (b) => {
              const st = getExpiryStatus(b.expiry_date);
              return (
                <span className={`flex items-center gap-1 ${st === "expired" ? "text-danger font-semibold" : st === "critical" ? "text-warning font-semibold" : ""}`}>
                  {st !== "ok" && <AlertTriangle className="w-3.5 h-3.5" />}
                  {moment(b.expiry_date).format("MMM YYYY")}
                </span>
              );
            },
            filter: {
              label: "Expiry",
              values: expiryFilter,
              onValuesChange: setExpiryFilter,
              options: facetOptions(batches, (b) => getExpiryStatus(b.expiry_date), (v) => v.charAt(0).toUpperCase() + v.slice(1)),
            },
          },
          { key: "received", header: "Received", headClassName: "text-right", className: "text-right tabular-nums", render: (b) => b.quantity_received },
          { key: "available", header: "Available", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (b) => b.quantity_available },
          { key: "sold", header: "Sold", headClassName: "text-right", className: "text-right text-muted-foreground tabular-nums", render: (b) => b.quantity_sold || 0 },
          {
            key: "location",
            header: "Location",
            className: "text-muted-foreground",
            render: (b) => b.location || "—",
            filter: {
              label: "Location",
              values: locationFilter,
              onValuesChange: setLocationFilter,
              searchable: true,
              options: facetOptions(batches, (b) => b.location || "—"),
            },
          },
          {
            key: "status",
            header: "Status",
            render: (b) => <Pill tone={statusTone(b.status)}>{b.status}</Pill>,
            filter: {
              label: "Status",
              values: statusFilter,
              onValuesChange: setStatusFilter,
              options: facetOptions(batches, (b) => b.status),
            },
          },
          {
            key: "actions",
            header: "Actions",
            headClassName: "text-right",
            className: "text-right",
            render: (b) => (
              <button onClick={() => setAdjustBatch(b)} className="p-1.5 rounded-lg hover:bg-primary/5" title="Adjust stock">
                <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
              </button>
            ),
          },
        ]}
        renderCard={(b) => {
          const st = getExpiryStatus(b.expiry_date);
          return (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold truncate">{b.product_name}</p>
                <p className="text-[12px] font-mono text-muted-foreground truncate">{b.batch_no}</p>
                <p className={`text-[12px] mt-0.5 ${st === "expired" ? "text-danger font-semibold" : st === "critical" ? "text-warning font-semibold" : "text-muted-foreground"}`}>
                  Exp {moment(b.expiry_date).format("MMM YYYY")} · {b.location || "—"}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-bold tabular-nums">{b.quantity_available}</p>
                <p className="text-[11px] text-muted-foreground">available</p>
                <button onClick={() => setAdjustBatch(b)} className="mt-1 p-1.5 rounded-lg hover:bg-primary/5"><SlidersHorizontal className="w-3.5 h-3.5 text-primary" /></button>
              </div>
            </div>
          );
        }}
        empty={<div className="p-8 text-center text-muted-foreground">No batches found</div>}
      />

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Batch</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Product *</Label>
              <Select value={form.product_id} onValueChange={v => setForm(prev => ({ ...prev, product_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                <SelectContent>
                  {products.map(p => <SelectItem key={p.id} value={p.id}>{p.name} ({p.sku})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Batch Number *</Label>
              <Input value={form.batch_no} onChange={e => setForm(prev => ({ ...prev, batch_no: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Expiry Date *</Label>
                <Input type="date" value={form.expiry_date} onChange={e => setForm(prev => ({ ...prev, expiry_date: e.target.value }))} />
              </div>
              <div>
                <Label>Manufacture Date</Label>
                <Input type="date" value={form.manufacture_date} onChange={e => setForm(prev => ({ ...prev, manufacture_date: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Quantity *</Label>
                <Input type="number" value={form.quantity_received} onChange={e => setForm(prev => ({ ...prev, quantity_received: Number(e.target.value) }))} />
              </div>
              <div>
                <Label>Purchase Price</Label>
                <Input type="number" value={form.purchase_price} onChange={e => setForm(prev => ({ ...prev, purchase_price: Number(e.target.value) }))} />
              </div>
            </div>
            <div>
              <Label>Location</Label>
              <Input value={form.location} onChange={e => setForm(prev => ({ ...prev, location: e.target.value }))} placeholder="Shelf/Bin" />
            </div>
            <div>
              <Label>Supplier</Label>
              <Input value={form.supplier_name} onChange={e => setForm(prev => ({ ...prev, supplier_name: e.target.value }))} />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={handleAddBatch} disabled={saving}>{saving ? "Saving..." : "Add Batch"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* QR Scanner */}
      <QRScanner open={scannerOpen} onScan={handleScan} onClose={() => setScannerOpen(false)} />

      {/* QR Code Display */}
      <QRCodeDisplay open={showQr} onClose={() => setShowQr(false)} value={qrValue} title={qrTitle} />

      {/* Batch Verification Dialog */}
      <Dialog open={!!verifiedBatch} onOpenChange={() => setVerifiedBatch(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Batch Verified ✓</DialogTitle></DialogHeader>
          {verifiedBatch && (
            <div className="space-y-3 mt-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Product</span><span className="font-medium">{verifiedBatch.product_name}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Batch No</span><span className="font-mono">{verifiedBatch.batch_no}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Expiry</span><span>{moment(verifiedBatch.expiry_date).format("DD MMM YYYY")}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Available</span><span className="font-semibold">{verifiedBatch.quantity_available} units</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Location</span><span>{verifiedBatch.location || "—"}</span></div>
              <div className="flex justify-between items-center"><span className="text-muted-foreground">Status</span>
                <Pill tone={statusTone(verifiedBatch.status)}>{verifiedBatch.status}</Pill>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Adjust Stock Dialog */}
      <AdjustStockDialog
        batch={adjustBatch}
        products={products}
        open={!!adjustBatch}
        onClose={() => setAdjustBatch(null)}
        onAdjusted={() => { load(); setAuditRefresh(k => k + 1); }}
      />
      </div>

      {/* Audit Log Column */}
      <div>
        <InventoryAuditLog refreshKey={auditRefresh} />
      </div>
      </div>
    </div>
  );
}
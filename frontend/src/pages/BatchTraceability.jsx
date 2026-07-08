import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Search, AlertTriangle, History, Package, Truck, MapPin, Calendar, TrendingDown, RotateCcw, SlidersHorizontal, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import PageHeader from "@/components/shared/PageHeader";
import moment from "moment";

export default function BatchTraceability() {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expiryFilter, setExpiryFilter] = useState("all");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const load = async () => {
    try {
      const data = await base44.entities.Batch.list("-created_date", 500);
      setBatches(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const suppliers = [...new Set(batches.map(b => b.supplier_name).filter(Boolean))];

  const getExpiryStatus = (expiry) => {
    if (!expiry) return "unknown";
    const days = moment(expiry).diff(moment(), "days");
    if (days < 0) return "expired";
    if (days <= 30) return "critical";
    if (days <= 90) return "warning";
    return "ok";
  };

  const getExpiryBadge = (status) => {
    const map = {
      expired: "bg-red-100 text-red-700",
      critical: "bg-amber-100 text-amber-700",
      warning: "bg-yellow-50 text-yellow-700",
      ok: "bg-emerald-50 text-emerald-700",
      unknown: "bg-gray-100 text-gray-500",
    };
    return map[status] || map.unknown;
  };

  const getExpiryLabel = (status) => {
    const map = { expired: "Expired", critical: "< 30 days", warning: "< 90 days", ok: "Valid", unknown: "—" };
    return map[status] || "—";
  };

  const getLifecyclePercent = (b) => {
    const received = b.quantity_received || 0;
    if (received === 0) return 0;
    const moved = (b.quantity_sold || 0) + (b.quantity_returned || 0) + (b.quantity_adjusted || 0);
    return Math.min(100, Math.round((moved / received) * 100));
  };

  const filtered = batches.filter(b => {
    const matchSearch = !search ||
      b.product_name?.toLowerCase().includes(search.toLowerCase()) ||
      b.batch_no?.toLowerCase().includes(search.toLowerCase()) ||
      b.location?.toLowerCase().includes(search.toLowerCase());
    const matchExpiry = expiryFilter === "all" || getExpiryStatus(b.expiry_date) === expiryFilter;
    const matchSupplier = supplierFilter === "all" || b.supplier_name === supplierFilter;
    return matchSearch && matchExpiry && matchSupplier;
  });

  const loadAuditLogs = async (batchId) => {
    setLoadingLogs(true);
    try {
      const logs = await base44.entities.AuditLog.filter(
        { entity_type: "Batch", entity_id: batchId },
        "-created_date",
        50
      );
      setAuditLogs(logs);
    } catch (e) {
      setAuditLogs([]);
    } finally { setLoadingLogs(false); }
  };

  const handleRowClick = (batch) => {
    setSelectedBatch(batch);
    setAuditLogs([]);
    loadAuditLogs(batch.id);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5 max-w-[1400px]">
      <PageHeader
        title="Batch Traceability"
        subtitle={`${batches.length} batches tracked from receipt to final sale`}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Batches", value: batches.length, color: "text-primary" },
          { label: "Expired", value: batches.filter(b => getExpiryStatus(b.expiry_date) === "expired").length, color: "text-red-600" },
          { label: "Expiring (< 30d)", value: batches.filter(b => getExpiryStatus(b.expiry_date) === "critical").length, color: "text-amber-600" },
          { label: "Fully Sold", value: batches.filter(b => (b.quantity_available || 0) === 0 && (b.quantity_received || 0) > 0).length, color: "text-emerald-600" },
        ].map((s, i) => (
          <div key={i} className="bg-card rounded-xl border p-4">
            <p className="text-xs text-muted-foreground font-medium">{s.label}</p>
            <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by product, batch no, or location..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={expiryFilter} onValueChange={setExpiryFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Expiry</SelectItem>
            <SelectItem value="ok">Valid (&gt; 90d)</SelectItem>
            <SelectItem value="warning">Expiring (&lt; 90d)</SelectItem>
            <SelectItem value="critical">Critical (&lt; 30d)</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
          </SelectContent>
        </Select>
        <Select value={supplierFilter} onValueChange={setSupplierFilter}>
          <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Suppliers</SelectItem>
            {suppliers.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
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
                <th className="text-left p-3 font-medium text-muted-foreground">Batch No</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Supplier</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Received On</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Expiry</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Location</th>
                <th className="text-left p-3 font-medium text-muted-foreground min-w-[140px]">Lifecycle</th>
                <th className="text-right p-3 font-medium text-muted-foreground">Available</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={9} className="p-8 text-center text-muted-foreground">No batches found</td></tr>
              ) : filtered.map(b => {
                const expiryStatus = getExpiryStatus(b.expiry_date);
                const lifePercent = getLifecyclePercent(b);
                return (
                  <tr key={b.id} className="border-b last:border-0 hover:bg-primary/5 cursor-pointer transition-colors" onClick={() => handleRowClick(b)}>
                    <td className="p-3 font-medium">{b.product_name}</td>
                    <td className="p-3 font-mono text-xs">{b.batch_no}</td>
                    <td className="p-3 text-muted-foreground">{b.supplier_name || "—"}</td>
                    <td className="p-3 text-muted-foreground text-xs">{moment(b.created_date).format("DD MMM YYYY")}</td>
                    <td className="p-3">
                      <span className={`flex items-center gap-1 ${expiryStatus === "expired" ? "text-red-600" : expiryStatus === "critical" ? "text-amber-600" : ""}`}>
                        {expiryStatus !== "ok" && expiryStatus !== "unknown" && <AlertTriangle className="w-3.5 h-3.5" />}
                        {b.expiry_date ? moment(b.expiry_date).format("MMM YYYY") : "—"}
                      </span>
                    </td>
                    <td className="p-3 text-muted-foreground">{b.location || "—"}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${lifePercent === 100 ? "bg-emerald-500" : lifePercent >= 50 ? "bg-amber-400" : "bg-primary"}`}
                            style={{ width: `${lifePercent}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground w-8 text-right">{lifePercent}%</span>
                      </div>
                    </td>
                    <td className="p-3 text-right font-semibold">{b.quantity_available || 0}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        b.status === "available" ? "bg-emerald-50 text-emerald-700" :
                        b.status === "expired" ? "bg-red-50 text-red-700" :
                        b.status === "quarantined" ? "bg-purple-50 text-purple-700" :
                        b.status === "depleted" ? "bg-gray-100 text-gray-600" :
                        "bg-amber-50 text-amber-700"
                      }`}>{b.status}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Dialog */}
      <BatchDetailDialog
        batch={selectedBatch}
        auditLogs={auditLogs}
        loadingLogs={loadingLogs}
        open={!!selectedBatch}
        onClose={() => setSelectedBatch(null)}
        getExpiryStatus={getExpiryStatus}
        getExpiryBadge={getExpiryBadge}
        getExpiryLabel={getExpiryLabel}
        getLifecyclePercent={getLifecyclePercent}
      />
    </div>
  );
}

function BatchDetailDialog({ batch, auditLogs, loadingLogs, open, onClose, getExpiryStatus, getExpiryBadge, getExpiryLabel, getLifecyclePercent }) {
  if (!batch) return null;

  const expiryStatus = getExpiryStatus(batch.expiry_date);
  const lifePercent = getLifecyclePercent(batch);
  const lifecycleSteps = [
    { label: "Received", value: batch.quantity_received || 0, icon: Truck, color: "text-primary" },
    { label: "Sold", value: batch.quantity_sold || 0, icon: TrendingDown, color: "text-emerald-600" },
    { label: "Returned", value: batch.quantity_returned || 0, icon: RotateCcw, color: "text-amber-600" },
    { label: "Adjusted", value: batch.quantity_adjusted || 0, icon: SlidersHorizontal, color: "text-purple-600" },
    { label: "Available", value: batch.quantity_available || 0, icon: Package, color: "text-foreground" },
  ];

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="w-5 h-5 text-primary" />
            Batch Traceability — {batch.batch_no}
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[70vh] pr-4">
          <div className="space-y-5 mt-2">
            {/* Product & Key Info */}
            <div className="bg-muted/30 rounded-xl p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-lg">{batch.product_name}</p>
                  <p className="text-xs text-muted-foreground font-mono">Batch: {batch.batch_no}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${getExpiryBadge(expiryStatus)}`}>
                  {getExpiryLabel(expiryStatus)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm pt-2">
                <div className="flex items-center gap-2 text-muted-foreground"><Truck className="w-3.5 h-3.5" /> Supplier: <span className="text-foreground font-medium">{batch.supplier_name || "—"}</span></div>
                <div className="flex items-center gap-2 text-muted-foreground"><MapPin className="w-3.5 h-3.5" /> Location: <span className="text-foreground font-medium">{batch.location || "—"}</span></div>
                <div className="flex items-center gap-2 text-muted-foreground"><Calendar className="w-3.5 h-3.5" /> Mfg: <span className="text-foreground font-medium">{batch.manufacture_date ? moment(batch.manufacture_date).format("DD MMM YYYY") : "—"}</span></div>
                <div className="flex items-center gap-2 text-muted-foreground"><AlertTriangle className="w-3.5 h-3.5" /> Expiry: <span className="text-foreground font-medium">{batch.expiry_date ? moment(batch.expiry_date).format("DD MMM YYYY") : "—"}</span></div>
                <div className="flex items-center gap-2 text-muted-foreground"><Calendar className="w-3.5 h-3.5" /> Received: <span className="text-foreground font-medium">{moment(batch.created_date).format("DD MMM YYYY")}</span></div>
                {batch.grn_id && <div className="flex items-center gap-2 text-muted-foreground">GRN: <span className="text-foreground font-medium">{batch.grn_id}</span></div>}
              </div>
            </div>

            {/* Lifecycle Progress */}
            <div>
              <h4 className="text-sm font-semibold mb-3 flex items-center gap-1.5">
                <ArrowRight className="w-4 h-4 text-primary" />
                Lifecycle Progress: {lifePercent}% through supply chain
              </h4>
              <div className="h-3 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${lifePercent === 100 ? "bg-emerald-500" : lifePercent >= 50 ? "bg-amber-400" : "bg-primary"}`}
                  style={{ width: `${lifePercent}%` }}
                />
              </div>
            </div>

            {/* Quantity Breakdown */}
            <div>
              <h4 className="text-sm font-semibold mb-3">Quantity Movement Breakdown</h4>
              <div className="grid grid-cols-5 gap-2">
                {lifecycleSteps.map((step, i) => (
                  <div key={i} className="bg-card border rounded-lg p-3 text-center">
                    <step.icon className={`w-5 h-5 mx-auto mb-1.5 ${step.color}`} />
                    <p className="text-xl font-bold">{step.value}</p>
                    <p className="text-xs text-muted-foreground">{step.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Pricing Info */}
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div className="bg-card border rounded-lg p-3">
                <p className="text-xs text-muted-foreground">Purchase Price</p>
                <p className="font-semibold mt-0.5">{batch.purchase_price ? `KSh ${batch.purchase_price.toLocaleString()}` : "—"}</p>
              </div>
              <div className="bg-card border rounded-lg p-3">
                <p className="text-xs text-muted-foreground">MRP</p>
                <p className="font-semibold mt-0.5">{batch.mrp ? `KSh ${batch.mrp.toLocaleString()}` : "—"}</p>
              </div>
              <div className="bg-card border rounded-lg p-3">
                <p className="text-xs text-muted-foreground">Status</p>
                <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-medium ${
                  batch.status === "available" ? "bg-emerald-50 text-emerald-700" :
                  batch.status === "expired" ? "bg-red-50 text-red-700" :
                  batch.status === "quarantined" ? "bg-purple-50 text-purple-700" :
                  "bg-gray-100 text-gray-600"
                }`}>{batch.status}</span>
              </div>
            </div>

            {/* Movement History */}
            <div>
              <h4 className="text-sm font-semibold mb-3 flex items-center gap-1.5">
                <History className="w-4 h-4 text-primary" />
                Movement History
              </h4>
              {loadingLogs ? (
                <div className="space-y-2">
                  {[1, 2, 3].map(i => <div key={i} className="h-14 rounded-lg bg-muted/40 animate-pulse" />)}
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground text-sm border rounded-lg">
                  No movement history recorded for this batch yet
                </div>
              ) : (
                <div className="space-y-2">
                  {auditLogs.map(log => {
                    let oldVal = {}, newVal = {};
                    try { oldVal = JSON.parse(log.old_value || "{}"); } catch {}
                    try { newVal = JSON.parse(log.new_value || "{}"); } catch {}
                    return (
                      <div key={log.id} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/20">
                        <div className="w-2 h-2 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{log.details || log.action}</p>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                            <span>{log.user_name}</span>
                            <span>•</span>
                            <span>{moment(log.created_date).format("DD MMM YYYY, h:mm A")}</span>
                          </div>
                        </div>
                        {oldVal.quantity_available !== undefined && (
                          <div className="flex items-center gap-1.5 text-xs flex-shrink-0">
                            <span className="text-muted-foreground line-through">{oldVal.quantity_available}</span>
                            <ArrowRight className="w-3 h-3 text-muted-foreground" />
                            <span className="font-bold text-primary">{newVal.quantity_available ?? "—"}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
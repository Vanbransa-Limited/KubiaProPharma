import React, { useState, useEffect } from "react";
import DataTable, { facetOptions } from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { Search, AlertTriangle, History, Package, Truck, MapPin, Calendar, TrendingDown, RotateCcw, SlidersHorizontal, ArrowRight, XCircle, CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import moment from "moment";


const statusTone = (status) => ({
  available: "success",
  expired: "danger",
  quarantined: "warning",
  depleted: "muted",
}[status] || "warning");

export default function BatchTraceability() {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expiryFilter, setExpiryFilter] = useState([]);
  const [supplierFilter, setSupplierFilter] = useState([]);
  const [btStatusFilter, setBtStatusFilter] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const load = async () => {
    try {
      const data = await db.entities.Batch.list("-created_date", 500);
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

  const getExpiryTone = (status) => ({
    expired: "danger",
    critical: "warning",
    warning: "warning",
    ok: "success",
    unknown: "muted",
  }[status] || "muted");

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

  const lifecycleBarClass = (pct) => pct === 100 ? "bg-success" : pct >= 50 ? "bg-warning" : "bg-primary";

  const filtered = batches.filter(b => {
    const matchSearch = !search ||
      b.product_name?.toLowerCase().includes(search.toLowerCase()) ||
      b.batch_no?.toLowerCase().includes(search.toLowerCase()) ||
      b.location?.toLowerCase().includes(search.toLowerCase());
    const matchExpiry = !expiryFilter.length || expiryFilter.includes(getExpiryStatus(b.expiry_date));
    const matchSupplier = !supplierFilter.length || supplierFilter.includes(b.supplier_name || "—");
    const matchStatus = !btStatusFilter.length || btStatusFilter.includes(b.status);
    return matchSearch && matchExpiry && matchSupplier && matchStatus;
  });

  const loadAuditLogs = async (batchId) => {
    setLoadingLogs(true);
    try {
      const logs = await db.entities.AuditLog.filter(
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

  const expiredCount = batches.filter(b => getExpiryStatus(b.expiry_date) === "expired").length;
  const criticalCount = batches.filter(b => getExpiryStatus(b.expiry_date) === "critical").length;
  const fullySold = batches.filter(b => (b.quantity_available || 0) === 0 && (b.quantity_received || 0) > 0).length;

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader
        title="Batch Traceability"
        subtitle={`${batches.length} batches tracked from receipt to final sale`}
      />

      <StatStrip items={[
        { label: "Total batches", value: batches.length, icon: Package, chip: "bg-primary/10 text-primary" },
        { label: "Expired", value: expiredCount, icon: XCircle, chip: "bg-danger/10 text-danger" },
        { label: "Expiring (< 30d)", value: criticalCount, icon: AlertTriangle, chip: "bg-warning/10 text-warning" },
        { label: "Fully sold", value: fullySold, icon: CheckCircle2, chip: "bg-success/10 text-success" },
      ]} />

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
      </div>

      {/* Table */}
      <DataTable
        search={
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search by product, batch no, or location..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
        }
        rows={filtered}
        onRowClick={(b) => handleRowClick(b)}
        columns={[
          { key: "product", grow: true, header: "Product", className: "font-medium", render: (b) => b.product_name },
          { key: "batch", header: "Batch No", className: "font-mono text-xs", render: (b) => b.batch_no },
          {
            key: "supplier",
            header: "Supplier",
            className: "text-muted-foreground",
            render: (b) => b.supplier_name || "—",
            filter: {
              label: "Supplier",
              values: supplierFilter,
              onValuesChange: setSupplierFilter,
              searchable: true,
              options: facetOptions(batches, (b) => b.supplier_name || "—"),
            },
          },
          { key: "received", header: "Received On", className: "text-muted-foreground text-xs", render: (b) => moment(b.created_date).format("DD MMM YYYY") },
          {
            key: "expiry",
            header: "Expiry",
            render: (b) => {
              const st = getExpiryStatus(b.expiry_date);
              return (
                <span className={`flex items-center gap-1 ${st === "expired" ? "text-danger" : st === "critical" ? "text-warning" : ""}`}>
                  {st !== "ok" && st !== "unknown" && <AlertTriangle className="w-3.5 h-3.5" />}
                  {b.expiry_date ? moment(b.expiry_date).format("MMM YYYY") : "—"}
                </span>
              );
            },
            filter: {
              label: "Expiry",
              values: expiryFilter,
              onValuesChange: setExpiryFilter,
              options: facetOptions(batches, (b) => getExpiryStatus(b.expiry_date), (v) => String(v).charAt(0).toUpperCase() + String(v).slice(1)),
            },
          },
          { key: "location", header: "Location", className: "text-muted-foreground", render: (b) => b.location || "—" },
          {
            key: "lifecycle",
            header: "Lifecycle",
            render: (b) => {
              const pct = getLifecyclePercent(b);
              return (
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-secondary overflow-hidden min-w-[60px]">
                    <div className={`h-full rounded-full transition-all ${lifecycleBarClass(pct)}`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs text-muted-foreground w-8 text-right tabular-nums">{pct}%</span>
                </div>
              );
            },
          },
          { key: "available", header: "Available", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (b) => b.quantity_available || 0 },
          {
            key: "status",
            header: "Status",
            render: (b) => <Pill tone={statusTone(b.status)}>{b.status}</Pill>,
            filter: {
              label: "Status",
              values: btStatusFilter,
              onValuesChange: setBtStatusFilter,
              options: facetOptions(batches, (b) => b.status),
            },
          },
        ]}
        renderCard={(b) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold truncate">{b.product_name}</p>
              <p className="text-[12px] font-mono text-muted-foreground truncate">{b.batch_no}</p>
              <p className="text-[11.5px] text-muted-foreground truncate">{b.supplier_name || "—"} · {b.location || "—"}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-bold tabular-nums">{b.quantity_available || 0}</p>
              <Pill tone={statusTone(b.status)}>{b.status}</Pill>
            </div>
          </div>
        )}
        empty={<div className="p-8 text-center text-muted-foreground">No batches found</div>}
      />

      {/* Detail Dialog */}
      <BatchDetailDialog
        batch={selectedBatch}
        auditLogs={auditLogs}
        loadingLogs={loadingLogs}
        open={!!selectedBatch}
        onClose={() => setSelectedBatch(null)}
        getExpiryStatus={getExpiryStatus}
        getExpiryTone={getExpiryTone}
        getExpiryLabel={getExpiryLabel}
        getLifecyclePercent={getLifecyclePercent}
        lifecycleBarClass={lifecycleBarClass}
      />
    </div>
  );
}

function BatchDetailDialog({ batch, auditLogs, loadingLogs, open, onClose, getExpiryStatus, getExpiryTone, getExpiryLabel, getLifecyclePercent, lifecycleBarClass }) {
  if (!batch) return null;

  const expiryStatus = getExpiryStatus(batch.expiry_date);
  const lifePercent = getLifecyclePercent(batch);
  const lifecycleSteps = [
    { label: "Received", value: batch.quantity_received || 0, icon: Truck, color: "text-primary" },
    { label: "Sold", value: batch.quantity_sold || 0, icon: TrendingDown, color: "text-success" },
    { label: "Returned", value: batch.quantity_returned || 0, icon: RotateCcw, color: "text-warning" },
    { label: "Adjusted", value: batch.quantity_adjusted || 0, icon: SlidersHorizontal, color: "text-muted-foreground" },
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
            <div className="bg-secondary/60 rounded-xl p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-lg">{batch.product_name}</p>
                  <p className="text-xs text-muted-foreground font-mono">Batch: {batch.batch_no}</p>
                </div>
                <Pill dot={false} tone={getExpiryTone(expiryStatus)}>{getExpiryLabel(expiryStatus)}</Pill>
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
              <div className="h-3 rounded-full bg-secondary overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${lifecycleBarClass(lifePercent)}`}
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
                    <p className="text-xl font-bold tabular-nums">{step.value}</p>
                    <p className="text-xs text-muted-foreground">{step.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Pricing Info */}
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div className="bg-card border rounded-lg p-3">
                <p className="text-xs text-muted-foreground">Purchase Price</p>
                <p className="font-semibold mt-0.5 tabular-nums">{batch.purchase_price ? `KSh ${batch.purchase_price.toLocaleString()}` : "—"}</p>
              </div>
              <div className="bg-card border rounded-lg p-3">
                <p className="text-xs text-muted-foreground">MRP</p>
                <p className="font-semibold mt-0.5 tabular-nums">{batch.mrp ? `KSh ${batch.mrp.toLocaleString()}` : "—"}</p>
              </div>
              <div className="bg-card border rounded-lg p-3">
                <p className="text-xs text-muted-foreground">Status</p>
                <span className="inline-block mt-0.5"><Pill tone={statusTone(batch.status)}>{batch.status}</Pill></span>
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
                  {[1, 2, 3].map(i => <div key={i} className="h-14 rounded-lg bg-secondary/60 animate-pulse" />)}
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
                      <div key={log.id} className="flex items-start gap-3 p-3 rounded-lg border bg-secondary/40">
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
                          <div className="flex items-center gap-1.5 text-xs flex-shrink-0 tabular-nums">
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

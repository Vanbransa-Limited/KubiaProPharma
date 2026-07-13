import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { ClipboardCheck, Search, Save, CheckCircle2, AlertTriangle, Package, RefreshCw, FileBarChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";

const cardClass = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

export default function StockTake() {
  const [products, setProducts] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [reconciled, setReconciled] = useState(false);
  const [lastAuditLogs, setLastAuditLogs] = useState([]);
  const { toast } = useToast();

  const load = async () => {
    try {
      const p = await base44.entities.Product.list("-name", 500);
      setProducts(p);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const categories = useMemo(() => {
    const cats = [...new Set(products.map(p => p.category).filter(Boolean))];
    return cats;
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter(p => {
      const matchSearch = !search ||
        p.name?.toLowerCase().includes(search.toLowerCase()) ||
        p.sku?.toLowerCase().includes(search.toLowerCase());
      const matchCat = category === "all" || p.category === category;
      return matchSearch && matchCat;
    });
  }, [products, search, category]);

  const discrepancies = useMemo(() => {
    return filtered.filter(p => {
      const counted = counts[p.id];
      return counted !== undefined && counted !== "" && Number(counted) !== (p.current_stock || 0);
    });
  }, [filtered, counts]);

  const stats = useMemo(() => ({
    total: filtered.length,
    counted: filtered.filter(p => counts[p.id] !== undefined && counts[p.id] !== "").length,
    matched: filtered.filter(p => {
      const c = counts[p.id];
      return c !== undefined && c !== "" && Number(c) === (p.current_stock || 0);
    }).length,
    discrepancies: discrepancies.length,
  }), [filtered, counts, discrepancies]);

  const handleCountChange = (productId, value) => {
    setCounts(prev => ({ ...prev, [productId]: value }));
    setReconciled(false);
  };

  const fillZeros = () => {
    const zeros = {};
    filtered.forEach(p => { if (counts[p.id] === undefined) zeros[p.id] = "0"; });
    setCounts(prev => ({ ...prev, ...zeros }));
  };

  const clearCounts = () => {
    setCounts({});
    setReconciled(false);
    setLastAuditLogs([]);
  };

  const handleReconcile = async () => {
    if (discrepancies.length === 0) {
      toast({ title: "No discrepancies", description: "All counted items match system stock.", variant: "default" });
      setReconciled(true);
      return;
    }

    setSaving(true);
    try {
      const user = await base44.auth.me();
      const userName = user?.full_name || user?.email || "System";

      const auditEntries = discrepancies.map(p => {
        const counted = Number(counts[p.id]);
        const system = p.current_stock || 0;
        const variance = counted - system;
        return {
          action: "stock_take_adjustment",
          entity_type: "Product",
          entity_id: p.id,
          user_name: userName,
          details: `Stock-take: ${p.name} (SKU: ${p.sku || "—"}) — counted ${counted}, system had ${system}, variance ${variance > 0 ? "+" : ""}${variance}`,
          old_value: JSON.stringify({ current_stock: system }),
          new_value: JSON.stringify({ current_stock: counted }),
        };
      });

      const createdLogs = await base44.entities.AuditLog.bulkCreate(auditEntries);
      setLastAuditLogs(createdLogs);

      // Update product stock to match counted quantities
      const updates = discrepancies.map(p => ({
        id: p.id,
        current_stock: Number(counts[p.id]),
      }));
      await base44.entities.Product.bulkUpdate(updates);

      // Refresh products locally
      setProducts(prev => prev.map(p =>
        counts[p.id] !== undefined && counts[p.id] !== ""
          ? { ...p, current_stock: Number(counts[p.id]) }
          : p
      ));

      setReconciled(true);
      toast({
        title: "Stock-take reconciled",
        description: `${discrepancies.length} audit log(s) created and stock updated.`,
        variant: "default",
      });
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const varianceClass = (variance) => {
    if (variance > 0) return "bg-success/10 text-success";
    if (variance < 0) return "bg-danger/10 text-danger";
    return "bg-secondary text-muted-foreground";
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px]">
      <PageHeader
        title="Stock-Take"
        subtitle="Count shelf quantities, reconcile discrepancies, and auto-generate audit logs"
      >
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
        </Button>
        <Button variant="outline" onClick={fillZeros}>
          Fill Unset with 0
        </Button>
        <Button variant="outline" onClick={clearCounts}>
          Clear
        </Button>
        <Button onClick={handleReconcile} disabled={saving || stats.counted === 0}>
          <Save className="w-4 h-4 mr-1.5" />
          {saving ? "Reconciling..." : "Reconcile & Log"}
        </Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Total items", value: stats.total, icon: Package, chip: "bg-primary/10 text-primary" },
        { label: "Counted", value: stats.counted, icon: ClipboardCheck, chip: "bg-secondary text-muted-foreground" },
        { label: "Matched", value: stats.matched, icon: CheckCircle2, chip: "bg-success/10 text-success" },
        { label: "Discrepancies", value: stats.discrepancies, icon: AlertTriangle, chip: "bg-danger/10 text-danger" },
      ]} />

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map(c => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Count Table */}
      <div className={`${cardClass} overflow-hidden`}>
        {loading ? (
          <div className="p-10 text-center text-muted-foreground">Loading products...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">No products found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-secondary/60 text-left">
                  <th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase">Product</th>
                  <th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase">SKU</th>
                  <th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase">Category</th>
                  <th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase text-center">System Stock</th>
                  <th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase text-center">Counted Qty</th>
                  <th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase text-center">Variance</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => {
                  const counted = counts[p.id];
                  const system = p.current_stock || 0;
                  const variance = counted !== undefined && counted !== "" ? Number(counted) - system : 0;
                  return (
                    <tr key={p.id} className="border-b last:border-0 hover:bg-background">
                      <td className="p-3 font-medium">{p.name}</td>
                      <td className="p-3 text-muted-foreground">{p.sku || "—"}</td>
                      <td className="p-3 text-muted-foreground">{p.category || "—"}</td>
                      <td className="p-3 text-center font-medium tabular-nums">{system}</td>
                      <td className="p-3">
                        <Input
                          type="number"
                          min="0"
                          value={counted ?? ""}
                          onChange={(e) => handleCountChange(p.id, e.target.value)}
                          className="w-24 mx-auto text-center tabular-nums"
                          placeholder="—"
                        />
                      </td>
                      <td className="p-3 text-center">
                        {counted !== undefined && counted !== "" ? (
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums ${varianceClass(variance)}`}>
                            {variance > 0 ? `+${variance}` : variance}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Logs from last reconciliation */}
      {reconciled && lastAuditLogs.length > 0 && (
        <div className={`${cardClass} p-5`}>
          <div className="flex items-center gap-2 mb-3">
            <FileBarChart className="w-5 h-5 text-primary" />
            <h3 className="font-semibold">Audit Logs Created ({lastAuditLogs.length})</h3>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {lastAuditLogs.map((log, idx) => (
              <div key={log.id || idx} className="flex items-start gap-3 p-2.5 rounded-lg bg-secondary/60">
                <AlertTriangle className="w-4 h-4 text-warning mt-0.5 flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{log.details}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    By {log.user_name} · {moment(log.created_date).format("DD MMM YYYY, HH:mm")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

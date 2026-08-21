import React, { useState, useEffect, useMemo } from "react";
import DataTable from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { Link } from "react-router-dom";
import {
  ShoppingCart, Package, AlertTriangle, ArrowRight, Bell, RotateCcw, Zap, XCircle, Receipt
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Button } from "@/components/ui/button";
import QuickAdjustStock from "@/components/shared/QuickAdjustStock";
import ProductMovementChart from "@/components/shared/ProductMovementChart";
import InventoryForecast from "@/components/shared/InventoryForecast";
import ProfitabilityReport from "@/components/shared/ProfitabilityReport";
import CreditSalesWidget from "@/components/shared/CreditSalesWidget";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";
import { toUserMessage } from "@/lib/errors";

// Warm brand ramp for categorical viz.
const COLORS = ["#F4711E", "#F0A93A", "#D3560C", "#3F8F62", "#9A5B2E", "#E8574A"];
const card = "bg-card rounded-2xl border border-border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

/** Tiny inline bar sparkline (like the reference tiles) from a numeric series. */
function MiniBars({ data, light }) {
  const max = Math.max(...data, 1);
  return (
    <div className="flex items-end gap-[3px] h-9">
      {data.map((v, i) => (
        <div
          key={i}
          className={`w-[6px] rounded-full ${light ? "bg-white/40" : "bg-primary/25"} ${i === data.length - 1 ? (light ? "!bg-white" : "!bg-primary") : ""}`}
          style={{ height: `${Math.max(14, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

export default function Dashboard() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showQuickAdjust, setShowQuickAdjust] = useState(false);
  const [reordering, setReordering] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const [s, p, a, c] = await Promise.all([
          db.entities.Sale.list("-created_date", 500),
          db.entities.Product.list("-created_date", 200),
          db.entities.Alert.filter({ is_read: false }, "-created_date", 10),
          db.entities.Customer.list("-created_date", 50),
        ]);
        setSales(s); setProducts(p); setAlerts(a); setCustomers(c);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const today = moment().startOf("day");
  const todaySales = sales.filter(s => moment(s.created_date).isSameOrAfter(today));
  const todayRevenue = todaySales.reduce((sum, s) => sum + (s.grand_total || 0), 0);
  const lowStockProducts = products.filter(p => (p.current_stock || 0) > 0 && (p.current_stock || 0) <= (p.reorder_level || 10));
  const outOfStock = products.filter(p => (p.current_stock || 0) <= 0);

  const last7Days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const day = moment().subtract(6 - i, "days");
    const daySales = sales.filter(s => moment(s.created_date).isSame(day, "day"));
    return {
      name: day.format("ddd"),
      sales: daySales.length,
      revenue: daySales.reduce((s, sale) => s + (sale.grand_total || 0), 0),
    };
  }), [sales]);

  const categoryData = useMemo(() => products.reduce((acc, p) => {
    const cat = p.category || "Other";
    const existing = acc.find(c => c.name === cat);
    if (existing) existing.value++; else acc.push({ name: cat, value: 1 });
    return acc;
  }, []).sort((a, b) => b.value - a.value).slice(0, 6), [products]);

  const bestDay = last7Days.reduce((m, d) => (d.revenue > m.revenue ? d : m), last7Days[0] || { revenue: 0 });

  const handleAutoReorder = async () => {
    setReordering(true);
    try {
      const res = await db.functions.invoke('autoReorder', {});
      if (res.data?.success) {
        toast({ title: "Auto-reorder complete", description: `${res.data.low_stock_count || 0} products reordered (PO ${res.data.po_number})` });
      } else {
        toast({ title: "Auto-reorder", description: res.data?.message || "No products below reorder level" });
      }
    } catch (e) {
      toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
    } finally { setReordering(false); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 sm:p-6 space-y-5 mx-auto">
      {/* Header — account lives in the sidebar, so just greeting + primary action */}
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight font-heading">Karibu 👋</h1>
          <p className="text-sm text-muted-foreground">{moment().format("dddd, MMMM D")} — here's your pharmacy today.</p>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          <button onClick={() => setShowQuickAdjust(true)} className="h-10 px-3.5 rounded-xl border bg-card text-sm font-semibold text-foreground hover:border-primary hover:text-primary transition-colors flex items-center gap-1.5">
            <Package className="w-4 h-4" /> Adjust stock
          </button>
          <Link to="/returns" className="h-10 px-3.5 rounded-xl border bg-card text-sm font-semibold text-foreground hover:border-primary hover:text-primary transition-colors flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4" /> Return
          </Link>
          <button onClick={handleAutoReorder} disabled={reordering} className="h-10 px-3.5 rounded-xl border bg-card text-sm font-semibold text-foreground hover:border-primary hover:text-primary transition-colors flex items-center gap-1.5 disabled:opacity-60">
            <Zap className="w-4 h-4" /> {reordering ? "Reordering…" : "Auto-reorder"}
          </button>
          <Link to="/pos">
            <Button className="h-10 gap-2 rounded-xl px-5 font-bold shadow-[0_10px_20px_-10px_hsl(24_95%_53%/0.7)]">
              <ShoppingCart className="w-4 h-4" /> New Sale
            </Button>
          </Link>
        </div>
      </div>

      {/* Stat band — one orange hero + three quiet tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-primary to-[hsl(16_82%_46%)] text-primary-foreground shadow-[0_16px_32px_-16px_hsl(24_95%_53%/0.6)]">
          <div className="absolute -right-8 -top-10 w-32 h-32 rounded-full bg-white/15 blur-2xl" />
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-white/80">Today's Sales</p>
              <p className="text-[26px] font-extrabold tracking-tight tabular-nums mt-1">KSh {todayRevenue.toLocaleString()}</p>
              <p className="text-xs font-bold text-white/90 mt-1.5">{todaySales.length} transactions today</p>
            </div>
            <MiniBars data={last7Days.map(d => d.revenue)} light />
          </div>
        </div>

        <div className={`${card} p-5`}>
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Sales — 7 days</p>
              <p className="text-[26px] font-extrabold tracking-tight tabular-nums mt-1">{last7Days.reduce((s, d) => s + d.sales, 0)}</p>
              <p className="text-xs font-bold text-success mt-1.5">best: {bestDay?.name || "—"}</p>
            </div>
            <MiniBars data={last7Days.map(d => d.sales)} />
          </div>
        </div>

        <div className={`${card} p-5`}>
          <div className="w-10 h-10 rounded-xl bg-warning/10 grid place-items-center mb-2.5"><AlertTriangle className="w-5 h-5 text-warning" /></div>
          <p className="text-xs font-medium text-muted-foreground">Low Stock</p>
          <p className="text-[26px] font-extrabold tracking-tight tabular-nums">{lowStockProducts.length}</p>
        </div>

        <div className={`${card} p-5`}>
          <div className="w-10 h-10 rounded-xl bg-danger/10 grid place-items-center mb-2.5"><XCircle className="w-5 h-5 text-danger" /></div>
          <p className="text-xs font-medium text-muted-foreground">Out of Stock</p>
          <p className="text-[26px] font-extrabold tracking-tight tabular-nums">{outOfStock.length}</p>
        </div>
      </div>

      {/* Charts — capsule-track bars + category donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${card} p-6 lg:col-span-2`}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-bold">Revenue Overview</h3>
            <span className="text-xs font-semibold text-muted-foreground border rounded-lg px-2.5 py-1">Last 7 days</span>
          </div>
          <div className="text-muted-foreground">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={last7Days} barCategoryGap="28%">
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} width={44}
                  tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}K` : v)} />
                <Tooltip
                  cursor={false}
                  formatter={(v) => [`KSh ${v.toLocaleString()}`, "Revenue"]}
                  contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", fontSize: 12, fontWeight: 700 }}
                />
                <Bar
                  dataKey="revenue"
                  radius={[12, 12, 12, 12]}
                  maxBarSize={34}
                  background={{ fill: "hsl(var(--secondary))", radius: 12 }}
                >
                  {last7Days.map((d, i) => (
                    <Cell key={i} fill={d.name === bestDay?.name ? "#F4711E" : "hsl(24 95% 53% / 0.35)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${card} p-6`}>
          <h3 className="text-base font-bold mb-2">Stock by Category</h3>
          {categoryData.length > 0 ? (
            <>
              <div className="relative">
                <ResponsiveContainer width="100%" height={210}>
                  <PieChart>
                    <Pie data={categoryData} cx="50%" cy="50%" innerRadius={58} outerRadius={88} paddingAngle={3} dataKey="value" strokeWidth={0}>
                      {categoryData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 grid place-items-center pointer-events-none">
                  <div className="text-center">
                    <div className="text-xl font-extrabold tabular-nums leading-none">{products.length}</div>
                    <div className="text-[10.5px] text-muted-foreground font-medium mt-0.5">products</div>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 mt-2 justify-center">
                {categoryData.map((c, i) => (
                  <span key={c.name} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                    <span className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    {c.name}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-[240px] text-muted-foreground text-sm">No products yet</div>
          )}
        </div>
      </div>

      {/* Recent sales table + alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${card} lg:col-span-2 overflow-hidden`}>
          <div className="flex items-center justify-between p-5 pb-3">
            <h3 className="text-base font-bold flex items-center gap-2"><Receipt className="w-4 h-4 text-primary" /> Recent Sales</h3>
            <Link to="/sales" className="text-xs text-primary font-semibold flex items-center gap-1 hover:underline">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <DataTable
            className="rounded-none border-0"
            rows={sales.slice(0, 6)}
            columns={[
              { key: "invoice", header: "Invoice", className: "font-bold", render: (sale) => sale.invoice_number },
              { key: "customer", grow: true, header: "Customer", render: (sale) => sale.customer_name || "Walk-in" },
              {
                key: "method",
                header: "Method",
                render: (sale) => <span className="px-2 py-0.5 rounded-full bg-secondary text-xs font-semibold capitalize">{sale.payment_method || "—"}</span>,
              },
              { key: "total", header: "Total", headClassName: "text-right", className: "text-right font-bold tabular-nums", render: (sale) => "KSh " + (sale.grand_total || 0).toLocaleString() },
              { key: "when", header: "When", headClassName: "text-right", className: "text-right text-muted-foreground text-xs whitespace-nowrap", render: (sale) => moment(sale.created_date).fromNow() },
            ]}
            renderCard={(sale) => (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold truncate">{sale.invoice_number}</p>
                  <p className="text-[12px] truncate">{sale.customer_name || "Walk-in"}</p>
                  <p className="text-[11px] text-muted-foreground">{moment(sale.created_date).fromNow()}</p>
                </div>
                <p className="font-bold tabular-nums shrink-0">KSh {(sale.grand_total || 0).toLocaleString()}</p>
              </div>
            )}
            empty={<div className="p-8 text-center text-muted-foreground">No sales yet</div>}
          />
        </div>

        <div className={card}>
          <div className="flex items-center justify-between p-5 pb-3">
            <h3 className="text-base font-bold flex items-center gap-2"><Bell className="w-4 h-4 text-primary" /> Active Alerts</h3>
            <Link to="/alerts" className="text-xs text-primary font-semibold flex items-center gap-1 hover:underline">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="px-5 pb-5 space-y-2">
            {alerts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">No active alerts</p>
            ) : alerts.slice(0, 5).map((alert) => (
              <div key={alert.id} className={`flex items-start gap-2.5 p-2.5 rounded-xl text-sm ${
                alert.severity === "critical" ? "bg-danger/10" : alert.severity === "warning" ? "bg-warning/10" : "bg-primary/10"
              }`}>
                <AlertTriangle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${alert.severity === "critical" ? "text-danger" : "text-warning"}`} />
                <div className="min-w-0">
                  <p className="font-semibold text-[13px] leading-tight">{alert.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{alert.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Low stock strip */}
      {lowStockProducts.length > 0 && (
        <div className={card}>
          <div className="flex items-center justify-between p-5 pb-3">
            <h3 className="text-base font-bold text-warning flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Low Stock ({lowStockProducts.length})
            </h3>
            <Link to="/inventory" className="text-xs text-primary font-semibold flex items-center gap-1 hover:underline">
              View inventory <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {lowStockProducts.slice(0, 6).map((p) => (
              <div key={p.id} className="flex items-center justify-between p-2.5 rounded-xl bg-warning/10 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.sku}</p>
                </div>
                <span className="text-warning font-bold whitespace-nowrap tabular-nums">{p.current_stock} left</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Deep-dive widgets */}
      <ProductMovementChart sales={sales} />
      <ProfitabilityReport sales={sales} products={products} customers={customers} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <CreditSalesWidget sales={sales} />
        <InventoryForecast sales={sales} products={products} />
      </div>

      <QuickAdjustStock open={showQuickAdjust} onClose={() => setShowQuickAdjust(false)} />
    </div>
  );
}

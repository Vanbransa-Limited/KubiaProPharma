import React, { useState, useEffect } from "react";
import DataTable from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import PageHeader from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Brain, TrendingUp, Package, AlertTriangle, RefreshCw, Sparkles, ShoppingCart, DollarSign } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";
import { toUserMessage } from "@/lib/errors";

const cardClass = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

export default function DemandForecasting() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [forecast, setForecast] = useState(null);
  const { toast } = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const [s, p] = await Promise.all([
          db.entities.Sale.list("-created_date", 500),
          db.entities.Product.filter({ status: "active" }),
        ]);
        setSales(s);
        setProducts(p);
      } catch (e) {
        toast({ title: "Error", description: toUserMessage(e), variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const runForecast = async () => {
    setAnalyzing(true);
    try {
      // Build per-product sales summary for last 30 days
      const thirtyDaysAgo = moment().subtract(30, "days");
      const productSalesMap = {};

      sales.forEach((sale) => {
        if (!moment(sale.created_date).isAfter(thirtyDaysAgo)) return;
        (sale.items || []).forEach((item) => {
          if (!item.product_id) return;
          if (!productSalesMap[item.product_id]) {
            productSalesMap[item.product_id] = {
              product_name: item.product_name,
              total_qty: 0,
              total_revenue: 0,
              sale_days: new Set(),
            };
          }
          productSalesMap[item.product_id].total_qty += item.quantity || 0;
          productSalesMap[item.product_id].total_revenue += item.total || 0;
          productSalesMap[item.product_id].sale_days.add(moment(sale.created_date).format("YYYY-MM-DD"));
        });
      });

      // Build product context with current stock
      const productContext = products.map((p) => {
        const s = productSalesMap[p.id] || { total_qty: 0, total_revenue: 0, sale_days: 0 };
        return {
          product_id: p.id,
          name: p.name,
          category: p.category,
          current_stock: p.current_stock || 0,
          reorder_level: p.reorder_level || 10,
          reorder_qty: p.reorder_quantity || 50,
          selling_price: p.selling_price || 0,
          purchase_price: p.purchase_price || 0,
          qty_sold_30d: s.total_qty,
          revenue_30d: s.total_revenue,
          active_sale_days: s.sale_days ? s.sale_days.size : 0,
        };
      });

      const topProducts = productContext
        .filter((p) => p.qty_sold_30d > 0)
        .sort((a, b) => b.qty_sold_30d - a.qty_sold_30d)
        .slice(0, 40);

      const prompt = `You are an AI pharmacy demand forecasting engine. Analyze the following 30-day sales data for ${topProducts.length} products and generate a 30-day demand forecast.

Products data (JSON):
${JSON.stringify(topProducts)}

For each product that had sales, predict:
1. predicted_demand: estimated units needed in the next 30 days (based on current daily run rate, accounting for active sale days)
2. urgency: "critical" (will stock out within 7 days), "high" (within 14 days), "medium" (within 30 days), "low" (well stocked)
3. recommended_reorder_qty: optimal reorder quantity (consider current stock, predicted demand, and existing reorder_qty)
4. estimated_revenue: predicted revenue from this product in next 30 days
5. trend: "increasing", "stable", or "declining"
6. reason: one-sentence explanation

Also provide:
- total_predicted_revenue: sum of estimated_revenue across all products
- total_reorder_value: sum of (recommended_reorder_qty * purchase_price) for urgent items
- seasonal_notes: any seasonal demand patterns you detect (malaria season, flu season, etc.)
- top_insight: the single most important actionable insight for the pharmacist

Return as JSON with this schema:
{
  "products": [{ "product_id": "", "name": "", "predicted_demand": 0, "urgency": "", "recommended_reorder_qty": 0, "estimated_revenue": 0, "trend": "", "reason": "" }],
  "total_predicted_revenue": 0,
  "total_reorder_value": 0,
  "seasonal_notes": "",
  "top_insight": ""
}`;

      const res = await db.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            products: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  product_id: { type: "string" },
                  name: { type: "string" },
                  predicted_demand: { type: "number" },
                  urgency: { type: "string" },
                  recommended_reorder_qty: { type: "number" },
                  estimated_revenue: { type: "number" },
                  trend: { type: "string" },
                  reason: { type: "string" },
                },
              },
            },
            total_predicted_revenue: { type: "number" },
            total_reorder_value: { type: "number" },
            seasonal_notes: { type: "string" },
            top_insight: { type: "string" },
          },
        },
      });

      setForecast(res);
      toast({ title: "Forecast generated", description: `${res.products?.length || 0} products analyzed` });
    } catch (e) {
      toast({ title: "Analysis failed", description: toUserMessage(e), variant: "destructive" });
    } finally {
      setAnalyzing(false);
    }
  };

  // Auto-run on load if we have data
  useEffect(() => {
    if (!loading && sales.length > 0 && !forecast && !analyzing) {
      runForecast();
    }
  }, [loading]);

  const urgencyColors = {
    critical: { bg: "bg-danger/10", text: "text-danger", bar: "#D3560C" },
    high: { bg: "bg-warning/10", text: "text-warning", bar: "#F4711E" },
    medium: { bg: "bg-primary/10", text: "text-primary", bar: "#F0A93A" },
    low: { bg: "bg-success/10", text: "text-success", bar: "#3F8F62" },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const chartData = forecast?.products
    ?.slice(0, 10)
    .map((p) => ({ name: p.name.length > 18 ? p.name.substring(0, 18) + "…" : p.name, demand: p.predicted_demand, urgency: p.urgency })) || [];

  return (
    <div className="p-4 sm:p-6 space-y-5 mx-auto">
      <PageHeader title="AI Demand Forecasting" subtitle="Predictive analytics for smart procurement — know what you'll need before you need it">
        <Button onClick={runForecast} disabled={analyzing} className="gap-2">
          {analyzing ? <><RefreshCw className="w-4 h-4 animate-spin" /> Analyzing...</> : <><Brain className="w-4 h-4" /> Refresh Forecast</>}
        </Button>
      </PageHeader>

      {analyzing && !forecast && (
        <div className={`${cardClass} p-12 flex flex-col items-center justify-center gap-3`}>
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-primary animate-pulse" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">AI is analyzing 30 days of sales data...</p>
          <p className="text-xs text-muted-foreground">Detecting demand patterns, seasonal trends, and stock-out risks</p>
        </div>
      )}

      {forecast && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`${cardClass} p-5`}>
              <div className="w-11 h-11 rounded-xl bg-success/10 flex items-center justify-center mb-3">
                <DollarSign className="w-5 h-5 text-success" />
              </div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Predicted Revenue (30d)</p>
              <p className="text-2xl font-extrabold text-foreground tabular-nums">KSh {(forecast.total_predicted_revenue || 0).toLocaleString()}</p>
            </div>
            <div className={`${cardClass} p-5`}>
              <div className="w-11 h-11 rounded-xl bg-warning/10 flex items-center justify-center mb-3">
                <ShoppingCart className="w-5 h-5 text-warning" />
              </div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Reorder Investment</p>
              <p className="text-2xl font-extrabold text-foreground tabular-nums">KSh {(forecast.total_reorder_value || 0).toLocaleString()}</p>
            </div>
            <div className={`${cardClass} p-5`}>
              <div className="w-11 h-11 rounded-xl bg-danger/10 flex items-center justify-center mb-3">
                <AlertTriangle className="w-5 h-5 text-danger" />
              </div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Critical Stock-outs</p>
              <p className="text-2xl font-extrabold text-foreground tabular-nums">{forecast.products?.filter(p => p.urgency === "critical").length || 0}</p>
            </div>
            <div className={`${cardClass} p-5`}>
              <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
                <Package className="w-5 h-5 text-primary" />
              </div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Products Analyzed</p>
              <p className="text-2xl font-extrabold text-foreground tabular-nums">{forecast.products?.length || 0}</p>
            </div>
          </div>

          {/* Top Insight + Seasonal Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-gradient-to-br from-primary/5 to-accent rounded-2xl border border-primary/20 p-6">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-5 h-5 text-primary-foreground" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground mb-1">AI Top Insight</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{forecast.top_insight || "No insights available."}</p>
                </div>
              </div>
            </div>
            <div className={`${cardClass} p-6`}>
              <h3 className="text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" /> Seasonal Notes
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{forecast.seasonal_notes || "No seasonal patterns detected."}</p>
            </div>
          </div>

          {/* Chart */}
          {chartData.length > 0 && (
            <div className={`${cardClass} p-6`}>
              <h3 className="text-base font-bold text-foreground mb-4">Top 10 Products — Predicted 30-Day Demand</h3>
              <div className="text-muted-foreground">
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "currentColor" }} width={140} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={false}
                      contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", fontSize: 12 }}
                    />
                    <Bar dataKey="demand" radius={[0, 8, 8, 0]}>
                      {chartData.map((entry, i) => (
                        <Cell key={i} fill={urgencyColors[entry.urgency]?.bar || "#F4711E"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Product Table */}
          <div className={`${cardClass} overflow-hidden`}>
            <div className="p-6 pb-3">
              <h3 className="text-base font-bold text-foreground">Smart Procurement Recommendations</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Ranked by urgency — reorder before stock-out</p>
            </div>
            <DataTable
              className="rounded-none border-0"
              rows={[...(forecast.products || [])].sort((a, b) => {
                const order = { critical: 0, high: 1, medium: 2, low: 3 };
                return (order[a.urgency] ?? 4) - (order[b.urgency] ?? 4);
              })}
              rowKey={(p) => p.product_id}
              columns={[
                { key: "name", header: "Product", className: "font-medium text-foreground", render: (p) => p.name },
                { key: "demand", header: "Predicted Demand", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (p) => p.predicted_demand + " units" },
                {
                  key: "reorder",
                  header: "Reorder Qty",
                  headClassName: "text-right",
                  className: "text-right",
                  render: (p) => (p.recommended_reorder_qty > 0
                    ? <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary font-semibold text-xs tabular-nums">{p.recommended_reorder_qty} units</span>
                    : <span className="text-muted-foreground">—</span>),
                },
                { key: "revenue", header: "Est. Revenue", headClassName: "text-right", className: "text-right font-medium text-success tabular-nums", render: (p) => "KSh " + (p.estimated_revenue || 0).toLocaleString() },
                {
                  key: "trend",
                  header: "Trend",
                  render: (p) => (
                    <span className={`text-xs font-medium ${p.trend === "increasing" ? "text-success" : p.trend === "declining" ? "text-danger" : "text-muted-foreground"}`}>
                      {p.trend === "increasing" ? "↑" : p.trend === "declining" ? "↓" : "→"} {p.trend}
                    </span>
                  ),
                },
                {
                  key: "urgency",
                  header: "Urgency",
                  render: (p) => {
                    const uc = urgencyColors[p.urgency] || urgencyColors.low;
                    return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${uc.bg} ${uc.text}`}>{p.urgency}</span>;
                  },
                },
                { key: "reason", grow: true, header: "AI Reasoning", className: "text-xs text-muted-foreground max-w-xs", render: (p) => p.reason },
              ]}
              renderCard={(p) => {
                const uc = urgencyColors[p.urgency] || urgencyColors.low;
                return (
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-semibold truncate">{p.name}</p>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${uc.bg} ${uc.text}`}>{p.urgency}</span>
                    </div>
                    <p className="text-[12px] text-muted-foreground">{p.predicted_demand} units predicted · reorder {p.recommended_reorder_qty || 0}</p>
                    <p className="text-[11.5px] text-muted-foreground">{p.reason}</p>
                  </div>
                );
              }}
              empty={<div className="p-8 text-center text-muted-foreground">No forecast rows</div>}
            />
          </div>
        </>
      )}

      {!forecast && !analyzing && sales.length === 0 && (
        <div className={`${cardClass} p-12 text-center`}>
          <Package className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No sales data yet — generate forecasts once you start selling.</p>
        </div>
      )}
    </div>
  );
}

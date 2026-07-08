import React, { useState, useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Package, Layers, Users, TrendingUp, TrendingDown, DollarSign } from "lucide-react";

const fmt = (v) => `KSh ${Math.round(v).toLocaleString()}`;

export default function ProfitabilityReport({ sales = [], products = [], customers = [] }) {
  const [view, setView] = useState("product");

  const data = useMemo(() => {
    // Build a product lookup for purchase_price fallback
    const productMap = {};
    products.forEach(p => { productMap[p.id] = p; });

    // Aggregate per-product, per-category, and per-customer from sale items
    const byProduct = {};
    const byCategory = {};
    const byCustomer = {};

    sales.forEach(sale => {
      const customerKey = sale.customer_id || "walk-in";
      const customerName = sale.customer_name || "Walk-in Customer";
      const custEntry = byCustomer[customerKey] ||= { name: customerName, revenue: 0, cost: 0, count: 0 };

      (sale.items || []).forEach(item => {
        const prod = productMap[item.product_id];
        const cost = (item.unit_price || 0) * 0.7 * (item.quantity || 0); // estimate COGS if no purchase_price
        const purchasePrice = prod?.purchase_price || (item.unit_price || 0) * 0.7;
        const cogs = purchasePrice * (item.quantity || 0);
        const revenue = (item.total || 0) || ((item.unit_price || 0) * (item.quantity || 0));

        // Product aggregation
        const pKey = item.product_id || item.product_name || "Unknown";
        const pEntry = byProduct[pKey] ||= {
          name: item.product_name || prod?.name || "Unknown",
          revenue: 0, cost: 0, quantity: 0,
        };
        pEntry.revenue += revenue;
        pEntry.cost += cogs;
        pEntry.quantity += item.quantity || 0;

        // Category aggregation
        const cat = prod?.category || "Other";
        const cEntry = byCategory[cat] ||= { name: cat, revenue: 0, cost: 0, quantity: 0 };
        cEntry.revenue += revenue;
        cEntry.cost += cogs;
        cEntry.quantity += item.quantity || 0;

        // Customer aggregation
        custEntry.revenue += revenue;
        custEntry.cost += cogs;
      });
      custEntry.count += 1;
    });

    // Finalize with profit and margin
    const finalize = (obj) => Object.values(obj).map(e => ({
      ...e,
      profit: e.revenue - e.cost,
      margin: e.revenue > 0 ? Math.round((e.profit / e.revenue) * 100) : 0,
    })).sort((a, b) => b.profit - a.profit);

    const productData = finalize(byProduct);
    const categoryData = finalize(byCategory);
    const customerData = finalize(byCustomer);

    const totalRevenue = productData.reduce((s, p) => s + p.revenue, 0);
    const totalCost = productData.reduce((s, p) => s + p.cost, 0);
    const totalProfit = totalRevenue - totalCost;
    const overallMargin = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;

    return { productData, categoryData, customerData, totalRevenue, totalCost, totalProfit, overallMargin };
  }, [sales, products]);

  if (sales.length === 0) {
    return (
      <div className="bg-card rounded-xl border p-5">
        <h3 className="text-sm font-semibold mb-1">Profitability Report</h3>
        <p className="text-sm text-muted-foreground py-8 text-center">No sales data to analyze yet.</p>
      </div>
    );
  }

  const summaryCards = [
    { label: "Total Revenue", value: fmt(data.totalRevenue), icon: DollarSign, bg: "bg-blue-50", color: "text-blue-600" },
    { label: "Total Cost (COGS)", value: fmt(data.totalCost), icon: TrendingDown, bg: "bg-red-50", color: "text-red-500" },
    { label: "Gross Profit", value: fmt(data.totalProfit), icon: TrendingUp, bg: "bg-emerald-50", color: "text-emerald-600" },
    { label: "Profit Margin", value: `${data.overallMargin}%`, icon: TrendingUp, bg: "bg-purple-50", color: "text-purple-600" },
  ];

  const activeData = view === "product" ? data.productData : view === "category" ? data.categoryData : data.customerData;
  const top10 = activeData.slice(0, 10);

  return (
    <div className="bg-card rounded-xl border p-5">
      <h3 className="text-sm font-semibold mb-4">Profitability Report</h3>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {summaryCards.map((card, i) => (
          <div key={i} className={`rounded-lg border p-3 ${card.bg}`}>
            <div className="flex items-center gap-2 mb-1">
              <card.icon className={`w-3.5 h-3.5 ${card.color}`} />
              <span className="text-xs text-muted-foreground">{card.label}</span>
            </div>
            <p className={`text-lg font-bold ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <Tabs value={view} onValueChange={setView}>
        <TabsList className="grid w-full grid-cols-3 mb-4">
          <TabsTrigger value="product" className="gap-1.5 text-xs"><Package className="w-3.5 h-3.5" /> By Product</TabsTrigger>
          <TabsTrigger value="category" className="gap-1.5 text-xs"><Layers className="w-3.5 h-3.5" /> By Category</TabsTrigger>
          <TabsTrigger value="customer" className="gap-1.5 text-xs"><Users className="w-3.5 h-3.5" /> By Customer</TabsTrigger>
        </TabsList>

        <TabsContent value={view}>
          {/* Chart */}
          {top10.length > 0 && (
            <div className="mb-5">
              <p className="text-xs font-medium text-muted-foreground mb-2">Top {top10.length} by Profit</p>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={top10} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={fmt} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" width={100} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(v, name) => name === "profit" ? fmt(v) : fmt(v)}
                  />
                  <Bar dataKey="profit" fill="hsl(211 100% 50%)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="pb-2 pr-3 font-medium">{view === "product" ? "Product" : view === "category" ? "Category" : "Customer"}</th>
                  {view === "product" && <th className="pb-2 px-3 font-medium text-right">Qty Sold</th>}
                  {view === "customer" && <th className="pb-2 px-3 font-medium text-right">Orders</th>}
                  <th className="pb-2 px-3 font-medium text-right">Revenue</th>
                  <th className="pb-2 px-3 font-medium text-right">Cost</th>
                  <th className="pb-2 px-3 font-medium text-right">Profit</th>
                  <th className="pb-2 pl-3 font-medium text-right">Margin</th>
                </tr>
              </thead>
              <tbody>
                {activeData.slice(0, 20).map((row, i) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="py-2 pr-3 font-medium truncate max-w-[200px]">{row.name}</td>
                    {view === "product" && <td className="py-2 px-3 text-right text-muted-foreground">{row.quantity || 0}</td>}
                    {view === "customer" && <td className="py-2 px-3 text-right text-muted-foreground">{row.count || 0}</td>}
                    {view === "category" && <td className="py-2 px-3 text-right text-muted-foreground">{row.quantity || 0}</td>}
                    <td className="py-2 px-3 text-right">{fmt(row.revenue)}</td>
                    <td className="py-2 px-3 text-right text-red-500">{fmt(row.cost)}</td>
                    <td className={`py-2 px-3 text-right font-semibold ${row.profit >= 0 ? "text-emerald-600" : "text-red-500"}`}>{fmt(row.profit)}</td>
                    <td className="py-2 pl-3 text-right">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        row.margin >= 30 ? "bg-emerald-100 text-emerald-700" :
                        row.margin >= 10 ? "bg-amber-100 text-amber-700" :
                        "bg-red-100 text-red-700"
                      }`}>{row.margin}%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
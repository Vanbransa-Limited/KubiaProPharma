import React, { useMemo, useState } from "react";
import moment from "moment";
import { TrendingUp, Package, AlertTriangle, Loader2, Sparkles, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { base44 } from "@/api/base44Client";

export default function InventoryForecast({ sales, products }) {
  const [aiReport, setAiReport] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);

  // Calculate 30-day forecast based on last 60 days of sales velocity
  const forecasts = useMemo(() => {
    const cutoff = moment().subtract(60, "days").startOf("day");
    const recentSales = sales.filter(s => moment(s.created_date).isSameOrAfter(cutoff));

    // Aggregate quantity sold per product over the period
    const productSales = {};
    recentSales.forEach(sale => {
      (sale.items || []).forEach(item => {
        const key = item.product_id || item.product_name;
        if (!productSales[key]) {
          productSales[key] = { name: item.product_name, id: item.product_id, quantitySold: 0, transactions: 0 };
        }
        productSales[key].quantitySold += item.quantity || 0;
        productSales[key].transactions += 1;
      });
    });

    // 60-day period → daily velocity → 30-day forecast
    return Object.values(productSales)
      .map(p => {
        const dailyVelocity = p.quantitySold / 60;
        const monthlyForecast = Math.ceil(dailyVelocity * 30);
        const product = products.find(prod => prod.id === p.id || prod.name === p.name);
        const currentStock = product?.current_stock || 0;
        const reorderLevel = product?.reorder_level || 10;
        const daysUntilDepleted = dailyVelocity > 0 ? Math.floor(currentStock / dailyVelocity) : 999;
        const willStockout = daysUntilDepleted <= 30 && dailyVelocity > 0;
        const needsRestock = currentStock <= monthlyForecast * 1.2 || willStockout;
        const suggestedOrderQty = Math.max(monthlyForecast * 2 - currentStock, product?.reorder_quantity || 50);
        return {
          ...p,
          monthlyForecast,
          dailyVelocity: Math.round(dailyVelocity * 10) / 10,
          currentStock,
          reorderLevel,
          daysUntilDepleted,
          willStockout,
          needsRestock,
          suggestedOrderQty: Math.ceil(suggestedOrderQty),
          sku: product?.sku,
        };
      })
      .sort((a, b) => a.daysUntilDepleted - b.daysUntilDepleted);
  }, [sales, products]);

  const urgentRestock = forecasts.filter(f => f.willStockout);
  const upcomingRestock = forecasts.filter(f => f.needsRestock && !f.willStockout);

  const generateAIReport = async () => {
    setLoadingAI(true);
    try {
      const summary = forecasts.slice(0, 20).map(f => ({
        product: f.name,
        currentStock: f.currentStock,
        dailyVelocity: f.dailyVelocity,
        monthlyForecast: f.monthlyForecast,
        daysUntilDepleted: f.daysUntilDepleted < 999 ? f.daysUntilDepleted : "stable",
        suggestedOrderQty: f.suggestedOrderQty,
      }));

      const prompt = `You are a pharmacy inventory forecasting analyst. Based on the following 30-day inventory forecast data, provide a concise purchasing plan.

FORECAST DATA (top 20 products by urgency):
${JSON.stringify(summary, null, 2)}

Provide your analysis in markdown:

## 📈 Demand Trends
Brief summary of which products are moving fastest and any patterns.

## 🔴 Urgent Restock (Next 7 Days)
Products that will stock out within a week — list with suggested order quantities.

## 🟡 Upcoming Restock (Next 30 Days)
Products to reorder within the month.

## 💡 Purchasing Recommendations
3-4 strategic recommendations (bulk ordering, supplier negotiation, seasonal prep).

Keep it concise and actionable.`;

      const response = await base44.integrations.Core.InvokeLLM({ prompt, response_json_schema: null });
      setAiReport(typeof response === "string" ? response : response?.output || JSON.stringify(response));
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAI(false);
    }
  };

  return (
    <div className="bg-card rounded-xl border">
      <div className="flex items-center justify-between p-5 pb-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary" /> Inventory Forecast — Next 30 Days
        </h3>
        <Button size="sm" variant="outline" onClick={generateAIReport} disabled={loadingAI} className="gap-1.5 text-xs">
          {loadingAI ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
          {loadingAI ? "Analyzing..." : "AI Report"}
        </Button>
      </div>

      <div className="px-5 pb-5">
        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="rounded-lg bg-red-50 border border-red-200 p-3">
            <p className="text-xs text-red-600 font-medium">Urgent Stockout</p>
            <p className="text-2xl font-bold text-red-700 mt-0.5">{urgentRestock.length}</p>
          </div>
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
            <p className="text-xs text-amber-600 font-medium">Restock Soon</p>
            <p className="text-2xl font-bold text-amber-700 mt-0.5">{upcomingRestock.length}</p>
          </div>
          <div className="rounded-lg bg-blue-50 border border-blue-200 p-3">
            <p className="text-xs text-blue-600 font-medium">Active Products</p>
            <p className="text-2xl font-bold text-blue-700 mt-0.5">{forecasts.length}</p>
          </div>
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
            <p className="text-xs text-emerald-600 font-medium">Well-Stocked</p>
            <p className="text-2xl font-bold text-emerald-700 mt-0.5">{forecasts.filter(f => !f.needsRestock).length}</p>
          </div>
        </div>

        {aiReport && (
          <div className="mb-4 rounded-lg border border-primary/20 bg-primary/5 p-4">
            <div className="flex items-center gap-1.5 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-semibold text-primary">AI Forecast Report</span>
            </div>
            <div className="prose prose-sm max-w-none [&_h2]:text-xs [&_h2]:font-semibold [&_h2]:mt-2 [&_h2]:mb-1 [&_li]:text-xs [&_p]:text-xs">
              <ReactMarkdown>{aiReport}</ReactMarkdown>
            </div>
          </div>
        )}

        {/* Urgent restock list */}
        {forecasts.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-8">No sales data available for forecasting</p>
        ) : (
          <div className="space-y-2">
            {forecasts.slice(0, 8).map((f, i) => (
              <div key={i} className={`flex items-center justify-between p-3 rounded-lg border text-sm ${
                f.willStockout ? "border-red-200 bg-red-50" :
                f.needsRestock ? "border-amber-200 bg-amber-50" : "border-border"
              }`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  {f.willStockout ? <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" /> : <Package className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                  <div className="min-w-0">
                    <p className="font-medium truncate">{f.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {f.currentStock} in stock · {f.dailyVelocity}/day · {f.daysUntilDepleted < 999 ? `${f.daysUntilDepleted} days left` : "stable"}
                    </p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs text-muted-foreground">Forecast: {f.monthlyForecast} units</p>
                  {f.needsRestock ? (
                    <p className="text-xs font-semibold text-primary">Order ~{f.suggestedOrderQty}</p>
                  ) : (
                    <p className="text-xs text-emerald-600 font-medium">OK</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {forecasts.length > 8 && (
          <div className="mt-3 text-center">
            <Link to="/reports" className="text-xs text-primary font-medium inline-flex items-center gap-1">
              View full forecast in Reports <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
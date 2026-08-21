import React, { useState } from "react";
import { db } from "@/api/adapter";
import { Sparkles, AlertTriangle, Package, DollarSign, Lightbulb, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import ReactMarkdown from "react-markdown";
import { toUserMessage } from "@/lib/errors";

export default function AIInsights({ sales, products, batches, periodLabel }) {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const generateInsights = async () => {
    setLoading(true);
    setError(null);
    try {
      // Build a compact data summary for the LLM
      const totalRevenue = sales.reduce((s, sale) => s + (sale.grand_total || 0), 0);
      const totalTransactions = sales.length;
      const avgOrder = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;

      // Top products by revenue
      const productMap = {};
      sales.forEach(sale => {
        (sale.items || []).forEach(item => {
          if (!productMap[item.product_name]) productMap[item.product_name] = { qty: 0, revenue: 0 };
          productMap[item.product_name].qty += item.quantity || 0;
          productMap[item.product_name].revenue += item.total || 0;
        });
      });
      const topProducts = Object.entries(productMap)
        .sort((a, b) => b[1].revenue - a[1].revenue)
        .slice(0, 10)
        .map(([name, d]) => ({ name, quantity: d.qty, revenue: Math.round(d.revenue) }));

      // Payment method breakdown
      const paymentBreakdown = {};
      sales.forEach(s => { paymentBreakdown[s.payment_method || "cash"] = (paymentBreakdown[s.payment_method || "cash"] || 0) + 1; });

      // Low stock items
      const lowStock = products
        .filter(p => p.current_stock <= (p.reorder_level || 10))
        .map(p => ({ name: p.name, stock: p.current_stock, reorderLevel: p.reorder_level || 10, reorderQty: p.reorder_quantity || 50 }));

      // Expiry risks
      const now = new Date();
      const expiringBatches = batches
        .filter(b => {
          const diff = (new Date(b.expiry_date) - now) / (1000 * 60 * 60 * 24);
          return diff <= 60 && diff >= -30;
        })
        .map(b => ({ product: b.product_name, batch: b.batch_no, expiry: b.expiry_date, qty: b.quantity_available }));

      // Stock valuation
      const stockCostValue = products.reduce((s, p) => s + (p.current_stock || 0) * (p.purchase_price || 0), 0);
      const stockRetailValue = products.reduce((s, p) => s + (p.current_stock || 0) * (p.selling_price || 0), 0);

      const dataSummary = {
        period: periodLabel,
        sales: {
          totalRevenue: Math.round(totalRevenue),
          totalTransactions,
          avgOrderValue: Math.round(avgOrder),
          paymentBreakdown,
          topProducts,
        },
        inventory: {
          totalProducts: products.length,
          stockCostValue: Math.round(stockCostValue),
          stockRetailValue: Math.round(stockRetailValue),
          lowStockItems: lowStock,
          expiringBatches,
        },
      };

      const prompt = `You are a pharmacy business analyst AI. Analyze the following pharmacy data and provide actionable insights in markdown format.

DATA:
${JSON.stringify(dataSummary, null, 2)}

Provide your analysis with these sections (use markdown headings):

## 📊 Key Findings
Summarize the most important patterns in the data — revenue trends, top performers, payment preferences.

## ⚠️ Risk Alerts
Identify urgent risks: stockouts, expiring products, over-reliance on single products.

## 💡 Recommendations
Give 5-7 specific, actionable recommendations for:
- Purchasing decisions (what to reorder, what to reduce)
- Pricing optimization
- Inventory management improvements
- Sales growth opportunities

## 🔮 Forecast
Predict trends for the next 30 days based on current data patterns.

Be specific, data-driven, and practical. Use numbers from the data to support your points. Keep it concise but insightful.`;

      const response = await db.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: null,
      });

      setInsights(typeof response === "string" ? response : response?.output || JSON.stringify(response));
    } catch (e) {
      setError(toUserMessage(e, "Failed to generate insights"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-br from-primary/5 via-blue-50/50 to-transparent rounded-xl border border-primary/20 p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">AI-Powered Analytics</h3>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-md">
                Generate intelligent insights, risk alerts, and purchasing recommendations from your {periodLabel} pharmacy data.
              </p>
            </div>
          </div>
          <Button onClick={generateInsights} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? "Analyzing..." : insights ? "Regenerate Insights" : "Generate Insights"}
          </Button>
        </div>

        {!insights && !loading && !error && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <DollarSign className="w-3.5 h-3.5 text-primary" /> Revenue analysis
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Package className="w-3.5 h-3.5 text-primary" /> Stock optimization
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <AlertTriangle className="w-3.5 h-3.5 text-primary" /> Risk detection
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Lightbulb className="w-3.5 h-3.5 text-primary" /> Smart recommendations
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {loading && (
        <div className="bg-card rounded-xl border p-8">
          <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            Analyzing your pharmacy data...
          </div>
          <div className="mt-6 space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="h-4 bg-muted rounded animate-pulse w-1/4" />
                <div className="h-3 bg-muted/50 rounded animate-pulse w-full" />
                <div className="h-3 bg-muted/50 rounded animate-pulse w-5/6" />
              </div>
            ))}
          </div>
        </div>
      )}

      {insights && !loading && (
        <div className="bg-card rounded-xl border p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" /> AI Analysis Report
            </h3>
            <Button variant="ghost" size="sm" onClick={generateInsights} className="gap-1.5 text-xs">
              <RefreshCw className="w-3 h-3" /> Refresh
            </Button>
          </div>
          <div className="prose prose-sm max-w-none text-foreground [&_h2]:text-primary [&_h2]:font-semibold [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:text-sm [&_li]:text-sm [&_p]:text-sm [&_li]:my-1">
            <ReactMarkdown>{insights}</ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}
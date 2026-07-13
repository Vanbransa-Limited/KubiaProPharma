import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { FileText, Percent, TrendingUp, Coins } from "lucide-react";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import moment from "moment";

const COLORS = ["#F4711E", "#F0A93A", "#D3560C", "#3F8F62", "#9A5B2E"];
const CHART_TOOLTIP = { borderRadius: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", fontSize: 12, fontWeight: 700 };
const CARD = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

export default function TaxReport() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("this_month");

  useEffect(() => {
    const load = async () => {
      try {
        const data = await base44.entities.Sale.list("-created_date", 500);
        setSales(data);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const filteredSales = useMemo(() => {
    const now = moment();
    return sales.filter(s => {
      const date = moment(s.created_date);
      switch (period) {
        case "today": return date.isSame(now, "day");
        case "this_week": return date.isSame(now, "week");
        case "this_month": return date.isSame(now, "month");
        case "last_month": return date.isSame(now.clone().subtract(1, "month"), "month");
        case "this_quarter": return date.isSame(now, "quarter");
        case "this_year": return date.isSame(now, "year");
        default: return true;
      }
    });
  }, [sales, period]);

  const stats = useMemo(() => {
    const totalSubtotal = filteredSales.reduce((s, sale) => s + (sale.subtotal || 0), 0);
    const totalTax = filteredSales.reduce((s, sale) => s + (sale.total_tax || 0), 0);
    const totalGrand = filteredSales.reduce((s, sale) => s + (sale.grand_total || 0), 0);
    const totalDiscount = filteredSales.reduce((s, sale) => s + (sale.total_discount || 0), 0);

    // Breakdown by tax rate
    const rateMap = {};
    filteredSales.forEach(sale => {
      (sale.items || []).forEach(item => {
        const rate = item.tax_rate || 0;
        if (!rateMap[rate]) rateMap[rate] = { rate, taxable: 0, tax: 0 };
        rateMap[rate].taxable += (item.total || 0) - (item.discount || 0);
        rateMap[rate].tax += item.tax_amount || 0;
      });
    });
    const byRate = Object.values(rateMap).sort((a, b) => b.tax - a.tax);

    // Monthly breakdown (last 6 months)
    const monthly = [];
    for (let i = 5; i >= 0; i--) {
      const m = moment().subtract(i, "months");
      const monthSales = sales.filter(s => moment(s.created_date).isSame(m, "month"));
      monthly.push({
        month: m.format("MMM"),
        tax: monthSales.reduce((s, sale) => s + (sale.total_tax || 0), 0),
        revenue: monthSales.reduce((s, sale) => s + (sale.grand_total || 0), 0),
      });
    }

    // By payment method
    const methodMap = {};
    filteredSales.forEach(s => {
      const m = s.payment_method || "cash";
      methodMap[m] = (methodMap[m] || 0) + (s.grand_total || 0);
    });
    const byMethod = Object.entries(methodMap).map(([name, value]) => ({ name, value }));

    return { totalSubtotal, totalTax, totalGrand, totalDiscount, byRate, monthly, byMethod, count: filteredSales.length };
  }, [filteredSales, sales]);

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1200px]">
      <PageHeader title="Tax Compliance Report" subtitle="VAT and sales tax summaries for filing periods">
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="this_week">This Week</SelectItem>
            <SelectItem value="this_month">This Month</SelectItem>
            <SelectItem value="last_month">Last Month</SelectItem>
            <SelectItem value="this_quarter">This Quarter</SelectItem>
            <SelectItem value="this_year">This Year</SelectItem>
          </SelectContent>
        </Select>
      </PageHeader>

      <StatStrip items={[
        { label: "Total tax collected", value: `KSh ${stats.totalTax.toLocaleString()}`, icon: Percent, chip: "bg-primary/10 text-primary" },
        { label: "Transactions", value: stats.count, icon: FileText, chip: "bg-warning/10 text-warning" },
        { label: "Net sales", value: `KSh ${stats.totalSubtotal.toLocaleString()}`, icon: TrendingUp, chip: "bg-primary/10 text-primary" },
        { label: "Gross total", value: `KSh ${stats.totalGrand.toLocaleString()}`, icon: Coins, chip: "bg-success/10 text-success" },
      ]} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly tax chart */}
        <div className={`${CARD} p-5`}>
          <h3 className="text-sm font-semibold mb-4">Tax Collected — Last 6 Months</h3>
          <div className="text-muted-foreground">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stats.monthly} barCategoryGap="28%">
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                <Tooltip cursor={false} formatter={(v) => `KSh ${v.toLocaleString()}`} contentStyle={CHART_TOOLTIP} />
                <Bar dataKey="tax" fill="#F4711E" radius={[12, 12, 12, 12]} maxBarSize={34} background={{ fill: "hsl(var(--secondary))", radius: 12 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment method breakdown */}
        {stats.byMethod.length > 0 && (
          <div className={`${CARD} p-5`}>
            <h3 className="text-sm font-semibold mb-4">Revenue by Payment Method</h3>
            <div className="relative text-muted-foreground">
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={stats.byMethod} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={88} paddingAngle={3} strokeWidth={0}>
                    {stats.byMethod.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => `KSh ${v.toLocaleString()}`} contentStyle={CHART_TOOLTIP} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center pointer-events-none">
                <div className="text-center">
                  <div className="text-xl font-extrabold tabular-nums leading-none text-foreground">KSh {stats.totalGrand.toLocaleString()}</div>
                  <div className="text-[10.5px] text-muted-foreground font-medium mt-0.5">total</div>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5 mt-2 justify-center">
              {stats.byMethod.map((m, i) => (
                <span key={m.name} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground capitalize">
                  <span className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                  {m.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Tax rate breakdown */}
      <div className={`${CARD} overflow-hidden`}>
        <div className="p-4 border-b"><h3 className="text-sm font-semibold">Tax Breakdown by Rate</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-secondary/60 text-left">
              <th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase">Tax Rate</th><th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase text-right">Taxable Amount</th>
              <th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase text-right">Tax Collected</th><th className="p-3 font-semibold text-muted-foreground text-[11px] uppercase text-right">Total (incl. tax)</th>
            </tr></thead>
            <tbody>
              {stats.byRate.length === 0 ? <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No tax data for this period</td></tr> :
                stats.byRate.map((r, i) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-background transition-colors">
                    <td className="p-3 font-medium tabular-nums">{r.rate}%</td>
                    <td className="p-3 text-right tabular-nums">KSh {r.taxable.toLocaleString()}</td>
                    <td className="p-3 text-right font-semibold text-primary tabular-nums">KSh {r.tax.toLocaleString()}</td>
                    <td className="p-3 text-right tabular-nums">KSh {(r.taxable + r.tax).toLocaleString()}</td>
                  </tr>
                ))
              }
            </tbody>
            {stats.byRate.length > 0 && (
              <tfoot><tr className="border-t-2 font-semibold">
                <td className="p-3">Total</td>
                <td className="p-3 text-right tabular-nums">KSh {stats.byRate.reduce((s, r) => s + r.taxable, 0).toLocaleString()}</td>
                <td className="p-3 text-right text-primary tabular-nums">KSh {stats.byRate.reduce((s, r) => s + r.tax, 0).toLocaleString()}</td>
                <td className="p-3 text-right tabular-nums">KSh {stats.byRate.reduce((s, r) => s + r.taxable + r.tax, 0).toLocaleString()}</td>
              </tr></tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
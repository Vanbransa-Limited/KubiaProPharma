import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { FileText, Percent, TrendingUp } from "lucide-react";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import PageHeader from "@/components/shared/PageHeader";
import moment from "moment";

const COLORS = ["hsl(211,100%,50%)", "hsl(200,80%,40%)", "hsl(43,74%,49%)", "hsl(280,55%,55%)", "hsl(0,72%,51%)"];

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
    <div className="p-6 space-y-4 max-w-[1200px]">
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border p-4"><div className="flex items-center gap-2 mb-1"><FileText className="w-4 h-4 text-primary" /><span className="text-xs text-muted-foreground">Transactions</span></div><p className="text-xl font-bold">{stats.count}</p></div>
        <div className="rounded-lg border p-4"><div className="flex items-center gap-2 mb-1"><TrendingUp className="w-4 h-4 text-blue-600" /><span className="text-xs text-muted-foreground">Net Sales</span></div><p className="text-xl font-bold">KSh {stats.totalSubtotal.toLocaleString()}</p></div>
        <div className="rounded-lg border p-4 bg-primary/5"><div className="flex items-center gap-2 mb-1"><Percent className="w-4 h-4 text-primary" /><span className="text-xs text-primary">Total Tax Collected</span></div><p className="text-xl font-bold text-primary">KSh {stats.totalTax.toLocaleString()}</p></div>
        <div className="rounded-lg border p-4"><div className="flex items-center gap-2 mb-1"><FileText className="w-4 h-4 text-emerald-600" /><span className="text-xs text-muted-foreground">Gross Total</span></div><p className="text-xl font-bold">KSh {stats.totalGrand.toLocaleString()}</p></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly tax chart */}
        <div className="rounded-xl border p-5">
          <h3 className="text-sm font-semibold mb-4">Tax Collected — Last 6 Months</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={stats.monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v) => `KSh ${v.toLocaleString()}`} />
              <Bar dataKey="tax" fill="hsl(211 100% 50%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Payment method breakdown */}
        {stats.byMethod.length > 0 && (
          <div className="rounded-xl border p-5">
            <h3 className="text-sm font-semibold mb-4">Revenue by Payment Method</h3>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={stats.byMethod} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: KSh ${Math.round(value).toLocaleString()}`} labelLine={false} style={{ fontSize: 10 }}>
                  {stats.byMethod.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => `KSh ${v.toLocaleString()}`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Tax rate breakdown */}
      <div className="rounded-xl border">
        <div className="p-4 border-b"><h3 className="text-sm font-semibold">Tax Breakdown by Rate</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground">
              <th className="p-3 font-medium">Tax Rate</th><th className="p-3 font-medium text-right">Taxable Amount</th>
              <th className="p-3 font-medium text-right">Tax Collected</th><th className="p-3 font-medium text-right">Total (incl. tax)</th>
            </tr></thead>
            <tbody>
              {stats.byRate.length === 0 ? <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No tax data for this period</td></tr> :
                stats.byRate.map((r, i) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="p-3 font-medium">{r.rate}%</td>
                    <td className="p-3 text-right">KSh {r.taxable.toLocaleString()}</td>
                    <td className="p-3 text-right font-semibold text-primary">KSh {r.tax.toLocaleString()}</td>
                    <td className="p-3 text-right">KSh {(r.taxable + r.tax).toLocaleString()}</td>
                  </tr>
                ))
              }
            </tbody>
            {stats.byRate.length > 0 && (
              <tfoot><tr className="border-t-2 font-semibold">
                <td className="p-3">Total</td>
                <td className="p-3 text-right">KSh {stats.byRate.reduce((s, r) => s + r.taxable, 0).toLocaleString()}</td>
                <td className="p-3 text-right text-primary">KSh {stats.byRate.reduce((s, r) => s + r.tax, 0).toLocaleString()}</td>
                <td className="p-3 text-right">KSh {stats.byRate.reduce((s, r) => s + r.taxable + r.tax, 0).toLocaleString()}</td>
              </tr></tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
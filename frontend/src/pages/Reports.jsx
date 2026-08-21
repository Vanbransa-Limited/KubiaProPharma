import React, { useState, useEffect } from "react";
import DataTable from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { BarChart3, TrendingUp, Package } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import StatCard from "@/components/shared/StatCard";
import AIInsights from "@/components/shared/AIInsights";
import moment from "moment";

const COLORS = ["#F4711E", "#F0A93A", "#D3560C", "#3F8F62", "#9A5B2E", "#E8574A"];
const CHART_TOOLTIP = { borderRadius: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", fontSize: 12, fontWeight: 700 };
const CARD = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

export default function Reports() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("7");

  useEffect(() => {
    const load = async () => {
      try {
        const [s, p, b] = await Promise.all([
          db.entities.Sale.list("-created_date", 500),
          db.entities.Product.list("-created_date", 500),
          db.entities.Batch.list("-created_date", 500),
        ]);
        setSales(s);
        setProducts(p);
        setBatches(b);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const periodDays = parseInt(period);
  const periodStart = moment().subtract(periodDays, "days").startOf("day");
  const periodSales = sales.filter(s => moment(s.created_date).isSameOrAfter(periodStart));

  const totalRevenue = periodSales.reduce((s, sale) => s + (sale.grand_total || 0), 0);
  const totalTransactions = periodSales.length;
  const avgOrderValue = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;

  // Daily revenue chart
  const dailyData = Array.from({ length: Math.min(periodDays, 30) }, (_, i) => {
    const day = moment().subtract(Math.min(periodDays, 30) - 1 - i, "days");
    const daySales = periodSales.filter(s => moment(s.created_date).isSame(day, "day"));
    return {
      date: day.format("DD MMM"),
      revenue: daySales.reduce((s, sale) => s + (sale.grand_total || 0), 0),
      transactions: daySales.length,
    };
  });

  // Top selling products
  const productSales = {};
  periodSales.forEach(sale => {
    (sale.items || []).forEach(item => {
      if (!productSales[item.product_name]) productSales[item.product_name] = { name: item.product_name, quantity: 0, revenue: 0 };
      productSales[item.product_name].quantity += item.quantity;
      productSales[item.product_name].revenue += item.total || 0;
    });
  });
  const topProducts = Object.values(productSales).sort((a, b) => b.revenue - a.revenue).slice(0, 10);

  // Payment method breakdown
  const paymentData = periodSales.reduce((acc, s) => {
    const method = s.payment_method || "cash";
    const existing = acc.find(p => p.name === method);
    if (existing) { existing.value += s.grand_total || 0; existing.count++; }
    else acc.push({ name: method, value: s.grand_total || 0, count: 1 });
    return acc;
  }, []);

  // Expiry risk
  const expiryBuckets = [
    { label: "Expired", batches: batches.filter(b => moment(b.expiry_date).isBefore(moment())), color: "text-danger bg-danger/10" },
    { label: "30 days", batches: batches.filter(b => { const d = moment(b.expiry_date).diff(moment(), "days"); return d >= 0 && d <= 30; }), color: "text-warning bg-warning/10" },
    { label: "60 days", batches: batches.filter(b => { const d = moment(b.expiry_date).diff(moment(), "days"); return d > 30 && d <= 60; }), color: "text-warning bg-warning/10" },
    { label: "90 days", batches: batches.filter(b => { const d = moment(b.expiry_date).diff(moment(), "days"); return d > 60 && d <= 90; }), color: "text-primary bg-primary/10" },
  ];

  // Stock valuation
  const stockValue = products.reduce((s, p) => s + (p.current_stock || 0) * (p.purchase_price || 0), 0);
  const retailValue = products.reduce((s, p) => s + (p.current_stock || 0) * (p.selling_price || 0), 0);

  // Margin analysis
  const totalCOGS = periodSales.reduce((s, sale) => {
    return s + (sale.items || []).reduce((is, item) => {
      const product = products.find(p => p.id === item.product_id);
      return is + (product?.purchase_price || 0) * item.quantity;
    }, 0);
  }, 0);
  const grossMargin = totalRevenue > 0 ? ((totalRevenue - totalCOGS) / totalRevenue * 100) : 0;

  // OTC vs Prescription breakdown
  const otcSales = periodSales.filter(s => !s.prescription_id);
  const rxSales = periodSales.filter(s => s.prescription_id);
  const otcRevenue = otcSales.reduce((s, sale) => s + (sale.grand_total || 0), 0);
  const rxRevenue = rxSales.reduce((s, sale) => s + (sale.grand_total || 0), 0);
  const otcVsRxData = [
    { name: "OTC Sales", value: otcRevenue, count: otcSales.length, color: "#F4711E" },
    { name: "Prescription", value: rxRevenue, count: rxSales.length, color: "#F0A93A" },
  ];

  // OTC daily trend
  const otcDailyData = Array.from({ length: Math.min(periodDays, 30) }, (_, i) => {
    const day = moment().subtract(Math.min(periodDays, 30) - 1 - i, "days");
    const dayOtc = otcSales.filter(s => moment(s.created_date).isSame(day, "day"));
    return { date: day.format("DD MMM"), revenue: dayOtc.reduce((s, sale) => s + (sale.grand_total || 0), 0), transactions: dayOtc.length };
  });

  // Top OTC products
  const otcProductSales = {};
  otcSales.forEach(sale => {
    (sale.items || []).forEach(item => {
      const product = products.find(p => p.id === item.product_id);
      if (!product || product.is_prescription_required) return;
      if (!otcProductSales[item.product_name]) otcProductSales[item.product_name] = { name: item.product_name, quantity: 0, revenue: 0 };
      otcProductSales[item.product_name].quantity += item.quantity;
      otcProductSales[item.product_name].revenue += item.total || 0;
    });
  });
  const topOtcProducts = Object.values(otcProductSales).sort((a, b) => b.revenue - a.revenue).slice(0, 10);

  // OTC hourly distribution
  const hourlyData = Array.from({ length: 12 }, (_, i) => {
    const hour = i + 8; // 8am to 8pm
    const hourSales = otcSales.filter(s => moment(s.created_date).hour() === hour);
    return { hour: `${hour}:00`, sales: hourSales.length, revenue: hourSales.reduce((s, sale) => s + (sale.grand_total || 0), 0) };
  });

  // OTC by category
  const otcCategoryData = products.filter(p => !p.is_prescription_required).reduce((acc, p) => {
    const cat = p.category || "Other";
    const existing = acc.find(c => c.name === cat);
    if (existing) existing.value++;
    else acc.push({ name: cat, value: 1 });
    return acc;
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Reports & Analytics" subtitle="Business intelligence at a glance">
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
            <SelectItem value="365">Last year</SelectItem>
          </SelectContent>
        </Select>
      </PageHeader>

      <StatStrip items={[
        { label: "Total revenue", value: `KSh ${totalRevenue.toLocaleString()}`, icon: TrendingUp, chip: "bg-success/10 text-success" },
        { label: "Transactions", value: totalTransactions, icon: BarChart3, chip: "bg-primary/10 text-primary" },
        { label: "Avg order value", value: `KSh ${Math.round(avgOrderValue).toLocaleString()}`, icon: TrendingUp, chip: "bg-warning/10 text-warning" },
        { label: "Gross margin", value: `${grossMargin.toFixed(1)}%`, icon: TrendingUp, chip: "bg-success/10 text-success" },
      ]} />

      <Tabs defaultValue="sales" className="space-y-5">
        <TabsList>
          <TabsTrigger value="sales">Sales</TabsTrigger>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="expiry">Expiry Risk</TabsTrigger>
          <TabsTrigger value="products">Products</TabsTrigger>
          <TabsTrigger value="otc">OTC Module</TabsTrigger>
          <TabsTrigger value="ai">AI Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="sales" className="space-y-5">
          <div className={`${CARD} p-5`}>
            <h3 className="text-sm font-semibold mb-4">Revenue Trend</h3>
            <div className="text-muted-foreground">
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={dailyData}>
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v) => `KSh ${v.toLocaleString()}`} contentStyle={CHART_TOOLTIP} />
                  <Line type="monotone" dataKey="revenue" stroke="#F4711E" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`${CARD} p-5`}>
              <h3 className="text-sm font-semibold mb-4">Payment Methods</h3>
              {paymentData.length > 0 ? (
                <div className="text-muted-foreground">
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={paymentData} cx="50%" cy="50%" innerRadius={58} outerRadius={88} paddingAngle={3} dataKey="value" strokeWidth={0}>
                        {paymentData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v) => `KSh ${v.toLocaleString()}`} contentStyle={CHART_TOOLTIP} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : <p className="text-center text-muted-foreground py-12 text-sm">No data</p>}
              <div className="flex flex-wrap gap-3 mt-2">
                {paymentData.map((p, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="capitalize">{p.name} ({p.count})</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`${CARD} p-5`}>
              <h3 className="text-sm font-semibold mb-4">Daily Transactions</h3>
              <div className="text-muted-foreground">
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={dailyData} barCategoryGap="28%">
                    <XAxis dataKey="date" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={false} contentStyle={CHART_TOOLTIP} />
                    <Bar dataKey="transactions" fill="#F4711E" radius={[12, 12, 12, 12]} maxBarSize={34} background={{ fill: "hsl(var(--secondary))", radius: 12 }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="inventory" className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard icon={Package} label="Total Products" value={products.length} iconBg="bg-primary/10" />
            <StatCard icon={Package} label="Stock Value (Cost)" value={`KSh ${stockValue.toLocaleString()}`} iconBg="bg-success/10" />
            <StatCard icon={Package} label="Stock Value (Retail)" value={`KSh ${retailValue.toLocaleString()}`} iconBg="bg-warning/10" />
          </div>

          <div className={`${CARD} p-5`}>
            <h3 className="text-sm font-semibold mb-4">Low Stock Items</h3>
            <div className="space-y-2">
              {products.filter(p => p.current_stock <= (p.reorder_level || 10)).map(p => (
                <div key={p.id} className="flex items-center justify-between p-3 rounded-xl border">
                  <div>
                    <p className="font-medium text-sm">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{p.sku} · Reorder at: {p.reorder_level || 10}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-warning tabular-nums">{p.current_stock} units</p>
                    <p className="text-xs text-muted-foreground">Suggest order: {p.reorder_quantity || 50}</p>
                  </div>
                </div>
              ))}
              {products.filter(p => p.current_stock <= (p.reorder_level || 10)).length === 0 && (
                <p className="text-center text-muted-foreground py-6 text-sm">All items well-stocked</p>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="expiry" className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {expiryBuckets.map((bucket, i) => (
              <div key={i} className={`rounded-2xl border p-5 ${bucket.color}`}>
                <p className="text-sm font-medium">{bucket.label}</p>
                <p className="text-3xl font-bold mt-1 tabular-nums">{bucket.batches.length}</p>
                <p className="text-xs mt-1">batches</p>
              </div>
            ))}
          </div>

          {expiryBuckets.map((bucket, i) => (
            bucket.batches.length > 0 && (
              <div key={i} className={`${CARD} p-5`}>
                <h3 className="text-sm font-semibold mb-3">{bucket.label} — {bucket.batches.length} batches</h3>
                <div className="space-y-2">
                  {bucket.batches.slice(0, 10).map(b => (
                    <div key={b.id} className="flex items-center justify-between p-3 rounded-xl bg-secondary/60 text-sm">
                      <div>
                        <p className="font-medium">{b.product_name}</p>
                        <p className="text-xs text-muted-foreground">Batch: {b.batch_no}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{moment(b.expiry_date).format("DD MMM YYYY")}</p>
                        <p className="text-xs text-muted-foreground">{b.quantity_available} units</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          ))}
        </TabsContent>

        <TabsContent value="products" className="space-y-5">
          <div className={`${CARD} p-5`}>
            <h3 className="text-sm font-semibold mb-4">Top Selling Products</h3>
            {topProducts.length > 0 ? (
              <div className="text-muted-foreground">
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={topProducts} layout="vertical">
                    <XAxis type="number" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} width={120} />
                    <Tooltip cursor={false} formatter={(v) => `KSh ${v.toLocaleString()}`} contentStyle={CHART_TOOLTIP} />
                    <Bar dataKey="revenue" fill="#F4711E" radius={[12, 12, 12, 12]} maxBarSize={22} background={{ fill: "hsl(var(--secondary))", radius: 12 }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="text-center text-muted-foreground py-12 text-sm">No sales data</p>}
          </div>

          <div className={`${CARD} overflow-hidden`}>
            <div className="p-5 pb-3">
              <h3 className="text-sm font-semibold">Product Performance</h3>
            </div>
                <DataTable
                  className="rounded-none border-0"
                  rows={topProducts}
                  rowKey={(p) => p.name}
                  columns={[
                    { key: "name", grow: true, header: "Product", className: "font-medium", render: (p) => p.name },
                    { key: "qty", header: "Qty Sold", headClassName: "text-right", className: "text-right tabular-nums", render: (p) => p.quantity },
                    { key: "revenue", header: "Revenue", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (p) => "KSh " + p.revenue.toLocaleString() },
                  ]}
                  renderCard={(p) => (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{p.name}</p>
                        <p className="text-[11.5px] text-muted-foreground">{p.quantity} sold</p>
                      </div>
                      <p className="font-bold tabular-nums shrink-0">KSh {p.revenue.toLocaleString()}</p>
                    </div>
                  )}
                  empty={<div className="p-6 text-center text-muted-foreground">No sales data</div>}
                />
          </div>
        </TabsContent>

        <TabsContent value="otc" className="space-y-5">
          {/* OTC vs Rx overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={TrendingUp} label="OTC Revenue" value={`KSh ${otcRevenue.toLocaleString()}`} change={`${otcSales.length} sales`} changeType="up" iconBg="bg-success/10" />
            <StatCard icon={BarChart3} label="Rx Revenue" value={`KSh ${rxRevenue.toLocaleString()}`} change={`${rxSales.length} sales`} changeType={rxSales.length > 0 ? "up" : "down"} iconBg="bg-primary/10" />
            <StatCard icon={TrendingUp} label="OTC Share" value={totalRevenue > 0 ? `${(otcRevenue / totalRevenue * 100).toFixed(0)}%` : "0%"} iconBg="bg-warning/10" />
            <StatCard icon={BarChart3} label="OTC Avg Order" value={`KSh ${otcSales.length > 0 ? Math.round(otcRevenue / otcSales.length).toLocaleString() : 0}`} iconBg="bg-success/10" />
          </div>

          {/* OTC vs Rx pie + daily trend */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className={`${CARD} p-5`}>
              <h3 className="text-sm font-semibold mb-4">OTC vs Prescription</h3>
              {otcVsRxData.some(d => d.value > 0) ? (
                <div className="text-muted-foreground">
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={otcVsRxData} cx="50%" cy="50%" innerRadius={58} outerRadius={88} paddingAngle={3} dataKey="value" strokeWidth={0}>
                        {otcVsRxData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                      </Pie>
                      <Tooltip formatter={(v) => `KSh ${v.toLocaleString()}`} contentStyle={CHART_TOOLTIP} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : <p className="text-center text-muted-foreground py-12 text-sm">No data</p>}
              <div className="flex flex-col gap-2 mt-2">
                {otcVsRxData.map((d, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                      <span>{d.name}</span>
                    </div>
                    <span className="font-medium tabular-nums">{d.count} sales · KSh {d.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`lg:col-span-2 ${CARD} p-5`}>
              <h3 className="text-sm font-semibold mb-4">OTC Revenue Trend</h3>
              <div className="text-muted-foreground">
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={otcDailyData}>
                    <XAxis dataKey="date" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v) => `KSh ${v.toLocaleString()}`} contentStyle={CHART_TOOLTIP} />
                    <Line type="monotone" dataKey="revenue" stroke="#F4711E" strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Hourly distribution + top OTC products */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`${CARD} p-5`}>
              <h3 className="text-sm font-semibold mb-4">Peak Hours (OTC)</h3>
              <div className="text-muted-foreground">
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={hourlyData} barCategoryGap="28%">
                    <XAxis dataKey="hour" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={false} contentStyle={CHART_TOOLTIP} />
                    <Bar dataKey="sales" fill="#F4711E" radius={[12, 12, 12, 12]} maxBarSize={28} background={{ fill: "hsl(var(--secondary))", radius: 12 }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className={`${CARD} p-5`}>
              <h3 className="text-sm font-semibold mb-4">Top OTC Products</h3>
              {topOtcProducts.length > 0 ? (
                <div className="text-muted-foreground">
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={topOtcProducts} layout="vertical">
                      <XAxis type="number" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} width={110} />
                      <Tooltip cursor={false} formatter={(v) => `KSh ${v.toLocaleString()}`} contentStyle={CHART_TOOLTIP} />
                      <Bar dataKey="revenue" fill="#F4711E" radius={[12, 12, 12, 12]} maxBarSize={22} background={{ fill: "hsl(var(--secondary))", radius: 12 }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <p className="text-center text-muted-foreground py-12 text-sm">No OTC sales yet</p>}
            </div>
          </div>

          {/* OTC product table + category breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className={`lg:col-span-2 ${CARD} overflow-hidden`}>
              <div className="p-5 pb-3"><h3 className="text-sm font-semibold">OTC Product Performance</h3></div>
                  <DataTable
                    className="rounded-none border-0"
                    rows={topOtcProducts}
                    rowKey={(p) => p.name}
                    columns={[
                      { key: "name", grow: true, header: "Product", className: "font-medium", render: (p) => p.name },
                      { key: "qty", header: "Qty Sold", headClassName: "text-right", className: "text-right tabular-nums", render: (p) => p.quantity },
                      { key: "revenue", header: "Revenue", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (p) => "KSh " + p.revenue.toLocaleString() },
                      { key: "avg", header: "Avg Price", headClassName: "text-right", className: "text-right tabular-nums", render: (p) => "KSh " + Math.round(p.revenue / (p.quantity || 1)).toLocaleString() },
                    ]}
                    renderCard={(p) => (
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{p.name}</p>
                          <p className="text-[11.5px] text-muted-foreground">{p.quantity} sold</p>
                        </div>
                        <p className="font-bold tabular-nums shrink-0">KSh {p.revenue.toLocaleString()}</p>
                      </div>
                    )}
                    empty={<div className="p-6 text-center text-muted-foreground">No OTC sales data</div>}
                  />
            </div>

            <div className={`${CARD} p-5`}>
              <h3 className="text-sm font-semibold mb-4">OTC Catalog by Category</h3>
              {otcCategoryData.length > 0 ? (
                <div className="text-muted-foreground">
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={otcCategoryData} cx="50%" cy="50%" innerRadius={58} outerRadius={88} paddingAngle={3} dataKey="value" strokeWidth={0}>
                        {otcCategoryData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={CHART_TOOLTIP} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : <p className="text-center text-muted-foreground py-12 text-sm">No OTC products</p>}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="ai" className="space-y-5">
        <AIInsights sales={periodSales} products={products} batches={batches} periodLabel={`Last ${periodDays} days`} />
        </TabsContent>
        </Tabs>
        </div>
        );
        }
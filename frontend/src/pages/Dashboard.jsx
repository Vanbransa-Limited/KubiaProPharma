import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import {
  ShoppingCart, Package, TrendingUp, AlertTriangle, Users,
  ArrowRight, Clock, Bell, SlidersHorizontal, RotateCcw, ClipboardList, Zap
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Button } from "@/components/ui/button";
import QuickAdjustStock from "@/components/shared/QuickAdjustStock";
import ProductMovementChart from "@/components/shared/ProductMovementChart";
import InventoryForecast from "@/components/shared/InventoryForecast";
import ProfitabilityReport from "@/components/shared/ProfitabilityReport";
import CreditSalesWidget from "@/components/shared/CreditSalesWidget";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";

const COLORS = ["hsl(211,100%,50%)", "hsl(200,80%,40%)", "hsl(43,74%,49%)", "hsl(280,55%,55%)", "hsl(0,72%,51%)"];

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
          base44.entities.Sale.list("-created_date", 500),
          base44.entities.Product.list("-created_date", 200),
          base44.entities.Alert.filter({ is_read: false }, "-created_date", 10),
          base44.entities.Customer.list("-created_date", 50),
        ]);
        setSales(s);
        setProducts(p);
        setAlerts(a);
        setCustomers(c);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const today = moment().startOf("day");
  const todaySales = sales.filter(s => moment(s.created_date).isSameOrAfter(today));
  const todayRevenue = todaySales.reduce((sum, s) => sum + (s.grand_total || 0), 0);
  const lowStockProducts = products.filter(p => p.current_stock <= (p.reorder_level || 10));

  const categoryData = products.reduce((acc, p) => {
    const cat = p.category || "Other";
    const existing = acc.find(c => c.name === cat);
    if (existing) existing.value++;
    else acc.push({ name: cat, value: 1 });
    return acc;
  }, []);

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const day = moment().subtract(6 - i, "days");
    const daySales = sales.filter(s => moment(s.created_date).isSame(day, "day"));
    return {
      name: day.format("ddd"),
      sales: daySales.length,
      revenue: daySales.reduce((s, sale) => s + (sale.grand_total || 0), 0),
    };
  });

  const handleAutoReorder = async () => {
    setReordering(true);
    try {
      const res = await base44.functions.invoke('autoReorder', {});
      if (res.data?.success) {
        toast({ title: "Auto-reorder complete", description: `${res.data.low_stock_count || 0} products reordered (PO ${res.data.po_number})` });
      } else {
        toast({ title: "Auto-reorder", description: res.data?.message || "No products below reorder level" });
      }
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setReordering(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] p-4 sm:p-6 space-y-5 max-w-[1400px] mx-auto">
      {/* Header Row — Wide block + two square blocks */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Hero Header Block */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] p-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-[#212529] tracking-tight">KubiaProPharma</h1>
            <p className="text-sm text-[#6c757d] mt-1">{moment().format("dddd, MMMM D, YYYY")}</p>
          </div>
          <Link to="/pos">
            <Button className="gap-2 bg-[#007BFF] hover:bg-[#0069d9] text-white rounded-xl px-6 h-11 shadow-md">
              <ShoppingCart className="w-4 h-4" /> New Sale
            </Button>
          </Link>
        </div>

        {/* Quick Actions Square Block */}
        <div className="bg-[#D4EDDA] rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] p-5 flex flex-col gap-3 justify-center">
          <div className="flex items-center gap-2 mb-1">
            <SlidersHorizontal className="w-5 h-5 text-[#1B5E20]" />
            <span className="text-sm font-bold text-[#1B5E20]">Quick Actions</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setShowQuickAdjust(true)} className="px-3 py-1.5 bg-white rounded-lg text-xs font-semibold text-[#212529] shadow-sm hover:shadow-md transition-shadow flex items-center gap-1.5">
              <Package className="w-3 h-3" /> Stock
            </button>
            <Link to="/returns"><span className="px-3 py-1.5 bg-white rounded-lg text-xs font-semibold text-[#212529] shadow-sm hover:shadow-md transition-shadow flex items-center gap-1.5 cursor-pointer">
              <RotateCcw className="w-3 h-3" /> Return
            </span></Link>
            <Link to="/inventory"><span className="px-3 py-1.5 bg-white rounded-lg text-xs font-semibold text-[#212529] shadow-sm hover:shadow-md transition-shadow flex items-center gap-1.5 cursor-pointer">
              <ClipboardList className="w-3 h-3" /> Inventory
            </span></Link>
          </div>
        </div>

        {/* Auto-Reorder Square Block */}
        <button onClick={handleAutoReorder} disabled={reordering} className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] p-5 flex flex-col items-center justify-center gap-2 hover:shadow-xl transition-shadow disabled:opacity-60">
          <div className="w-12 h-12 rounded-xl bg-[#007BFF]/10 flex items-center justify-center">
            <Zap className="w-6 h-6 text-[#007BFF]" />
          </div>
          <span className="text-sm font-bold text-[#212529]">{reordering ? "Reordering..." : "Auto-Reorder"}</span>
          <span className="text-xs text-[#6c757d]">Smart restock</span>
        </button>
      </div>

      {/* Stats — 4 Floating Blocks */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] hover:shadow-[0_12px_40px_rgb(0,0,0,0.12)] transition-shadow p-5">
          <div className="w-11 h-11 rounded-xl bg-[#D4EDDA] flex items-center justify-center mb-3">
            <TrendingUp className="w-5 h-5 text-[#1B5E20]" />
          </div>
          <p className="text-xs text-[#6c757d] font-medium mb-1">Today's Revenue</p>
          <p className="text-2xl font-extrabold text-[#212529] tracking-tight">KSh {todayRevenue.toLocaleString()}</p>
          <p className="text-xs font-bold text-emerald-600 mt-1">↑ {todaySales.length} sales</p>
        </div>
        <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] hover:shadow-[0_12px_40px_rgb(0,0,0,0.12)] transition-shadow p-5">
          <div className="w-11 h-11 rounded-xl bg-[#007BFF]/10 flex items-center justify-center mb-3">
            <ShoppingCart className="w-5 h-5 text-[#007BFF]" />
          </div>
          <p className="text-xs text-[#6c757d] font-medium mb-1">Total Sales</p>
          <p className="text-2xl font-extrabold text-[#212529] tracking-tight">{sales.length}</p>
          <p className="text-xs font-medium text-[#6c757d] mt-1">All-time transactions</p>
        </div>
        <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] hover:shadow-[0_12px_40px_rgb(0,0,0,0.12)] transition-shadow p-5">
          <div className="w-11 h-11 rounded-xl bg-amber-100 flex items-center justify-center mb-3">
            <Package className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-xs text-[#6c757d] font-medium mb-1">Products</p>
          <p className="text-2xl font-extrabold text-[#212529] tracking-tight">{products.length}</p>
          <p className={`text-xs font-bold mt-1 ${lowStockProducts.length > 0 ? "text-red-500" : "text-emerald-600"}`}>
            ↓ {lowStockProducts.length} low stock
          </p>
        </div>
        <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] hover:shadow-[0_12px_40px_rgb(0,0,0,0.12)] transition-shadow p-5">
          <div className="w-11 h-11 rounded-xl bg-purple-100 flex items-center justify-center mb-3">
            <Users className="w-5 h-5 text-purple-600" />
          </div>
          <p className="text-xs text-[#6c757d] font-medium mb-1">Customers</p>
          <p className="text-2xl font-extrabold text-[#212529] tracking-tight">{customers.length}</p>
          <p className="text-xs font-medium text-[#6c757d] mt-1">Registered</p>
        </div>
      </div>

      {/* Charts — Two floating blocks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] p-6">
          <h3 className="text-base font-bold text-[#212529] mb-4">Revenue — Last 7 Days</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={last7Days}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E9ECEF" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#6c757d" }} />
              <YAxis tick={{ fontSize: 12, fill: "#6c757d" }} />
              <Tooltip formatter={(v) => `KSh ${v.toLocaleString()}`} />
              <Bar dataKey="revenue" fill="#007BFF" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] p-6">
          <h3 className="text-base font-bold text-[#212529] mb-4">By Category</h3>
          {categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={categoryData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={3} dataKey="value">
                  {categoryData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[260px] text-[#6c757d] text-sm">No products yet</div>
          )}
        </div>
      </div>

      {/* High-Demand Product Movement */}
      <ProductMovementChart sales={sales} />

      {/* Profitability Report */}
      <ProfitabilityReport sales={sales} products={products} customers={customers} />

      {/* Credit Sales + Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <CreditSalesWidget sales={sales} />
        <InventoryForecast sales={sales} products={products} />
      </div>

      {/* Alerts & Recent Sales — Floating blocks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)]">
          <div className="flex items-center justify-between p-6 pb-3">
            <h3 className="text-base font-bold text-[#212529] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#007BFF]" /> Active Alerts
            </h3>
            <Link to="/alerts" className="text-xs text-[#007BFF] font-semibold flex items-center gap-1 hover:underline">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="px-6 pb-6 space-y-2">
            {alerts.length === 0 ? (
              <p className="text-sm text-[#6c757d] py-6 text-center">No active alerts</p>
            ) : (
              alerts.slice(0, 5).map((alert) => (
                <div key={alert.id} className={`flex items-start gap-3 p-3 rounded-xl text-sm ${
                  alert.severity === "critical" ? "bg-red-50" :
                  alert.severity === "warning" ? "bg-amber-50" : "bg-blue-50"
                }`}>
                  <AlertTriangle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
                    alert.severity === "critical" ? "text-red-500" : "text-amber-500"
                  }`} />
                  <div>
                    <p className="font-semibold text-[#212529]">{alert.title}</p>
                    <p className="text-xs text-[#6c757d] mt-0.5">{alert.message}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)]">
          <div className="flex items-center justify-between p-6 pb-3">
            <h3 className="text-base font-bold text-[#212529] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#007BFF]" /> Recent Sales
            </h3>
            <Link to="/sales" className="text-xs text-[#007BFF] font-semibold flex items-center gap-1 hover:underline">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="px-6 pb-6 space-y-2">
            {sales.length === 0 ? (
              <p className="text-sm text-[#6c757d] py-6 text-center">No sales yet</p>
            ) : (
              sales.slice(0, 5).map((sale) => (
                <div key={sale.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F8F9FA] text-sm">
                  <div>
                    <p className="font-semibold text-[#212529]">{sale.invoice_number}</p>
                    <p className="text-xs text-[#6c757d]">{sale.customer_name || "Walk-in"} · {moment(sale.created_date).fromNow()}</p>
                  </div>
                  <span className="font-bold text-[#212529]">KSh {(sale.grand_total || 0).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Low Stock — Floating block grid */}
      {lowStockProducts.length > 0 && (
        <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)]">
          <div className="flex items-center justify-between p-6 pb-3">
            <h3 className="text-base font-bold text-amber-600 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Low Stock Items ({lowStockProducts.length})
            </h3>
            <Link to="/inventory" className="text-xs text-[#007BFF] font-semibold flex items-center gap-1 hover:underline">
              View inventory <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="px-6 pb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {lowStockProducts.slice(0, 6).map((p) => (
                <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-amber-50 text-sm">
                  <div>
                    <p className="font-semibold text-[#212529]">{p.name}</p>
                    <p className="text-xs text-[#6c757d]">{p.sku}</p>
                  </div>
                  <span className="text-amber-700 font-bold">{p.current_stock} left</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Adjust Stock Dialog */}
      <QuickAdjustStock open={showQuickAdjust} onClose={() => setShowQuickAdjust(false)} />
    </div>
  );
}
import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Package, ShoppingCart, FileText, Users, Truck,
  BarChart3, Bell, Settings, ChevronLeft, ChevronRight, Pill,
  LogOut, QrCode, ClipboardList, ClipboardCheck, Zap, RotateCcw, Upload, Tag, FileCheck,
  Wallet, CreditCard, ShieldCheck, Clock3, Calculator, History, Brain, Building2, TrendingUp
} from "lucide-react";
import { base44 } from "@/api/base44Client";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { label: "Point of Sale", icon: ShoppingCart, path: "/pos" },
  { label: "OTC Sales", icon: Zap, path: "/otc-sales" },
  { label: "Products", icon: Package, path: "/products" },
  { label: "Inventory", icon: ClipboardList, path: "/inventory" },
  { label: "Stock-Take", icon: ClipboardCheck, path: "/stock-take" },
  { label: "Batch Traceability", icon: History, path: "/batch-traceability" },
  { label: "Shelf Labels", icon: Tag, path: "/shelf-labels" },
  { label: "Sales", icon: FileText, path: "/sales" },
  { label: "Returns", icon: RotateCcw, path: "/returns" },
  { label: "Discounts", icon: Tag, path: "/discounts" },
  { label: "Purchases", icon: Truck, path: "/purchases" },
  { label: "Customers", icon: Users, path: "/customers" },
  { label: "Suppliers", icon: Truck, path: "/suppliers" },
  { label: "Reports", icon: BarChart3, path: "/reports" },
  { label: "AI Forecast", icon: Brain, path: "/demand-forecasting" },
  { label: "Bulk Stock Update", icon: Upload, path: "/bulk-stock-update" },
  { label: "Alerts", icon: Bell, path: "/alerts" },
  { label: "Prescriptions", icon: Pill, path: "/prescriptions" },
  { label: "Hospitals & Clinics", icon: Building2, path: "/hospitals" },
  { label: "Rx Check", icon: FileCheck, path: "/prescription-check" },
  { label: "Expenses", icon: Wallet, path: "/expenses" },
  { label: "Payments", icon: CreditCard, path: "/supplier-payments" },
  { label: "Controlled Drugs", icon: ShieldCheck, path: "/controlled-drugs" },
  { label: "CD Compliance Report", icon: ClipboardList, path: "/controlled-drug-report" },
  { label: "Shifts", icon: Clock3, path: "/shifts" },
  { label: "Tax Report", icon: Calculator, path: "/tax-report" },
  { label: "Billing", icon: CreditCard, path: "/billing" },
  { label: "Revenue", icon: TrendingUp, path: "/revenue-dashboard" },
  { label: "Settings", icon: Settings, path: "/settings" },
  { label: "File to PDF", icon: FileText, path: "/file-to-pdf" },
  { label: "Demand Forecasting", icon: Brain, path: "/demand-forecasting" },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  return (
    <aside
      className={`fixed left-0 top-0 h-screen z-40 flex flex-col transition-all duration-300 ${
        collapsed ? "w-[68px]" : "w-[240px]"
      }`}
      style={{ background: "hsl(var(--sidebar-background))" }}
    >
      {/* Logo */}
      <div className="flex items-center h-16 px-4 border-b" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--sidebar-primary))" }}>
            <Pill className="w-4.5 h-4.5 text-white" />
          </div>
          {!collapsed && (
            <span className="text-[15px] font-semibold tracking-tight truncate" style={{ color: "hsl(var(--sidebar-primary-foreground))" }}>
              KubiaProPharma
            </span>
          )}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 px-2.5 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path || 
            (item.path !== "/" && location.pathname.startsWith(item.path));
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium transition-all ${
                isActive
                  ? "text-white"
                  : "hover:text-white"
              }`}
              style={{
                color: isActive ? "hsl(var(--sidebar-primary-foreground))" : "hsl(var(--sidebar-foreground))",
                background: isActive ? "hsl(var(--sidebar-accent))" : "transparent",
              }}
              title={collapsed ? item.label : undefined}
            >
              <item.icon className="w-[18px] h-[18px] flex-shrink-0" style={isActive ? { color: "hsl(var(--sidebar-primary))" } : {}} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="px-2.5 py-3 border-t" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] w-full transition-colors hover:bg-white/5"
          style={{ color: "hsl(var(--sidebar-foreground))" }}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          {!collapsed && <span>Collapse</span>}
        </button>
        <button
          onClick={() => base44.auth.logout("/")}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] w-full transition-colors hover:bg-white/5 mt-0.5"
          style={{ color: "hsl(var(--sidebar-foreground))" }}
        >
          <LogOut className="w-4 h-4" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
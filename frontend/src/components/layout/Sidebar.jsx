import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Package, ShoppingCart, FileText, Users, Truck,
  BarChart3, Bell, Settings, ChevronLeft, ChevronRight, ChevronDown, Pill,
  LogOut, ClipboardList, ClipboardCheck, Zap, RotateCcw, Upload, Tag, FileCheck,
  Wallet, CreditCard, ShieldCheck, Clock3, Calculator, History, Brain, Building2, TrendingUp,
  LifeBuoy, Building, Briefcase, Shield, Activity
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { canAccess } from "@/lib/roles";

// Floating-pill sidebar: detached from the screen edge, fully rounded, soft
// shadow, with a chevron handle on its edge. Groups are an accordion (one open
// at a time); when collapsed, hovering a group icon shows its children in a
// flyout. Every module is retained.
const NAV_GROUPS = [
  { items: [{ label: "Dashboard", icon: LayoutDashboard, path: "/dashboard" }] },
  { key: "Sell", icon: ShoppingCart, items: [
    { label: "Point of Sale", icon: ShoppingCart, path: "/pos" },
    { label: "OTC Sales", icon: Zap, path: "/otc-sales" },
    { label: "Returns", icon: RotateCcw, path: "/returns" },
    { label: "Shifts & Till", icon: Clock3, path: "/shifts" },
  ] },
  { key: "Inventory", icon: Package, items: [
    { label: "Products", icon: Package, path: "/products" },
    { label: "Inventory", icon: ClipboardList, path: "/inventory" },
    { label: "Stock-Take", icon: ClipboardCheck, path: "/stock-take" },
    { label: "Batch Traceability", icon: History, path: "/batch-traceability" },
    { label: "Bulk Stock Update", icon: Upload, path: "/bulk-stock-update" },
    { label: "Shelf Labels", icon: Tag, path: "/shelf-labels" },
    { label: "Alerts", icon: Bell, path: "/alerts" },
    { label: "AI Forecast", icon: Brain, path: "/demand-forecasting" },
  ] },
  { key: "Dispensing", icon: Pill, items: [
    { label: "Prescriptions", icon: Pill, path: "/prescriptions" },
    { label: "Rx Check", icon: FileCheck, path: "/prescription-check" },
    { label: "Controlled Drugs", icon: ShieldCheck, path: "/controlled-drugs" },
    { label: "CD Compliance Report", icon: ClipboardList, path: "/controlled-drug-report" },
    { label: "Hospitals & Clinics", icon: Building2, path: "/hospitals" },
  ] },
  { key: "Contacts", icon: Users, items: [
    { label: "Customers", icon: Users, path: "/customers" },
    { label: "Suppliers", icon: Truck, path: "/suppliers" },
  ] },
  { key: "Purchasing", icon: Truck, items: [
    { label: "Purchase Orders", icon: Truck, path: "/purchases" },
    { label: "Supplier Payments", icon: CreditCard, path: "/supplier-payments" },
  ] },
  { key: "Finance", icon: BarChart3, items: [
    { label: "Sales", icon: FileText, path: "/sales" },
    { label: "Discounts", icon: Tag, path: "/discounts" },
    { label: "Expenses", icon: Wallet, path: "/expenses" },
    { label: "Reports", icon: BarChart3, path: "/reports" },
    { label: "Tax Report", icon: Calculator, path: "/tax-report" },
    { label: "Revenue", icon: TrendingUp, path: "/revenue-dashboard" },
    { label: "Billing", icon: CreditCard, path: "/billing" },
  ] },
];

const STAFF_ITEM = { label: "Staff", icon: Users, path: "/staff" };
const SETTINGS_ITEM = { label: "Settings", icon: Settings, path: "/settings" };

const PLATFORM_GROUPS = [
  { items: [{ label: "Overview", icon: LayoutDashboard, path: "/platform" }] },
  { key: "Operations", icon: Activity, items: [
    { label: "Organizations", icon: Building, path: "/platform/organizations" },
    { label: "Support", icon: LifeBuoy, path: "/platform/support" },
    { label: "Revenue", icon: TrendingUp, path: "/platform/revenue" },
    { label: "Internal Staff", icon: Briefcase, path: "/platform/staff" },
  ] },
];
const PLATFORM_SETTINGS = { label: "Settings", icon: Shield, path: "/platform/settings" };

const initials = (s) => (s || "K").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("");

export default function Sidebar({ collapsed = false, onToggle }) {
  const location = useLocation();
  const { isPlatformUser, user } = useAuth();
  const role = user?.role;

  const groups = isPlatformUser ? PLATFORM_GROUPS : NAV_GROUPS;
  const settingsItem = isPlatformUser ? PLATFORM_SETTINGS : SETTINGS_ITEM;
  const productName = isPlatformUser ? "Kubia Platform" : "Kubia";
  const ProductIcon = isPlatformUser ? Activity : Pill;

  const allow = (path) => (isPlatformUser ? true : canAccess(role, path));
  const isActive = (path) =>
    location.pathname === path || (path !== "/" && location.pathname.startsWith(path));

  const visibleGroups = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => allow(i.path)) }))
    .filter((g) => g.items.length > 0);

  const activeKey = useMemo(() => {
    const g = visibleGroups.find((grp) => grp.key && grp.items.some((i) => isActive(i.path)));
    return g ? g.key : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, isPlatformUser, role]);

  const [openKey, setOpenKey] = useState(activeKey);
  useEffect(() => { if (activeKey) setOpenKey(activeKey); }, [activeKey]);

  // Collapsed-mode flyout: which group is hovered, and where to anchor it.
  // Rendered outside the pill's clipped/scrolling area so it can't be cut off.
  const [fly, setFly] = useState(null); // { key, top }
  const flyTimer = React.useRef(null);
  const openFly = (key, e) => {
    if (flyTimer.current) clearTimeout(flyTimer.current);
    const r = e.currentTarget.getBoundingClientRect();
    setFly({ key, top: r.top });
  };
  const closeFly = () => {
    if (flyTimer.current) clearTimeout(flyTimer.current);
    flyTimer.current = setTimeout(() => setFly(null), 120);
  };
  const holdFly = () => { if (flyTimer.current) clearTimeout(flyTimer.current); };
  useEffect(() => { if (!collapsed) setFly(null); }, [collapsed]);
  const flyGroup = fly ? visibleGroups.find((g) => g.key === fly.key) : null;

  const NavLink = ({ item, indent, inFlyout }) => {
    const active = isActive(item.path);
    return (
      <Link
        to={item.path}
        title={collapsed && !inFlyout ? item.label : undefined}
        className={`flex items-center rounded-xl text-[13.5px] font-medium transition-all ${
          collapsed && !inFlyout ? "justify-center px-0 py-2.5" : `gap-3 py-2 ${indent ? "pl-9 pr-3" : "px-3"}`
        } ${
          active
            ? "bg-primary text-primary-foreground font-semibold shadow-[0_8px_18px_-8px_hsl(24_95%_53%/0.55)]"
            : "text-sidebar-foreground hover:bg-secondary hover:text-foreground"
        }`}
      >
        <item.icon className="w-[18px] h-[18px] flex-shrink-0" />
        {(!collapsed || inFlyout) && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  const footerBtn = `flex items-center rounded-xl text-[13px] w-full transition-colors ${
    collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2"
  }`;

  return (
    <aside
      className={`fixed left-3 top-3 bottom-3 z-40 transition-all duration-300 ease-[cubic-bezier(.4,.1,.2,1)] ${
        collapsed ? "w-[76px]" : "w-[256px]"
      }`}
    >
      {/* Edge handle — collapse/expand */}
      <button
        onClick={onToggle}
        title={collapsed ? "Expand" : "Collapse"}
        className="absolute -right-3 top-7 z-50 w-7 h-7 rounded-full bg-card border shadow-md grid place-items-center text-muted-foreground hover:text-primary hover:border-primary transition-colors"
      >
        {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      {/* The pill */}
      <div className="h-full flex flex-col rounded-[26px] bg-sidebar border border-sidebar-border shadow-[0_2px_4px_rgb(60_40_20/0.04),0_20px_44px_-20px_rgb(80_50_20/0.25)] overflow-hidden">
        {/* Brand */}
        <div className={`flex items-center h-16 flex-shrink-0 border-b border-sidebar-border ${collapsed ? "justify-center px-0" : "gap-2.5 px-4"}`}>
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-[hsl(16_82%_46%)] flex items-center justify-center flex-shrink-0 shadow-[0_6px_14px_-6px_hsl(24_95%_53%/0.6)]">
            <ProductIcon className="w-[18px] h-[18px] text-white" />
          </div>
          {!collapsed && (
            <span className="text-[17px] font-extrabold tracking-tight text-foreground font-heading truncate">{productName}</span>
          )}
        </div>

        {/* Accordion nav */}
        <nav className="flex-1 py-3 px-2.5 space-y-0.5 overflow-y-auto overflow-x-visible">
          {visibleGroups.map((group, gi) => {
            if (!group.key) {
              return <div key={`s${gi}`} className="space-y-0.5">{group.items.map((i) => <NavLink key={i.path} item={i} />)}</div>;
            }
            const GroupIcon = group.icon;
            const hasActive = group.items.some((i) => isActive(i.path));

            // Collapsed: icon with hover flyout of children (click expands + opens).
            if (collapsed) {
              return (
                <button
                  key={group.key}
                  onClick={() => { onToggle && onToggle(); setOpenKey(group.key); }}
                  onMouseEnter={(e) => openFly(group.key, e)}
                  onMouseLeave={closeFly}
                  className={`flex items-center justify-center w-full py-2.5 rounded-xl transition-colors ${
                    hasActive || fly?.key === group.key ? "bg-primary/10 text-primary" : "text-sidebar-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <GroupIcon className="w-[18px] h-[18px]" />
                </button>
              );
            }

            const open = openKey === group.key;
            return (
              <div key={group.key} className="pt-1">
                <button
                  onClick={() => setOpenKey(open ? null : group.key)}
                  className={`flex items-center gap-3 w-full px-3 py-2 rounded-xl text-[13.5px] font-semibold transition-colors ${
                    hasActive ? "text-primary" : "text-sidebar-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <GroupIcon className="w-[18px] h-[18px] flex-shrink-0" />
                  <span className="truncate flex-1 text-left">{group.key}</span>
                  <ChevronDown className={`w-4 h-4 flex-shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
                </button>
                <div className={`grid transition-all duration-200 ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                  <div className="overflow-hidden">
                    <div className="space-y-0.5 pt-0.5 pb-1">
                      {group.items.map((i) => <NavLink key={i.path} item={i} indent />)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-2.5 py-3 border-t border-sidebar-border space-y-0.5 flex-shrink-0">
          {!isPlatformUser && allow(STAFF_ITEM.path) && <NavLink item={STAFF_ITEM} />}
          {allow(settingsItem.path) && <NavLink item={settingsItem} />}
          <button onClick={() => base44.auth.logout("/")} className={`${footerBtn} text-sidebar-foreground hover:bg-danger/10 hover:text-danger`}>
            <LogOut className="w-[18px] h-[18px] flex-shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
          {/* User chip */}
          <div className={`flex items-center rounded-2xl bg-secondary/70 mt-1.5 ${collapsed ? "justify-center p-2" : "gap-2.5 p-2.5"}`}>
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-[hsl(30_92%_58%)] text-white grid place-items-center text-[11px] font-bold flex-shrink-0">
              {initials(user?.full_name || user?.email)}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold truncate leading-tight">{user?.full_name || user?.email || "User"}</div>
                <div className="text-[10.5px] text-muted-foreground uppercase tracking-wide">{user?.platformRole || role || "member"}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsed hover flyout — fixed so the pill's clipping can't cut it */}
      {collapsed && flyGroup && (
        <div
          className="fixed z-50 w-56"
          style={{ left: "94px", top: Math.min(fly.top, window.innerHeight - 60 - flyGroup.items.length * 38) }}
          onMouseEnter={holdFly}
          onMouseLeave={closeFly}
        >
          <div className="rounded-2xl bg-card border shadow-xl p-2 space-y-0.5">
            <div className="px-3 pt-1 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">{flyGroup.key}</div>
            {flyGroup.items.map((i) => <NavLink key={i.path} item={i} inFlyout />)}
          </div>
        </div>
      )}
    </aside>
  );
}

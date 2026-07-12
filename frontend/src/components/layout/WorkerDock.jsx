import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { canAccess } from "@/lib/roles";
import ThemeToggle from "@/components/ThemeToggle";
import {
  ShoppingCart, Zap, RotateCcw, Clock3, Users, Pill, FileCheck, ShieldCheck,
  LogOut, UserCog, LayoutGrid, X,
} from "lucide-react";

// Floating quick-ops for POS-first roles (cashier/pharmacist). Replaces the fixed
// sidebar with a small expandable dock, so the register stays full-screen. Items
// are filtered to what the role may access (see lib/roles.js).
const DOCK_ITEMS = [
  { label: "Sell", icon: ShoppingCart, path: "/pos" },
  { label: "OTC Sales", icon: Zap, path: "/otc-sales" },
  { label: "Returns", icon: RotateCcw, path: "/returns" },
  { label: "Shift / Till", icon: Clock3, path: "/shifts" },
  { label: "Customers", icon: Users, path: "/customers" },
  { label: "Prescriptions", icon: Pill, path: "/prescriptions" },
  { label: "Rx Check", icon: FileCheck, path: "/prescription-check" },
  { label: "Controlled Drugs", icon: ShieldCheck, path: "/controlled-drugs" },
];

export default function WorkerDock() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();
  const role = user?.role;
  const items = DOCK_ITEMS.filter((i) => canAccess(role, i.path));

  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-col-reverse items-start gap-2 print:hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close menu" : "Open menu"}
        className="h-12 w-12 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:opacity-90 transition"
      >
        {open ? <X className="w-5 h-5" /> : <LayoutGrid className="w-5 h-5" />}
      </button>

      {open && (
        <div className="w-56 flex flex-col gap-1 rounded-2xl border bg-card p-2 shadow-xl">
          <div className="px-2 pt-1 pb-1.5 border-b mb-1">
            <div className="text-sm font-medium truncate">{user?.full_name || user?.email || "Staff"}</div>
            <div className="text-xs text-muted-foreground capitalize">{role || "staff"}</div>
          </div>

          {items.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                }`}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </Link>
            );
          })}

          <ThemeToggle showLabel className="px-3 py-2 w-full text-sm font-medium hover:bg-muted rounded-lg" />
          <button
            disabled
            title="Coming soon"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground/50 cursor-not-allowed"
          >
            <UserCog className="w-4 h-4 flex-shrink-0" />
            Switch user
          </button>
          <button
            onClick={() => base44.auth.logout("/login")}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            Logout
          </button>
        </div>
      )}
    </div>
  );
}

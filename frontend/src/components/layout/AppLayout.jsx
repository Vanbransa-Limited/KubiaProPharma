import React, { useState } from "react";
import { Outlet, Navigate, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import { useAuth } from "@/lib/AuthContext";
import { canAccess, isWorkerRole, roleHome } from "@/lib/roles";

export default function AppLayout() {
  const { user } = useAuth();
  const role = user?.role;
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  // Route-level guard: if a role hits a page it may not use (e.g. a cashier
  // opening /reports directly), send it back to that role's home.
  if (!canAccess(role, location.pathname)) {
    return <Navigate to={roleHome(role)} replace />;
  }

  // Workers get a chrome-less, full-width canvas; navigation comes from the
  // floating WorkerDock (mounted globally) instead of the sidebar.
  if (isWorkerRole(role)) {
    return (
      <div className="min-h-screen bg-background">
        <main className="min-h-screen">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      {/* Sidebar is a floating pill (left-3, width 256/76) — offset the canvas past it. */}
      <main className={`min-h-screen transition-all duration-300 ${collapsed ? "ml-[100px]" : "ml-[280px]"}`}>
        <Outlet />
      </main>
    </div>
  );
}

import React from "react";
import { Outlet } from "react-router-dom";
import PlatformSidebar from "./PlatformSidebar";
import PlatformHeader from "./PlatformHeader";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default function PlatformLayout() {
  return (
    <SidebarProvider>
      <PlatformSidebar />
      <SidebarInset>
        <PlatformHeader />
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-4 py-4 md:gap-6 md:py-6">
            <Outlet />
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

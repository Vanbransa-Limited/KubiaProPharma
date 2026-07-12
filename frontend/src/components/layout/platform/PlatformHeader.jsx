import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

const titles = {
  "/platform": { section: "Platform", title: "Overview" },
  "/platform/organizations": { section: "Platform", title: "Organizations" },
  "/platform/support": { section: "Platform", title: "Support" },
  "/platform/revenue": { section: "Platform", title: "Revenue" },
  "/platform/staff": { section: "Platform", title: "Internal Staff" },
  "/platform/settings": { section: "Platform", title: "Settings" },
};

export default function PlatformHeader() {
  const location = useLocation();
  const current = titles[location.pathname] || { section: "Platform", title: "Console" };

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 lg:px-6">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem className="hidden md:block">
            <BreadcrumbLink asChild>
              <Link to="/platform">{current.section}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden md:block" />
          <BreadcrumbItem>
            <BreadcrumbPage>{current.title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </header>
  );
}

import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  Briefcase,
  Building,
  CreditCard,
  HelpCircle,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  Megaphone,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { db } from "@/api/adapter";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const primaryItems = [
  { title: "Overview", to: "/platform", icon: LayoutDashboard },
  { title: "Organizations", to: "/platform/organizations", icon: Building },
  { title: "Support", to: "/platform/support", icon: LifeBuoy },
  { title: "Revenue", to: "/platform/revenue", icon: TrendingUp },
  { title: "Marketers", to: "/platform/marketers", icon: Megaphone },
  { title: "Internal Staff", to: "/platform/staff", icon: Briefcase },
];

const secondaryItems = [
  { title: "Settings", to: "/platform/settings", icon: Settings },
  { title: "Get Help", to: "/platform/support", icon: HelpCircle },
];

function initials(nameOrEmail) {
  const value = (nameOrEmail || "KP").trim();
  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

export default function PlatformSidebar() {
  const location = useLocation();
  const { user } = useAuth();

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="data-[active=true]:bg-transparent">
              <Link to="/platform">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <ShieldCheck className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Kubia Platform</span>
                  <span className="truncate text-xs text-muted-foreground">Operations Console</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent className="flex flex-col gap-2">
            <SidebarMenu>
              <SidebarMenuItem className="flex items-center gap-2">
                <SidebarMenuButton variant="outline" className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground">
                  <Activity />
                  <span>Platform Status</span>
                </SidebarMenuButton>
                <Button size="icon" variant="outline" className="h-8 w-8 shrink-0 group-data-[collapsible=icon]:hidden">
                  <Search className="size-4" />
                  <span className="sr-only">Search</span>
                </Button>
              </SidebarMenuItem>
            </SidebarMenu>
            <SidebarMenu>
              {primaryItems.map((item) => {
                const active = item.to === "/platform"
                  ? location.pathname === "/platform"
                  : location.pathname.startsWith(item.to);
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                      <Link to={item.to}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Subscription Control">
                  <Link to="/platform/revenue">
                    <CreditCard />
                    <span>Subscription Control</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Tenant Success">
                  <Link to="/platform/organizations">
                    <Building />
                    <span>Tenant Success</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Support Coverage">
                  <Link to="/platform/support">
                    <LifeBuoy />
                    <span>Support Coverage</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              {secondaryItems.map((item) => {
                const active = location.pathname.startsWith(item.to);
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                      <Link to={item.to}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" className="gap-3">
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarFallback className="rounded-lg">{initials(user?.full_name || user?.email)}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user?.full_name || "Platform User"}</span>
                <span className="truncate text-xs text-muted-foreground">{user?.email || "No email"}</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => db.auth.logout("/login")} tooltip="Logout">
              <LogOut />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

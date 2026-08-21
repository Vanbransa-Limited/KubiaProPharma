import React, { useState, useEffect } from "react";
import DataTable from "@/components/data/DataTable";
import { db } from "@/api/adapter";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "next-themes";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import PageHeader from "@/components/shared/PageHeader";
import moment from "moment";

export default function Settings() {
  const [user, setUser] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    const load = async () => {
      try {
        const [u, logs] = await Promise.all([
          db.auth.me(),
          db.entities.AuditLog.list("-created_date", 50),
        ]);
        setUser(u);
        setAuditLogs(logs);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="p-6 space-y-5 ">
      <PageHeader title="Settings" subtitle="Manage your account and view audit logs" />

      <Tabs defaultValue="profile" className="space-y-4">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-4">
          <div className="bg-card rounded-2xl border p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                <span className="text-2xl font-bold text-primary">{user?.full_name?.[0]?.toUpperCase() || "U"}</span>
              </div>
              <div>
                <h2 className="text-lg font-semibold">{user?.full_name || "User"}</h2>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium capitalize mt-1 inline-block">{user?.role || "user"}</span>
              </div>
            </div>
          </div>

          {/* Appearance — theme preference lives here, not in the sidebar. */}
          <div className="bg-card rounded-2xl border p-6">
            <h3 className="font-bold mb-1">Appearance</h3>
            <p className="text-sm text-muted-foreground mb-4">Choose how Kubia looks on this device.</p>
            <div className="flex items-center justify-between rounded-xl border p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-secondary grid place-items-center">
                  {isDark ? <Moon className="w-5 h-5 text-primary" /> : <Sun className="w-5 h-5 text-primary" />}
                </div>
                <div>
                  <Label htmlFor="dark-mode" className="font-semibold">Dark mode</Label>
                  <p className="text-xs text-muted-foreground">{isDark ? "On — warm dark theme" : "Off — light theme"}</p>
                </div>
              </div>
              <Switch id="dark-mode" checked={isDark} onCheckedChange={(v) => setTheme(v ? "dark" : "light")} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="audit">
          <DataTable
            className="rounded-xl"
            rows={auditLogs}
            columns={[
              {
                key: "action",
                header: "Action",
                render: (log) => (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    log.action?.includes("create") ? "bg-emerald-50 text-emerald-700" :
                    log.action?.includes("delete") ? "bg-red-50 text-red-700" :
                    "bg-blue-50 text-blue-700"
                  }`}>{log.action}</span>
                ),
              },
              { key: "entity", header: "Entity", render: (log) => log.entity_type },
              { key: "user", header: "User", render: (log) => log.user_name },
              { key: "details", grow: true, header: "Details", className: "text-muted-foreground max-w-[320px] truncate", render: (log) => log.details || "—" },
              { key: "time", header: "Time", className: "text-muted-foreground text-xs", render: (log) => moment(log.created_date).format("DD MMM, h:mm A") },
            ]}
            renderCard={(log) => (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    log.action?.includes("create") ? "bg-emerald-50 text-emerald-700" :
                    log.action?.includes("delete") ? "bg-red-50 text-red-700" :
                    "bg-blue-50 text-blue-700"
                  }`}>{log.action}</span>
                  <span className="text-[11px] text-muted-foreground">{moment(log.created_date).format("DD MMM, h:mm A")}</span>
                </div>
                <p className="text-[12.5px]">{log.entity_type} · {log.user_name}</p>
                {log.details && <p className="text-[11.5px] text-muted-foreground">{log.details}</p>}
              </div>
            )}
            empty={<div className="p-8 text-center text-muted-foreground">No audit logs yet</div>}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
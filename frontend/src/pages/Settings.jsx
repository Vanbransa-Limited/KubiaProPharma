import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Settings as SettingsIcon, Shield, Clock } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PageHeader from "@/components/shared/PageHeader";
import moment from "moment";

export default function Settings() {
  const [user, setUser] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [u, logs] = await Promise.all([
          base44.auth.me(),
          base44.entities.AuditLog.list("-created_date", 50),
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
    <div className="p-6 space-y-5 max-w-[1000px]">
      <PageHeader title="Settings" subtitle="Manage your account and view audit logs" />

      <Tabs defaultValue="profile" className="space-y-4">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <div className="bg-card rounded-xl border p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-2xl font-bold text-primary">{user?.full_name?.[0]?.toUpperCase() || "U"}</span>
              </div>
              <div>
                <h2 className="text-lg font-semibold">{user?.full_name || "User"}</h2>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium capitalize mt-1 inline-block">{user?.role || "user"}</span>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="audit">
          <div className="bg-card rounded-xl border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left p-3 font-medium text-muted-foreground">Action</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Entity</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">User</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Details</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No audit logs yet</td></tr>
                  ) : auditLogs.map(log => (
                    <tr key={log.id} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          log.action?.includes("create") ? "bg-emerald-50 text-emerald-700" :
                          log.action?.includes("delete") ? "bg-red-50 text-red-700" :
                          "bg-blue-50 text-blue-700"
                        }`}>{log.action}</span>
                      </td>
                      <td className="p-3">{log.entity_type}</td>
                      <td className="p-3">{log.user_name}</td>
                      <td className="p-3 text-muted-foreground max-w-[200px] truncate">{log.details || "—"}</td>
                      <td className="p-3 text-muted-foreground text-xs">{moment(log.created_date).format("DD MMM, h:mm A")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
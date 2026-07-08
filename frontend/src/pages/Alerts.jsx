import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Bell, Check, AlertTriangle, Info, XCircle, CheckCircle2, Filter, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageHeader from "@/components/shared/PageHeader";
import { useToast } from "@/components/ui/use-toast";
import moment from "moment";

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("all");
  const [scanning, setScanning] = useState(false);
  const { toast } = useToast();

  const scanNow = async () => {
    setScanning(true);
    try {
      const res = await base44.functions.invoke('checkLowStockAlerts', {});
      const data = res.data;
      if (data?.alerts_created > 0) {
        toast({ title: `${data.alerts_created} new alert(s)`, description: `${data.out_of_stock} out of stock, ${data.low_stock} low stock` });
      } else {
        toast({ title: "Scan complete", description: "No new low-stock alerts — all products above threshold" });
      }
      load();
    } catch (e) {
      toast({ title: "Scan failed", description: e.message, variant: "destructive" });
    } finally {
      setScanning(false);
    }
  };

  const load = async () => {
    try {
      const data = await base44.entities.Alert.list("-created_date", 200);
      setAlerts(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    await base44.entities.Alert.update(id, { is_read: true });
    load();
  };

  const markAllRead = async () => {
    const unread = alerts.filter(a => !a.is_read);
    for (const a of unread) {
      await base44.entities.Alert.update(a.id, { is_read: true });
    }
    toast({ title: `${unread.length} alerts marked as read` });
    load();
  };

  const resolve = async (id) => {
    await base44.entities.Alert.update(id, { is_resolved: true, is_read: true });
    toast({ title: "Alert resolved" });
    load();
  };

  const unreadAlerts = alerts.filter(a => !a.is_read);
  const byType = (list) => typeFilter === "all" ? list : list.filter(a => a.type === typeFilter);
  const resolvedAlerts = byType(alerts.filter(a => a.is_resolved));
  const activeAlerts = byType(alerts.filter(a => !a.is_resolved));
  const alertTypes = [...new Set(alerts.map(a => a.type))].filter(Boolean);

  const getIcon = (severity) => {
    if (severity === "critical") return <XCircle className="w-4.5 h-4.5 text-red-500" />;
    if (severity === "warning") return <AlertTriangle className="w-4.5 h-4.5 text-amber-500" />;
    return <Info className="w-4.5 h-4.5 text-blue-500" />;
  };

  const getBg = (severity, isRead) => {
    if (isRead) return "bg-muted/20";
    if (severity === "critical") return "bg-red-50 border-red-200";
    if (severity === "warning") return "bg-amber-50 border-amber-200";
    return "bg-blue-50 border-blue-200";
  };

  const renderAlert = (alert) => (
    <div key={alert.id} className={`flex items-start gap-3 p-4 rounded-xl border transition-colors ${getBg(alert.severity, alert.is_read)}`}>
      <div className="mt-0.5">{getIcon(alert.severity)}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-medium text-sm">{alert.title}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{alert.message}</p>
          </div>
          <span className="text-xs text-muted-foreground whitespace-nowrap">{moment(alert.created_date).fromNow()}</span>
        </div>
        <div className="flex items-center gap-2 mt-2">
          <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${
            alert.type === "low_stock" ? "bg-amber-100 text-amber-700" :
            alert.type === "expiry" ? "bg-red-100 text-red-700" :
            "bg-gray-100 text-gray-600"
          }`}>{alert.type?.replace("_", " ")}</span>
          {!alert.is_read && (
            <button onClick={() => markRead(alert.id)} className="text-xs text-primary font-medium hover:underline">Mark read</button>
          )}
          {!alert.is_resolved && (
            <button onClick={() => resolve(alert.id)} className="text-xs text-emerald-600 font-medium hover:underline flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Resolve
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="p-6 space-y-5 max-w-[1000px]">
      <PageHeader title="Alerts & Notifications" subtitle={`${unreadAlerts.length} unread`}>
        <div className="flex items-center gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[160px] gap-2"><Filter className="w-3.5 h-3.5" /><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {alertTypes.map(t => <SelectItem key={t} value={t}>{t.replace("_", " ")}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={scanNow} disabled={scanning} className="gap-2">
            <RefreshCw className={`w-4 h-4 ${scanning ? "animate-spin" : ""}`} /> {scanning ? "Scanning..." : "Scan Stock"}
          </Button>
          {unreadAlerts.length > 0 && (
            <Button variant="outline" onClick={markAllRead} className="gap-2"><Check className="w-4 h-4" /> Mark all read</Button>
          )}
        </div>
      </PageHeader>

      <Tabs defaultValue="active" className="space-y-4">
        <TabsList>
          <TabsTrigger value="active">Active ({activeAlerts.length})</TabsTrigger>
          <TabsTrigger value="resolved">Resolved ({resolvedAlerts.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="space-y-3">
          {activeAlerts.length === 0 ? (
            <div className="text-center text-muted-foreground py-16">
              <Bell className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No active alerts</p>
            </div>
          ) : activeAlerts.map(renderAlert)}
        </TabsContent>

        <TabsContent value="resolved" className="space-y-3">
          {resolvedAlerts.length === 0 ? (
            <div className="text-center text-muted-foreground py-16 text-sm">No resolved alerts</div>
          ) : resolvedAlerts.map(renderAlert)}
        </TabsContent>
      </Tabs>
    </div>
  );
}
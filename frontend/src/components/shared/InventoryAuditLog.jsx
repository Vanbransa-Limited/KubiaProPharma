import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, User, FileText } from "lucide-react";
import moment from "moment";

export default function InventoryAuditLog({ refreshKey }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await base44.entities.AuditLog.filter(
          { action: "stock_adjustment", entity_type: "Batch" },
          "-created_date",
          100
        );
        setLogs(data);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, [refreshKey]);

  const parseOldValue = (log) => {
    try { return JSON.parse(log.old_value || "{}"); } catch { return {}; }
  };
  const parseNewValue = (log) => {
    try { return JSON.parse(log.new_value || "{}"); } catch { return {}; }
  };

  if (loading) {
    return (
      <div className="bg-card rounded-xl border p-6">
        <div className="flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-muted-foreground" />
          <h3 className="font-semibold text-sm">Stock Adjustment Audit Log</h3>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-16 rounded-lg bg-muted/40 animate-pulse" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border p-6">
      <div className="flex items-center gap-2 mb-4">
        <History className="w-4 h-4 text-primary" />
        <h3 className="font-semibold text-sm">Stock Adjustment Audit Log</h3>
        <span className="ml-auto text-xs text-muted-foreground">{logs.length} records</span>
      </div>

      {logs.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
          No stock adjustments recorded yet
        </div>
      ) : (
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-3">
            {logs.map(log => {
              const oldVal = parseOldValue(log);
              const newVal = parseNewValue(log);
              const diff = newVal.difference || 0;
              return (
                <div key={log.id} className="p-3 rounded-lg border bg-muted/20 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-xs leading-snug">{log.details}</p>
                      <div className="flex items-center gap-2 mt-1.5 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><User className="w-3 h-3" /> {log.user_name}</span>
                        <span>•</span>
                        <span>{moment(log.created_date).format("DD MMM YYYY, h:mm A")}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="text-xs text-muted-foreground line-through">{oldVal.quantity_available ?? "—"}</span>
                      <span className="text-muted-foreground">→</span>
                      <span className={`text-sm font-bold px-2 py-0.5 rounded ${diff > 0 ? "bg-emerald-50 text-emerald-700" : diff < 0 ? "bg-red-50 text-red-700" : "bg-gray-100 text-gray-600"}`}>
                        {newVal.quantity_available ?? "—"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
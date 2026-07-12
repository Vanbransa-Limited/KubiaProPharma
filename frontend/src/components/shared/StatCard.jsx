import React from "react";

export default function StatCard({ icon: Icon, label, value, change, changeType, iconBg }) {
  return (
    <div className="bg-card rounded-2xl border p-5 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-[13px] text-muted-foreground font-medium">{label}</p>
          <p className="text-2xl font-bold tracking-tight tabular-nums">{value}</p>
          {change && (
            <p className={`text-xs font-semibold ${changeType === "up" ? "text-success" : "text-danger"}`}>
              {changeType === "up" ? "↑" : "↓"} {change}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconBg || "bg-primary/10"}`}>
            <Icon className="w-5 h-5 text-primary" />
          </div>
        )}
      </div>
    </div>
  );
}
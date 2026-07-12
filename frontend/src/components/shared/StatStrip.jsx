import React from "react";

// A compact row of summary tiles shown above a page's main content, so the
// "what matters" reads before the detail. `items`: { label, value, icon, chip }.
// `chip` is a Tailwind class pair for the icon badge, e.g. "bg-success/10 text-success".
export default function StatStrip({ items = [], className = "" }) {
  return (
    <div className={`grid grid-cols-2 lg:grid-cols-4 gap-3 ${className}`}>
      {items.map((it, i) => (
        <div key={i} className="bg-card rounded-2xl border p-4 flex items-center gap-3">
          {it.icon && (
            <div className={`w-10 h-10 rounded-xl grid place-items-center flex-shrink-0 ${it.chip || "bg-primary/10 text-primary"}`}>
              <it.icon className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground font-medium truncate">{it.label}</div>
            <div className="text-lg font-extrabold tracking-tight tabular-nums truncate">{it.value}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

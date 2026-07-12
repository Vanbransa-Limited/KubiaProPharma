import React from "react";

// Warm, token-based status pill used across list/table pages. Semantic tone is
// separate from the orange brand accent.
const TONES = {
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  primary: "bg-primary/10 text-primary",
  muted: "bg-secondary text-muted-foreground",
};

export default function Pill({ tone = "muted", dot = true, className = "", children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${TONES[tone] || TONES.muted} ${className}`}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

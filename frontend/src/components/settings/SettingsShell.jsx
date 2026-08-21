import React from "react";
import { cn } from "@/lib/utils";

/**
 * Settings shell: a grouped nav column beside one section of content.
 *
 * Settings used to be two tabs, which stops scaling the moment billing, payment and
 * appearance all want a home. A nav column takes an arbitrary number of sections
 * without the row of tabs overflowing, and groups them so account-level settings and
 * personal preferences read as different things.
 *
 * The nav collapses to a horizontal scroller below `lg` — a fixed sidebar on a phone
 * would eat most of the screen before any setting is visible.
 */
export function SettingsShell({ groups, active, onSelect, children }) {
  return (
    <div className="flex flex-col gap-5 lg:flex-row">
      <nav aria-label="Settings sections" className="lg:w-56 lg:shrink-0">
        <div className="flex gap-4 overflow-x-auto pb-2 lg:block lg:space-y-5 lg:overflow-visible lg:pb-0">
          {groups.map((group) => (
            <div key={group.label} className="shrink-0">
              <p className="mb-1.5 hidden text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground lg:block">
                {group.label}
              </p>
              <ul className="flex gap-1.5 lg:block lg:space-y-0.5">
                {group.items.map((item) => {
                  const selected = item.id === active;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-current={selected ? "page" : undefined}
                        onClick={() => onSelect(item.id)}
                        className={cn(
                          "w-full whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13.5px] font-medium transition-colors",
                          selected
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                        )}
                      >
                        {item.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** A section: title, subtitle, optional actions on the right, then its cards. */
export function SettingsSection({ title, description, actions, children }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** One bordered card with an optional header row. */
export function SettingsCard({ title, action, children, className, bodyClassName }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border bg-card", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
          <h3 className="text-sm font-semibold">{title}</h3>
          {action}
        </div>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </div>
  );
}

/** Label + value row, the shape most of these settings actually are. */
export function SettingsRow({ label, hint, children, className }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3 py-2", className)}>
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium">{label}</p>
        {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default SettingsShell;

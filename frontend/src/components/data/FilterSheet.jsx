import React, { useState } from "react";
import { SlidersHorizontal, Check, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * One panel holding every filter for a screen, opened from an icon beside the search box.
 *
 * The per-column header dropdowns are quick when you already know which column you
 * want. They are poor when you want to see, in one place, what is currently narrowing
 * the list — a filter set across three headers is invisible until you open all three.
 * This panel shows them together, with counts, and a single Clear.
 *
 * `filters` is the same array of ColumnFilter props the table headers use, so the two
 * always agree: there is one selection model, not a second one behind a drawer.
 */
export function FilterSheet({ filters = [], open, onOpenChange, title = "Filters", description }) {
  const active = filters.reduce((n, f) => n + (f.values?.length || 0), 0);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-sm overflow-y-auto p-0">
        <SheetHeader className="border-b px-5 py-4 text-left">
          <SheetTitle className="text-base">{title}</SheetTitle>
          <SheetDescription className="text-[12.5px]">
            {description || "Narrow the list down to what you need."}
          </SheetDescription>
        </SheetHeader>

        <div className="divide-y">
          {filters.map((f) => (
            <FilterGroup key={f.label} {...f} />
          ))}
          {filters.length === 0 && (
            <p className="px-5 py-10 text-center text-[13px] text-muted-foreground">
              This page has no filters yet.
            </p>
          )}
        </div>

        <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t bg-card px-5 py-3">
          <span className="text-[12.5px] text-muted-foreground">
            {active ? `${active} filter${active === 1 ? "" : "s"} applied` : "No filters applied"}
          </span>
          <div className="flex items-center gap-2">
            {active > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => filters.forEach((f) => f.onValuesChange?.([]))}
              >
                Clear all
              </Button>
            )}
            <Button size="sm" onClick={() => onOpenChange?.(false)}>Done</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** One facet, listed in full rather than hidden behind another dropdown. */
function FilterGroup({ label, values = [], onValuesChange, options = [], allLabel }) {
  const selected = new Set(values);
  const [expanded, setExpanded] = useState(false);
  const SHOWN = 6;
  const visible = expanded ? options : options.slice(0, SHOWN);

  const toggle = (v) => {
    const next = new Set(values);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    onValuesChange?.([...next]);
  };

  return (
    <section className="px-5 py-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-[12.5px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</h4>
        {values.length > 0 && (
          <button
            type="button"
            onClick={() => onValuesChange?.([])}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline"
          >
            <X className="h-3 w-3" /> Reset
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Chip selected={values.length === 0} onClick={() => onValuesChange?.([])}>
          {allLabel || "All"}
        </Chip>
        {visible.map((o) => (
          <Chip key={o.value} selected={selected.has(o.value)} onClick={() => toggle(o.value)} count={o.count}>
            {o.label ?? o.value}
          </Chip>
        ))}
      </div>

      {options.length > SHOWN && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 text-[12px] font-medium text-primary hover:underline"
        >
          {expanded ? "Show fewer" : `Show all ${options.length}`}
        </button>
      )}
    </section>
  );
}

function Chip({ selected, onClick, count, children }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] transition-colors",
        selected
          ? "border-primary bg-primary/10 font-semibold text-primary"
          : "text-muted-foreground hover:border-primary/40 hover:text-foreground",
      )}
    >
      {selected && <Check className="h-3 w-3" />}
      <span className="max-w-[160px] truncate">{children}</span>
      {Number.isFinite(count) && <span className="tabular-nums opacity-60">{count}</span>}
    </button>
  );
}

/**
 * The trigger that sits beside a search box. Carries the active count so a filtered
 * list is obvious without opening anything.
 */
export function FilterButton({ filters = [], onClick, className, label = "Filters" }) {
  const active = filters.reduce((n, f) => n + (f.values?.length || 0), 0);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "relative inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-[13px] font-medium transition-colors",
        active > 0
          ? "border-primary/40 bg-primary/10 text-primary"
          : "text-muted-foreground hover:border-primary/40 hover:text-foreground",
        className,
      )}
    >
      <SlidersHorizontal className="h-4 w-4" />
      <span className="hidden sm:inline">{label}</span>
      {active > 0 && (
        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
          {active}
        </span>
      )}
    </button>
  );
}

/** Button + panel together, for the common case. */
export default function TableFilters({ filters, title, description, className, label }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FilterButton filters={filters} onClick={() => setOpen(true)} className={className} label={label} />
      <FilterSheet filters={filters} open={open} onOpenChange={setOpen} title={title} description={description} />
    </>
  );
}

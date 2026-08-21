import React, { useMemo, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A compact multi-select facet control that lives inside a table header.
 *
 * `values` is controlled and an empty array always means "All", so a header
 * filter, the mobile filter bar and any summary-card shortcut stay in sync
 * without a second internal selection model.
 */
export function ColumnFilter({
  label,
  values = [],
  onValuesChange,
  options = [],
  allLabel,
  searchable = false,
  className,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = new Set(values);
  const active = values.length > 0;

  const visibleOptions = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((o) => String(o.label ?? o.value).toLowerCase().includes(needle));
  }, [options, query]);

  const toggle = (value) => {
    const next = new Set(values);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    onValuesChange?.([...next]);
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery(""); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Filter ${label}`}
          aria-expanded={open}
          className={cn(
            "group inline-flex min-h-8 w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left",
            "text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground",
            "hover:bg-secondary hover:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
            active && "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary",
            className,
          )}
        >
          <span className="truncate">{label}</span>
          {active && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
              {values.length}
            </span>
          )}
          <ChevronDown className={cn("ml-auto h-3.5 w-3.5 shrink-0 transition-transform", open && "rotate-180")} />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={7}
        className="w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl p-0 shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b px-3.5 py-3">
          <div>
            <p className="text-[13px] font-semibold">Filter by {String(label).toLowerCase()}</p>
            <p className="text-[11.5px] text-muted-foreground">Choose one or more values</p>
          </div>
          {active && (
            <button
              type="button"
              onClick={() => onValuesChange?.([])}
              className="text-[12.5px] font-medium text-primary hover:underline"
            >
              Reset
            </button>
          )}
        </div>

        {searchable && (
          <div className="border-b p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${String(label).toLowerCase()}…`}
                className="h-8 w-full rounded-lg border bg-secondary/50 pl-8 pr-3 text-[13px] outline-none placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-2 focus:ring-primary/10"
              />
            </div>
          </div>
        )}

        <div className="max-h-64 overflow-y-auto p-1.5">
          {!query && (
            <OptionButton
              label={allLabel || `All ${String(label).toLowerCase()}`}
              selected={!active}
              onClick={() => onValuesChange?.([])}
            />
          )}

          {visibleOptions.map((o) => (
            <OptionButton
              key={o.value}
              label={o.label ?? o.value}
              count={o.count}
              selected={selected.has(o.value)}
              onClick={() => toggle(o.value)}
            />
          ))}

          {visibleOptions.length === 0 && (
            <p className="px-3 py-7 text-center text-[13px] text-muted-foreground">No matching values</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function OptionButton({ label, count, selected, onClick }) {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px]",
        "text-muted-foreground hover:bg-secondary hover:text-foreground",
        selected && "bg-primary/10 text-primary",
      )}
    >
      {/* Decorative: the row itself carries role=menuitemcheckbox and handles the
          click, so announcing the box separately would read as two controls. */}
      <span
        aria-hidden="true"
        className={cn(
          "grid h-4 w-4 shrink-0 place-items-center rounded-sm border",
          selected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
        )}
      >
        {selected && (
          <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {Number.isFinite(count) && (
        <span className="shrink-0 tabular-nums text-[11.5px] text-muted-foreground">{count}</span>
      )}
    </button>
  );
}

export default ColumnFilter;

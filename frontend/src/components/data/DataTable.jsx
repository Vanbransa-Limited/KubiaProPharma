import React from "react";
import { ColumnFilter } from "@/components/data/ColumnFilter";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/**
 * The shared record table.
 *
 * A column definition carries its own filter, which is what keeps the header and
 * the predicate from drifting apart as columns are added.
 *
 * Below `md` the same rows render as cards. A six or seven column table on a
 * phone becomes a horizontal scroll nobody performs, and these lists get read on
 * phones by staff who are not at the till.
 *
 * Columns:
 *   { key, header, render(row), className, headClassName, filter? }
 * where `filter` is the ColumnFilter props object for that column.
 *
 * @param {object} [selection] Opt-in row selection: `{ selected: string[], onChange(ids) }`.
 *   Lives here rather than as a column each page reinvents, so the tick box and
 *   the select-all semantics are identical wherever selection appears.
 */
export default function DataTable({
  columns,
  rows,
  rowKey = (r) => r.id,
  onRowClick,
  renderCard,
  empty,
  className,
  selection,
}) {
  const filters = columns.filter((c) => c.filter);

  /*
   * Column widths.
   *
   * A `w-full` table with auto layout hands leftover space to whichever column has
   * the longest content, which is why a list of short invoice numbers and totals
   * ends up bunched left with the last columns drifting to the right edge.
   *
   * Mark one column `grow: true` and it absorbs the slack while the rest shrink to
   * their content (`w-px` + nowrap is the standard trick). Columns that genuinely
   * need to wrap opt out with `wrap: true`. If no column claims the slack we leave
   * the browser's own distribution alone, since shrinking every column would just
   * bunch the table against the left edge instead.
   */
  const hasGrow = columns.some((c) => c.grow);
  const widthFor = (c) => {
    if (!hasGrow) return null;
    if (c.grow) return "w-full";
    return c.wrap ? null : "w-px whitespace-nowrap";
  };
  const hasActiveFilter = filters.some((c) => c.filter.values?.length > 0);

  const selected = selection?.selected ?? [];
  const selectedSet = new Set(selected);

  /*
   * Select-all acts on the rows CURRENTLY RENDERED, never on some wider set. The
   * table only knows what it was handed, which is exactly right: selecting rows
   * an operator cannot see is how ten deliberate writes become a thousand
   * accidental ones.
   */
  const allShown = rows.length > 0 && rows.every((r) => selectedSet.has(rowKey(r)));
  const someShown = !allShown && rows.some((r) => selectedSet.has(rowKey(r)));

  const toggleAll = () => {
    const shownIds = rows.map(rowKey);
    selection?.onChange(
      allShown
        ? selected.filter((id) => !shownIds.includes(id))
        : [...new Set([...selected, ...shownIds])],
    );
  };

  const toggleRow = (id) =>
    selection?.onChange(
      selectedSet.has(id) ? selected.filter((x) => x !== id) : [...selected, id],
    );

  return (
    <div className={cn("overflow-hidden rounded-2xl border bg-card", className)}>
      {/* Mobile: filters stack above the cards, since there are no headers to hang
          them off. */}
      {filters.length > 0 && (
        <div className="border-b bg-secondary/40 p-3 md:hidden">
          <div className="flex flex-wrap items-center gap-2">
            {filters.map((c) => (
              <ColumnFilter key={c.key} {...c.filter} className="w-auto rounded-lg border px-2.5" />
            ))}
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => filters.forEach((c) => c.filter.onValuesChange([]))}
                className="text-[13px] font-medium text-primary hover:underline"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b bg-secondary/60">
            <tr>
              {selection && (
                <th scope="col" className="w-[44px] px-4 py-2.5">
                  <Checkbox
                    checked={allShown ? true : someShown ? "indeterminate" : false}
                    onCheckedChange={toggleAll}
                    aria-label="Select all shown"
                  />
                </th>
              )}
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    "px-4 py-2.5 text-left text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground",
                    widthFor(c),
                    c.headClassName,
                  )}
                >
                  {c.filter ? <ColumnFilter {...c.filter} /> : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  onRowClick && "cursor-pointer hover:bg-muted/20",
                  selection && selectedSet.has(rowKey(row)) && "bg-primary/5",
                )}
              >
                {selection && (
                  <td className="px-4 py-3 align-middle" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedSet.has(rowKey(row))}
                      onCheckedChange={() => toggleRow(rowKey(row))}
                      aria-label="Select row"
                    />
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.key} className={cn("px-4 py-3 align-middle", widthFor(c), c.className)}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {renderCard && (
        <div className="divide-y md:hidden">
          {rows.map((row) => (
            <div
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn("p-3.5", onRowClick && "cursor-pointer active:bg-muted/20")}
            >
              {renderCard(row)}
            </div>
          ))}
        </div>
      )}

      {rows.length === 0 && (empty ?? (
        <div className="p-8 text-center text-muted-foreground">No records found</div>
      ))}
    </div>
  );
}

/** Build `{value,label,count}` options for a ColumnFilter from the unfiltered rows. */
export function facetOptions(rows, get, labeller = (v) => v) {
  const counts = new Map();
  for (const r of rows) {
    const v = get(r);
    if (v === undefined || v === null || v === "") continue;
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
    .map(([value, count]) => ({ value, label: labeller(value), count }));
}

import React, { useEffect, useMemo, useState } from "react";
import DataTable, { facetOptions } from "@/components/data/DataTable";
import { FilterButton, FilterSheet } from "@/components/data/FilterSheet";
import { db } from "@/api/adapter";
import {
  Wallet, TrendingUp, TrendingDown, Scale, Receipt, ArrowDownRight, ArrowUpRight, Landmark,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import Pill from "@/components/shared/Pill";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import moment from "moment";

const CARD = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";
const COLORS = ["#F4711E", "#F0A93A", "#D3560C", "#3F8F62", "#9A5B2E", "#E8574A"];
// Ledger amounts are integer cents — format to KES at the edge.
const kes = (cents) => `KSh ${Math.round((cents || 0) / 100).toLocaleString()}`;

const TYPE_META = {
  sale: { label: "Sale", tone: "success" },
  sale_return: { label: "Refund", tone: "danger" },
  expense: { label: "Expense", tone: "warning" },
  supplier_payment: { label: "Supplier", tone: "primary" },
};

export default function Finance() {
  const [typeFilter, setTypeFilter] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState("month"); // month | 90d | all
  const [directionFilter, setDirectionFilter] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState([]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await db.entities.FinanceEntry.list("-occurredAt", 1000);
        setEntries(data || []);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const when = (e) => e.occurredAt || e.created_date;
  const inRange = useMemo(() => {
    if (range === "all") return entries;
    const cutoff = range === "month" ? moment().startOf("month") : moment().subtract(90, "days");
    return entries.filter((e) => moment(when(e)).isSameOrAfter(cutoff));
  }, [entries, range]);

  // Facet counts come from the range slice before the panel narrows it, so the
  // numbers describe what is available rather than what is already selected.
  const inRangeRaw = inRange;

  const ledgerRows = useMemo(() => inRange.filter((e) =>
    (!typeFilter.length || typeFilter.includes(e.type)) &&
    (!directionFilter.length || directionFilter.includes(e.direction)) &&
    (!categoryFilter.length || categoryFilter.includes(e.category))
  ), [inRange, typeFilter, directionFilter, categoryFilter]);

  /**
   * Every filter the panel exposes, in one place. The table headers and the panel
   * read from these same objects, so the two can never disagree about what is
   * currently applied.
   */
  const financeFilters = useMemo(() => [
    {
      label: "Range",
      values: range === "month" ? [] : [range],
      onValuesChange: (v) => setRange(v.length ? v[v.length - 1] : "month"),
      allLabel: "This month",
      options: [
        { value: "90d", label: "Last 90 days" },
        { value: "all", label: "All time" },
      ],
    },
    {
      label: "Direction",
      values: directionFilter,
      onValuesChange: setDirectionFilter,
      allLabel: "Money in and out",
      options: [
        { value: "in", label: "Money in" },
        { value: "out", label: "Money out" },
      ],
    },
    {
      label: "Type",
      values: typeFilter,
      onValuesChange: setTypeFilter,
      options: facetOptions(inRangeRaw, (e) => e.type, (v) => (TYPE_META[v] || {}).label || v),
    },
    {
      label: "Category",
      values: categoryFilter,
      onValuesChange: setCategoryFilter,
      options: facetOptions(inRangeRaw, (e) => e.category),
    },
  ], [range, directionFilter, typeFilter, categoryFilter, inRangeRaw]);


  const sums = useMemo(() => {
    let moneyIn = 0, moneyOut = 0, vat = 0;
    for (const e of inRange) {
      if (e.direction === "in") { moneyIn += e.amount || 0; vat += e.vat || 0; }
      else moneyOut += e.amount || 0;
    }
    return { moneyIn, moneyOut, net: moneyIn - moneyOut, vat };
  }, [inRange]);

  // Money-out by category (cents).
  const byCategory = useMemo(() => {
    const map = {};
    for (const e of inRange) {
      if (e.direction !== "out") continue;
      const k = e.category || "other";
      map[k] = (map[k] || 0) + (e.amount || 0);
    }
    return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 6);
  }, [inRange]);

  // In vs Out over the last 6 months.
  const trend = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const m = moment().subtract(5 - i, "months");
    const rows = entries.filter((e) => moment(when(e)).isSame(m, "month"));
    return {
      name: m.format("MMM"),
      in: Math.round(rows.filter((e) => e.direction === "in").reduce((s, e) => s + (e.amount || 0), 0) / 100),
      out: Math.round(rows.filter((e) => e.direction === "out").reduce((s, e) => s + (e.amount || 0), 0) / 100),
    };
  }), [entries]);

  if (loading) {
    return <div className="flex items-center justify-center h-[60vh]"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 ">
      <PageHeader title="Finance" subtitle="Cash position, income & expenses, VAT — one ledger across every money movement.">
        <Select value={range} onValueChange={setRange}>
          <SelectTrigger className="w-[150px] h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="month">This month</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
            <SelectItem value="all">All time</SelectItem>
          </SelectContent>
        </Select>
        <FilterButton filters={financeFilters} onClick={() => setFiltersOpen(true)} className="h-9" />
      </PageHeader>

      <FilterSheet
        filters={financeFilters}
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filter finance"
        description="Narrow the ledger by period, direction, type or category."
      />

      <StatStrip items={[
        { label: "Money in", value: kes(sums.moneyIn), icon: TrendingUp, chip: "bg-success/10 text-success" },
        { label: "Money out", value: kes(sums.moneyOut), icon: TrendingDown, chip: "bg-danger/10 text-danger" },
        { label: "Net", value: kes(sums.net), icon: Scale, chip: sums.net >= 0 ? "bg-success/10 text-success" : "bg-danger/10 text-danger" },
        { label: "VAT collected", value: kes(sums.vat), icon: Landmark, chip: "bg-primary/10 text-primary" },
      ]} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* In vs Out trend */}
        <div className={`${CARD} p-6 lg:col-span-2`}>
          <h3 className="text-base font-bold mb-3">Income vs Expenses</h3>
          <div className="text-muted-foreground">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={trend} barGap={4}>
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} width={48} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}K` : v)} />
                <Tooltip cursor={false} formatter={(v, n) => [`KSh ${v.toLocaleString()}`, n === "in" ? "In" : "Out"]}
                  contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", fontSize: 12, fontWeight: 700 }} />
                <Bar dataKey="in" radius={[8, 8, 8, 8]} maxBarSize={20} fill="#3F8F62" />
                <Bar dataKey="out" radius={[8, 8, 8, 8]} maxBarSize={20} fill="#F4711E" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Money out by category */}
        <div className={`${CARD} p-6`}>
          <h3 className="text-base font-bold mb-3">Spending by Category</h3>
          {byCategory.length ? (
            <div className="space-y-2.5">
              {byCategory.map((c, i) => {
                const pct = sums.moneyOut ? Math.round((c.value / sums.moneyOut) * 100) : 0;
                return (
                  <div key={c.name}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="font-medium capitalize truncate">{c.name}</span>
                      <span className="font-bold tabular-nums">{kes(c.value)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-secondary overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <div className="flex items-center justify-center h-[220px] text-muted-foreground text-sm">No spending in range</div>}
        </div>
      </div>

      {/* Ledger */}
      <div className={`${CARD} overflow-hidden`}>
        <div className="flex items-center gap-2 p-5 pb-3">
          <Receipt className="w-4 h-4 text-primary" />
          <h3 className="text-base font-bold">Ledger</h3>
          <span className="text-xs text-muted-foreground">— every money movement, auto-posted</span>
        </div>
        <DataTable
          className="rounded-none border-0"
          rows={ledgerRows.slice(0, 40)}
          columns={[
            {
              key: "type",
              header: "Type",
              render: (e) => {
                const meta = TYPE_META[e.type] || { label: e.type, tone: "muted" };
                return <Pill tone={meta.tone}>{meta.label}</Pill>;
              },
              filter: {
                label: "Type",
                values: typeFilter,
                onValuesChange: setTypeFilter,
                options: facetOptions(inRange, (e) => e.type, (v) => (TYPE_META[v] || {}).label || v),
              },
            },
            { key: "description", grow: true, header: "Description", className: "font-medium", render: (e) => e.description },
            { key: "category", header: "Category", className: "capitalize text-muted-foreground", render: (e) => e.category },
            {
              key: "amount",
              header: "Amount",
              headClassName: "text-right",
              className: "text-right",
              render: (e) => {
                const out = e.direction === "out";
                return (
                  <span className={`inline-flex items-center gap-1 justify-end font-bold tabular-nums ${out ? "text-danger" : "text-success"}`}>
                    {out ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                    KSh {(e.amount || 0).toLocaleString()}
                  </span>
                );
              },
            },
            { key: "when", header: "When", headClassName: "text-right", className: "text-right text-muted-foreground text-xs whitespace-nowrap", render: (e) => moment(e.created_date || e.date).fromNow() },
          ]}
          renderCard={(e) => {
            const meta = TYPE_META[e.type] || { label: e.type, tone: "muted" };
            const out = e.direction === "out";
            return (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{e.description}</p>
                  <p className="text-[11.5px] capitalize text-muted-foreground">{e.category}</p>
                  <Pill tone={meta.tone}>{meta.label}</Pill>
                </div>
                <p className={`font-bold tabular-nums shrink-0 ${out ? "text-danger" : "text-success"}`}>KSh {(e.amount || 0).toLocaleString()}</p>
              </div>
            );
          }}
          empty={<div className="p-8 text-center text-muted-foreground">No entries yet — sales, expenses and payments post here automatically.</div>}
        />
      </div>

      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Wallet className="w-3.5 h-3.5 text-primary" /> The ledger is written server-side from every sale, refund, expense and supplier payment — the single source Reports and the AI assistant read from.
      </p>
    </div>
  );
}

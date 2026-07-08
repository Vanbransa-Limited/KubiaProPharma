import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { ShieldCheck, ArrowDown, ArrowUp, Ban, RotateCcw, Sliders, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import PageHeader from "@/components/shared/PageHeader";
import moment from "moment";

const TXN_COLORS = {
  received: "bg-emerald-100 text-emerald-700",
  dispensed: "bg-blue-100 text-blue-700",
  destroyed: "bg-red-100 text-red-700",
  returned: "bg-purple-100 text-purple-700",
  adjusted: "bg-amber-100 text-amber-700",
};

export default function ControlledDrugReport() {
  const [logs, setLogs] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState(moment().startOf("month").format("YYYY-MM-DD"));
  const [toDate, setToDate] = useState(moment().format("YYYY-MM-DD"));
  const [productFilter, setProductFilter] = useState("all");

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const [l, p] = await Promise.all([
        base44.entities.ControlledDrugLog.list("-transaction_date", 500),
        base44.entities.Product.filter({ is_controlled: true }),
      ]);
      setLogs(l);
      setProducts(p);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Filter logs by date range and product
  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      const logDate = moment(l.transaction_date);
      if (logDate.isBefore(moment(fromDate).startOf("day"))) return false;
      if (logDate.isAfter(moment(toDate).endOf("day"))) return false;
      if (productFilter !== "all" && l.product_id !== productFilter) return false;
      return true;
    });
  }, [logs, fromDate, toDate, productFilter]);

  // KPI summary
  const summary = useMemo(() => {
    const s = { received: 0, dispensed: 0, destroyed: 0, returned: 0, adjusted: 0, count: filteredLogs.length };
    filteredLogs.forEach((l) => {
      const q = l.quantity || 0;
      if (s[l.transaction_type] !== undefined) s[l.transaction_type] += q;
    });
    return s;
  }, [filteredLogs]);

  // Per-product breakdown
  const productBreakdown = useMemo(() => {
    const map = {};
    filteredLogs.forEach((l) => {
      const key = l.product_id || l.product_name;
      if (!map[key]) {
        map[key] = {
          product_name: l.product_name,
          product_id: l.product_id,
          cd_schedule: l.cd_schedule || "",
          received: 0, dispensed: 0, destroyed: 0, returned: 0, adjusted: 0,
          balance: l.balance_after ?? 0,
          lastTxn: l.transaction_date,
        };
      }
      const t = l.transaction_type;
      if (map[key][t] !== undefined) map[key][t] += l.quantity || 0;
      if (moment(l.transaction_date).isAfter(moment(map[key].lastTxn))) {
        map[key].lastTxn = l.transaction_date;
        map[key].balance = l.balance_after ?? map[key].balance;
      }
    });
    return Object.values(map).sort((a, b) => b.dispensed - a.dispensed);
  }, [filteredLogs]);

  // Chart data: dispensing by product
  const chartData = useMemo(() => {
    return productBreakdown.map((p) => ({
      name: p.product_name?.length > 15 ? p.product_name.substring(0, 15) + "…" : p.product_name,
      Dispensed: p.dispensed,
      Received: p.received,
      Destroyed: p.destroyed,
    }));
  }, [productBreakdown]);

  // Pharmacist activity
  const pharmacistStats = useMemo(() => {
    const map = {};
    filteredLogs.forEach((l) => {
      if (!l.pharmacist_name) return;
      if (!map[l.pharmacist_name]) map[l.pharmacist_name] = { name: l.pharmacist_name, dispensed: 0, count: 0 };
      if (l.transaction_type === "dispensed") {
        map[l.pharmacist_name].dispensed += l.quantity || 0;
        map[l.pharmacist_name].count += 1;
      }
    });
    return Object.values(map).sort((a, b) => b.dispensed - a.dispensed);
  }, [filteredLogs]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1200px] print:max-w-none">
      <PageHeader
        title="Controlled Substance Compliance Report"
        subtitle="Dispensing history and stock movement summary for regulatory audits"
      >
        <Button variant="outline" className="gap-2 print:hidden" onClick={() => window.print()}>
          <Printer className="w-4 h-4" /> Print / Export
        </Button>
      </PageHeader>

      {/* Filters */}
      <div className="rounded-xl border bg-card p-4 flex flex-wrap items-end gap-3 print:hidden">
        <div>
          <label className="text-xs font-medium text-muted-foreground block mb-1">From Date</label>
          <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-44" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground block mb-1">To Date</label>
          <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-44" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground block mb-1">Product</label>
          <Select value={productFilter} onValueChange={setProductFilter}>
            <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Controlled Products</SelectItem>
              {products.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.name} {p.strength}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="ml-auto text-sm text-muted-foreground flex items-center gap-1.5">
          <Sliders className="w-4 h-4" />
          {filteredLogs.length} transactions in range
        </div>
      </div>

      {/* Print header (only visible on print) */}
      <div className="hidden print:block">
        <h1 className="text-2xl font-bold">Controlled Substance Compliance Report</h1>
        <p className="text-sm text-gray-600">
          Period: {moment(fromDate).format("DD MMM YYYY")} — {moment(toDate).format("DD MMM YYYY")} ·
          Generated: {moment().format("DD MMM YYYY HH:mm")}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard icon={ArrowDown} label="Received" value={summary.received} color="text-emerald-600" bg="bg-emerald-50" />
        <KpiCard icon={ArrowUp} label="Dispensed" value={summary.dispensed} color="text-blue-600" bg="bg-blue-50" />
        <KpiCard icon={Ban} label="Destroyed" value={summary.destroyed} color="text-red-600" bg="bg-red-50" />
        <KpiCard icon={RotateCcw} label="Returned" value={summary.returned} color="text-purple-600" bg="bg-purple-50" />
        <KpiCard icon={Sliders} label="Adjusted" value={summary.adjusted} color="text-amber-600" bg="bg-amber-50" />
        <KpiCard icon={ShieldCheck} label="Transactions" value={summary.count} color="text-foreground" bg="bg-muted" />
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <div className="rounded-xl border bg-card p-5 print:hidden">
          <h3 className="text-sm font-bold mb-4">Stock Movement by Product</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Received" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Dispensed" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Destroyed" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Per-product breakdown table */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="text-sm font-bold">Per-Product Summary</h3>
          <p className="text-xs text-muted-foreground">Stock movement breakdown for each controlled substance</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="p-3 font-medium">Product</th>
                <th className="p-3 font-medium">Schedule</th>
                <th className="p-3 font-medium text-right">Received</th>
                <th className="p-3 font-medium text-right">Dispensed</th>
                <th className="p-3 font-medium text-right">Destroyed</th>
                <th className="p-3 font-medium text-right">Returned</th>
                <th className="p-3 font-medium text-right">Adjusted</th>
                <th className="p-3 font-medium text-right">Current Balance</th>
                <th className="p-3 font-medium">Last Transaction</th>
              </tr>
            </thead>
            <tbody>
              {productBreakdown.length === 0 ? (
                <tr><td colSpan={9} className="p-8 text-center text-muted-foreground">No transactions in selected period</td></tr>
              ) : (
                productBreakdown.map((p, i) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="p-3 font-medium">{p.product_name}</td>
                    <td className="p-3">{p.cd_schedule ? <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-foreground text-card">{p.cd_schedule.toUpperCase()}</span> : "—"}</td>
                    <td className="p-3 text-right text-emerald-600 font-semibold">{p.received || "—"}</td>
                    <td className="p-3 text-right text-blue-600 font-semibold">{p.dispensed || "—"}</td>
                    <td className="p-3 text-right text-red-600 font-semibold">{p.destroyed || "—"}</td>
                    <td className="p-3 text-right text-purple-600 font-semibold">{p.returned || "—"}</td>
                    <td className="p-3 text-right text-amber-600 font-semibold">{p.adjusted || "—"}</td>
                    <td className="p-3 text-right font-mono font-bold">{p.balance}</td>
                    <td className="p-3 text-muted-foreground whitespace-nowrap">{p.lastTxn ? moment(p.lastTxn).format("DD MMM YYYY HH:mm") : "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pharmacist activity */}
      {pharmacistStats.length > 0 && (
        <div className="rounded-xl border bg-card overflow-hidden">
          <div className="p-4 border-b">
            <h3 className="text-sm font-bold">Pharmacist Dispensing Activity</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="p-3 font-medium">Pharmacist</th>
                  <th className="p-3 font-medium text-right">Dispensing Events</th>
                  <th className="p-3 font-medium text-right">Total Units Dispensed</th>
                </tr>
              </thead>
              <tbody>
                {pharmacistStats.map((p, i) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="p-3 font-medium">{p.name}</td>
                    <td className="p-3 text-right">{p.count}</td>
                    <td className="p-3 text-right font-semibold text-blue-600">{p.dispensed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full transaction log */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="text-sm font-bold">Transaction Log ({filteredLogs.length})</h3>
          <p className="text-xs text-muted-foreground">Detailed audit trail for the selected period</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="p-3 font-medium">Date/Time</th>
                <th className="p-3 font-medium">Product</th>
                <th className="p-3 font-medium">Schedule</th>
                <th className="p-3 font-medium">Batch</th>
                <th className="p-3 font-medium">Type</th>
                <th className="p-3 font-medium text-right">Qty</th>
                <th className="p-3 font-medium text-right">Balance</th>
                <th className="p-3 font-medium">Patient</th>
                <th className="p-3 font-medium">Prescriber</th>
                <th className="p-3 font-medium">Pharmacist</th>
                <th className="p-3 font-medium">Reference</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr><td colSpan={11} className="p-8 text-center text-muted-foreground">No transactions in selected period</td></tr>
              ) : (
                filteredLogs.map((l) => (
                  <tr key={l.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="p-3 whitespace-nowrap">{moment(l.transaction_date).format("DD MMM YYYY HH:mm")}</td>
                    <td className="p-3 font-medium">{l.product_name}</td>
                    <td className="p-3">{l.cd_schedule ? <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-foreground text-card">{l.cd_schedule.toUpperCase()}</span> : "—"}</td>
                    <td className="p-3 text-muted-foreground">{l.batch_no || "—"}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TXN_COLORS[l.transaction_type] || "bg-gray-100 text-gray-700"}`}>
                        {l.transaction_type}
                      </span>
                    </td>
                    <td className="p-3 text-right font-semibold">{l.quantity}</td>
                    <td className="p-3 text-right font-mono">{l.balance_after ?? "—"}</td>
                    <td className="p-3 text-muted-foreground">{l.patient_name || "—"}</td>
                    <td className="p-3 text-muted-foreground">{l.prescriber_name || "—"}</td>
                    <td className="p-3 text-muted-foreground">{l.pharmacist_name || "—"}</td>
                    <td className="p-3 text-muted-foreground">{l.reference || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, color, bg }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-3`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <p className="text-2xl font-extrabold">{value}</p>
      <p className="text-xs text-muted-foreground font-medium mt-0.5">{label}</p>
    </div>
  );
}
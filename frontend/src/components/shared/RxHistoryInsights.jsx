import React, { useState, useMemo, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from "recharts";
import { Loader2, Sparkles, TrendingUp, Clock, RefreshCw, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import ReactMarkdown from "react-markdown";
import moment from "moment";

const COLORS = ["hsl(211 100% 50%)", "hsl(200 80% 40%)", "hsl(43 74% 49%)", "hsl(280 55% 55%)", "hsl(0 72% 51%)"];

export default function RxHistoryInsights({ prescriptions = [], sales = [] }) {
  const [aiReport, setAiReport] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);

  const stats = useMemo(() => {
    const total = prescriptions.length;
    const verified = prescriptions.filter(p => p.status === "verified" || p.status === "fulfilled").length;
    const pending = prescriptions.filter(p => p.status === "pending").length;
    const rejected = prescriptions.filter(p => p.status === "rejected").length;

    // Prescriptions per week (last 12 weeks)
    const weeklyData = [];
    for (let i = 11; i >= 0; i--) {
      const start = moment().subtract(i, "weeks").startOf("week");
      const end = start.clone().endOf("week");
      const count = prescriptions.filter(p => moment(p.created_date).isBetween(start, end, null, "[]")).length;
      weeklyData.push({ week: start.format("MMM DD"), count });
    }

    // Top prescribed doctors
    const doctorMap = {};
    prescriptions.forEach(p => {
      const doc = p.prescribed_by || "Unknown";
      doctorMap[doc] = (doctorMap[doc] || 0) + 1;
    });
    const topDoctors = Object.entries(doctorMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5);

    // Status breakdown
    const statusData = [
      { name: "Pending", value: pending, color: COLORS[2] },
      { name: "Verified", value: verified, color: COLORS[0] },
      { name: "Rejected", value: rejected, color: COLORS[4] },
    ].filter(s => s.value > 0);

    // Refill rate — prescriptions linked to customers with > 1 prescription
    const byCustomer = {};
    prescriptions.forEach(p => {
      if (p.customer_id) {
        byCustomer[p.customer_id] = (byCustomer[p.customer_id] || 0) + 1;
      }
    });
    const refillCustomers = Object.values(byCustomer).filter(c => c > 1).length;
    const refillRate = total > 0 ? Math.round((refillCustomers / Object.keys(byCustomer).length) * 100) : 0;

    // Average processing time (pending → verified) — approximate from created dates
    const processed = prescriptions.filter(p => p.status === "verified" || p.status === "fulfilled");
    const processingTimes = processed.map(p => {
      if (!p.updated_date || !p.created_date) return null;
      const hours = moment(p.updated_date).diff(moment(p.created_date), "hours");
      return hours >= 0 ? hours : null;
    }).filter(h => h !== null);
    const avgProcessing = processingTimes.length > 0 ? Math.round(processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length) : 0;

    return { total, verified, pending, rejected, weeklyData, topDoctors, statusData, refillRate, refillCustomers, avgProcessing };
  }, [prescriptions, sales]);

  const generateAIReport = async () => {
    setLoadingAI(true);
    try {
      const summary = {
        totalPrescriptions: stats.total,
        verified: stats.verified,
        pending: stats.pending,
        rejected: stats.rejected,
        refillRate: `${stats.refillRate}%`,
        avgProcessingHours: stats.avgProcessing,
        topDoctors: stats.topDoctors,
        weeklyTrend: stats.weeklyData,
      };

      const prompt = `You are a pharmacy analytics AI. Analyze the following prescription data and provide insights.

PRESCRIPTION DATA:
${JSON.stringify(summary, null, 2)}

Provide your analysis in markdown:

## 📈 Prescription Trends
Analysis of weekly trends — are prescriptions increasing or decreasing? Any patterns?

## 🔁 Refill & Compliance Analysis
What does the refill rate tell us about patient compliance? Recommendations for improving adherence.

## 👨‍⚕️ Doctor Patterns
Insights about the top prescribing doctors.

## ⚡ Operational Efficiency
Is the processing time adequate? Bottlenecks to address.

## 💡 Strategic Recommendations
3-4 actionable recommendations for improving prescription management and patient care.

Keep it concise and data-driven.`;

      const response = await base44.integrations.Core.InvokeLLM({ prompt });
      setAiReport(typeof response === "string" ? response : response?.output || JSON.stringify(response));
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAI(false);
    }
  };

  if (stats.total === 0) {
    return (
      <div className="text-center py-12 text-sm text-muted-foreground">
        <FileText className="w-10 h-10 mx-auto mb-2 opacity-30" />
        No prescription history available yet.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Total Rx</p><p className="text-2xl font-bold">{stats.total}</p></div>
        <div className="rounded-lg border p-3 bg-amber-50"><p className="text-xs text-amber-600">Pending</p><p className="text-2xl font-bold text-amber-700">{stats.pending}</p></div>
        <div className="rounded-lg border p-3 bg-emerald-50"><p className="text-xs text-emerald-600">Verified</p><p className="text-2xl font-bold text-emerald-700">{stats.verified}</p></div>
        <div className="rounded-lg border p-3 bg-primary/5"><p className="text-xs text-primary">Refill Rate</p><p className="text-2xl font-bold text-primary">{stats.refillRate}%</p></div>
      </div>

      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={generateAIReport} disabled={loadingAI} className="gap-1.5">
          {loadingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {loadingAI ? "Analyzing..." : aiReport ? "Re-generate" : "Generate AI Insights"}
        </Button>
      </div>

      {aiReport && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 max-h-[500px] overflow-y-auto">
          <div className="prose prose-sm max-w-none [&_h2]:text-xs [&_h2]:font-semibold [&_h2]:mt-3 [&_h2]:mb-1.5 [&_li]:text-xs [&_p]:text-xs">
            <ReactMarkdown>{aiReport}</ReactMarkdown>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weekly trend */}
        <div className="rounded-xl border p-4">
          <div className="flex items-center gap-2 mb-3"><TrendingUp className="w-4 h-4 text-primary" /><span className="text-sm font-semibold">Prescriptions per Week</span></div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats.weeklyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="week" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="count" fill="hsl(211 100% 50%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Status breakdown */}
        {stats.statusData.length > 0 && (
          <div className="rounded-xl border p-4">
            <div className="flex items-center gap-2 mb-3"><Clock className="w-4 h-4 text-primary" /><span className="text-sm font-semibold">Status Breakdown</span></div>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={stats.statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, value }) => `${name}: ${value}`} labelLine={false} style={{ fontSize: 10 }}>
                  {stats.statusData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Top doctors */}
        {stats.topDoctors.length > 0 && (
          <div className="rounded-xl border p-4 lg:col-span-2">
            <div className="flex items-center gap-2 mb-3"><FileText className="w-4 h-4 text-primary" /><span className="text-sm font-semibold">Top Prescribing Doctors</span></div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={stats.topDoctors} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" width={120} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="count" fill="hsl(200 80% 40%)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {stats.avgProcessing > 0 && (
        <div className="rounded-lg border bg-muted/30 p-3 flex items-center gap-3 text-sm">
          <Clock className="w-4 h-4 text-primary" />
          <span>Average prescription processing time: <strong>{stats.avgProcessing} hours</strong></span>
        </div>
      )}
    </div>
  );
}
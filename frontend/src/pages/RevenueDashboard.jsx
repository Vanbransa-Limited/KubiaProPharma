import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { DollarSign, Users, CreditCard, Loader2, RefreshCw, Sparkles, Building2, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

const CHART_TOOLTIP = { borderRadius: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", fontSize: 12, fontWeight: 700 };
const CARD = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

const TIER_CONFIG = {
  starter: { name: "Starter", color: "#F0A93A", icon: Users, max_users: 3 },
  growth: { name: "Growth", color: "#F4711E", icon: Sparkles, max_users: 10 },
  business: { name: "Business", color: "#9A5B2E", icon: Building2, max_users: 20 },
};

const STATUS_COLORS = {
  active: "#3F8F62",
  trialing: "#F4711E",
  past_due: "#F0A93A",
  canceled: "#E8574A",
  inactive: "#A8A29E",
};

function formatKES(amount) {
  return "KSh " + (amount || 0).toLocaleString();
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function RevenueDashboard() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const subs = await base44.entities.Subscription.list("-created_date", 500);
      setSubscriptions(subs);
    } catch (e) {
      // error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const stats = useMemo(() => {
    const active = subscriptions.filter(s => ["active", "trialing"].includes(s.status));
    const totalRevenue = active.reduce((sum, s) => sum + (s.amount || 0), 0);
    const totalSignups = subscriptions.length;

    const byTier = {};
    Object.keys(TIER_CONFIG).forEach(tier => {
      const tierSubs = subscriptions.filter(s => s.plan_id === tier);
      const tierActive = tierSubs.filter(s => ["active", "trialing"].includes(s.status));
      byTier[tier] = {
        total: tierSubs.length,
        active: tierActive.length,
        revenue: tierActive.reduce((sum, s) => sum + (s.amount || 0), 0),
      };
    });

    const byStatus = {};
    ["active", "trialing", "past_due", "canceled", "inactive"].forEach(status => {
      byStatus[status] = subscriptions.filter(s => s.status === status).length;
    });

    const totalActiveSeats = active.reduce((sum, s) => sum + (s.max_users || 0), 0);

    return { activeCount: active.length, totalRevenue, totalSignups, byTier, byStatus, totalActiveSeats };
  }, [subscriptions]);

  const tierChartData = useMemo(() => {
    return Object.entries(TIER_CONFIG).map(([key, config]) => ({
      name: config.name,
      signups: stats.byTier[key]?.total || 0,
      active: stats.byTier[key]?.active || 0,
      revenue: stats.byTier[key]?.revenue || 0,
      color: config.color,
    }));
  }, [stats]);

  const statusChartData = useMemo(() => {
    const labels = { active: "Active", trialing: "Trialing", past_due: "Past Due", canceled: "Canceled", inactive: "Inactive" };
    return Object.entries(stats.byStatus)
      .filter(([, count]) => count > 0)
      .map(([status, count]) => ({ name: labels[status], value: count, color: STATUS_COLORS[status] }));
  }, [stats]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto">
      <PageHeader title="Revenue Dashboard" subtitle="Track subscription revenue, sign-ups, and active users across all tiers.">
        <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </PageHeader>

      <StatStrip items={[
        { label: "Total revenue", value: formatKES(stats.totalRevenue), icon: DollarSign, chip: "bg-success/10 text-success" },
        { label: "Active subscriptions", value: stats.activeCount, icon: CreditCard, chip: "bg-primary/10 text-primary" },
        { label: "Total sign-ups", value: stats.totalSignups, icon: Users, chip: "bg-warning/10 text-warning" },
        { label: "Licensed seats", value: stats.totalActiveSeats, icon: Users, chip: "bg-primary/10 text-primary" },
      ]} />

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={`${CARD} p-6`}>
          <h3 className="font-semibold mb-4">Sign-ups & Active Subscriptions by Tier</h3>
          <div className="text-muted-foreground">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={tierChartData} barCategoryGap="28%">
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "currentColor" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip cursor={false} contentStyle={CHART_TOOLTIP} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="signups" name="Total Sign-ups" fill="hsl(var(--secondary))" radius={[12, 12, 12, 12]} maxBarSize={30} />
                <Bar dataKey="active" name="Active" radius={[12, 12, 12, 12]} maxBarSize={30}>
                  {tierChartData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${CARD} p-6`}>
          <h3 className="font-semibold mb-4">Subscription Status Distribution</h3>
          {statusChartData.length > 0 ? (
            <div className="relative text-muted-foreground">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={statusChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={88} innerRadius={58} paddingAngle={3} strokeWidth={0}>
                    {statusChartData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={CHART_TOOLTIP} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center pointer-events-none" style={{ bottom: 40 }}>
                <div className="text-center">
                  <div className="text-xl font-extrabold tabular-nums leading-none text-foreground">{stats.totalSignups}</div>
                  <div className="text-[10.5px] text-muted-foreground font-medium mt-0.5">total</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-[280px] flex items-center justify-center text-muted-foreground text-sm">No subscriptions yet</div>
          )}
        </div>
      </div>

      {/* Tier Breakdown */}
      <div className={`${CARD} p-6`}>
        <h3 className="font-semibold mb-4">Revenue by Tier</h3>
        <div className="space-y-3">
          {tierChartData.map((tier) => (
            <div key={tier.name} className="flex items-center justify-between py-3 border-b last:border-0">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full" style={{ background: tier.color }} />
                <span className="font-medium">{tier.name}</span>
                <Badge variant="secondary" className="text-xs">{tier.active} active</Badge>
                <span className="text-xs text-muted-foreground">/ {tier.signups} total</span>
              </div>
              <span className="font-bold tabular-nums">{formatKES(tier.revenue)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Subscriptions */}
      <div className={`${CARD} p-6`}>
        <h3 className="font-semibold mb-4">Recent Subscriptions</h3>
        {subscriptions.length > 0 ? (
          <div className="space-y-2">
            {subscriptions.slice(0, 8).map((sub) => {
              const config = TIER_CONFIG[sub.plan_id] || { name: sub.plan_name, color: "#A8A29E" };
              const statusColor = STATUS_COLORS[sub.status] || "#A8A29E";
              return (
                <div key={sub.id} className="flex items-center justify-between py-2.5 border-b last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: config.color }} />
                    <span className="font-medium text-sm">{config.name}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full text-white capitalize" style={{ background: statusColor }}>
                      {sub.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-medium tabular-nums">{formatKES(sub.amount)}</span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="w-3 h-3" />{formatDate(sub.created_date)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-4 text-center">No subscriptions yet</p>
        )}
      </div>
    </div>
  );
}
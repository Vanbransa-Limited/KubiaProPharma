import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { DollarSign, Users, TrendingUp, CreditCard, Loader2, RefreshCw, Sparkles, Building2, ArrowUpRight, Calendar } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

const TIER_CONFIG = {
  starter: { name: "Starter", color: "#3b82f6", icon: Users, max_users: 3 },
  growth: { name: "Growth", color: "#ea580c", icon: Sparkles, max_users: 10 },
  business: { name: "Business", color: "#8b5cf6", icon: Building2, max_users: 20 },
};

const STATUS_COLORS = {
  active: "#10b981",
  trialing: "#3b82f6",
  past_due: "#f59e0b",
  canceled: "#ef4444",
  inactive: "#94a3b8",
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
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold font-heading flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-primary" />
            Revenue Dashboard
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Track subscription revenue, sign-ups, and active users across all tiers.</p>
        </div>
        <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Total Revenue</span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center">
              <DollarSign className="w-4.5 h-4.5 text-emerald-600" />
            </div>
          </div>
          <p className="text-2xl font-bold">{formatKES(stats.totalRevenue)}</p>
          <p className="text-xs text-muted-foreground mt-1">per billing cycle</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Active Subscriptions</span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
              <CreditCard className="w-4.5 h-4.5 text-blue-600" />
            </div>
          </div>
          <p className="text-2xl font-bold">{stats.activeCount}</p>
          <p className="text-xs text-muted-foreground mt-1">currently paying</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Total Sign-ups</span>
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="w-4.5 h-4.5 text-primary" />
            </div>
          </div>
          <p className="text-2xl font-bold">{stats.totalSignups}</p>
          <p className="text-xs text-muted-foreground mt-1">all-time registered</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Licensed Seats</span>
            <div className="w-9 h-9 rounded-lg bg-violet-50 flex items-center justify-center">
              <Users className="w-4.5 h-4.5 text-violet-600" />
            </div>
          </div>
          <p className="text-2xl font-bold">{stats.totalActiveSeats}</p>
          <p className="text-xs text-muted-foreground mt-1">across active plans</p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6 mb-8">
        <Card className="p-6">
          <h3 className="font-semibold mb-4">Sign-ups & Active Subscriptions by Tier</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={tierChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 13 }} />
              <YAxis tick={{ fontSize: 13 }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="signups" name="Total Sign-ups" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="active" name="Active" radius={[4, 4, 0, 0]}>
                {tierChartData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold mb-4">Subscription Status Distribution</h3>
          {statusChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={statusChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={95} innerRadius={50} label={({ name, value }) => `${name}: ${value}`}>
                  {statusChartData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[280px] flex items-center justify-center text-muted-foreground text-sm">No subscriptions yet</div>
          )}
        </Card>
      </div>

      {/* Tier Breakdown */}
      <Card className="p-6 mb-8">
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
              <span className="font-bold">{formatKES(tier.revenue)}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Recent Subscriptions */}
      <Card className="p-6">
        <h3 className="font-semibold mb-4">Recent Subscriptions</h3>
        {subscriptions.length > 0 ? (
          <div className="space-y-2">
            {subscriptions.slice(0, 8).map((sub) => {
              const config = TIER_CONFIG[sub.plan_id] || { name: sub.plan_name, color: "#94a3b8" };
              const statusColor = STATUS_COLORS[sub.status] || "#94a3b8";
              return (
                <div key={sub.id} className="flex items-center justify-between py-2.5 border-b last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: config.color }} />
                    <span className="font-medium text-sm">{config.name}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full text-white" style={{ background: statusColor }}>
                      {sub.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-medium">{formatKES(sub.amount)}</span>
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
      </Card>
    </div>
  );
}
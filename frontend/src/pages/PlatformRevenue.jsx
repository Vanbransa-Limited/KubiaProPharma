import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { CreditCard, Loader2, TrendingUp, Users } from "lucide-react";
import { Card } from "@/components/ui/card";

function formatKES(amount) {
  return `KSh ${(amount || 0).toLocaleString()}`;
}

export default function PlatformRevenue() {
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await base44.functions.invoke("listPlatformOrganizations");
        setOrganizations(res.organizations || []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const stats = useMemo(() => {
    const active = organizations.filter((org) => ["active", "trialing", "past_due"].includes(org.subscriptionStatus));
    const paid = organizations.filter((org) => org.subscriptionStatus === "active");
    const trialing = organizations.filter((org) => org.subscriptionStatus === "trialing");
    const revenue = paid.reduce((sum, org) => sum + (org.amount || 0), 0);
    return { active: active.length, paid: paid.length, trialing: trialing.length, revenue };
  }, [organizations]);

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><TrendingUp className="w-6 h-6 text-primary" /> Platform Revenue</h1>
        <p className="text-sm text-muted-foreground mt-1">Subscription and plan performance across tenant organizations.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="p-5"><div className="text-sm text-muted-foreground mb-2">Monthly Revenue</div><div className="text-2xl font-bold">{formatKES(stats.revenue)}</div></Card>
        <Card className="p-5"><div className="text-sm text-muted-foreground mb-2">Active Paid Orgs</div><div className="text-2xl font-bold">{stats.paid}</div></Card>
        <Card className="p-5"><div className="text-sm text-muted-foreground mb-2">Trialing Orgs</div><div className="text-2xl font-bold">{stats.trialing}</div></Card>
        <Card className="p-5"><div className="text-sm text-muted-foreground mb-2">Tracked Organizations</div><div className="text-2xl font-bold">{stats.active}</div></Card>
      </div>

      <Card className="p-6">
        <h2 className="font-semibold mb-4">Organizations with Subscription State</h2>
        <div className="space-y-3">
          {organizations.map((org) => (
            <div key={org.orgId} className="flex flex-wrap items-center justify-between gap-3 border rounded-lg p-4">
              <div>
                <div className="font-medium">{org.name}</div>
                <div className="text-sm text-muted-foreground">{org.planName || "No plan"} · {org.subscriptionStatus || "unknown"}</div>
              </div>
              <div className="flex items-center gap-5 text-sm text-muted-foreground">
                <div className="flex items-center gap-1"><CreditCard className="w-4 h-4" /> {formatKES(org.amount || 0)}</div>
                <div className="flex items-center gap-1"><Users className="w-4 h-4" /> {org.memberCount || 0} users</div>
              </div>
            </div>
          ))}
          {organizations.length === 0 ? <div className="text-sm text-muted-foreground text-center py-6">No subscriptions tracked yet.</div> : null}
        </div>
      </Card>
    </div>
  );
}

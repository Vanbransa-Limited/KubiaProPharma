import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import {
  AlertTriangle,
  ArrowRight,
  Building,
  CreditCard,
  Loader2,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const chartConfig = {
  organizations: { label: "Organizations", color: "hsl(var(--chart-1))" },
  trialing: { label: "Trialing", color: "hsl(var(--chart-2))" },
};

function formatKES(amount) {
  return `KSh ${(amount || 0).toLocaleString()}`;
}

function statusTone(status) {
  switch (status) {
    case "past_due":
      return "text-amber-600";
    case "trialing":
      return "text-blue-600";
    case "active":
      return "text-emerald-600";
    default:
      return "text-muted-foreground";
  }
}

function statusBadge(status) {
  switch (status) {
    case "past_due":
      return "bg-amber-500/10 text-amber-700 border-amber-200";
    case "trialing":
      return "bg-blue-500/10 text-blue-700 border-blue-200";
    case "active":
      return "bg-emerald-500/10 text-emerald-700 border-emerald-200";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function buildChartData(organizations, range) {
  const months = range === "7d" ? 2 : range === "30d" ? 4 : 6;
  const points = [];
  const now = new Date();

  for (let i = months - 1; i >= 0; i -= 1) {
    const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${month.getFullYear()}-${month.getMonth()}`;
    const label = month.toLocaleDateString("en-GB", { month: "short" });

    const orgsInWindow = organizations.filter((org) => {
      if (!org.createdAt) return false;
      const created = new Date(org.createdAt);
      return `${created.getFullYear()}-${created.getMonth()}` === key;
    });

    points.push({
      month: label,
      organizations: orgsInWindow.length,
      trialing: orgsInWindow.filter((org) => org.subscriptionStatus === "trialing").length,
    });
  }

  return points;
}

function MetricCard({ title, value, description, tone, icon: Icon, delta }) {
  return (
    <Card className="@container/card border-border/70 bg-gradient-to-t from-primary/5 to-card shadow-xs">
      <CardHeader className="relative">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
          {value}
        </CardTitle>
        <div className="absolute right-4 top-4 flex items-center gap-2">
          <Badge variant="outline" className={`gap-1 rounded-lg text-xs ${tone}`}>
            <Icon className="size-3" />
            {delta}
          </Badge>
        </div>
      </CardHeader>
      <CardFooter className="flex-col items-start gap-1 text-sm">
        <div className={`line-clamp-1 flex gap-2 font-medium ${tone}`}>{description}</div>
      </CardFooter>
    </Card>
  );
}

export default function PlatformOverview() {
  const [overview, setOverview] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [range, setRange] = useState("90d");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [overviewRes, orgsRes] = await Promise.all([
          base44.functions.invoke("getPlatformOverview"),
          base44.functions.invoke("listPlatformOrganizations"),
        ]);
        setOverview(overviewRes);
        setOrganizations(orgsRes.organizations || []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const totals = overview?.totals || {};

  const chartData = useMemo(() => buildChartData(organizations, range), [organizations, range]);
  const revenue = useMemo(
    () => organizations.filter((org) => org.subscriptionStatus === "active").reduce((sum, org) => sum + (org.amount || 0), 0),
    [organizations],
  );
  const supportQueue = useMemo(
    () => organizations.filter((org) => org.subscriptionStatus === "past_due" || org.subscriptionStatus === "trialing").slice(0, 8),
    [organizations],
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 px-4 lg:px-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Platform Overview</h1>
          <p className="text-sm text-muted-foreground">
            Cross-tenant visibility for onboarding, billing pressure, support readiness, and internal platform operations.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/platform/organizations">Review Organizations</Link>
          </Button>
          <Button asChild>
            <Link to="/platform/support">Open Support Queue</Link>
          </Button>
        </div>
      </div>

      <div className="@xl/main:grid-cols-2 @5xl/main:grid-cols-4 grid grid-cols-1 gap-4">
        <MetricCard
          title="Tracked Revenue"
          value={formatKES(revenue)}
          description="Paid subscriptions across active organizations"
          tone="text-emerald-600"
          icon={TrendingUp}
          delta={`${totals.activePaid || 0} paid`}
        />
        <MetricCard
          title="Trial Organizations"
          value={`${totals.activeTrials || 0}`}
          description="Self-serve signups still inside the onboarding runway"
          tone="text-blue-600"
          icon={Building}
          delta={`${totals.trialsEndingSoon || 0} ending soon`}
        />
        <MetricCard
          title="Support Pressure"
          value={`${totals.pastDue || 0}`}
          description="Organizations that likely need follow-up from support or finance"
          tone="text-amber-600"
          icon={AlertTriangle}
          delta="past due"
        />
        <MetricCard
          title="Internal Coverage"
          value={`${totals.platformStaff || 0}`}
          description="Platform users available to operate, support, and monitor tenants"
          tone="text-violet-600"
          icon={Users}
          delta={`${totals.tenantAdmins || 0} tenant admins`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Organization Growth</CardTitle>
              <CardDescription>New tenant creation and trial start velocity across the selected window.</CardDescription>
            </div>
            <ToggleGroup type="single" value={range} onValueChange={(value) => value && setRange(value)} className="rounded-lg border p-1">
              <ToggleGroupItem value="180d" aria-label="Last 6 months">Last 6 months</ToggleGroupItem>
              <ToggleGroupItem value="90d" aria-label="Last 90 days">Last 90 days</ToggleGroupItem>
              <ToggleGroupItem value="30d" aria-label="Last 30 days">Last 30 days</ToggleGroupItem>
            </ToggleGroup>
          </CardHeader>
          <CardHeader className="pt-0">
            <ChartContainer config={chartConfig} className="aspect-auto h-[320px] w-full">
              <AreaChart data={chartData} margin={{ left: 12, right: 12 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
                <Area
                  dataKey="trialing"
                  type="natural"
                  fill="var(--color-trialing)"
                  fillOpacity={0.25}
                  stroke="var(--color-trialing)"
                  stackId="a"
                />
                <Area
                  dataKey="organizations"
                  type="natural"
                  fill="var(--color-organizations)"
                  fillOpacity={0.15}
                  stroke="var(--color-organizations)"
                  stackId="b"
                />
              </AreaChart>
            </ChartContainer>
          </CardHeader>
          <CardFooter className="border-t pt-4 text-sm text-muted-foreground">
            This view stays platform-safe: it summarizes tenant lifecycle and onboarding movement without exposing pharmacy transactions or patient records.
          </CardFooter>
        </Card>

        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle>Attention Queue</CardTitle>
            <CardDescription>Organizations most likely to need proactive human follow-up.</CardDescription>
          </CardHeader>
          <div className="space-y-3 px-6 pb-6">
            {supportQueue.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                No immediate platform follow-up items.
              </div>
            ) : supportQueue.map((org) => (
              <div key={org.orgId} className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium">{org.name}</div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      {(org.tenantAdminEmails || []).join(", ") || "No tenant admin email recorded"}
                    </div>
                  </div>
                  <Badge variant="outline" className={statusBadge(org.subscriptionStatus)}>
                    {org.subscriptionStatus || "unknown"}
                  </Badge>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{org.planName || "No plan"} · {org.memberCount || 0} users</span>
                  <span className={`font-medium ${statusTone(org.subscriptionStatus)}`}>
                    {org.trialEnd ? `Ends ${new Date(org.trialEnd).toLocaleDateString("en-GB")}` : "Needs review"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Organization Operations Table</CardTitle>
            <CardDescription>Tenant-safe roster for subscription follow-up, support routing, and platform success checks.</CardDescription>
          </div>
          <Button asChild variant="outline">
            <Link to="/platform/organizations">
              View all <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <div className="px-6 pb-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organization</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Users</TableHead>
                <TableHead>Primary Admin</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {organizations.slice(0, 8).map((org) => (
                <TableRow key={org.orgId}>
                  <TableCell>
                    <div className="font-medium">{org.name}</div>
                    <div className="text-xs text-muted-foreground">{org.slug || org.orgId}</div>
                  </TableCell>
                  <TableCell>{org.onboardingStatus || "unknown"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusBadge(org.subscriptionStatus)}>
                      {org.subscriptionStatus || "unknown"}
                    </Badge>
                  </TableCell>
                  <TableCell>{org.planName || "No plan"}</TableCell>
                  <TableCell>{org.memberCount || 0}</TableCell>
                  <TableCell>{org.tenantAdminEmails?.[0] || "Unassigned"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <CardFooter className="border-t pt-4 text-sm text-muted-foreground">
          Super admins can monitor the tenant lifecycle here, but tenant operational data stays behind explicit support access.
        </CardFooter>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle>Platform Guardrails</CardTitle>
            <CardDescription>What this console is intentionally designed to expose.</CardDescription>
          </CardHeader>
          <div className="space-y-3 px-6 pb-6 text-sm text-muted-foreground">
            <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 text-emerald-600" /> Subscription status, onboarding stage, org admin contacts, and tenant health indicators.</div>
            <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 text-emerald-600" /> Cross-tenant summaries for support, revenue, internal staffing, and platform operations.</div>
            <div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-4 w-4 text-amber-600" /> Not exposed by default: pharmacy sales, prescription content, customer records, and detailed stock movement.</div>
          </div>
        </Card>

        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle>Next Functional Layer</CardTitle>
            <CardDescription>The pieces that make this console truly operational.</CardDescription>
          </CardHeader>
          <div className="space-y-3 px-6 pb-6 text-sm text-muted-foreground">
            <div>1. Audited support-session access into a tenant context.</div>
            <div>2. Internal roles for support, finance, HR, and ops with module-level permissions.</div>
            <div>3. Tenant-side granular RBAC enforced in both UI and backend.</div>
            <div>4. Durable platform reporting models instead of live collection scans.</div>
          </div>
        </Card>
      </div>
    </div>
  );
}

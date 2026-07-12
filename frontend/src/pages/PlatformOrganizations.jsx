import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Building, Loader2, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export default function PlatformOrganizations() {
  const [organizations, setOrganizations] = useState([]);
  const [query, setQuery] = useState("");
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return organizations;
    return organizations.filter((org) =>
      [org.name, org.slug, org.reportEmail, ...(org.tenantAdminEmails || [])]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(q)),
    );
  }, [organizations, query]);

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Building className="w-6 h-6 text-primary" /> Organizations</h1>
        <p className="text-sm text-muted-foreground mt-1">Operational tenant roster for onboarding, subscription follow-up, and support triage.</p>
      </div>

      <Card className="p-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by organization, email, or slug" className="pl-9" />
        </div>
      </Card>

      <div className="grid gap-4">
        {filtered.map((org) => (
          <Card key={org.orgId} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{org.name}</h2>
                  <Badge variant="secondary">{org.subscriptionStatus || "unknown"}</Badge>
                  {org.planName ? <Badge variant="outline">{org.planName}</Badge> : null}
                </div>
                <div className="text-sm text-muted-foreground">
                  {org.slug || "no slug"} · {org.memberCount || 0} user(s) · {org.adminCount || 0} admin(s)
                </div>
                <div className="text-sm text-muted-foreground">
                  {(org.tenantAdminEmails || []).join(", ") || "No tenant admin email recorded"}
                </div>
              </div>
              <div className="text-sm space-y-1 text-muted-foreground min-w-[220px]">
                <div>Status: <span className="text-foreground">{org.status || "active"}</span></div>
                <div>Onboarding: <span className="text-foreground">{org.onboardingStatus || "unknown"}</span></div>
                <div>Report email: <span className="text-foreground">{org.reportEmail || "not set"}</span></div>
                <div>Trial end: <span className="text-foreground">{org.trialEnd ? new Date(org.trialEnd).toLocaleDateString() : "n/a"}</span></div>
              </div>
            </div>
          </Card>
        ))}
        {filtered.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">No organizations match this filter.</Card>
        ) : null}
      </div>
    </div>
  );
}

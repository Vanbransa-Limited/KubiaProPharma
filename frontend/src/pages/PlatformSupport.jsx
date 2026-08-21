import React, { useCallback, useEffect, useMemo, useState } from "react";
import { db } from "@/api/adapter";
import { LifeBuoy, Loader2, AlertTriangle, CheckCircle2, Clock, Search, MessageSquarePlus, Mail } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

function getSupportState(org) {
  if (org.subscriptionStatus === "past_due") return { key: "risk", label: "Billing risk", icon: AlertTriangle, tone: "text-amber-600" };
  if (org.subscriptionStatus === "trialing") return { key: "trial", label: "Trial follow-up", icon: Clock, tone: "text-blue-600" };
  return { key: "stable", label: "Stable", icon: CheckCircle2, tone: "text-emerald-600" };
}

const FILTERS = [
  { value: "all", label: "All" },
  { value: "risk", label: "Billing risk" },
  { value: "trial", label: "Trials" },
  { value: "stable", label: "Stable" },
];

export default function PlatformSupport() {
  const { toast } = useToast();
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [contactOrg, setContactOrg] = useState(null);
  const [note, setNote] = useState("");
  const [logging, setLogging] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await db.functions.invoke("listPlatformOrganizations");
      setOrganizations(res.organizations || []);
    } catch (e) {
      toast({ title: "Failed to load organizations", description: toUserMessage(e), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const triage = useMemo(() => {
    const term = search.trim().toLowerCase();
    return organizations
      .map((org) => ({ ...org, support: getSupportState(org) }))
      .filter((org) => (filter === "all" ? true : org.support.key === filter))
      .filter((org) => {
        if (!term) return true;
        const haystack = [org.name, org.slug, ...(org.tenantAdminEmails || [])].join(" ").toLowerCase();
        return haystack.includes(term);
      });
  }, [organizations, search, filter]);

  const openContact = (org) => {
    setContactOrg(org);
    setNote("");
  };

  const submitContact = async () => {
    if (!note.trim()) {
      toast({ title: "Add a short note first", variant: "destructive" });
      return;
    }
    setLogging(true);
    try {
      await db.functions.invoke("logOrgSupportContact", { orgId: contactOrg.orgId, note: note.trim() });
      toast({ title: "Contact logged", description: contactOrg.name });
      setContactOrg(null);
      await load();
    } catch (err) {
      toast({ title: "Could not log contact", description: toUserMessage(err), variant: "destructive" });
    } finally {
      setLogging(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><LifeBuoy className="w-6 h-6 text-primary" /> Support Console</h1>
        <p className="text-sm text-muted-foreground mt-1">Tenant-safe support triage with organization status, admin contacts, and billing pressure signals.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by name or admin email" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <ToggleGroup type="single" value={filter} onValueChange={(v) => v && setFilter(v)} className="rounded-lg border p-1">
          {FILTERS.map((f) => (
            <ToggleGroupItem key={f.value} value={f.value} aria-label={f.label}>{f.label}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {triage.map((org) => {
          const Icon = org.support.icon;
          const primaryEmail = org.tenantAdminEmails?.[0];
          return (
            <Card key={org.orgId} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2">
                  <div className="font-semibold">{org.name}</div>
                  <div className="text-sm text-muted-foreground">
                    {(org.tenantAdminEmails || []).join(", ") || "No tenant admin email recorded"}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {org.memberCount || 0} user(s) · {org.subscriptionStatus || "unknown"} subscription
                  </div>
                  {org.supportLastContactedAt ? (
                    <div className="text-xs text-muted-foreground border-l-2 pl-2 mt-2">
                      Last contact {new Date(org.supportLastContactedAt).toLocaleDateString("en-GB")}
                      {org.supportLastContactedBy ? ` by ${org.supportLastContactedBy}` : ""}
                      {org.supportLastNote ? `: "${org.supportLastNote}"` : ""}
                    </div>
                  ) : null}
                </div>
                <Badge variant="outline" className={org.support.tone}>
                  <Icon className="w-3 h-3 mr-1" />
                  {org.support.label}
                </Badge>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => openContact(org)}>
                  <MessageSquarePlus className="w-4 h-4 mr-1" /> Log contact
                </Button>
                {primaryEmail ? (
                  <Button asChild variant="ghost" size="sm">
                    <a href={`mailto:${primaryEmail}`}><Mail className="w-4 h-4 mr-1" /> Email admin</a>
                  </Button>
                ) : null}
              </div>
            </Card>
          );
        })}
        {triage.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground lg:col-span-2">No organizations match this view.</Card>
        ) : null}
      </div>

      <Dialog open={!!contactOrg} onOpenChange={(open) => !open && setContactOrg(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log support contact</DialogTitle>
            <DialogDescription>{contactOrg?.name} — record follow-up so the team has shared context.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="contact-note">Note</Label>
            <Textarea
              id="contact-note"
              placeholder="e.g. Called about past-due invoice; will retry payment Friday."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setContactOrg(null)} disabled={logging}>Cancel</Button>
            <Button onClick={submitContact} disabled={logging}>
              {logging ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Save note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

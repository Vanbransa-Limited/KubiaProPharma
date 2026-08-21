import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { db } from "@/api/adapter";
import {
  Sun, Moon, CreditCard, Loader2, CheckCircle2, XCircle, Clock,
  Calendar, Sparkles, Smartphone, Building2, Tag,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import DataTable from "@/components/data/DataTable";
import PageHeader from "@/components/shared/PageHeader";
import Pill from "@/components/shared/Pill";
import { SettingsShell, SettingsSection, SettingsCard, SettingsRow } from "@/components/settings/SettingsShell";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";
import moment from "moment";

const PLAN_META = {
  starter: { name: "Starter", max_users: 3 },
  growth: { name: "Growth", max_users: 10 },
  business: { name: "Business", max_users: 20 },
};

const STATUS_CONFIG = {
  active: { label: "Active", tone: "success", icon: CheckCircle2 },
  trialing: { label: "Trial", tone: "primary", icon: Clock },
  past_due: { label: "Past due", tone: "warning", icon: XCircle },
  canceled: { label: "Canceled", tone: "danger", icon: XCircle },
  inactive: { label: "Inactive", tone: "muted", icon: XCircle },
};

const GROUPS = [
  {
    label: "General settings",
    items: [
      { id: "general", label: "General details" },
      { id: "plan", label: "Plan & billing" },
      { id: "payments", label: "Payments" },
      { id: "audit", label: "Audit log" },
    ],
  },
  {
    label: "Personal settings",
    items: [{ id: "appearance", label: "Appearance" }],
  },
];

const fmtDate = (d) => (d ? moment(d).format("D MMMM YYYY") : "—");

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const section = params.get("s") || "general";

  const [user, setUser] = useState(null);
  const [org, setOrg] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [payments, setPayments] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payLoading, setPayLoading] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const { toast } = useToast();
  const isDark = resolvedTheme === "dark";

  const load = useCallback(async () => {
    try {
      const [u, subs, logs] = await Promise.all([
        db.auth.me(),
        db.entities.Subscription.list("-created_date", 20),
        db.entities.AuditLog.list("-created_date", 50),
      ]);
      setUser(u);
      setAuditLogs(logs);
      setPayments(subs.filter((s) => s.paystack_reference));
      setSubscription(
        subs.find((s) => ["active", "trialing", "past_due"].includes(s.status)) || subs[0] || null,
      );
      if (u?.orgId) setOrg(await db.entities.Organization.get(u.orgId).catch(() => null));
    } catch (e) {
      toast({ title: "Couldn't load settings", description: toUserMessage(e, ""), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  /*
   * Paystack sends the payer back with ?ref=… after checkout. Verifying here means the
   * subscription reflects the payment immediately instead of waiting on the webhook,
   * which matters most when the webhook is the one thing that might not arrive.
   */
  useEffect(() => {
    const ref = params.get("ref") || params.get("reference");
    if (!ref) return;
    (async () => {
      try {
        const res = await db.functions.invoke("verifyPayment", { reference: ref });
        if (res?.applied) {
          toast({ title: "Payment confirmed", description: "Your subscription is active.", variant: "success" });
          load();
        }
      } catch (e) {
        toast({ title: "Couldn't confirm that payment", description: toUserMessage(e, ""), variant: "destructive" });
      } finally {
        const next = new URLSearchParams(params);
        next.delete("ref");
        next.delete("reference");
        setParams(next, { replace: true });
      }
    })();
     
  }, []);

  const payNow = async () => {
    if (!subscription?.plan_id) {
      toast({ title: "Choose a plan first", variant: "destructive" });
      return;
    }
    setPayLoading(true);
    try {
      const res = await db.functions.invoke("initializeSubscriptionPayment", {
        plan_id: subscription.plan_id,
        billing_cycle: subscription.billing_cycle || "monthly",
      });
      if (res?.authorization_url) window.location.href = res.authorization_url;
      else toast({ title: "Couldn't start the payment", variant: "destructive" });
    } catch (e) {
      toast({ title: "Couldn't start the payment", description: toUserMessage(e, ""), variant: "destructive" });
    } finally {
      setPayLoading(false);
    }
  };

  if (loading) {
    return <div className="flex h-[60vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  const status = STATUS_CONFIG[subscription?.status] || STATUS_CONFIG.inactive;
  const planMeta = PLAN_META[subscription?.plan_id];
  const StatusIcon = status.icon;

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <PageHeader title="Settings" subtitle="Your account, your plan, and how Kubia looks." />

      <SettingsShell groups={GROUPS} active={section} onSelect={(id) => setParams({ s: id })}>
        {section === "general" && (
          <SettingsSection title="General details" description="Your profile and pharmacy.">
            <SettingsCard title="Personal information">
              <div className="flex items-center gap-4">
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/10">
                  <span className="text-2xl font-bold text-primary">{user?.full_name?.[0]?.toUpperCase() || "U"}</span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold">{user?.full_name || "User"}</p>
                  <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
                  <Pill tone="primary">{user?.role || "user"}</Pill>
                </div>
              </div>
            </SettingsCard>

            <SettingsCard title="Pharmacy">
              <div className="divide-y">
                <SettingsRow label="Name" hint="Shown on receipts and shared documents">
                  <span className="text-[13.5px] font-medium">{org?.name || "—"}</span>
                </SettingsRow>
                <SettingsRow label="Report email" hint="Where the daily report is sent">
                  <span className="text-[13.5px]">{org?.reportEmail || "—"}</span>
                </SettingsRow>
                {org?.referral_code && (
                  <SettingsRow label="Referred by" hint="The marketer who signed this pharmacy up">
                    <span className="inline-flex items-center gap-1.5 text-[13.5px]">
                      <Tag className="h-3.5 w-3.5 text-primary" />
                      {org.referred_by || org.referral_code}
                      <span className="font-mono text-[12px] text-muted-foreground">{org.referral_code}</span>
                    </span>
                  </SettingsRow>
                )}
              </div>
            </SettingsCard>
          </SettingsSection>
        )}

        {section === "plan" && (
          <SettingsSection
            title="Plan & billing"
            description="What you're on, and when it renews."
            actions={
              <Button variant="outline" asChild>
                <a href="/pricing">Change plan</a>
              </Button>
            }
          >
            <SettingsCard>
              {subscription ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="mb-1 flex items-center gap-2">
                        <h3 className="text-xl font-bold">{subscription.plan_name || planMeta?.name || "Plan"}</h3>
                        <Pill tone={status.tone}><StatusIcon className="mr-1 inline h-3 w-3" />{status.label}</Pill>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Up to {subscription.max_users || planMeta?.max_users || "—"} users
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold tabular-nums">KSh {(subscription.amount || 0).toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">per {subscription.billing_cycle || "month"}</p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t pt-5 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Current period</p>
                      <p className="font-medium">
                        {fmtDate(subscription.current_period_start)} — {fmtDate(subscription.current_period_end)}
                      </p>
                    </div>
                  </div>

                  {subscription.cancel_at_period_end && (
                    <p className="mt-3 flex items-center gap-2 text-sm font-medium text-warning">
                      <XCircle className="h-4 w-4" /> Cancels at period end
                    </p>
                  )}
                </>
              ) : (
                <div className="py-6 text-center">
                  <Sparkles className="mx-auto mb-3 h-10 w-10 text-muted-foreground opacity-30" />
                  <p className="font-medium">No active subscription</p>
                  <p className="mb-4 text-sm text-muted-foreground">Pick a plan to keep using Kubia after your trial.</p>
                  <Button asChild><a href="/pricing">See plans</a></Button>
                </div>
              )}
            </SettingsCard>
          </SettingsSection>
        )}

        {section === "payments" && (
          <SettingsSection title="Payments" description="Pay your subscription and review past payments.">
            <SettingsCard title="Make a payment">
              <p className="mb-4 text-sm text-muted-foreground">
                Paystack takes M-Pesa, card and bank. You'll be brought back here once it goes through.
              </p>
              <div className="mb-4 grid gap-2 sm:grid-cols-3">
                {[
                  { icon: Smartphone, label: "M-Pesa", hint: "STK push" },
                  { icon: CreditCard, label: "Card", hint: "Visa / Mastercard" },
                  { icon: Building2, label: "Bank", hint: "Transfer" },
                ].map(({ icon: Icon, label, hint }) => (
                  <div key={label} className="flex items-center gap-2.5 rounded-xl border p-3">
                    <Icon className="h-4 w-4 text-primary" />
                    <div>
                      <p className="text-[13px] font-semibold">{label}</p>
                      <p className="text-[11.5px] text-muted-foreground">{hint}</p>
                    </div>
                  </div>
                ))}
              </div>
              <Button onClick={payNow} disabled={payLoading || !subscription?.plan_id}>
                {payLoading
                  ? <><Loader2 className="h-4 w-4 animate-spin" /> Starting…</>
                  : <><CreditCard className="h-4 w-4" /> Pay {subscription?.amount ? `KSh ${subscription.amount.toLocaleString()}` : "now"}</>}
              </Button>
              {!subscription?.plan_id && (
                <p className="mt-2 text-[12.5px] text-muted-foreground">Choose a plan before paying.</p>
              )}
            </SettingsCard>

            <SettingsCard title="Payment history" bodyClassName="p-0">
              <DataTable
                className="rounded-none border-0"
                rows={payments}
                columns={[
                  { key: "plan", header: "Plan", grow: true, className: "font-medium", render: (p) => p.plan_name || PLAN_META[p.plan_id]?.name || "—" },
                  { key: "amount", header: "Amount", headClassName: "text-right", className: "text-right font-semibold tabular-nums", render: (p) => `KSh ${(p.amount || 0).toLocaleString()}` },
                  { key: "date", header: "Date", className: "text-muted-foreground", render: (p) => fmtDate(p.current_period_start || p.created_date) },
                  { key: "status", header: "Status", render: (p) => <Pill tone={(STATUS_CONFIG[p.status] || STATUS_CONFIG.inactive).tone}>{(STATUS_CONFIG[p.status] || STATUS_CONFIG.inactive).label}</Pill> },
                  { key: "ref", header: "Reference", className: "font-mono text-xs text-muted-foreground", render: (p) => p.paystack_reference || "—" },
                ]}
                renderCard={(p) => (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{p.plan_name || PLAN_META[p.plan_id]?.name || "—"}</p>
                      <p className="text-[11.5px] text-muted-foreground">{fmtDate(p.current_period_start || p.created_date)}</p>
                    </div>
                    <p className="shrink-0 font-bold tabular-nums">KSh {(p.amount || 0).toLocaleString()}</p>
                  </div>
                )}
                empty={<div className="p-8 text-center text-muted-foreground">No payments yet</div>}
              />
            </SettingsCard>
          </SettingsSection>
        )}

        {section === "audit" && (
          <SettingsSection title="Audit log" description="Recent changes made in this pharmacy.">
            <SettingsCard bodyClassName="p-0">
              <DataTable
                className="rounded-none border-0"
                rows={auditLogs}
                columns={[
                  {
                    key: "action",
                    header: "Action",
                    render: (log) => (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        log.action?.includes("create") ? "bg-emerald-50 text-emerald-700"
                          : log.action?.includes("delete") ? "bg-red-50 text-red-700"
                          : "bg-blue-50 text-blue-700"}`}>{log.action}</span>
                    ),
                  },
                  { key: "entity", header: "Entity", render: (log) => log.entity_type },
                  { key: "user", header: "User", render: (log) => log.user_name },
                  { key: "details", header: "Details", grow: true, wrap: true, className: "text-muted-foreground", render: (log) => log.details || "—" },
                  { key: "time", header: "Time", className: "text-xs text-muted-foreground", render: (log) => moment(log.created_date).format("DD MMM, h:mm A") },
                ]}
                renderCard={(log) => (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-medium">{log.action}</span>
                      <span className="text-[11px] text-muted-foreground">{moment(log.created_date).format("DD MMM, h:mm A")}</span>
                    </div>
                    <p className="text-[12.5px]">{log.entity_type} · {log.user_name}</p>
                    {log.details && <p className="text-[11.5px] text-muted-foreground">{log.details}</p>}
                  </div>
                )}
                empty={<div className="p-8 text-center text-muted-foreground">No audit logs yet</div>}
              />
            </SettingsCard>
          </SettingsSection>
        )}

        {section === "appearance" && (
          <SettingsSection title="Appearance" description="How Kubia looks on this device.">
            <SettingsCard>
              <div className="flex items-center justify-between rounded-xl border p-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-secondary">
                    {isDark ? <Moon className="h-5 w-5 text-primary" /> : <Sun className="h-5 w-5 text-primary" />}
                  </div>
                  <div>
                    <Label htmlFor="dark-mode" className="font-semibold">Dark mode</Label>
                    <p className="text-xs text-muted-foreground">{isDark ? "On — warm dark theme" : "Off — light theme"}</p>
                  </div>
                </div>
                <Switch id="dark-mode" checked={isDark} onCheckedChange={(v) => setTheme(v ? "dark" : "light")} />
              </div>
              <p className="mt-3 text-[12px] text-muted-foreground">
                This preference is stored on this device, not on your account.
              </p>
            </SettingsCard>
          </SettingsSection>
        )}
      </SettingsShell>
    </div>
  );
}

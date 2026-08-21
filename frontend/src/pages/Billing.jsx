import React, { useState, useEffect } from "react";
import { db } from "@/api/adapter";
import { CreditCard, Loader2, CheckCircle2, XCircle, Clock, RefreshCw, Calendar, Users, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import PageHeader from "@/components/shared/PageHeader";
import StatStrip from "@/components/shared/StatStrip";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

const CARD = "bg-card rounded-2xl border shadow-[0_1px_2px_rgb(60_40_20/0.04),0_12px_28px_-16px_rgb(80_50_20/0.14)]";

const PLAN_META = {
  starter: { name: "Starter", max_users: 3, icon: Users },
  growth: { name: "Growth", max_users: 10, icon: Sparkles },
  business: { name: "Business", max_users: 20, icon: Users },
};

const STATUS_CONFIG = {
  active: { label: "Active", color: "text-success bg-success/10 border-success/20", icon: CheckCircle2 },
  trialing: { label: "Trial", color: "text-primary bg-primary/10 border-primary/20", icon: Clock },
  past_due: { label: "Past Due", color: "text-warning bg-warning/10 border-warning/20", icon: XCircle },
  canceled: { label: "Canceled", color: "text-danger bg-danger/10 border-danger/20", icon: XCircle },
  inactive: { label: "Inactive", color: "text-muted-foreground bg-secondary border-border", icon: XCircle },
};

function formatDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export default function Billing() {
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payLoading, setPayLoading] = useState(false);
  const { toast } = useToast();

  const loadSubscription = async () => {
    setLoading(true);
    try {
      const subs = await db.entities.Subscription.list("-created_date", 10);
      const active = subs.find((s) => ["active", "trialing", "past_due"].includes(s.status)) || subs[0] || null;
      setSubscription(active);
    } catch (e) {
      // error loading
    } finally {
      setLoading(false);
    }
  };

  // On return from Paystack, confirm the payment then refresh.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref") || params.get("reference");
    const finish = async () => {
      if (ref) {
        try {
          const res = await db.functions.invoke("verifyPayment", { reference: ref });
          if (res.status === "success") {
            toast({ title: "Payment confirmed", description: "Your subscription is active." });
          } else if (res.status !== "success") {
            toast({ title: "Payment not completed", description: `Status: ${res.status}`, variant: "destructive" });
          }
        } catch (e) {
          toast({ title: "Could not verify payment", description: toUserMessage(e), variant: "destructive" });
        }
        window.history.replaceState({}, "", "/billing");
      }
      await loadSubscription();
    };
    finish();
  }, []);

  // Start a Paystack payment for the current plan/cycle (renewal or reactivation).
  const handlePayNow = async () => {
    if (!subscription?.plan_id) {
      toast({ title: "No plan to renew", description: "Choose a plan first.", variant: "destructive" });
      return;
    }
    setPayLoading(true);
    try {
      const response = await db.functions.invoke("initializeSubscriptionPayment", {
        plan_id: subscription.plan_id,
        billing_cycle: subscription.billing_cycle || "monthly",
      });
      if (response.authorization_url) {
        window.location.href = response.authorization_url;
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (e) {
      toast({ title: "Could not start payment", description: toUserMessage(e) || "Please try again.", variant: "destructive" });
    } finally {
      setPayLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const hasActive = subscription && ["active", "trialing", "past_due"].includes(subscription.status);
  const statusConfig = subscription ? (STATUS_CONFIG[subscription.status] || STATUS_CONFIG.inactive) : STATUS_CONFIG.inactive;
  const planMeta = subscription && PLAN_META[subscription.plan_id];
  const StatusIcon = statusConfig.icon;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-4xl mx-auto">
      <PageHeader title="Billing & Subscription" subtitle="Manage your subscription, payment methods, and invoices." />

      {subscription && (
        <StatStrip items={[
          { label: "Current plan", value: subscription.plan_name || planMeta?.name || "—", icon: Sparkles, chip: "bg-primary/10 text-primary" },
          { label: "Status", value: statusConfig.label, icon: StatusIcon, chip: subscription.status === "active" ? "bg-success/10 text-success" : "bg-warning/10 text-warning" },
          { label: "Per billing cycle", value: `KSh ${(subscription.amount || 0).toLocaleString()}`, icon: CreditCard, chip: "bg-success/10 text-success" },
        ]} />
      )}

      {hasActive ? (
        <div className="space-y-5">
          {/* Current Plan */}
          <div className={`${CARD} p-6`}>
            <div className="flex items-start justify-between flex-wrap gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-xl font-bold">{subscription.plan_name || planMeta?.name || "Plan"}</h2>
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-full border ${statusConfig.color}`}>
                    <StatusIcon className="w-3 h-3" />
                    {statusConfig.label}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">Up to {subscription.max_users || planMeta?.max_users} users</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">KSh {(subscription.amount || 0).toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">per billing cycle</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mt-6 pt-6 border-t">
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Current Period</p>
                  <p className="font-medium">{formatDate(subscription.current_period_start)} — {formatDate(subscription.current_period_end)}</p>
                </div>
              </div>
              {subscription.cancel_at_period_end && (
                <div className="flex items-center gap-2 text-sm">
                  <XCircle className="w-4 h-4 text-warning" />
                  <p className="font-medium text-warning">Cancels at period end</p>
                </div>
              )}
            </div>
          </div>

          {/* Management Actions */}
          <div className={`${CARD} p-6`}>
            <h3 className="font-semibold mb-2">Manage Subscription</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Renew your current plan by M-Pesa, card, or bank, or switch plans at any time.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button onClick={handlePayNow} disabled={payLoading} className="w-full sm:w-auto">
                {payLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Starting...</> : <><CreditCard className="w-4 h-4" /> Renew / Pay now</>}
              </Button>
              <Button variant="outline" asChild className="w-full sm:w-auto">
                <a href="/pricing">Change plan</a>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        /* No Active Subscription */
        <div className={`${CARD} p-12 text-center`}>
          <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <CreditCard className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-xl font-bold mb-2">No Active Subscription</h2>
          <p className="text-muted-foreground text-sm max-w-md mx-auto mb-6">
            You don't have an active subscription yet. Choose a plan to get started with PharmTrack.
          </p>
          <Button asChild>
            <a href="/pricing">View Plans</a>
          </Button>
        </div>
      )}

      {/* Subscription History */}
      {subscription && (
        <div className={`${CARD} p-6`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Recent Activity</h3>
            <Button variant="ghost" size="sm" onClick={loadSubscription} disabled={loading}>
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-sm text-muted-foreground">Subscription Created</span>
              <span className="text-sm font-medium">{formatDate(subscription.created_date)}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-sm text-muted-foreground">Last Updated</span>
              <span className="text-sm font-medium">{formatDate(subscription.updated_date)}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-muted-foreground">Status</span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full border ${statusConfig.color}`}>
                <StatusIcon className="w-3 h-3" />
                {statusConfig.label}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
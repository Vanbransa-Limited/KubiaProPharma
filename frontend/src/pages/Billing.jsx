import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { CreditCard, Loader2, CheckCircle2, XCircle, Clock, RefreshCw, Calendar, Users, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";

const PLAN_META = {
  starter: { name: "Starter", max_users: 3, icon: Users },
  growth: { name: "Growth", max_users: 10, icon: Sparkles },
  business: { name: "Business", max_users: 20, icon: Users },
};

const STATUS_CONFIG = {
  active: { label: "Active", color: "text-emerald-600 bg-emerald-50 border-emerald-200", icon: CheckCircle2 },
  trialing: { label: "Trial", color: "text-blue-600 bg-blue-50 border-blue-200", icon: Clock },
  past_due: { label: "Past Due", color: "text-amber-600 bg-amber-50 border-amber-200", icon: XCircle },
  canceled: { label: "Canceled", color: "text-red-600 bg-red-50 border-red-200", icon: XCircle },
  inactive: { label: "Inactive", color: "text-muted-foreground bg-muted border-border", icon: XCircle },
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
      const subs = await base44.entities.Subscription.list("-created_date", 10);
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
          const res = await base44.functions.invoke("verifyPayment", { reference: ref });
          if (res.status === "success") {
            toast({ title: "Payment confirmed", description: "Your subscription is active." });
          } else if (res.status !== "success") {
            toast({ title: "Payment not completed", description: `Status: ${res.status}`, variant: "destructive" });
          }
        } catch (e) {
          toast({ title: "Could not verify payment", description: e.message, variant: "destructive" });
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
      const response = await base44.functions.invoke("initializeSubscriptionPayment", {
        plan_id: subscription.plan_id,
        billing_cycle: subscription.billing_cycle || "monthly",
      });
      if (response.authorization_url) {
        window.location.href = response.authorization_url;
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (e) {
      toast({ title: "Could not start payment", description: e.message || "Please try again.", variant: "destructive" });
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
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold font-heading flex items-center gap-2">
          <CreditCard className="w-6 h-6 text-primary" />
          Billing & Subscription
        </h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your subscription, payment methods, and invoices.</p>
      </div>

      {hasActive ? (
        <div className="space-y-6">
          {/* Current Plan */}
          <Card className="p-6">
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
                  <XCircle className="w-4 h-4 text-amber-500" />
                  <p className="font-medium text-amber-600">Cancels at period end</p>
                </div>
              )}
            </div>
          </Card>

          {/* Management Actions */}
          <Card className="p-6">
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
          </Card>
        </div>
      ) : (
        /* No Active Subscription */
        <Card className="p-12 text-center">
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
        </Card>
      )}

      {/* Subscription History */}
      {subscription && (
        <Card className="p-6 mt-6">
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
        </Card>
      )}
    </div>
  );
}
import React, { useState, useEffect } from "react";
import { db } from "@/api/adapter";
import { Check, Loader2, Users, Sparkles, Building2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import { toUserMessage } from "@/lib/errors";

const BILLING_CYCLES = [
  { id: "monthly", label: "Monthly", discount: 0 },
  { id: "quarterly", label: "Quarterly", discount: 10 },
  { id: "semi_annual", label: "Semi-Annual", discount: 15 },
  { id: "annual", label: "Annual", discount: 20 },
];

const PLANS = [
  {
    id: "starter",
    name: "Starter",
    monthlyPrice: 4900,
    users: "1-3 users",
    icon: Users,
    description: "Perfect for small pharmacies just getting started",
    features: [
      "Up to 3 staff accounts",
      "Full POS & inventory management",
      "Prescription tracking",
      "Sales & expense reporting",
      "Basic analytics dashboard",
      "Email support",
    ],
    accent: "border-primary",
  },
  {
    id: "growth",
    name: "Growth",
    monthlyPrice: 12000,
    users: "4-10 users",
    icon: Sparkles,
    description: "For growing pharmacies with expanding teams",
    features: [
      "Up to 10 staff accounts",
      "Everything in Starter, plus:",
      "Advanced analytics & forecasting",
      "Controlled drug register",
      "Supplier management & POs",
      "Multi-shift tracking",
      "Priority email support",
    ],
    accent: "border-primary ring-2 ring-primary/20",
    popular: true,
  },
  {
    id: "business",
    name: "Business",
    monthlyPrice: 20000,
    users: "11-20 users",
    icon: Building2,
    description: "For larger operations with full teams",
    features: [
      "Up to 20 staff accounts",
      "Everything in Growth, plus:",
      "AI-powered demand forecasting",
      "Batch traceability & expiry alerts",
      "Custom tax & compliance reports",
      "Automated reorder workflows",
      "Dedicated phone support",
    ],
    accent: "border-primary",
  },
];

const CYCLE_MULTIPLIERS = { monthly: 1, quarterly: 3, semi_annual: 6, annual: 12 };

function formatKES(amount) {
  return "KSh " + amount.toLocaleString();
}

export default function Pricing() {
  const [loading, setLoading] = useState(null);
  const [success, setSuccess] = useState(false);
  const [activeSubscription, setActiveSubscription] = useState(null);
  const [billingCycle, setBillingCycle] = useState("monthly");
  const { toast } = useToast();

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("status") === "success") {
      setSuccess(true);
      window.history.replaceState({}, "", "/pricing");
    }
    loadSubscription();
  }, []);

  const loadSubscription = async () => {
    try {
      const subs = await db.entities.Subscription.list("-created_date", 1);
      if (subs.length > 0) setActiveSubscription(subs[0]);
    } catch (e) {
      // No subscription found
    }
  };

  const handleSubscribe = async (planId) => {
    if (window.self !== window.top) {
      toast({
        title: "Checkout unavailable in preview",
        description: "Please open the published app in a new tab to subscribe.",
        variant: "destructive",
      });
      return;
    }

    setLoading(planId);
    try {
      const response = await db.functions.invoke("initializeSubscriptionPayment", { plan_id: planId, billing_cycle: billingCycle });
      if (response.authorization_url) {
        window.location.href = response.authorization_url;
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (e) {
      toast({
        title: "Checkout failed",
        description: toUserMessage(e) || "Could not start checkout. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(null);
    }
  };

  const cycleConfig = BILLING_CYCLES.find((c) => c.id === billingCycle);
  const multiplier = CYCLE_MULTIPLIERS[billingCycle];

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      <div className="max-w-6xl mx-auto px-4 py-16">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold font-heading mb-3">Choose Your Plan</h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Simple, transparent pricing based on your team size. Save more with longer billing cycles.
          </p>
        </div>

        {/* Billing cycle toggle */}
        <div className="flex justify-center mb-10">
          <div className="inline-flex p-1 bg-muted rounded-lg flex-wrap justify-center gap-1">
            {BILLING_CYCLES.map((cycle) => (
              <button
                key={cycle.id}
                onClick={() => setBillingCycle(cycle.id)}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  billingCycle === cycle.id
                    ? "bg-primary text-primary-foreground shadow"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {cycle.label}
                {cycle.discount > 0 && (
                  <span className={`ml-1.5 text-xs ${billingCycle === cycle.id ? "text-primary-foreground/80" : "text-emerald-600 font-semibold"}`}>
                    -{cycle.discount}%
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Success banner */}
        {success && (
          <div className="max-w-2xl mx-auto mb-8 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <div>
              <p className="font-medium text-emerald-800">Subscription activated!</p>
              <p className="text-sm text-emerald-600">Your plan is now active. Welcome aboard.</p>
            </div>
          </div>
        )}

        {/* Active subscription banner */}
        {activeSubscription && activeSubscription.status === "active" && (
          <div className="max-w-2xl mx-auto mb-8 p-4 bg-primary/10 border border-primary/20 rounded-xl flex items-center justify-between">
            <div>
              <p className="font-medium text-primary">{activeSubscription.plan_name} is active</p>
              <p className="text-sm text-muted-foreground">
                Up to {activeSubscription.max_users} users · KSh {activeSubscription.amount.toLocaleString()}
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <a href="/billing">Manage</a>
            </Button>
          </div>
        )}

        {/* Pricing cards */}
        <div className="grid md:grid-cols-3 gap-6 items-start">
          {PLANS.map((plan) => {
            const Icon = plan.icon;
            const isLoading = loading === plan.id;
            const isCurrent = activeSubscription?.plan_id === plan.id && activeSubscription?.status === "active";
            const cycleTotal = Math.round(plan.monthlyPrice * multiplier * (1 - cycleConfig.discount / 100));

            return (
              <Card
                key={plan.id}
                className={`relative p-6 ${plan.accent} ${plan.popular ? "md:-translate-y-2" : ""}`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-primary text-primary-foreground text-xs font-semibold rounded-full">
                    Most Popular
                  </span>
                )}

                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">{plan.name}</h3>
                    <p className="text-xs text-muted-foreground">{plan.users}</p>
                  </div>
                </div>

                <div className="mb-4">
                  <span className="text-3xl font-bold">{formatKES(cycleTotal)}</span>
                  <span className="text-muted-foreground">/{cycleConfig.label.toLowerCase()}</span>
                  {cycleConfig.discount > 0 && (
                    <p className="text-xs text-emerald-600 font-medium mt-1">
                      Save {formatKES(plan.monthlyPrice * multiplier - cycleTotal)} per cycle
                    </p>
                  )}
                </div>

                <p className="text-sm text-muted-foreground mb-6">{plan.description}</p>

                <Button
                  className="w-full mb-6"
                  variant={plan.popular ? "default" : "outline"}
                  disabled={isLoading || isCurrent}
                  onClick={() => handleSubscribe(plan.id)}
                >
                  {isLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
                  ) : isCurrent ? (
                    <><Check className="w-4 h-4" /> Current Plan</>
                  ) : (
                    `Subscribe to ${plan.name}`
                  )}
                </Button>

                <ul className="space-y-3">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <Check className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                      <span className={feature.includes("Everything") ? "font-medium" : ""}>{feature}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>

        {/* FAQ */}
        <div className="max-w-2xl mx-auto mt-16 text-center">
          <h2 className="text-xl font-bold mb-4">Pricing Questions?</h2>
          <p className="text-sm text-muted-foreground">
            All plans include core pharmacy management: POS, inventory, customers, and reporting.
            Choose quarterly, semi-annual, or annual billing to save up to 20%.
            Upgrade or downgrade at any time — your billing adjusts automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
// Subscription plan catalogue. Amounts are the **whole-KES** charge for each
// billing cycle (already discount-adjusted), matching the figures shown on the
// Pricing page. Converted to the Paystack minor unit (×100) at charge time.
//
// NOTE: these are placeholder prices — replace with the finalised KES amounts
// before going live. Keeping them here (not Paystack "Plans") is deliberate: we
// charge per-transaction, so prices can change without touching Paystack.
export type BillingCycle = "monthly" | "quarterly" | "semi_annual" | "annual";

export interface Plan {
  name: string;
  max_users: number;
  /** Whole-KES price per billing cycle. */
  prices: Record<BillingCycle, number>;
}

/** Number of months each billing cycle covers (for period-end calculation). */
export const CYCLE_MONTHS: Record<BillingCycle, number> = {
  monthly: 1,
  quarterly: 3,
  semi_annual: 6,
  annual: 12,
};

export const PLAN_CONFIG: Record<string, Plan> = {
  starter: {
    name: "Starter Plan",
    max_users: 3,
    prices: { monthly: 4900, quarterly: 13230, semi_annual: 24990, annual: 47040 },
  },
  growth: {
    name: "Growth Plan",
    max_users: 10,
    prices: { monthly: 12000, quarterly: 32400, semi_annual: 61200, annual: 115200 },
  },
  business: {
    name: "Business Plan",
    max_users: 20,
    prices: { monthly: 20000, quarterly: 54000, semi_annual: 102000, annual: 192000 },
  },
};

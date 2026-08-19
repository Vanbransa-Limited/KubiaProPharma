import { createHmac, timingSafeEqual } from "crypto";
import { logger } from "firebase-functions/v2";

const API_BASE = "https://api.paystack.co";

// Local-dev fallback used only when PAYSTACK_SECRET_KEY is absent. Lets the whole
// subscription flow (initialize → webhook) be exercised on the emulator without a
// real key: initialize returns a stubbed authorization URL and webhook signatures
// are verified against this shared dev secret. NEVER hit in production, where the
// real secret key is always present.
const DEV_WEBHOOK_SECRET = "dev-paystack-secret";

export interface InitializeParams {
  email: string;
  /** Charge amount in whole KES (converted to the minor unit for Paystack). */
  amountKes: number;
  reference: string;
  callbackUrl: string;
  /** e.g. ["mobile_money", "card", "bank"]. */
  channels?: string[];
  metadata?: Record<string, unknown>;
}

export interface InitializeResult {
  authorization_url: string;
  access_code: string;
  reference: string;
  stub?: boolean;
}

export interface VerifyResult {
  status: string; // "success" | "failed" | "abandoned" | "pending" | ...
  reference: string;
  amountKes: number;
  currency: string;
  metadata: Record<string, unknown>;
  customerEmail: string | null;
  stub?: boolean;
}

function secret(): string | null {
  return process.env.PAYSTACK_SECRET_KEY || null;
}

async function api<T>(path: string, init: RequestInit): Promise<T> {
  const key = secret();
  if (!key) throw new Error("PAYSTACK_SECRET_KEY is not configured.");
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: T };
  if (!res.ok || body.status === false) {
    throw new Error(`Paystack ${path} failed (${res.status}): ${body.message ?? "unknown error"}`);
  }
  return body.data as T;
}

/**
 * Create a Paystack transaction and return the hosted checkout URL. Amount is
 * given in whole KES and sent to Paystack in the minor unit (×100). When no key
 * is configured, returns a stubbed URL so local flows still complete.
 */
export async function initializeTransaction(params: InitializeParams): Promise<InitializeResult> {
  if (!secret()) {
    logger.warn("[paystack:dev] no key — returning stubbed authorization_url", { reference: params.reference });
    const url = new URL(params.callbackUrl);
    url.searchParams.set("reference", params.reference);
    url.searchParams.set("paystack_stub", "1");
    return { authorization_url: url.toString(), access_code: "stub", reference: params.reference, stub: true };
  }

  const data = await api<{ authorization_url: string; access_code: string; reference: string }>(
    "/transaction/initialize",
    {
      method: "POST",
      body: JSON.stringify({
        email: params.email,
        amount: Math.round(params.amountKes * 100),
        currency: "KES",
        reference: params.reference,
        callback_url: params.callbackUrl,
        ...(params.channels ? { channels: params.channels } : {}),
        ...(params.metadata ? { metadata: params.metadata } : {}),
      }),
    },
  );
  return data;
}

export interface MobileMoneyChargeParams {
  email: string;
  /** Charge amount in integer cents (KES minor units — matches our money model). */
  amountCents: number;
  /** Normalized +254… phone number. */
  phone: string;
  reference: string;
  metadata?: Record<string, unknown>;
}

export interface MobileMoneyChargeResult {
  /** Paystack charge status, e.g. "pay_offline" (STK prompt sent) or "success". */
  status: string;
  reference: string;
  stub?: boolean;
}

/**
 * Fire an M-Pesa STK charge via Paystack's Charge API. The customer approves on
 * their phone; final confirmation arrives on the webhook (charge.success). In
 * stub mode (no key) the prompt is simulated as immediately payable.
 */
export async function chargeMobileMoney(params: MobileMoneyChargeParams): Promise<MobileMoneyChargeResult> {
  if (!secret()) {
    logger.warn("[paystack:dev] no key — simulating STK prompt", { reference: params.reference });
    return { status: "pay_offline", reference: params.reference, stub: true };
  }
  const d = await api<{ status: string; reference: string }>("/charge", {
    method: "POST",
    body: JSON.stringify({
      email: params.email,
      amount: Math.round(params.amountCents),
      currency: "KES",
      reference: params.reference,
      mobile_money: { phone: params.phone, provider: "mpesa" },
      ...(params.metadata ? { metadata: params.metadata } : {}),
    }),
  });
  return { status: d.status, reference: d.reference ?? params.reference };
}

/** Verify a transaction by reference. Stub mode reports success for stub refs. */
export async function verifyTransaction(reference: string): Promise<VerifyResult> {
  if (!secret()) {
    return { status: "success", reference, amountKes: 0, currency: "KES", metadata: {}, customerEmail: null, stub: true };
  }
  const d = await api<{
    status: string;
    reference: string;
    amount: number;
    currency: string;
    metadata: Record<string, unknown>;
    customer?: { email?: string };
  }>(`/transaction/verify/${encodeURIComponent(reference)}`, { method: "GET" });
  return {
    status: d.status,
    reference: d.reference,
    amountKes: Math.round((d.amount ?? 0) / 100),
    currency: d.currency,
    metadata: d.metadata ?? {},
    customerEmail: d.customer?.email ?? null,
  };
}

/**
 * Verify a Paystack webhook signature: HMAC-SHA512 of the raw body keyed by the
 * secret key, compared to the `x-paystack-signature` header. Falls back to the
 * dev secret only when no key is configured (local emulator).
 */
export function verifyWebhookSignature(rawBody: Buffer | string, signature: string | undefined): boolean {
  if (!signature) return false;
  const key = secret() ?? DEV_WEBHOOK_SECRET;
  const expected = createHmac("sha512", key).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { db, FieldValue } from "../lib/firebase";

/**
 * Unified finance ledger. Every money movement is mirrored into `financeEntries`
 * as a normalized, server-written entry so Reports and the Finance workspace pull
 * from one trustworthy source. Trigger-based, so it needs no changes to the write
 * paths (processSale, expense/supplier-payment creates, returns).
 *
 * NORMALIZATION: all amounts are stored as integer **cents**. Sales/returns are
 * already cents; expenses/supplierPayments store whole KES today, so we ×100.
 * Entry ids are deterministic (`type_sourceId`) — retries never duplicate.
 */

interface Entry {
  orgId: string;
  type: string;
  direction: "in" | "out";
  amount: number; // cents
  category: string;
  description: string;
  source: string;
  sourceId: string;
  vat?: number;
  payment_method?: string | null;
  sale_channel?: string | null;
  occurredAt?: FirebaseFirestore.Timestamp | FieldValue;
}

async function post(entryId: string, e: Entry): Promise<void> {
  if (!e.orgId) return;
  await db.collection("financeEntries").doc(entryId).set(
    { ...e, occurredAt: e.occurredAt ?? FieldValue.serverTimestamp(), createdAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
}

export const ledgerOnSale = onDocumentCreated("sales/{id}", async (event) => {
  const s = event.data?.data();
  if (!s) return;
  await post(`sale_${event.params.id}`, {
    orgId: s.orgId,
    type: "sale",
    direction: "in",
    amount: Number(s.grand_total || 0),
    vat: Number(s.total_tax || 0),
    category: "sale",
    payment_method: s.payment_method ?? null,
    sale_channel: s.sale_channel ?? null,
    description: `Sale ${s.invoice_number || event.params.id}`,
    source: "sales",
    sourceId: event.params.id,
    occurredAt: s.createdAt,
  });
});

export const ledgerOnReturn = onDocumentCreated("saleReturns/{id}", async (event) => {
  const r = event.data?.data();
  if (!r) return;
  await post(`return_${event.params.id}`, {
    orgId: r.orgId,
    type: "sale_return",
    direction: "out",
    amount: Number(r.total_refund ?? r.refund_amount ?? 0),
    category: "refund",
    description: `Refund ${r.return_number || event.params.id}`,
    source: "saleReturns",
    sourceId: event.params.id,
    occurredAt: r.createdAt,
  });
});

export const ledgerOnExpense = onDocumentCreated("expenses/{id}", async (event) => {
  const x = event.data?.data();
  if (!x) return;
  await post(`expense_${event.params.id}`, {
    orgId: x.orgId,
    type: "expense",
    direction: "out",
    amount: Math.round(Number(x.amount || 0) * 100), // whole KES → cents
    category: x.category || "other",
    payment_method: x.payment_method ?? null,
    description: x.description || x.vendor || "Expense",
    source: "expenses",
    sourceId: event.params.id,
    occurredAt: x.createdAt,
  });
});

export const ledgerOnSupplierPayment = onDocumentCreated("supplierPayments/{id}", async (event) => {
  const p = event.data?.data();
  if (!p) return;
  await post(`suppay_${event.params.id}`, {
    orgId: p.orgId,
    type: "supplier_payment",
    direction: "out",
    amount: Math.round(Number(p.amount || 0) * 100), // whole KES → cents
    category: "supplier",
    payment_method: p.payment_method ?? null,
    description: `Payment to ${p.supplier_name || "supplier"}`,
    source: "supplierPayments",
    sourceId: event.params.id,
    occurredAt: p.createdAt,
  });
});

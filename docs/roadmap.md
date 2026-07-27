# KubiaProPharma — outstanding work & plan

Snapshot of what's built vs. remaining, and how we're executing it. Branch: `feat/firebase-paystack-redesign`.

## Done
- Base44 → Firebase backend (transactional POS, stock, returns, controlled-drug immutable ledger).
- Billing on **Paystack** (subscriptions + POS M-Pesa STK), 4-role RBAC, owner-gated role changes, staff invites (photo/phone).
- White+orange design system (tokens, pill sidebar, dashboard, POS rebuild, Batch-1 pages: Products/Inventory/Customers/Suppliers, Staff, Settings).
- **AI foundation**: vision-capable `invokeLLM` (Claude+Gemini), `useAI` hook, per-org guardrails (`aiUsage`/`aiLogs`).

## Workstream 1 — Design reskin sweep  *(parallel agents, in progress)*
Reskin remaining tenant pages onto the token system (match `Products.jsx`/`Inventory.jsx`). Presentation-only; logic preserved.
- **Sell/Purchasing**: Returns, Shifts, Purchases, Supplier Payments
- **Dispensing**: Prescriptions, Rx Check, Controlled Drugs, CD Report, Hospitals
- **Finance**: Sales, Discounts, Expenses, Reports, Tax Report, Revenue Dashboard, Billing
- **Inventory long-tail**: Stock-Take, Batch Traceability, Bulk Update, Shelf Labels, Alerts, Demand Forecasting
- **Next wave**: shared dashboard widgets (Profitability/Movement/Credit/Forecast), the **Platform console pages** (approved concept), sync the published artifact to the pill sidebar. *(Landing excluded.)*

## Workstream 2 — AI flagships  *(needs the design decisions below, then build)*
On the vision foundation:
1. **Rx photo → structured cart/dispense** — snap Rx, extract drugs+doses, match catalogue, flag interactions, one-tap into the bill (feeds the POS Rx gate).
2. **Ask Kubia ⌘K** — natural-language assistant over pharmacy data; answer → navigate → act.
3. **Product auto-fill** — name/photo → generic, category, schedule, VAT, label copy.
4. Rewire the 8 existing AI components to actually send images.
- *Decisions:* which model (Anthropic vs Gemini) default; how much "act" the assistant may do; tool-use scope.

## Workstream 3 — Unified Finance module
- `financeEntries` ledger (server-written): every money event (sale, return, expense, supplier payment, adjustment, VAT) normalized in cents.
- Finance workspace page (cash position, P&L, VAT, receivables/payables).
- Point Reports + "Ask your data" AI at the ledger.
- Fix the **manual Controlled-Drug register write gap** (needs a callable; currently blocked by the immutable rule).

## Workstream 4 — Worker PIN switching (Stage 3)
- Hashed PINs per worker; secure custom-token exchange for fast switching on a shared terminal; wires the dock's disabled "Switch user".

## Workstream 5 — Loyalty & patient categorization
- Build on the walk-in/online + contact capture already storing on sales.
- Registered-patient perks, tiered/creative discounts, refill reminders.

## Backlog / go-live
- Real KES plan prices (+ optional UI-editable pricing); card-on-file auto-renew option.
- UK→Kenya domain cleanup (`uk_vat_rate`/`uk_cd_schedule`/`uk_legal_classification` keys, POM/P/GSL, reduced-VAT band); `Batch.grn_id`/goodsReceivedNotes decision.
- Platform: durable reporting models (vs live scans), rules/index hardening, audited support-session access.
- CD-log hash-chaining (if regulators require).
- Base44 → Firebase **data migration**; deploy to real Firebase + Paystack activation + live keys.

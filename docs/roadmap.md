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

## Workstream 3 — Unified Finance module  *(core shipped)*
- ~~`financeEntries` ledger (server-written)~~ **done** — triggers mirror sales, returns, expenses and supplier payments; deterministic ids (`type_sourceId`) so retries never duplicate; amounts normalized to cents.
- ~~Finance workspace page~~ **done** — `/finance`, manager-tier read via rules.
- ~~Fix the **manual Controlled-Drug register write gap**~~ **done** — `logControlledDrug` callable (admin+pharmacist, zod-validated, server-set actor fields).
- **Remaining:** point Reports + "Ask your data" AI at the ledger; adjustment/VAT entry types; receivables/payables in the workspace.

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

## Go-live runbook — `kubiapropharma-2026`

Verified against the live project on 2026-07-27. Firestore is deployed; everything else is blocked
on console/billing actions that cannot be done from the CLI.

**Done**
- Project is on **Blaze**.
- Firestore database created; `firestore.rules` released; `firestore.indexes.json` deployed.
- Cloud Functions, Cloud Build, Artifact Registry and Extensions APIs enabled (a `--only functions`
  run enables them, then aborts at the secret check before uploading anything — a safe dry run).

**Blocked**
1. **Set the four secrets.** Run interactively so values never land in shell history or a transcript:
   ```
   firebase functions:secrets:set PAYSTACK_SECRET_KEY --project kubiapropharma-2026
   firebase functions:secrets:set RESEND_API_KEY      --project kubiapropharma-2026
   firebase functions:secrets:set ANTHROPIC_API_KEY   --project kubiapropharma-2026
   firebase functions:secrets:set GEMINI_API_KEY      --project kubiapropharma-2026
   ```
2. **Initialize Auth** + enable Email/Password. Probe: `firebase auth:export` returns
   `CONFIGURATION_NOT_FOUND` — Auth has never been set up, so no one can sign in.
3. **Set up Storage** (console "Get Started", pick a location). `firebase deploy --only storage`
   fails until then; product images and uploads depend on it.
4. **Deploy** `firebase deploy --only functions,storage,hosting`.

**Runtime:** bumped to **Node 22** (`engines.node` in `backend/functions/package.json`) ahead of the
first production deploy, so the 2026-10-30 Node 20 decommission is not inherited. `tsc` clean and the
CLI no longer emits the deprecation warning. `tsconfig` target stays at `es2021` — nothing needed it
raised. Still outstanding: the CLI flags `firebase-functions@6` as outdated, but that upgrade carries
breaking changes, so treat it as its own piece of work rather than folding it into a go-live.

**Diagnosing a `functions:list` 403:** it means the API is disabled (`SERVICE_DISABLED`), *not* that
billing is off. Check `testIamPermissions` in `--debug` output before concluding anything about the plan.

**Frontend production env.** `frontend/.env.production` holds the real web config and is gitignored,
so it exists only on the machine that created it — recreate it elsewhere with
`firebase apps:sdkconfig web`. It must keep `VITE_USE_EMULATORS=false` and an empty `VITE_DEMO_LOGIN`:
`.env.local` is emulator config (`demo-kubia`, auto-login as `admin@test.dev`), and Vite loads
`.env.production` after `.env.local` so those two keys are what stop demo auto-login reaching a build.
After building, sanity-check the bundle:
```
grep -rl "127.0.0.1\|demo-kubia\|admin@test.dev" frontend/dist   # must return nothing
```

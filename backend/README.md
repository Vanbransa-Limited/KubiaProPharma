# KubiaProPharma — Firebase backend

Cloud Functions + Firestore + Storage backend that replaces the Base44 platform.
See [`../docs/firebase-migration-plan.md`](../docs/firebase-migration-plan.md) for the full scope.

## Prerequisites

- **Node 20+** (functions target Node 20; Node 26 works for local dev).
- **JDK 21+** — required by the Firebase emulators. Installed at
  `C:\Program Files\Microsoft\jdk-21.0.11.10-hotspot`. If `java -version` shows an
  older JDK, point the emulator at 21 for the session:
  ```bash
  export JAVA_HOME="/c/Program Files/Microsoft/jdk-21.0.11.10-hotspot"
  export PATH="$JAVA_HOME/bin:$PATH"
  ```
- `firebase-tools` (installed globally, v15+).

## Layout

```
backend/functions/
  src/
    callable/    onCall functions (processSale, adjustStock, Paystack payments,
                 inviteStaff/removeStaff, platform console, invokeLLM, ...)
    http/        paystackWebhook (onRequest, HMAC-SHA512 over raw body)
    scheduled/   6 cron jobs (iterate all orgs)
    triggers/    onPurchaseOrderSent (Firestore trigger)
    core/        shared domain logic (reorder, alertScan, dailyReport, refill, ...)
    lib/         firebase init, auth guards, money (cents), email (Resend), secrets
  scripts/       seed.mjs + smoke.mjs (emulator only)
```

## Run the full app locally (emulator sequence)

Everything runs against the Firebase emulators with the `demo-kubia` project —
no real credentials or cloud resources needed.

```bash
# ── Terminal 1: emulators (functions + firestore + auth + storage) ──────────
cd backend/functions
npm install
npm run emulate          # builds TS, then starts the emulators. Keep running.
                         # Emulator UI: http://127.0.0.1:4000

# ── Terminal 2: seed the demo tenant, staff, products & open shift ───────────
cd backend/functions
node scripts/seed.mjs    # prints SEED_OK. Re-run any time to reset fixtures.
npm run smoke            # optional: 15-check e2e of sales/stock/returns

# ── Terminal 3: frontend ─────────────────────────────────────────────────────
cd frontend
npm install
npm run dev              # http://localhost:5173  (frontend/.env.local already
                         # points at the emulators via VITE_USE_EMULATORS=true)
```

Open **http://localhost:5173** and sign in. All seeded logins use password
**`password123`**:

| Login | Role | Lands on |
|---|---|---|
| `admin@test.dev` | Org admin (Test Pharmacy) | `/dashboard` — full back office |
| `pharmacist@test.dev` | Pharmacist | `/pos` — register + dispensing dock |
| `cashier@test.dev` | Cashier | `/pos` — register + floating dock |
| `superadmin@test.dev` | Platform super admin | `/platform` — operator console |

The seed also opens shift `S1`, so POS sales work immediately.

### Emulator config (git-ignored local files)

- `.env.local` — `APP_BASE_URL=http://localhost:5173` (payment callback base).
- `.secret.local` — `PAYSTACK_SECRET_KEY`, `RESEND_API_KEY`, `ANTHROPIC_API_KEY`,
  `GEMINI_API_KEY`. All optional locally:
  - blank `PAYSTACK_SECRET_KEY` → payments run in **stub mode** (checkout returns a
    local URL; POS M-Pesa marks itself paid instantly) so every flow stays testable;
  - a `sk_test_…` key → real Paystack **test mode** (hosted checkout, real STK prompts);
  - blank `RESEND_API_KEY` → emails become logged no-ops, and staff invites return
    the set-password link in the UI ("Copy set-password link") instead.

### Receiving live Paystack webhooks locally (optional)

Paystack can't reach `localhost`, so with a real test key the subscription webhook /
POS STK confirmation needs a tunnel:

```bash
cloudflared tunnel --url http://localhost:5001
# then paste into Paystack dashboard → Settings → API Keys & Webhooks → Test Webhook URL:
#   https://<random>.trycloudflare.com/demo-kubia/africa-south1/paystackWebhook
```

The tunnel URL is ephemeral — re-paste it after each restart. Without a tunnel the
redirect-return `verifyPayment` path still activates subscriptions; only the async
webhook leg is skipped.

### Seeded fixtures (demo-kubia)

| Thing | Value |
|---|---|
| Org | `org1` (Test Pharmacy) |
| Staff | admin / pharmacist / cashier users above, claims `{orgId:"org1", role}` |
| Super admin | uid `super-admin-uid`, claims `{orgId:"platform", role:"admin", platformRole:"super_admin"}` |
| Products | `prodA` Paracetamol (stock 100), `prodB` Morphine (controlled, stock 20) |
| Batches | `B1` (prodA, 100), `B2` (prodB, 20) |
| Customer | `C1` Jane Doe · Shift `S1` (open) |

Money is stored as **integer cents** everywhere (e.g. `selling_price: 50000` = KES 500.00).

## Deploy (when the real F.irebase project is available)

```bash
# from repo root
firebase use <your-project-id>          # or edit .firebaserc
firebase functions:secrets:set PAYSTACK_SECRET_KEY   # + RESEND / ANTHROPIC / GEMINI
# then set the LIVE webhook URL in the Paystack dashboard to the deployed paystackWebhook
firebase deploy --only firestore:rules,firestore:indexes,storage,functions
```
The 6 scheduled functions need Cloud Scheduler + Pub/Sub (auto-provisioned on
deploy; they are inert in the local emulator, which has no pubsub).

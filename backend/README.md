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
    callable/    onCall functions (processSale, adjustStock, stripe, invokeLLM, ...)
    http/        stripeWebhook (onRequest, raw-body signature verified)
    scheduled/   6 cron jobs (iterate all orgs)
    triggers/    onPurchaseOrderSent (Firestore trigger)
    core/        shared domain logic (reorder, alertScan, dailyReport, refill, ...)
    lib/         firebase init, auth guards, money (cents), email (Resend), secrets
  scripts/       seed.mjs + smoke.mjs (emulator only)
```

## Local development

```bash
cd backend/functions
npm install

# 1. Start the emulator (functions + firestore + auth). Uses the demo project so
#    no real credentials are needed. Keep this running in one terminal.
npm run emulate

# 2. In a second terminal: seed a tenant + data, then run the e2e smoke test.
npm run test:e2e
```

Config for the emulator lives in git-ignored local files:
- `.env.local` — `APP_BASE_URL` (parameterized config).
- `.secret.local` — `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`,
  `ANTHROPIC_API_KEY`. Left blank locally: email becomes a logged no-op, and Stripe/LLM
  calls are only exercised when you fill these in.

### Seeded fixtures (demo-kubia)

| Thing | Value |
|---|---|
| Org | `org1` (Test Pharmacy) |
| Admin user | `admin@test.dev` / `password123`, uid `admin-uid`, claims `{orgId:"org1", role:"admin"}` |
| Super admin | `superadmin@test.dev` / `password123`, uid `super-admin-uid`, claims `{orgId:"platform", role:"admin", platformRole:"super_admin"}` |
| Products | `prodA` Paracetamol (stock 100), `prodB` Morphine (controlled, stock 20) |
| Batches | `B1` (prodA, 100), `B2` (prodB, 20) |
| Customer | `C1` Jane Doe · Shift | `S1` (open) |

Money is stored as **integer cents** everywhere (e.g. `selling_price: 50000` = KES 500.00).

## Deploy (when the real F.irebase project is available)

```bash
# from repo root
firebase use <your-project-id>          # or edit .firebaserc
firebase functions:secrets:set STRIPE_SECRET_KEY   # + the other 3 secrets
firebase deploy --only firestore:rules,firestore:indexes,storage,functions
```
The 6 scheduled functions need Cloud Scheduler + Pub/Sub (auto-provisioned on
deploy; they are inert in the local emulator, which has no pubsub).

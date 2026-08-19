# KubiaProPharma — Frontend

React + Vite single-page app for the KubiaProPharma pharmacy management system,
backed by Firebase (Auth, Firestore, Storage, Cloud Functions).

## Prerequisites

1. Clone the repository and `cd frontend`.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local` and fill in the Firebase web config from
   the Firebase console.

## Run Locally

```bash
npm run dev
```

Open the local URL printed by Vite.

To run against the local Firebase emulator suite instead of the real project,
set `VITE_USE_EMULATORS=true` in `.env.local` and start the emulators from the
repository root:

```bash
firebase emulators:start
```

## Environment Variables

See `.env.example` for the full list. The Firebase web config values are
**inlined into the bundle at build time**, so `.env.production` must be present
and populated before `npm run build` — otherwise the deployed app initialises
Firebase with `undefined` credentials and renders a blank page.

## Build & Deploy

```bash
npm run build                          # outputs to frontend/dist
firebase deploy --only hosting         # run from the repository root
```

## Checks

```bash
npm run lint
npm run typecheck
```

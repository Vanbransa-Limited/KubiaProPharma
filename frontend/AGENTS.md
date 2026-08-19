# AGENTS.md

## Project Context

KubiaProPharma frontend — a React + Vite SPA on Firebase (Auth, Firestore,
Storage, Cloud Functions). Treat it as user-owned application code, keep changes
focused on the user's request, and preserve existing project conventions.

Start with `README.md` for local setup and environment variables.

## Key Files

- `src/`: frontend application source.
- `src/api/firebase.js`: Firebase SDK init, emulator wiring, and auth-claims cache.
- `src/api/adapter.js`: the `db` data layer (`db.entities.*`, `db.auth.*`,
  `db.integrations.Core.*`, `db.functions.invoke`) over Firestore/Auth/Storage/Functions.
- `vite.config.js`: Vite config and manual vendor chunking.
- `.env.local` / `.env.production`: environment values; never commit secrets.

## Working Notes

- `npm run dev` is the local development command.
- Set `VITE_USE_EMULATORS=true` in `.env.local` to run against the Firebase
  emulator suite (`firebase emulators:start` from the repo root).
- All Firestore access goes through `db` in `src/api/adapter.js`; it scopes every
  query by `orgId` from the caller's auth claims. Reuse it rather than importing
  `firebase/firestore` directly in components.
- A production build requires `.env.production` — the Firebase web config is
  inlined at build time, and a build without it yields a blank page at runtime.
- Run the relevant checks from `package.json` before finishing code changes.

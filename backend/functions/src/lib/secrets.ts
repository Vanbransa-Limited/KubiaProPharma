import { defineSecret } from "firebase-functions/params";

// Provisioned via `firebase functions:secrets:set <NAME>` (or the emulator's
// .secret.local file). Kept in one place so each function declares only what it
// needs in its `secrets: [...]` option.
//
// Every defineSecret() here must have a real Secret Manager entry: the deploy's
// source-analysis phase resolves all of them before `--only` filtering, so one
// undefined secret fails the entire functions deploy. ANTHROPIC_API_KEY was
// removed for exactly that reason — re-add it here and in invokeLLM's secrets
// list once the secret exists.
export const PAYSTACK_SECRET_KEY = defineSecret("PAYSTACK_SECRET_KEY");
export const RESEND_API_KEY = defineSecret("RESEND_API_KEY");
export const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

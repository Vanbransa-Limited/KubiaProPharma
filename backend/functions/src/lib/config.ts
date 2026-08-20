import { defineString } from "firebase-functions/params";

// Public app base URL used to build payment callback / return URLs.
// Set with `firebase functions:config` params or the emulator .env. NEVER derive
// this from a request header (that was the old open-redirect bug).
export const APP_BASE_URL = defineString("APP_BASE_URL", {
  default: "http://localhost:5173",
});

/**
 * Stamped into every Paystack transaction's metadata and required by the
 * webhook before it acts on an event.
 *
 * The Paystack business account is shared with other products, and Paystack
 * allows only ONE webhook URL per business — so this endpoint receives every
 * product's events, not just ours. Routing on `kind` alone is not enough when
 * sibling products are built from the same template and send the same `kind`
 * values, so this tag is the authoritative discriminator.
 */
export const APP_TAG = "kubiapropharma";

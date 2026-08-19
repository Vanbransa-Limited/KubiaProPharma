import { defineString } from "firebase-functions/params";

// Public app base URL used to build payment callback / return URLs.
// Set with `firebase functions:config` params or the emulator .env. NEVER derive
// this from a request header (that was the old open-redirect bug).
export const APP_BASE_URL = defineString("APP_BASE_URL", {
  default: "http://localhost:5173",
});

/**
 * Turns any thrown value into a message that is safe to show a pharmacy user.
 *
 * Raw provider errors leak how the system is built. Firestore's failed-precondition
 * carries a console URL containing the project id; permission-denied advertises that
 * security rules rejected the read; storage and auth errors name their services; and
 * an unhandled TypeError prints internal identifiers straight onto the screen. None
 * of that helps a cashier, and all of it helps someone probing the app.
 *
 * The rule: never surface a message we did not write.
 *
 * The one exception is an error raised by our own Cloud Functions. Those messages are
 * authored deliberately for the person reading them ("Enter a valid Kenyan phone
 * number"), so a `functions/*` code passes its message through. Everything else is
 * mapped to fixed copy, and the original is logged to the console for developers.
 */

const GENERIC = "Something went wrong. Please try again.";

// Codes whose own message we wrote and intend the user to read.
const OURS = /^functions\//;

const BY_CODE = {
  // ---- Auth ----
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/user-not-found": "Incorrect email or password.",
  "auth/wrong-password": "Incorrect email or password.",
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/invalid-login-credentials": "Incorrect email or password.",
  "auth/email-already-in-use": "An account with that email already exists.",
  "auth/weak-password": "Choose a longer password — at least 6 characters.",
  "auth/requires-recent-login": "Please sign in again to complete this change.",
  "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
  "auth/network-request-failed": "Can't reach the server. Check your connection.",
  "auth/popup-closed-by-user": "Sign-in was cancelled.",
  "auth/popup-blocked": "Your browser blocked the sign-in window.",
  "auth/unauthorized-domain": "Sign-in isn't available from this address.",
  "auth/configuration-not-found": "Sign-in isn't available right now.",
  "auth/operation-not-allowed": "That sign-in method isn't enabled.",
  "auth/user-disabled": "This account has been disabled.",

  // ---- Firestore / callable status codes ----
  "permission-denied": "You don't have permission to do that.",
  unauthenticated: "Please sign in and try again.",
  "not-found": "That record no longer exists.",
  "already-exists": "That record already exists.",
  "invalid-argument": "Some of the details entered aren't valid.",
  "failed-precondition": "That can't be done right now.",
  "resource-exhausted": "Too many requests. Please wait a moment.",
  "deadline-exceeded": "That took too long. Please try again.",
  unavailable: "Can't reach the server. Check your connection.",
  aborted: "That action clashed with another change. Please try again.",
  "out-of-range": "That value is out of range.",
  unimplemented: "That feature isn't available.",
  cancelled: "That action was cancelled.",
  internal: GENERIC,
  "data-loss": GENERIC,
  unknown: GENERIC,

  // ---- Storage ----
  "storage/unauthorized": "You don't have permission to upload that.",
  "storage/canceled": "Upload cancelled.",
  "storage/quota-exceeded": "Storage is full. Contact your administrator.",
  "storage/retry-limit-exceeded": "Upload failed. Check your connection and try again.",
  "storage/object-not-found": "That file no longer exists.",
  "storage/invalid-format": "That file format isn't supported.",
};

/** Strip the provider prefix Firebase puts on callable codes: "functions/not-found". */
const bare = (code) => String(code || "").replace(/^[a-z-]+\//, "");

/**
 * @param {unknown} err     The thrown value.
 * @param {string} fallback Copy to use when nothing more specific is known.
 * @returns {string} Safe, human-readable text. Never a raw provider message.
 */
export function toUserMessage(err, fallback = GENERIC) {
  // Developers still need the real thing; the user just shouldn't read it.
  if (typeof console !== "undefined") console.error("[handled]", err);

  if (!err) return fallback;
  if (typeof err === "string") return fallback; // could be anything; don't trust it

  const code = err.code ?? err.status ?? "";

  // Our own Cloud Functions author their messages for this audience.
  if (OURS.test(code) && typeof err.message === "string" && err.message.trim()) {
    return err.message.trim();
  }

  if (code && BY_CODE[code]) return BY_CODE[code];
  if (code && BY_CODE[bare(code)]) return BY_CODE[bare(code)];

  // Offline is worth naming — it is the one failure a user can actually act on.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "You appear to be offline. Check your connection.";
  }

  return fallback;
}

/**
 * Convenience for the common `catch` shape:
 *   toast(errorToast("Couldn't save the product", e))
 */
export function errorToast(title, err) {
  return { title, description: toUserMessage(err, ""), variant: "destructive" };
}

export default toUserMessage;

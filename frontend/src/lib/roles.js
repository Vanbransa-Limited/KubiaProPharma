// Central role model for tenant (pharmacy) users. Platform/operator users are
// handled separately via isPlatformUser. Roles come from the Firebase custom
// claim `role` and mirror the backend (lib/auth.ts): admin | pharmacist | cashier.
//
// Two things are derived from role here and reused across the app so there's a
// single source of truth: where a role lands after login, and which routes it
// may reach (which also drives sidebar/dock filtering).

export const TENANT_ROLES = ["admin", "manager", "pharmacist", "cashier"];

// Owner-only areas: managers (and below) never reach these.
const OWNER_ONLY = new Set(["/billing", "/settings", "/staff"]);

// Cashiers: the register + the handful of counter operations.
const CASHIER_PATHS = ["/pos", "/otc-sales", "/returns", "/shifts", "/customers"];

// Pharmacists: everything a cashier does, plus dispensing/clinical + stock lookup.
const PHARMACIST_PATHS = [
  ...CASHIER_PATHS,
  "/prescriptions",
  "/prescription-check",
  "/controlled-drugs",
  "/controlled-drug-report",
  "/products",
  "/inventory",
  "/batch-traceability",
  "/alerts",
];

// null = unrestricted (admins/owners see the full back office).
const ROLE_PATHS = {
  admin: null,
  pharmacist: new Set(PHARMACIST_PATHS),
  cashier: new Set(CASHIER_PATHS),
};

const ROLE_HOME = {
  admin: "/dashboard",
  manager: "/dashboard",
  pharmacist: "/pos",
  cashier: "/pos",
};

/** Where a role should land after login. */
export function roleHome(role) {
  return ROLE_HOME[role] || "/dashboard";
}

/** Cashiers and pharmacists get the POS-first, chrome-less experience. */
export function isWorkerRole(role) {
  return role === "cashier" || role === "pharmacist";
}

/** Whether a role may open a given top-level route. Admin: everything. */
export function canAccess(role, path) {
  if (role === "admin") return true;
  // Manager: full back office minus owner-only (billing / settings / staff).
  if (role === "manager") return !OWNER_ONLY.has(path);
  const allowed = ROLE_PATHS[role];
  if (!allowed) return false; // unknown role → least privilege
  return allowed.has(path);
}

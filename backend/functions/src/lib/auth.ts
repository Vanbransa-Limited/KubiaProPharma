import { HttpsError, CallableRequest } from "firebase-functions/v2/https";

export type Role = "admin" | "manager" | "pharmacist" | "cashier";
export type PlatformRole = "super_admin" | "support_admin" | "support_agent" | "finance_admin" | "hr_admin" | "ops_admin" | "compliance_admin";

export interface Actor {
  uid: string;
  orgId: string;
  role: Role;
  name: string;
  platformRole?: PlatformRole;
}

/**
 * Resolve the calling user into an Actor, enforcing that they are signed in and
 * carry an `orgId` + `role` custom claim. Throws HttpsError otherwise.
 */
export function requireActor(req: CallableRequest): Actor {
  const auth = req.auth;
  if (!auth) {
    throw new HttpsError("unauthenticated", "You must be signed in.");
  }
  const token = auth.token as { orgId?: string; role?: Role; name?: string; email?: string; platformRole?: PlatformRole };
  if (!token.orgId) {
    throw new HttpsError("permission-denied", "Account is not linked to an organization.");
  }
  if (!token.role) {
    throw new HttpsError("permission-denied", "Account has no assigned role.");
  }
  return {
    uid: auth.uid,
    orgId: token.orgId,
    role: token.role,
    name: token.name || token.email || auth.uid,
    platformRole: token.platformRole,
  };
}

export function requireRole(actor: Actor, ...allowed: Role[]): void {
  if (!allowed.includes(actor.role)) {
    throw new HttpsError(
      "permission-denied",
      `This action requires role: ${allowed.join(" or ")}.`,
    );
  }
}

export function requirePlatformRole(req: CallableRequest, ...allowed: PlatformRole[]) {
  const auth = req.auth;
  if (!auth) {
    throw new HttpsError("unauthenticated", "You must be signed in.");
  }
  const token = auth.token as { platformRole?: PlatformRole; name?: string; email?: string; orgId?: string; role?: Role };
  if (!token.platformRole) {
    throw new HttpsError("permission-denied", "This action requires a platform role.");
  }
  if (allowed.length > 0 && !allowed.includes(token.platformRole)) {
    throw new HttpsError("permission-denied", `This action requires platform role: ${allowed.join(" or ")}.`);
  }
  return {
    uid: auth.uid,
    orgId: token.orgId || "platform",
    role: token.role || "admin",
    name: token.name || token.email || auth.uid,
    platformRole: token.platformRole,
  };
}

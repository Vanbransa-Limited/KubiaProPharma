import { HttpsError } from "firebase-functions/v2/https";
import { db } from "./firebase";

export interface Org {
  id: string;
  name?: string;
  reportEmail?: string;
  [key: string]: unknown;
}

/** True only for the founding admin (organizations/{orgId}.owner_uid). */
export async function isOrgOwner(orgId: string, uid: string): Promise<boolean> {
  const snap = await db.collection("organizations").doc(orgId).get();
  return snap.exists && snap.data()?.owner_uid === uid;
}

/**
 * Gate an action to the pharmacy owner only. Regular admins can create users but
 * only the founding admin may change existing roles / remove members.
 */
export async function requireOrgOwner(orgId: string, uid: string): Promise<void> {
  if (!(await isOrgOwner(orgId, uid))) {
    throw new HttpsError(
      "permission-denied",
      "Only the pharmacy owner can change roles or remove members.",
    );
  }
}

/** Every organization (tenant). Scheduled jobs iterate these since the old
 *  single-tenant Base44 assumption no longer holds. */
export async function listOrgs(): Promise<Org[]> {
  const snap = await db.collection("organizations").get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as Org);
}

/**
 * Run `fn` once per org, isolating failures so one tenant's error does not stop
 * the others. Returns a per-org result/err map for logging.
 */
export async function forEachOrg<T>(
  fn: (org: Org) => Promise<T>,
): Promise<Array<{ orgId: string; result?: T; error?: string }>> {
  const orgs = await listOrgs();
  return Promise.all(
    orgs.map(async (org) => {
      try {
        return { orgId: org.id, result: await fn(org) };
      } catch (e) {
        return { orgId: org.id, error: e instanceof Error ? e.message : String(e) };
      }
    }),
  );
}

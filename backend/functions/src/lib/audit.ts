import { db, FieldValue } from "./firebase";
import { Actor } from "./auth";

/**
 * Append an audit-log entry. Accepts a transaction so it can be part of an
 * atomic write; falls back to a standalone write when no txn is given.
 */
export function writeAudit(
  actor: Actor,
  entry: {
    action: string;
    entity_type: string;
    entity_id?: string;
    details?: string;
    old_value?: unknown;
    new_value?: unknown;
  },
  t?: FirebaseFirestore.Transaction,
): void {
  const ref = db.collection("auditLogs").doc();
  const data = {
    orgId: actor.orgId,
    action: entry.action,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id ?? null,
    user_name: actor.name,
    details: entry.details ?? null,
    old_value: entry.old_value != null ? JSON.stringify(entry.old_value) : null,
    new_value: entry.new_value != null ? JSON.stringify(entry.new_value) : null,
    createdAt: FieldValue.serverTimestamp(),
    createdBy: actor.uid,
  };
  if (t) t.create(ref, data);
  else void ref.create(data);
}

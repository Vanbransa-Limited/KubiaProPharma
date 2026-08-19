import { HttpsError } from "firebase-functions/v2/https";
import { db, FieldValue } from "./firebase";

// Soft per-org guardrails for AI calls. Protects against runaway cost/abuse and
// gives an audit trail (important for clinical/safety-adjacent features).
const DAILY_CALL_CAP = 1000; // calls per org per day

const dayKey = () => new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)

/** Throw if the org has hit its daily AI call cap. Called before the model runs. */
export async function enforceAiRateLimit(orgId: string): Promise<void> {
  const snap = await db.collection("aiUsage").doc(orgId).get();
  const d = snap.data();
  if (d && d.day === dayKey() && (d.calls ?? 0) >= DAILY_CALL_CAP) {
    throw new HttpsError(
      "resource-exhausted",
      "Your organization has reached today's AI usage limit. It resets tomorrow — contact support to raise it.",
    );
  }
}

export interface AiUsageRecord {
  orgId: string;
  uid: string;
  feature: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  imageCount: number;
}

/** Increment the org's rolling daily counters and append an audit-log entry. */
export async function recordAiUsage(rec: AiUsageRecord): Promise<void> {
  const ref = db.collection("aiUsage").doc(rec.orgId);
  const day = dayKey();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const d = snap.data();
    const sameDay = d?.day === day; // reset counters on a new day
    tx.set(
      ref,
      {
        orgId: rec.orgId,
        day,
        calls: (sameDay ? d?.calls ?? 0 : 0) + 1,
        inputTokens: (sameDay ? d?.inputTokens ?? 0 : 0) + rec.inputTokens,
        outputTokens: (sameDay ? d?.outputTokens ?? 0 : 0) + rec.outputTokens,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  });

  await db.collection("aiLogs").add({
    orgId: rec.orgId,
    uid: rec.uid,
    feature: rec.feature,
    provider: rec.provider,
    model: rec.model,
    inputTokens: rec.inputTokens,
    outputTokens: rec.outputTokens,
    imageCount: rec.imageCount,
    createdAt: FieldValue.serverTimestamp(),
  });
}

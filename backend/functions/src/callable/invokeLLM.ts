import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { requireActor } from "../lib/auth";
import { GEMINI_API_KEY } from "../lib/secrets";
import { enforceAiRateLimit, recordAiUsage } from "../lib/aiUsage";

const ImageInput = z.object({
  // Either a base64 payload (optionally a data: URL) or a Storage URL to fetch.
  base64: z.string().max(12_000_000).optional(),
  url: z.string().url().max(2000).optional(),
  mediaType: z.string().regex(/^image\/(png|jpe?g|webp|gif)$/i).optional(),
});

const Input = z.object({
  prompt: z.string().min(1).max(100_000),
  system: z.string().max(20_000).optional(),
  provider: z.enum(["gemini", "anthropic"]).optional(),
  model: z.string().optional(),
  maxTokens: z.number().int().positive().max(8192).default(1024),
  temperature: z.number().min(0).max(1).optional(),
  expectJson: z.boolean().default(false),
  // Short slug for attribution in the AI audit log (e.g. "rx_scan", "product_autofill").
  feature: z.string().max(60).default("general"),
  // Vision: images sent alongside the prompt.
  images: z.array(ImageInput).max(8).optional(),
});
type Input = z.infer<typeof Input>;

interface Resolved { mediaType: string; base64: string }

/**
 * Server-side proxy for all AI features. Supports text + vision (images), keeps
 * provider keys off the client, enforces a per-org daily cap, and writes an
 * audit-log entry for every call. Any signed-in org member may call it.
 */
// Gemini only: ANTHROPIC_API_KEY has no Secret Manager entry, and a declared-but-
// missing secret fails the whole deploy. To re-enable Anthropic, create the secret
// (`firebase functions:secrets:set ANTHROPIC_API_KEY`) and add it back to this list.
export const invokeLLM = onCall(
  { secrets: [GEMINI_API_KEY] },
  async (req: CallableRequest) => {
    const actor = requireActor(req);
    const input = parse(req.data);

    await enforceAiRateLimit(actor.orgId);

    const images = await resolveImages(input.images);
    const system = input.expectJson
      ? `${input.system ?? ""}\nRespond with a single valid JSON object and nothing else.`.trim()
      : input.system;

    const provider = input.provider ?? (process.env.GEMINI_API_KEY ? "gemini" : "anthropic");
    const { text, usage, model } =
      provider === "gemini"
        ? await callGemini(input, system, images)
        : await callAnthropic(input, system, images);

    // Record usage even if JSON parsing later fails — the model call happened.
    await recordAiUsage({
      orgId: actor.orgId,
      uid: actor.uid,
      feature: input.feature,
      provider,
      model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      imageCount: images.length,
    }).catch(() => undefined);

    if (input.expectJson) {
      try {
        return { text, json: JSON.parse(extractJson(text)) };
      } catch {
        throw new HttpsError("internal", "Model did not return valid JSON.");
      }
    }
    return { text };
  },
);

async function callAnthropic(input: Input, system: string | undefined, images: Resolved[]) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new HttpsError("failed-precondition", "ANTHROPIC_API_KEY is not configured.");
  const model = input.model || "claude-sonnet-5";

  const content = [
    ...images.map((im) => ({
      type: "image" as const,
      source: { type: "base64" as const, media_type: im.mediaType, data: im.base64 },
    })),
    { type: "text" as const, text: input.prompt },
  ];

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: input.maxTokens,
      ...(input.temperature != null ? { temperature: input.temperature } : {}),
      ...(system ? { system } : {}),
      messages: [{ role: "user", content }],
    }),
  });
  if (!res.ok) throw new HttpsError("internal", `LLM error ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as {
    content?: Array<{ text?: string }>;
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  return {
    text: (data.content ?? []).map((c) => c.text ?? "").join(""),
    usage: { inputTokens: data.usage?.input_tokens ?? 0, outputTokens: data.usage?.output_tokens ?? 0 },
    model,
  };
}

async function callGemini(input: Input, system: string | undefined, images: Resolved[]) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new HttpsError("failed-precondition", "GEMINI_API_KEY is not configured.");
  const model = input.model || "gemini-2.5-flash";
  const url = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`);
  url.searchParams.set("key", apiKey);

  const parts = [
    ...images.map((im) => ({ inlineData: { mimeType: im.mediaType, data: im.base64 } })),
    { text: input.prompt },
  ];

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      generationConfig: {
        maxOutputTokens: input.maxTokens,
        ...(input.temperature != null ? { temperature: input.temperature } : {}),
        ...(input.expectJson ? { responseMimeType: "application/json" } : {}),
      },
    }),
  });
  if (!res.ok) throw new HttpsError("internal", `LLM error ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const text = (data.candidates ?? [])
    .flatMap((c) => c.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("");
  if (!text) throw new HttpsError("internal", "Model returned no text.");
  return {
    text,
    usage: {
      inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
    },
    model,
  };
}

/** Turn image inputs into { mediaType, base64 }. Storage URLs are fetched
 * server-side (host-allowlisted to block SSRF); base64/data-URLs pass through. */
async function resolveImages(images?: z.infer<typeof ImageInput>[]): Promise<Resolved[]> {
  const out: Resolved[] = [];
  for (const img of images ?? []) {
    if (img.base64) {
      const m = /^data:(image\/[a-z+]+);base64,(.*)$/i.exec(img.base64);
      out.push(m ? { mediaType: m[1], base64: m[2] } : { mediaType: img.mediaType || "image/jpeg", base64: img.base64 });
      continue;
    }
    if (img.url) {
      const host = new URL(img.url).hostname;
      const allowed =
        host === "firebasestorage.googleapis.com" ||
        host === "storage.googleapis.com" ||
        host.endsWith(".googleapis.com") ||
        host === "127.0.0.1" ||
        host === "localhost";
      if (!allowed) throw new HttpsError("invalid-argument", "Image URL host is not allowed.");
      const r = await fetch(img.url);
      if (!r.ok) throw new HttpsError("invalid-argument", "Could not fetch the image.");
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 8 * 1024 * 1024) throw new HttpsError("invalid-argument", "Image exceeds 8 MB.");
      const ct = (r.headers.get("content-type") || "image/jpeg").split(";")[0];
      out.push({ mediaType: ct, base64: buf.toString("base64") });
    }
  }
  return out;
}

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

/** Pull the first {...} block out of a response in case the model adds prose. */
function extractJson(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  return start >= 0 && end > start ? text.slice(start, end + 1) : text;
}

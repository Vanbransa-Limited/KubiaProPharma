import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { requireActor } from "../lib/auth";
import { ANTHROPIC_API_KEY, GEMINI_API_KEY } from "../lib/secrets";

const Input = z.object({
  prompt: z.string().min(1).max(100_000),
  system: z.string().max(20_000).optional(),
  provider: z.enum(["gemini", "anthropic"]).optional(),
  model: z.string().optional(),
  maxTokens: z.number().int().positive().max(8192).default(1024),
  temperature: z.number().min(0).max(1).optional(),
  // When true, the model is asked to reply with a single JSON object and the
  // parsed object is returned as `json`.
  expectJson: z.boolean().default(false),
});

/**
 * Server-side proxy for the AI features (dosage checker, prescription assistant,
 * insights) that used Base44 Core.InvokeLLM. Keeps model provider keys off the
 * client. Any signed-in org member may call it.
 */
export const invokeLLM = onCall(
  { secrets: [ANTHROPIC_API_KEY, GEMINI_API_KEY] },
  async (req: CallableRequest) => {
    requireActor(req);
    const input = parse(req.data);

    const system = input.expectJson
      ? `${input.system ?? ""}\nRespond with a single valid JSON object and nothing else.`.trim()
      : input.system;

    const provider = input.provider
      ?? (process.env.GEMINI_API_KEY ? "gemini" : "anthropic");
    const text = provider === "gemini"
      ? await callGemini(input, system)
      : await callAnthropic(input, system);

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

async function callAnthropic(input: Input, system?: string): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new HttpsError("failed-precondition", "ANTHROPIC_API_KEY is not configured.");
  }

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: input.model || "claude-sonnet-5",
        max_tokens: input.maxTokens,
        ...(input.temperature != null ? { temperature: input.temperature } : {}),
        ...(system ? { system } : {}),
        messages: [{ role: "user", content: input.prompt }],
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new HttpsError("internal", `LLM error ${res.status}: ${text}`);
    }
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
  return (data.content ?? []).map((c) => c.text ?? "").join("");
}

async function callGemini(input: Input, system?: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new HttpsError("failed-precondition", "GEMINI_API_KEY is not configured.");
  }

  const model = input.model || "gemini-2.5-flash";
  const url = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`);
  url.searchParams.set("key", apiKey);

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: input.prompt }] }],
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      generationConfig: {
        maxOutputTokens: input.maxTokens,
        ...(input.temperature != null ? { temperature: input.temperature } : {}),
        ...(input.expectJson ? { responseMimeType: "application/json" } : {}),
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new HttpsError("internal", `LLM error ${res.status}: ${text}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = (data.candidates ?? [])
    .flatMap((c) => c.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("");

  if (!text) {
    throw new HttpsError("internal", "Model returned no text.");
    }
  return text;
}

type Input = z.infer<typeof Input>;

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

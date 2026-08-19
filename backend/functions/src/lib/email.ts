import { logger } from "firebase-functions/v2";
import { stripHeaderInjection } from "./format";

const DEFAULT_FROM = "KubiaProPharma <noreply@vitakubia.com>";

export interface EmailAttachment {
  filename: string;
  content: string; // base64
}

export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

/**
 * Single email backend for the whole app (consolidates the old Gmail API,
 * Resend, and Base44 Core.SendEmail paths). Uses Resend.
 *
 * When RESEND_API_KEY is absent (local emulator), the message is logged instead
 * of sent so flows can be exercised without a real provider.
 */
export async function sendEmail(msg: EmailMessage): Promise<{ id: string; delivered: boolean }> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = (Array.isArray(msg.to) ? msg.to : [msg.to]).map(stripHeaderInjection);
  const subject = stripHeaderInjection(msg.subject);

  if (!apiKey) {
    logger.info("[email:dev] would send", { to, subject });
    return { id: "dev-noop", delivered: false };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: msg.from || DEFAULT_FROM,
      to,
      subject,
      html: msg.html,
      ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
      ...(msg.attachments?.length
        ? { attachments: msg.attachments.map((a) => ({ filename: stripHeaderInjection(a.filename), content: a.content })) }
        : {}),
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Resend API error ${res.status}: ${text}`);
  }
  const data = (await res.json()) as { id: string };
  return { id: data.id, delivered: true };
}

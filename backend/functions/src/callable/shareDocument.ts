import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { getStorage } from "firebase-admin/storage";
import { z } from "zod";
import { requireActor, requireRole } from "../lib/auth";
import { sendEmail } from "../lib/email";
import { escapeHtml, stripHeaderInjection } from "../lib/format";
import { RESEND_API_KEY } from "../lib/secrets";

const Input = z.object({
  toEmail: z.string().email(),
  subject: z.string().min(1).max(300),
  message: z.string().max(5000).optional(),
  // A Storage object path — NOT an arbitrary URL. Must live under this org's
  // prefix. This removes the SSRF hole in the old function (which fetched any
  // caller-supplied URL server-side).
  storagePath: z.string().max(1024).optional(),
  fileName: z.string().max(255).optional(),
});

export const shareDocument = onCall(
  { secrets: [RESEND_API_KEY] },
  async (req: CallableRequest) => {
    const actor = requireActor(req);
    requireRole(actor, "admin", "pharmacist");
    const input = parse(req.data);

    const attachments = [];
    if (input.storagePath) {
      const prefix = `orgs/${actor.orgId}/`;
      if (!input.storagePath.startsWith(prefix)) {
        throw new HttpsError("permission-denied", "File is outside your organization.");
      }
      const file = getStorage().bucket().file(input.storagePath);
      const [exists] = await file.exists();
      if (!exists) throw new HttpsError("not-found", "File not found.");
      const [buffer] = await file.download();
      attachments.push({
        filename: stripHeaderInjection(input.fileName || input.storagePath.split("/").pop() || "document"),
        content: buffer.toString("base64"),
      });
    }

    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222;">
<p>${escapeHtml(input.message || "Please find the attached document.")}</p>
<p style="font-size:12px;color:#888;margin-top:24px;">Sent via KubiaProPharma.</p>
</div>`;

    const result = await sendEmail({ to: input.toEmail, subject: input.subject, html, attachments });
    return { delivered: result.delivered, messageId: result.id };
  },
);

function parse(data: unknown) {
  const r = Input.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

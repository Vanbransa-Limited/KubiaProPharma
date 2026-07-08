import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { to_email, subject, message, file_url, file_name } = body;

    if (!to_email || !subject) {
      return Response.json({ error: 'Recipient email and subject are required' }, { status: 400 });
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');

    // Build MIME multipart message
    const boundary = 'pharmtrack_' + Math.random().toString(36).substring(2);
    const lines = [];

    // RFC 2047 encode subject if non-ASCII
    const encodedSubject = /^[\x00-\x7F]*$/.test(subject)
      ? subject
      : '=?UTF-8?B?' + btoa(String.fromCharCode(...new TextEncoder().encode(subject))) + '?=';

    lines.push(`To: ${to_email}`);
    lines.push(`Subject: ${encodedSubject}`);
    lines.push('MIME-Version: 1.0');
    lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
    lines.push('');

    // Text body
    lines.push(`--${boundary}`);
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push('Content-Transfer-Encoding: 8bit');
    lines.push('');
    lines.push(message || '');
    lines.push('');

    // Attachment
    if (file_url) {
      const fileResponse = await fetch(file_url);
      if (!fileResponse.ok) {
        return Response.json({ error: 'Failed to fetch uploaded file' }, { status: 500 });
      }
      const fileBuffer = await fileResponse.arrayBuffer();
      const fileBytes = new Uint8Array(fileBuffer);
      let binary = '';
      for (let i = 0; i < fileBytes.length; i++) {
        binary += String.fromCharCode(fileBytes[i]);
      }
      const base64Content = btoa(binary);

      lines.push(`--${boundary}`);
      lines.push(`Content-Type: application/octet-stream; name="${file_name || 'document'}"`);
      lines.push('Content-Transfer-Encoding: base64');
      lines.push(`Content-Disposition: attachment; filename="${file_name || 'document'}"`);
      lines.push('');
      lines.push(base64Content);
      lines.push('');
    }

    lines.push(`--${boundary}--`);

    const rawMessage = lines.join('\r\n');

    // Base64url encode the entire MIME message (UTF-8 safe)
    const messageBytes = new TextEncoder().encode(rawMessage);
    let msgBinary = '';
    for (let i = 0; i < messageBytes.length; i++) {
      msgBinary += String.fromCharCode(messageBytes[i]);
    }
    const encodedMessage = btoa(msgBinary)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encodedMessage }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      return Response.json({ error: errorData.error?.message || 'Failed to send email' }, { status: response.status });
    }

    const result = await response.json();
    return Response.json({ success: true, message_id: result.id });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
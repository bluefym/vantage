'use strict';

// Outbound email. If MAIL_WEBHOOK_URL is set, messages are POSTed there as JSON
// ({ to, subject, text }) for a relay service to deliver. Without it, outside production,
// messages are written to the server log so reset links can be followed locally.

async function sendMail({ to, subject, text }) {
  const url = process.env.MAIL_WEBHOOK_URL;
  if (url) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ to, subject, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Mail relay returned ${res.status}`);
    return;
  }
  if (process.env.NODE_ENV === 'production') {
    console.error('[mail] MAIL_WEBHOOK_URL is not set; message to %s not sent', to);
    return;
  }
  console.log(`[mail] to=${to} subject="${subject}"\n${text}`);
}

module.exports = { sendMail };

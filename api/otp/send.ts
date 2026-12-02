// Sends a one-time code by email and logs the visitor's number.
// Runs on Vercel's free Edge runtime. No npm dependencies: Redis (Upstash REST)
// and the email provider are called with fetch.

export const config = { runtime: 'edge' };

type Cmd = [string, ...(string | number)[]];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
  });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const OTP_TTL_SECONDS = 600;
const MAX_PER_IP_PER_HOUR = 10;
const MAX_PER_PHONE_PER_HOUR = 3;

async function redis(commands: Cmd[]) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('storage_not_configured');

  const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`storage_${res.status}`);
  return (await res.json()) as { result?: unknown; error?: string }[];
}

async function sha256Hex(input: string) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(input),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function sixDigits() {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return String(buffer[0] % 1_000_000).padStart(6, '0');
}

function normalizePhone(raw: string) {
  const cleaned = raw.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) {
    const digits = cleaned.slice(1);
    return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null;
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return `+${digits}`;
  return null;
}

async function countHit(key: string, ttl: number) {
  const result = await redis([
    ['INCR', key],
    ['EXPIRE', key, ttl, 'NX'],
  ]);
  return Number(result[0]?.result ?? 0);
}

function emailHtml(code: string) {
  return `<!doctype html>
<html><body style="margin:0;background:#f5f5f5;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#141418;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e7e7ea;">
        <tr><td style="font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#8a8a92;">RahulDevStack.Pro</td></tr>
        <tr><td style="padding-top:14px;font-size:20px;font-weight:600;letter-spacing:-.01em;">Your access code</td></tr>
        <tr><td style="padding-top:10px;font-size:14px;line-height:1.6;color:#55555e;">Enter this code to reveal the phone number. It expires in 10 minutes and can be used once.</td></tr>
        <tr><td align="center" style="padding:24px 0;">
          <div style="font-size:34px;font-weight:700;letter-spacing:.42em;padding:14px 0 14px 12px;background:#f4f4f6;border-radius:12px;">${code}</div>
        </td></tr>
        <tr><td style="font-size:12px;line-height:1.6;color:#8a8a92;">Didn't request this? Ignore the email — the code simply expires.</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

async function sendEmail(to: string, code: string) {
  const from =
    process.env.OTP_FROM_EMAIL || 'RahulDevStack.Pro <no-reply@rahuldevstack.pro>';
  const subject = `${code} is your RahulDevStack.Pro access code`;
  const text = `Your RahulDevStack.Pro access code is ${code}. It expires in 10 minutes and can be used once.`;

  // Primary: a Google Apps Script web app that sends through your own Gmail.
  // No third-party signup, no domain, 100 free emails/day.
  if (process.env.OTP_MAIL_WEBHOOK_URL) {
    try {
      const res = await fetch(process.env.OTP_MAIL_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          secret: process.env.OTP_MAIL_SECRET || '',
          to,
          subject,
          html: emailHtml(code),
          text,
          fromName: 'RahulDevStack.Pro',
        }),
      });
      if (!res.ok) {
        return { ok: false as const, detail: `mail_webhook_${res.status}` };
      }
      const payload = (await res.json().catch(() => ({ ok: true }))) as {
        ok?: boolean;
        error?: string;
      };
      return payload.ok === false
        ? { ok: false as const, detail: `mail_webhook_${payload.error ?? 'failed'}` }
        : { ok: true as const };
    } catch {
      return { ok: false as const, detail: 'mail_webhook_unreachable' };
    }
  }

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, html: emailHtml(code), text }),
    });
    return res.ok ? { ok: true as const } : { ok: false as const, detail: `resend_${res.status}` };
  }

  if (process.env.BREVO_API_KEY) {
    const match = from.match(/^(.*)<([^>]+)>$/);
    const sender = {
      name: match?.[1]?.trim() || 'RahulDevStack.Pro',
      email: (match?.[2] || from).trim(),
    };
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': process.env.BREVO_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: to }],
        subject,
        htmlContent: emailHtml(code),
        textContent: text,
      }),
    });
    return res.ok ? { ok: true as const } : { ok: false as const, detail: `brevo_${res.status}` };
  }

  return { ok: false as const, detail: 'email_provider_not_configured' };
}

export default async function handler(req: Request) {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let body: { phone?: unknown; email?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const phone = normalizePhone(String(body?.phone ?? ''));
  const email = String(body?.email ?? '').trim().toLowerCase();

  if (!phone) return json({ error: 'invalid_phone' }, 400);
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return json({ error: 'invalid_email' }, 400);
  }

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';

  let ipHits = 0;
  let phoneHits = 0;
  try {
    [ipHits, phoneHits] = await Promise.all([
      countHit(`otp:hit:ip:${ip}`, 3600),
      countHit(`otp:hit:phone:${phone}`, 3600),
    ]);
  } catch {
    return json({ error: 'storage_unavailable' }, 503);
  }

  if (ipHits > MAX_PER_IP_PER_HOUR) return json({ error: 'rate_limited' }, 429);
  if (phoneHits > MAX_PER_PHONE_PER_HOUR) {
    return json({ error: 'rate_limited_phone' }, 429);
  }

  const code = sixDigits();
  const secret = process.env.OTP_SECRET || 'rahuldevstack-dev-secret';
  const hash = await sha256Hex(`${code}:${phone}:${secret}`);
  const requestId = crypto.randomUUID();
  const otpKey = `otp:${requestId}`;

  const record = JSON.stringify({ phone, email, hash, tries: 0 });
  const event = JSON.stringify({
    at: new Date().toISOString(),
    event: 'otp_requested',
    phone,
    email,
    ip,
    userAgent: req.headers.get('user-agent') ?? '',
  });

  try {
    await redis([
      ['SET', otpKey, record, 'EX', OTP_TTL_SECONDS],
      ['LPUSH', 'leads', event],
      ['LTRIM', 'leads', 0, 999],
    ]);
  } catch {
    return json({ error: 'storage_unavailable' }, 503);
  }

  const sent = await sendEmail(email, code);
  if (!sent.ok) {
    try {
      await redis([['DEL', otpKey]]);
    } catch {
      /* ignore cleanup failure */
    }
    return json({ error: 'email_failed', detail: sent.detail }, 502);
  }

  return json({ ok: true, requestId, expiresIn: OTP_TTL_SECONDS });
}

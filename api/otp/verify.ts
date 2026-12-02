// Checks the emailed code and, only on success, returns the protected number.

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

const MAX_TRIES = 5;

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

export default async function handler(req: Request) {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let body: { requestId?: unknown; code?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const requestId = String(body?.requestId ?? '');
  const code = String(body?.code ?? '').trim();

  if (!/^[0-9a-f-]{20,64}$/i.test(requestId)) {
    return json({ error: 'invalid_request' }, 400);
  }
  if (!/^\d{6}$/.test(code)) return json({ error: 'invalid_code' }, 400);

  const key = `otp:${requestId}`;

  let raw: unknown;
  try {
    const result = await redis([['GET', key]]);
    raw = result[0]?.result ?? null;
  } catch {
    return json({ error: 'storage_unavailable' }, 503);
  }

  if (!raw) return json({ error: 'expired' }, 400);

  let record: { phone: string; email: string; hash: string; tries: number };
  try {
    record = JSON.parse(String(raw)) as typeof record;
  } catch {
    return json({ error: 'expired' }, 400);
  }

  if (record.tries >= MAX_TRIES) {
    try {
      await redis([['DEL', key]]);
    } catch {
      /* ignore */
    }
    return json({ error: 'too_many_attempts' }, 429);
  }

  const secret = process.env.OTP_SECRET || 'rahuldevstack-dev-secret';
  const hash = await sha256Hex(`${code}:${record.phone}:${secret}`);

  if (hash !== record.hash) {
    record.tries += 1;
    try {
      await redis([['SET', key, JSON.stringify(record), 'KEEPTTL']]);
    } catch {
      /* ignore */
    }
    return json(
      { error: 'invalid_code', attemptsLeft: Math.max(0, MAX_TRIES - record.tries) },
      400,
    );
  }

  const contactPhone = (process.env.CONTACT_PHONE || '').trim();
  if (!contactPhone) return json({ error: 'contact_unconfigured' }, 500);

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';

  try {
    await redis([
      ['DEL', key],
      [
        'LPUSH',
        'leads',
        JSON.stringify({
          at: new Date().toISOString(),
          event: 'otp_verified',
          phone: record.phone,
          email: record.email,
          ip,
        }),
      ],
      ['LTRIM', 'leads', 0, 999],
    ]);
  } catch {
    /* the code was valid; failing to log should not block the reveal */
  }

  return json({ ok: true, phone: contactPhone });
}

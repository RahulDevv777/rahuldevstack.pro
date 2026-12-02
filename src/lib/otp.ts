// Client for the phone-reveal OTP endpoints (api/otp/*). The protected number
// is only ever returned by the server after a valid code, so it never ships in
// the public JavaScript bundle.

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(
  /\/$/,
  '',
) ?? '';

export type OtpErrorCode =
  | 'invalid_phone'
  | 'invalid_email'
  | 'invalid_request'
  | 'invalid_code'
  | 'expired'
  | 'too_many_attempts'
  | 'rate_limited'
  | 'rate_limited_phone'
  | 'storage_unavailable'
  | 'email_provider_not_configured'
  | 'email_failed'
  | 'contact_unconfigured'
  | 'bad_request'
  | 'network'
  | 'unknown';

export class OtpError extends Error {
  code: OtpErrorCode;
  attemptsLeft?: number;

  constructor(code: OtpErrorCode, attemptsLeft?: number) {
    super(code);
    this.name = 'OtpError';
    this.code = code;
    this.attemptsLeft = attemptsLeft;
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/otp/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new OtpError('network');
  }

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    attemptsLeft?: number;
  };

  if (!response.ok) {
    throw new OtpError(
      (data.error as OtpErrorCode) ?? 'unknown',
      data.attemptsLeft,
    );
  }

  return data as T;
}

export async function sendOtp(phone: string, email: string) {
  return post<{ ok: true; requestId: string; expiresIn: number }>('send', {
    phone,
    email,
  });
}

export async function verifyOtp(requestId: string, code: string) {
  return post<{ ok: true; phone: string }>('verify', { requestId, code });
}

export function otpErrorMessage(error: unknown) {
  const code = error instanceof OtpError ? error.code : 'unknown';
  switch (code) {
    case 'invalid_phone':
      return 'Enter a valid number, including the country code.';
    case 'invalid_email':
      return 'That email address does not look right.';
    case 'invalid_code':
      return typeof error === 'object' &&
        error !== null &&
        'attemptsLeft' in error &&
        typeof error.attemptsLeft === 'number'
        ? `Wrong code. ${error.attemptsLeft} ${
            error.attemptsLeft === 1 ? 'try' : 'tries'
          } left.`
        : 'That code is not correct.';
    case 'expired':
      return 'That code expired. Request a new one.';
    case 'too_many_attempts':
      return 'Too many wrong tries. Request a new code.';
    case 'rate_limited':
    case 'rate_limited_phone':
      return 'Too many requests. Please try again in an hour.';
    case 'email_failed':
    case 'email_provider_not_configured':
      return 'The email could not be sent right now. Try again in a minute.';
    case 'contact_unconfigured':
      return 'The number is not configured yet. Please use email.';
    case 'storage_unavailable':
    case 'network':
      return 'The verification service is unavailable. Try again shortly.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

export function formatPhone(value: string) {
  const digits = value.replace(/[^\d]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return value;
}

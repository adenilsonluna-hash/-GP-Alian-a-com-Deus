import type { VerificationChannel } from '../types/userAccess';

const EMAIL_REGEX = /^[^\s@<>()[\]\\,;:\s"]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export function sanitizeFullName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\r\n\t\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

export function validateFullName(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const clean = sanitizeFullName(raw);
  if (clean.length < 3) {
    return { ok: false, error: 'Informe seu nome completo (mínimo de 3 caracteres).' };
  }
  return { ok: true, value: clean };
}

export function extractPhoneDigits(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\D+/g, '').slice(0, 15);
}

/**
 * Formats Brazilian phone numbers progressively as the user types:
 * 10 digits -> (11) 3456-7890
 * 11 digits -> (11) 98765-4321
 */
export function formatBrazilianPhoneInput(raw: string): string {
  let digits = extractPhoneDigits(raw);
  if (digits.startsWith('55') && digits.length >= 12 && digits.length <= 13) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Normalizes a Brazilian or international mobile/phone number to E.164 (+55...).
 */
export function normalizePhoneE164(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  const digits = extractPhoneDigits(trimmed);
  if (!digits) {
    return { ok: false, error: 'Informe um número de celular com DDD.' };
  }

  // Already has international '+' prefix with 10-15 digits
  if (trimmed.startsWith('+')) {
    if (digits.length < 10 || digits.length > 15) {
      return { ok: false, error: 'Número de celular inválido. Verifique o código do país e DDD.' };
    }
    return { ok: true, value: `+${digits}` };
  }

  // Brazilian local format: 10 (landline/legacy) or 11 (mobile with 9) digits -> prepend +55
  if (digits.length === 10 || digits.length === 11) {
    return { ok: true, value: `+55${digits}` };
  }

  // Brazilian number already containing country code 55 (12 or 13 digits)
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    return { ok: true, value: `+${digits}` };
  }

  return {
    ok: false,
    error: 'Informe um celular válido com DDD (ex.: (11) 99999-9999).',
  };
}

export function normalizeEmail(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Informe um endereço de e-mail válido.' };
  }
  const clean = raw.trim().toLowerCase().slice(0, 160);
  if (!clean || !EMAIL_REGEX.test(clean)) {
    return { ok: false, error: 'Informe um endereço de e-mail válido (ex.: nome@email.com).' };
  }
  return { ok: true, value: clean };
}

export function sanitizeOtpCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\D+/g, '').slice(0, 6);
}

export function isValidVerificationChannel(raw: unknown): raw is 'sms' | 'email' {
  return raw === 'sms' || raw === 'email';
}

export function maskPhoneNumber(e164: string | null | undefined): string | null {
  if (!e164) return null;
  const digits = extractPhoneDigits(e164);
  if (digits.length < 6) return '****';
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    const local = digits.slice(2);
    const ddd = local.slice(0, 2);
    const first = local.slice(2, 3);
    const last4 = local.slice(-4);
    return `(${ddd}) ${first}****-${last4}`;
  }
  return `+${digits.slice(0, 2)} ****-${digits.slice(-4)}`;
}

export function maskEmailAddress(email: string | null | undefined): string | null {
  if (!email || !email.includes('@')) return null;
  const [local, domain] = email.split('@');
  if (!local || !domain) return null;
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function escapeHtmlForEmail(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

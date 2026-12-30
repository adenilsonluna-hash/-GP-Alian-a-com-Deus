import type { GroupCouple } from '../types/calendar';

export interface MatchedMemberInfo {
  coupleId: string;
  memberName: string;
  coupleNames: string;
  matchedField: 'spouse1' | 'spouse2' | 'couple';
  phoneDigits: string;
  phoneE164: string;
  registrationCode?: string;
}

/**
 * Normalizes any Brazilian phone representation into local DDD + number digits
 * (10 or 11 digits, e.g. "00999990000").
 * Handles formatted inputs such as "(00) 99999-0000", "+55 00 99999-0000",
 * "5500999990000", "000999990000", and "00999990000".
 */
export function normalizeBrazilianPhoneDigits(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let digits = raw.replace(/\D+/g, '');
  if (!digits) return '';

  // Strip Brazilian country code +55 when present (12 or 13 total digits)
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }

  // Strip trunk prefix '0' before DDD when present (11 or 12 total digits)
  if (digits.startsWith('0') && (digits.length === 11 || digits.length === 12)) {
    digits = digits.slice(1);
  }

  return digits;
}

/**
 * Keeps the login input strictly in the clean DDD+number digits format (e.g. "00999990000"),
 * while gracefully normalizing pasted strings such as "(00) 99999-0000" or "+55 00 99999-0000".
 */
export function sanitizePhoneLoginInput(raw: string): string {
  let digits = raw.replace(/\D+/g, '');
  if (digits.startsWith('55') && digits.length >= 12 && digits.length <= 13) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length >= 11 && digits.length <= 12) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 11);
}

/**
 * Validates that a phone number contains a valid Brazilian DDD + number (10 or 11 digits).
 */
export function validateMemberLoginPhone(
  raw: unknown
): { ok: true; digits: string; e164: string } | { ok: false; error: string } {
  const digits = normalizeBrazilianPhoneDigits(raw);
  if (!digits) {
    return {
      ok: false,
      error: 'Digite seu número de telefone com DDD (modelo: 00999990000).',
    };
  }

  if (digits.length !== 10 && digits.length !== 11) {
    return {
      ok: false,
      error: 'Informe o telefone completo com DDD e apenas números (modelo: 00999990000).',
    };
  }

  // Valid Brazilian DDDs never contain 0 (range 11..99 excluding *0)
  const ddd = digits.slice(0, 2);
  if (ddd[0] === '0' || ddd[1] === '0') {
    return {
      ok: false,
      error: 'DDD inválido. Informe seu telefone com DDD (modelo: 00999990000).',
    };
  }

  return {
    ok: true,
    digits,
    e164: `+55${digits}`,
  };
}

function isCoupleActiveForPriority(couple: GroupCouple): boolean {
  return couple.active !== false && couple.groupStatus !== 'afastado';
}

function tryMatchCouplePhone(
  couple: GroupCouple,
  targetDigits: string
): MatchedMemberInfo | null {
  if (!couple || typeof couple !== 'object') return null;
  const coupleNames = typeof couple.names === 'string' ? couple.names.trim() : '';

  const s1Phone = normalizeBrazilianPhoneDigits(couple.spouse1?.phone);
  if (s1Phone && s1Phone === targetDigits) {
    const spouseName = couple.spouse1?.name?.trim() || coupleNames || 'Membro';
    return {
      coupleId: couple.id,
      memberName: spouseName,
      coupleNames: coupleNames || spouseName,
      matchedField: 'spouse1',
      phoneDigits: targetDigits,
      phoneE164: `+55${targetDigits}`,
      registrationCode: couple.spouse1?.registrationCode || couple.registrationCode,
    };
  }

  const s2Phone = normalizeBrazilianPhoneDigits(couple.spouse2?.phone);
  if (s2Phone && s2Phone === targetDigits) {
    const spouseName = couple.spouse2?.name?.trim() || coupleNames || 'Membro';
    return {
      coupleId: couple.id,
      memberName: spouseName,
      coupleNames: coupleNames || spouseName,
      matchedField: 'spouse2',
      phoneDigits: targetDigits,
      phoneE164: `+55${targetDigits}`,
      registrationCode: couple.spouse2?.registrationCode || couple.registrationCode,
    };
  }

  const primaryPhone = normalizeBrazilianPhoneDigits(couple.phone);
  if (primaryPhone && primaryPhone === targetDigits) {
    const displayName = coupleNames || couple.spouse1?.name?.trim() || 'Membro';
    return {
      coupleId: couple.id,
      memberName: displayName,
      coupleNames: coupleNames || displayName,
      matchedField: 'couple',
      phoneDigits: targetDigits,
      phoneE164: `+55${targetDigits}`,
      registrationCode: couple.registrationCode,
    };
  }

  return null;
}

/**
 * Searches the Membros registry (GroupCouple[]) for a matching normalized phone number.
 * Checks spouse1.phone, spouse2.phone, and couple.phone, preferring active members first.
 */
export function findMemberByPhone(
  couples: GroupCouple[],
  rawPhone: unknown
): MatchedMemberInfo | null {
  if (!Array.isArray(couples) || couples.length === 0) return null;
  const validated = validateMemberLoginPhone(rawPhone);
  if (!validated.ok) return null;

  let fallbackMatch: MatchedMemberInfo | null = null;

  for (const couple of couples) {
    const match = tryMatchCouplePhone(couple, validated.digits);
    if (!match) continue;
    if (isCoupleActiveForPriority(couple)) {
      return match;
    }
    if (!fallbackMatch) {
      fallbackMatch = match;
    }
  }

  return fallbackMatch;
}

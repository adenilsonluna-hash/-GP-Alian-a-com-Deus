import { CoupleSpouseInfo, GroupCouple } from '../types/calendar';

export const REGISTRATION_CODE_MIN_DIGITS = 3;
export const REGISTRATION_CODE_MAX_DIGITS = 12;

export type SpouseSlot = 'spouse1' | 'spouse2';

/**
 * Strips any non-numeric characters and enforces maximum digit length
 * for live input handling in numeric code fields.
 */
export function sanitizeNumericCodeInput(raw: string): string {
  const digits = raw.replace(/\D+/g, '');
  return digits.slice(0, REGISTRATION_CODE_MAX_DIGITS);
}

/**
 * Formats a positive numeric string or number into a zero-padded numeric
 * registration code (e.g. "1" -> "001", "12" -> "012", "105" -> "105", "1002" -> "1002").
 * Used for default/auto-generated sequential codes.
 */
export function formatRegistrationCode(raw: string | number | undefined | null): string {
  if (raw === undefined || raw === null) return '';
  const digits = String(raw).replace(/\D+/g, '');
  if (!digits) return '';
  const num = Number.parseInt(digits, 10);
  if (!Number.isFinite(num) || num <= 0) return '';
  return String(num).padStart(REGISTRATION_CODE_MIN_DIGITS, '0');
}

/**
 * Returns the displayed numeric registration code verbatim if set,
 * or falls back to a formatted sequential code based on index.
 */
export function getDisplayRegistrationCode(
  code: string | undefined | null,
  fallbackNumber?: number
): string {
  const cleaned = sanitizeNumericCodeInput(code ?? '');
  if (cleaned) return cleaned;
  if (fallbackNumber !== undefined) {
    return formatRegistrationCode(fallbackNumber);
  }
  return '';
}

/**
 * Parses a registration code into its non-negative integer value, or null if empty/invalid.
 */
export function parseRegistrationCodeNumber(code: string | undefined | null): number | null {
  if (!code) return null;
  const digits = code.replace(/\D+/g, '');
  if (!digits) return null;
  const num = Number.parseInt(digits, 10);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

/**
 * Splits a legacy combined couple name (e.g. "Carlos e Ana" or "João & Maria")
 * into individual spouse 1 and spouse 2 names.
 */
export function splitCoupleSpouseNames(names: string): {
  spouse1Name: string;
  spouse2Name: string;
} {
  const trimmed = names.trim();
  if (!trimmed) return { spouse1Name: '', spouse2Name: '' };
  const parts = trimmed
    .split(/\s+e\s+|\s*&\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return { spouse1Name: trimmed, spouse2Name: '' };
  }
  return {
    spouse1Name: parts[0],
    spouse2Name: parts.slice(1).join(' e '),
  };
}

/**
 * Extracts individual numeric registration codes for spouse 1 and spouse 2 of a couple.
 * Family members intentionally do NOT receive codes.
 */
export function getCoupleSpouseCodes(
  couple: Pick<GroupCouple, 'registrationCode' | 'spouse1' | 'spouse2'>
): { spouse1Code: string; spouse2Code: string } {
  const spouse1Code = sanitizeNumericCodeInput(
    couple.spouse1?.registrationCode ?? couple.registrationCode ?? ''
  );
  const spouse2Code = couple.spouse2?.name?.trim()
    ? sanitizeNumericCodeInput(couple.spouse2.registrationCode ?? '')
    : '';
  return { spouse1Code, spouse2Code };
}

/**
 * Formats a compact linked display of a couple's individual codes (e.g. "001 · 002" or "001").
 */
export function formatCoupleCodesSummary(
  couple: Pick<GroupCouple, 'registrationCode' | 'spouse1' | 'spouse2'>,
  fallbackNumber?: number
): string {
  const { spouse1Code, spouse2Code } = getCoupleSpouseCodes(couple);
  const first = spouse1Code || (fallbackNumber !== undefined ? formatRegistrationCode(fallbackNumber) : '');
  if (first && spouse2Code) return `${first} · ${spouse2Code}`;
  return first || spouse2Code;
}

/**
 * Computes the next sequential zero-padded numeric registration code across ALL
 * individual spouse codes and couple codes (e.g. if 001..016 are used, returns "017").
 */
export function getNextRegistrationCode(
  couples: Pick<GroupCouple, 'registrationCode' | 'spouse1' | 'spouse2'>[]
): string {
  let maxCode = 0;
  for (const couple of couples) {
    const candidates = [
      couple.spouse1?.registrationCode,
      couple.spouse2?.registrationCode,
      couple.registrationCode,
    ];
    for (const raw of candidates) {
      const parsed = parseRegistrationCodeNumber(raw);
      if (parsed !== null && parsed > maxCode) {
        maxCode = parsed;
      }
    }
  }
  return formatRegistrationCode(maxCode + 1);
}

/**
 * Computes the next two consecutive zero-padded numeric registration codes
 * for a new couple (e.g. ["017", "018"] for 1º Membro and 2º Membro).
 */
export function getNextSpouseRegistrationCodes(
  couples: Pick<GroupCouple, 'registrationCode' | 'spouse1' | 'spouse2'>[]
): [string, string] {
  const first = getNextRegistrationCode(couples);
  const firstNum = parseRegistrationCodeNumber(first) ?? 1;
  const second = formatRegistrationCode(firstNum + 1);
  return [first, second];
}

/**
 * Ensures every couple has individual spouse1 (and spouse2 when present) records
 * with individual numeric registration codes (e.g. esposo 001, esposa 002).
 *
 * - Preserves any existing user-defined numeric code verbatim (never overwrites or re-pads it).
 * - Migrates legacy single-code couples by moving couple.registrationCode onto spouse1
 *   and assigning spouse2 the next available sequential code.
 * - Never assigns registration codes to familyMembers (filhos/familiares).
 */
export function ensureCoupleRegistrationCodes(couples: GroupCouple[]): GroupCouple[] {
  const used = new Set<number>();

  // Pass 1: Normalize spouse structures and collect all existing user-defined numeric codes.
  const prepared = couples.map((couple) => {
    const legacySplit =
      !couple.spouse1 && !couple.spouse2 ? splitCoupleSpouseNames(couple.names) : null;

    const baseSpouse1: CoupleSpouseInfo | undefined = couple.spouse1
      ? { ...couple.spouse1 }
      : legacySplit?.spouse1Name
        ? {
            name: legacySplit.spouse1Name,
            phone: couple.phone,
            showBirthdayInCalendar: true,
          }
        : undefined;

    const baseSpouse2: CoupleSpouseInfo | undefined = couple.spouse2?.name?.trim()
      ? { ...couple.spouse2 }
      : legacySplit?.spouse2Name
        ? {
            name: legacySplit.spouse2Name,
            showBirthdayInCalendar: true,
          }
        : undefined;

    const rawS1Code = sanitizeNumericCodeInput(
      baseSpouse1?.registrationCode ?? couple.registrationCode ?? ''
    );
    const rawS2Code = baseSpouse2
      ? sanitizeNumericCodeInput(baseSpouse2.registrationCode ?? '')
      : '';

    if (rawS1Code) {
      const n1 = parseRegistrationCodeNumber(rawS1Code);
      if (n1 !== null) used.add(n1);
    }
    if (rawS2Code) {
      const n2 = parseRegistrationCodeNumber(rawS2Code);
      if (n2 !== null) used.add(n2);
    }

    return {
      couple,
      spouse1: baseSpouse1 ? { ...baseSpouse1, registrationCode: rawS1Code } : undefined,
      spouse2: baseSpouse2 ? { ...baseSpouse2, registrationCode: rawS2Code } : undefined,
    };
  });

  // Pass 2: Sequentially backfill any missing individual spouse codes without touching familyMembers.
  let nextNum = 1;
  const takeNextCode = (): string => {
    while (used.has(nextNum)) {
      nextNum += 1;
    }
    used.add(nextNum);
    const assigned = formatRegistrationCode(nextNum);
    nextNum += 1;
    return assigned;
  };

  return prepared.map(({ couple, spouse1, spouse2 }) => {
    let finalSpouse1 = spouse1;
    let finalSpouse2 = spouse2;

    if (finalSpouse1) {
      if (!finalSpouse1.registrationCode) {
        finalSpouse1 = { ...finalSpouse1, registrationCode: takeNextCode() };
      }
    }

    if (finalSpouse2) {
      if (!finalSpouse2.registrationCode) {
        finalSpouse2 = { ...finalSpouse2, registrationCode: takeNextCode() };
      }
    }

    const primaryCoupleCode =
      finalSpouse1?.registrationCode ||
      sanitizeNumericCodeInput(couple.registrationCode ?? '') ||
      takeNextCode();

    return {
      ...couple,
      registrationCode: primaryCoupleCode,
      ...(finalSpouse1 ? { spouse1: finalSpouse1 } : {}),
      ...(finalSpouse2 ? { spouse2: finalSpouse2 } : {}),
    };
  });
}

export interface RegistrationCodeValidationResult {
  valid: boolean;
  formatted: string;
  error?: string;
  duplicateCoupleName?: string;
}

/**
 * Validates a user-provided individual numeric registration code.
 * Allows editing freely to any numeric string (preserving exact digits typed, e.g. "001", "5", "202701").
 * Reports duplicateCoupleName (the matching person's name) as an informational warning without blocking.
 */
export function validateRegistrationCode(
  rawCode: string,
  couples: Pick<GroupCouple, 'id' | 'registrationCode' | 'names' | 'spouse1' | 'spouse2'>[],
  excludeCoupleId?: string | null,
  excludeSlot?: SpouseSlot,
  partnerCodeInForm?: string
): RegistrationCodeValidationResult {
  const digits = sanitizeNumericCodeInput(rawCode);
  if (!digits) {
    return {
      valid: false,
      formatted: '',
      error: 'Informe um código numérico (ex.: 001).',
    };
  }

  const num = parseRegistrationCodeNumber(digits);

  // Check if the other spouse in the same form has the exact same numeric code
  const partnerDigits = sanitizeNumericCodeInput(partnerCodeInForm ?? '');
  if (
    partnerDigits &&
    (partnerDigits === digits ||
      (num !== null && parseRegistrationCodeNumber(partnerDigits) === num))
  ) {
    return {
      valid: true,
      formatted: digits,
      duplicateCoupleName: 'outro cônjuge neste cadastro',
    };
  }

  let duplicateOwner: string | undefined;
  for (const c of couples) {
    const isSameCouple = Boolean(excludeCoupleId && c.id === excludeCoupleId);

    // Check spouse 1 (or legacy couple.registrationCode)
    if (!(isSameCouple && (!excludeSlot || excludeSlot === 'spouse1'))) {
      const s1Code = sanitizeNumericCodeInput(
        c.spouse1?.registrationCode ?? c.registrationCode ?? ''
      );
      if (
        s1Code &&
        (s1Code === digits || (num !== null && parseRegistrationCodeNumber(s1Code) === num))
      ) {
        duplicateOwner = c.spouse1?.name || c.names;
        break;
      }
    }

    // Check spouse 2
    if (c.spouse2?.name?.trim() && !(isSameCouple && (!excludeSlot || excludeSlot === 'spouse2'))) {
      const s2Code = sanitizeNumericCodeInput(c.spouse2.registrationCode ?? '');
      if (
        s2Code &&
        (s2Code === digits || (num !== null && parseRegistrationCodeNumber(s2Code) === num))
      ) {
        duplicateOwner = c.spouse2.name;
        break;
      }
    }
  }

  return {
    valid: true,
    formatted: digits,
    ...(duplicateOwner ? { duplicateCoupleName: duplicateOwner } : {}),
  };
}

function getCouplePrimarySortNumber(
  couple: Pick<GroupCouple, 'registrationCode' | 'spouse1' | 'spouse2'>
): number | null {
  const nums = [
    parseRegistrationCodeNumber(couple.spouse1?.registrationCode),
    parseRegistrationCodeNumber(couple.spouse2?.registrationCode),
    parseRegistrationCodeNumber(couple.registrationCode),
  ].filter((n): n is number => n !== null);
  if (nums.length === 0) return null;
  return Math.min(...nums);
}

/**
 * Automatically sorts couples in ascending numeric order of their lowest individual
 * spouse registration code (e.g. 001/002, 003/004, 005/006, ..., 010/011).
 * Couples without a valid numeric code are placed at the end.
 * Ties are broken deterministically by raw code string, then by couple names (pt-BR).
 */
export function sortCouplesByRegistrationCode(couples: GroupCouple[]): GroupCouple[] {
  return [...couples].sort((a, b) => {
    const numA = getCouplePrimarySortNumber(a);
    const numB = getCouplePrimarySortNumber(b);

    if (numA !== null && numB !== null && numA !== numB) {
      return numA - numB;
    }
    if (numA !== null && numB === null) return -1;
    if (numA === null && numB !== null) return 1;

    const rawA = sanitizeNumericCodeInput(
      a.spouse1?.registrationCode ?? a.registrationCode ?? ''
    );
    const rawB = sanitizeNumericCodeInput(
      b.spouse1?.registrationCode ?? b.registrationCode ?? ''
    );
    if (rawA !== rawB) {
      return rawA.localeCompare(rawB, 'pt-BR');
    }

    return a.names.localeCompare(b.names, 'pt-BR');
  });
}

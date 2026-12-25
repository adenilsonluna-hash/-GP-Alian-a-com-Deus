import { BirthdayMember, GroupCouple } from '../types/calendar';

export function buildCoupleDisplayName(spouse1Name: string, spouse2Name?: string): string {
  const s1 = spouse1Name.trim();
  const s2 = (spouse2Name ?? '').trim();
  if (s1 && s2) return `${s1} e ${s2}`;
  return s1 || s2;
}

export function extractFirstName(fullName?: string): string {
  const trimmed = (fullName ?? '').trim();
  if (!trimmed) return '';
  return trimmed.split(/\s+/)[0] ?? '';
}

export function formatFirstNamesDisplay(rawName?: string): string {
  const trimmed = (rawName ?? '').trim();
  if (!trimmed) return '';
  const parts = trimmed
    .split(/\s+e\s+|\s*&\s*/i)
    .map((part) => extractFirstName(part))
    .filter(Boolean);
  if (parts.length === 0) return trimmed;
  if (parts.length === 1) return parts[0];
  return `${parts[0]} e ${parts[1]}`;
}

export function getCoupleFirstNames(
  couple: Pick<GroupCouple, 'names' | 'spouse1' | 'spouse2'>
): string {
  const s1 = extractFirstName(couple.spouse1?.name);
  const s2 = extractFirstName(couple.spouse2?.name);
  if (s1 && s2) return `${s1} e ${s2}`;
  if (s1) return s1;
  return formatFirstNamesDisplay(couple.names);
}

export function getCoupleSpouseFirstNames(
  couple: Pick<GroupCouple, 'names' | 'spouse1' | 'spouse2'>
): [string, string] | null {
  const s1 = extractFirstName(couple.spouse1?.name);
  const s2 = extractFirstName(couple.spouse2?.name);
  if (s1 && s2) return [s1, s2];
  const parts = (couple.names ?? '')
    .trim()
    .split(/\s+e\s+|\s*&\s*/i)
    .map((part) => extractFirstName(part))
    .filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts[1]];
  return null;
}

export type BirthDateFormatMode = 'day-month' | 'full';

function isValidCalendarDay(day: number, month: number, year = 2024): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(year, month - 1, day);
  return (
    check.getFullYear() === year &&
    check.getMonth() === month - 1 &&
    check.getDate() === day
  );
}

export function parseFullBirthDate(
  input?: string
): { day: number; month: number; year: number } | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (year >= 1900 && year <= 2099 && isValidCalendarDay(day, month, year)) {
      return { day, month, year };
    }
    return null;
  }

  const brMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]);
    const year = Number(brMatch[3]);
    if (year >= 1900 && year <= 2099 && isValidCalendarDay(day, month, year)) {
      return { day, month, year };
    }
    return null;
  }

  return null;
}

/** Accepts either DD/MM (day and month) or DD/MM/AAAA / YYYY-MM-DD (day, month, and year) */
export function parseFlexibleBirthDate(
  input?: string
): { day: number; month: number; year?: number; mode: BirthDateFormatMode } | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const full = parseFullBirthDate(trimmed);
  if (full) {
    return { ...full, mode: 'full' };
  }

  const dayMonthMatch = /^(\d{1,2})\/(\d{1,2})$/.exec(trimmed);
  if (dayMonthMatch) {
    const day = Number(dayMonthMatch[1]);
    const month = Number(dayMonthMatch[2]);
    if (isValidCalendarDay(day, month)) {
      return { day, month, mode: 'day-month' };
    }
  }

  return null;
}

export function detectBirthDateMode(input?: string): BirthDateFormatMode {
  const parsed = parseFlexibleBirthDate(input);
  if (parsed?.mode === 'day-month') return 'day-month';
  return 'full';
}

export function parseFlexibleDayMonth(
  input?: string
): { day: number; month: number } | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (isValidCalendarDay(day, month, year)) {
      return { day, month };
    }
    return null;
  }

  const brMatch = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(trimmed);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]);
    const year = brMatch[3] && brMatch[3].length === 4 ? Number(brMatch[3]) : 2024;
    if (isValidCalendarDay(day, month, year)) {
      return { day, month };
    }
    return null;
  }

  return null;
}

/** Formats any birth date strictly as DD/MM for reports and public exposures */
export function formatBirthDateBr(input?: string): string {
  if (!input) return '';
  const dm = parseFlexibleDayMonth(input);
  if (dm) {
    return `${String(dm.day).padStart(2, '0')}/${String(dm.month).padStart(2, '0')}`;
  }
  return input.trim();
}

/** Preserves DD/MM/AAAA when year is present, or DD/MM when only day/month is saved */
export function formatFullBirthDateBr(input?: string): string {
  if (!input) return '';
  const full = parseFullBirthDate(input);
  if (full) {
    return `${String(full.day).padStart(2, '0')}/${String(full.month).padStart(2, '0')}/${full.year}`;
  }
  return formatBirthDateBr(input);
}

export function formatDayMonthInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function formatFullDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function formatBirthDateByMode(raw: string, mode: BirthDateFormatMode): string {
  return mode === 'day-month' ? formatDayMonthInput(raw) : formatFullDateInput(raw);
}

export function formatBirthdayMemberShort(
  member: Pick<BirthdayMember, 'name' | 'day' | 'month'>,
  includeDate = true
): string {
  const cleanedName = (member.name ?? '')
    .replace(/\s*\(\d{1,2}(?:\/\d{1,2}(?:\/\d{2,4})?)?\)\s*/g, ' ')
    .trim();
  const shortName = formatFirstNamesDisplay(cleanedName);
  if (!includeDate) return shortName;
  const dd = String(member.day).padStart(2, '0');
  const mm = String(member.month).padStart(2, '0');
  return `${shortName} (${dd}/${mm})`;
}

export function formatBirthdayNoteShort(note?: string): string | undefined {
  if (!note) return undefined;
  const trimmed = note.trim();
  if (!trimmed) return undefined;
  const couplePrefixMatch = /^Casal:\s*(.+)$/i.exec(trimmed);
  if (couplePrefixMatch) {
    return `Casal: ${formatFirstNamesDisplay(couplePrefixMatch[1])}`;
  }
  return trimmed;
}

export function formatCoupleBirthdaysShort(
  couple: Pick<GroupCouple, 'spouse1' | 'spouse2'>
): string {
  const parts: string[] = [];
  if (couple.spouse1?.birthDate) {
    const dm = formatBirthDateBr(couple.spouse1.birthDate);
    const fn = extractFirstName(couple.spouse1.name);
    if (dm) parts.push(fn ? `${fn} ${dm}` : dm);
  }
  if (couple.spouse2?.birthDate) {
    const dm = formatBirthDateBr(couple.spouse2.birthDate);
    const fn = extractFirstName(couple.spouse2.name);
    if (dm) parts.push(fn ? `${fn} ${dm}` : dm);
  }
  return parts.join(' · ');
}

import { BIBLICAL_ERAS, READING_PLAN_365, getEraById } from '../data/readingPlan365';
import { AppSettings, BiblicalEraId, MonthMeta, ReadingDay } from '../types/calendar';

export interface MappedReadingDate {
  iso: string;
  year: number;
  month: number;
  day: number;
  shortLabel: string;
}

export interface EraProgressStat {
  eraId: BiblicalEraId;
  name: string;
  shortName: string;
  total: number;
  completed: number;
  percent: number;
}

export interface ReadingStats {
  total: number;
  completedCount: number;
  remainingCount: number;
  percent: number;
  currentStreak: number;
  longestStreak: number;
  nextUnreadDay: number | null;
  eraProgress: EraProgressStat[];
}

export interface ReadingFilterOptions {
  search: string;
  status: 'all' | 'pending' | 'completed';
  eraId: 'all' | BiblicalEraId;
  month: 'all' | number;
  startDateIso: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function getDateForReadingDay(startDateIso: string, dayNumber: number): MappedReadingDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDateIso);
  const baseYear = match ? Number(match[1]) : 2027;
  const baseMonth = match ? Number(match[2]) : 1;
  const baseDay = match ? Number(match[3]) : 1;

  const dt = new Date(Date.UTC(baseYear, baseMonth - 1, baseDay + (dayNumber - 1)));
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + 1;
  const day = dt.getUTCDate();
  return {
    iso: `${year}-${pad2(month)}-${pad2(day)}`,
    year,
    month,
    day,
    shortLabel: `${pad2(day)}/${pad2(month)}`,
  };
}

export function toggleReadingDay(completedDays: number[], day: number): number[] {
  if (day < 1 || day > 365) return completedDays;
  const set = new Set(completedDays);
  if (set.has(day)) {
    set.delete(day);
  } else {
    set.add(day);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function setDaysCompleted(
  completedDays: number[],
  targetDays: number[],
  markCompleted: boolean
): number[] {
  const set = new Set(completedDays);
  for (const d of targetDays) {
    if (d < 1 || d > 365) continue;
    if (markCompleted) set.add(d);
    else set.delete(d);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function computeReadingStats(completedDays: number[]): ReadingStats {
  const total = READING_PLAN_365.length;
  const validSet = new Set(completedDays.filter((d) => d >= 1 && d <= total));
  const sorted = Array.from(validSet).sort((a, b) => a - b);
  const completedCount = sorted.length;
  const remainingCount = total - completedCount;
  const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  let nextUnreadDay: number | null = null;
  for (let d = 1; d <= total; d++) {
    if (!validSet.has(d)) {
      nextUnreadDay = d;
      break;
    }
  }

  // Compute longest consecutive streak and active streak ending at the highest completed day
  let longestStreak = 0;
  let running = 0;
  let prev = -1;
  for (const d of sorted) {
    if (d === prev + 1) {
      running++;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prev = d;
  }

  let currentStreak = 0;
  if (sorted.length > 0) {
    const highest = sorted[sorted.length - 1];
    let cursor = highest;
    while (validSet.has(cursor)) {
      currentStreak++;
      cursor--;
    }
  }

  const eraProgress: EraProgressStat[] = BIBLICAL_ERAS.map((era) => {
    const eraTotal = era.dayEnd - era.dayStart + 1;
    let eraDone = 0;
    for (let d = era.dayStart; d <= era.dayEnd; d++) {
      if (validSet.has(d)) eraDone++;
    }
    return {
      eraId: era.id,
      name: era.name,
      shortName: era.shortName,
      total: eraTotal,
      completed: eraDone,
      percent: eraTotal > 0 ? Math.round((eraDone / eraTotal) * 100) : 0,
    };
  });

  return {
    total,
    completedCount,
    remainingCount,
    percent,
    currentStreak,
    longestStreak,
    nextUnreadDay,
    eraProgress,
  };
}

export function filterReadingDays(
  days: ReadingDay[],
  completedSet: Set<number>,
  options: ReadingFilterOptions
): ReadingDay[] {
  const query = normalizeText(options.search.trim());

  return days.filter((item) => {
    const isDone = completedSet.has(item.day);
    if (options.status === 'completed' && !isDone) return false;
    if (options.status === 'pending' && isDone) return false;
    if (options.eraId !== 'all' && item.eraId !== options.eraId) return false;

    if (options.month !== 'all') {
      const mapped = getDateForReadingDay(options.startDateIso, item.day);
      if (mapped.month !== options.month) return false;
    }

    if (query) {
      const era = getEraById(item.eraId);
      const mapped = getDateForReadingDay(options.startDateIso, item.day);
      const haystack = normalizeText(
        `dia ${item.day} ${item.passage} ${era.name} ${mapped.shortLabel}`
      );
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export function buildReadingWhatsAppShare(
  item: ReadingDay,
  dateShortLabel: string,
  groupName: string,
  note?: string
): string {
  const era = getEraById(item.eraId);
  const lines = [
    `*${groupName} · Plano de Leitura Cronológica*`,
    ``,
    `*Dia ${item.day}/365* (${dateShortLabel})`,
    `Leitura: *${item.passage}*`,
    `Etapa: ${era.name}`,
  ];
  if (note && note.trim()) {
    lines.push(``, `Reflexão: ${note.trim()}`);
  }
  lines.push(``, `Vamos caminhar juntos na Palavra!`);
  return lines.join('\n');
}

export function applySettingsToMonths(
  months: MonthMeta[],
  settings: AppSettings
): MonthMeta[] {
  return months.map((m) => {
    if (Object.prototype.hasOwnProperty.call(settings.monthThemes, m.month)) {
      const override = settings.monthThemes[m.month];
      return {
        ...m,
        theme: typeof override === 'string' ? override.trim() : '',
      };
    }
    return m;
  });
}

import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { WEEKLY_STUDY_SUPPLEMENTS } from '../data/weeklyStudyCurriculum';
import { BirthdayCadence, CalendarEvent, StudyCadence } from '../types/calendar';
import {
  clampCalendarYear,
  formatDayMonthBr,
  formatIsoDateYmd,
  getGoodFriday,
  getWeekdaysInMonth,
  updateTextYearMentions,
} from './calendarYearMath';

export const WEEKDAY_FULL_LABELS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

export const WEEKDAY_SHORT_LOWER = [
  'domingo',
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
] as const;

export const WEEKDAY_PLURAL_LOWER = [
  'domingos',
  'segundas',
  'terças',
  'quartas',
  'quintas',
  'sextas',
  'sábados',
] as const;

export const WEEKDAY_ARTICLE_PLURAL = [
  'nos domingos',
  'nas segundas',
  'nas terças',
  'nas quartas',
  'nas quintas',
  'nas sextas',
  'nos sábados',
] as const;

export function normalizeStudyCadence(value: unknown): StudyCadence {
  return value === 'weekly' ? 'weekly' : 'biweekly';
}

export function normalizeStudyWeekday(value: unknown): number {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6) {
    return value;
  }
  return 5; // Sexta-feira
}

export function getWeekdayFullLabel(weekday: number): string {
  return WEEKDAY_FULL_LABELS[normalizeStudyWeekday(weekday)];
}

export function getWeekdayShortLower(weekday: number): string {
  return WEEKDAY_SHORT_LOWER[normalizeStudyWeekday(weekday)];
}

export function getWeekdayPluralLower(weekday: number): string {
  return WEEKDAY_PLURAL_LOWER[normalizeStudyWeekday(weekday)];
}

export function getStudyCadenceShortLabel(cadence: StudyCadence, weekday: number): string {
  const safeWeekday = normalizeStudyWeekday(weekday);
  const plural = WEEKDAY_PLURAL_LOWER[safeWeekday];
  const capPlural = plural.charAt(0).toUpperCase() + plural.slice(1);
  if (cadence === 'weekly') {
    return `${capPlural} semanais`;
  }
  return `${capPlural} quinzenais`;
}

export function getStudyCadenceBadgeLabel(cadence: StudyCadence, weekday: number): string {
  const shortDay = WEEKDAY_SHORT_LOWER[normalizeStudyWeekday(weekday)];
  const capDay = shortDay.charAt(0).toUpperCase() + shortDay.slice(1);
  return cadence === 'weekly' ? `Semanal · ${capDay}` : `Quinzenal · ${capDay}`;
}

export function getStudyLegendLabel(cadence: StudyCadence, weekday: number): string {
  const shortDay = WEEKDAY_SHORT_LOWER[normalizeStudyWeekday(weekday)];
  return cadence === 'weekly'
    ? `Estudo semanal (${shortDay})`
    : `Estudo de casais (${shortDay})`;
}

export function buildDynamicCalendarDescription(
  studyCadence: StudyCadence,
  studyWeekday: number,
  birthdayCadence: BirthdayCadence
): string {
  const safeWeekday = normalizeStudyWeekday(studyWeekday);
  const plural = WEEKDAY_PLURAL_LOWER[safeWeekday];
  const studyPhrase =
    studyCadence === 'weekly'
      ? `Reuniões semanais de casais todas as ${plural}`
      : `Reuniões de casais em ${plural} quinzenais`;

  // Correct masculine article for domingo/sábado ("todos os domingos/sábados")
  const normalizedStudyPhrase =
    studyCadence === 'weekly' && (safeWeekday === 0 || safeWeekday === 6)
      ? `Reuniões semanais de casais todos os ${plural}`
      : studyPhrase;

  const birthdayPhrase =
    birthdayCadence === 1
      ? 'a celebração mensal dos aniversariantes'
      : birthdayCadence === 2
        ? 'a celebração bimestral dos aniversariantes'
        : 'a celebração trimestral dos aniversariantes';

  return `${normalizedStudyPhrase}, ${birthdayPhrase} e cultos na igreja.`;
}

export function isStandardCalendarDescription(description: string): boolean {
  const trimmed = (description || '').trim();
  if (!trimmed) return true;
  return (
    (/^Estudos (semanais )?para casais (em |todas as |todos os )/i.test(trimmed) &&
      /uma confraternização por mês/i.test(trimmed)) ||
    (/^Reuniões (semanais )?de casais (em |todas as |todos os )/i.test(trimmed) &&
      /cultos na igreja\.?$/i.test(trimmed))
  );
}

export function buildBlockedHolidaySet(year: number, goodFridayIso?: string): Set<string> {
  const y = clampCalendarYear(year);
  const gfIso =
    goodFridayIso ??
    (() => {
      const gf = getGoodFriday(y);
      return formatIsoDateYmd(gf.year, gf.month, gf.day);
    })();
  return new Set([
    gfIso,
    formatIsoDateYmd(y, 1, 1),
    formatIsoDateYmd(y, 12, 24),
    formatIsoDateYmd(y, 12, 25),
    formatIsoDateYmd(y, 12, 31),
  ]);
}

/**
 * Picks study dates for a given month supporting both biweekly (2 dates) and
 * weekly (all occurrences of `studyWeekday` skipping Good Friday, Jan 1, Dec 24/25/31).
 */
export function pickStudyDatesForMonth(
  year: number,
  month: number,
  goodFridayIso: string,
  studyCadence: StudyCadence = 'biweekly',
  studyWeekday: number = 5
): string[] {
  const y = clampCalendarYear(year);
  const safeWeekday = normalizeStudyWeekday(studyWeekday);
  const allDays = getWeekdaysInMonth(y, month, safeWeekday);
  const blocked = buildBlockedHolidaySet(y, goodFridayIso);
  const validDays = allDays.filter((d) => !blocked.has(formatIsoDateYmd(y, month, d)));

  if (studyCadence === 'weekly') {
    const chosen = validDays.length > 0 ? validDays : allDays;
    return chosen.map((d) => formatIsoDateYmd(y, month, d));
  }

  // Biweekly: preserve canonical 2027 Friday dates verbatim
  if (y === 2027 && safeWeekday === 5) {
    const mm = String(month).padStart(2, '0');
    const canonical = DEFAULT_EVENTS_2027.filter(
      (e) => e.id === `evt-${mm}-study-1` || e.id === `evt-${mm}-study-2`
    )
      .map((e) => e.date)
      .sort();
    if (canonical.length === 2) {
      return canonical;
    }
  }

  const candidates = validDays.length >= 2 ? validDays : allDays;

  if (month === 12) {
    const beforeChristmas = candidates.filter((d) => d <= 20);
    if (beforeChristmas.length >= 2) {
      if (beforeChristmas.length >= 3 && beforeChristmas[2] - beforeChristmas[0] === 14) {
        return [
          formatIsoDateYmd(y, month, beforeChristmas[0]),
          formatIsoDateYmd(y, month, beforeChristmas[2]),
        ];
      }
      return [
        formatIsoDateYmd(y, month, beforeChristmas[0]),
        formatIsoDateYmd(y, month, beforeChristmas[1]),
      ];
    }
  }

  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      if (candidates[j] - candidates[i] === 14) {
        pairs.push([candidates[i], candidates[j]]);
      }
    }
  }

  if (pairs.length > 0) {
    const ideal = pairs.find(([first]) => first >= 8 && first <= 14) ?? pairs[0];
    return [formatIsoDateYmd(y, month, ideal[0]), formatIsoDateYmd(y, month, ideal[1])];
  }

  const first = candidates[0] ?? 8;
  const second = candidates[candidates.length - 1] ?? Math.min(first + 14, 28);
  return [formatIsoDateYmd(y, month, first), formatIsoDateYmd(y, month, second)];
}

export function countAnnualStudiesForSchedule(
  year: number,
  studyCadence: StudyCadence,
  studyWeekday: number
): number {
  const y = clampCalendarYear(year);
  const gf = getGoodFriday(y);
  const goodFridayIso = formatIsoDateYmd(gf.year, gf.month, gf.day);
  let total = 0;
  for (let m = 1; m <= 12; m++) {
    total += pickStudyDatesForMonth(y, m, goodFridayIso, studyCadence, studyWeekday).length;
  }
  return total;
}

export function getRecessSummaryForSchedule(year: number, studyWeekday: number): string[] {
  const y = clampCalendarYear(year);
  const safeWeekday = normalizeStudyWeekday(studyWeekday);
  const gf = getGoodFriday(y);
  const skipped: string[] = [];

  if (new Date(y, 0, 1).getDay() === safeWeekday) {
    skipped.push('01/01 (Ano Novo)');
  }
  if (new Date(gf.year, gf.month - 1, gf.day).getDay() === safeWeekday) {
    skipped.push(`${formatDayMonthBr(gf.month, gf.day)} (Sexta-feira Santa)`);
  }
  if (new Date(y, 11, 24).getDay() === safeWeekday) {
    skipped.push('24/12 (Véspera de Natal)');
  }
  if (new Date(y, 11, 25).getDay() === safeWeekday) {
    skipped.push('25/12 (Natal)');
  }
  if (new Date(y, 11, 31).getDay() === safeWeekday) {
    skipped.push('31/12 (Véspera de Ano Novo)');
  }
  return skipped;
}

export interface SyncStudyScheduleOptions {
  year: number;
  studyCadence: StudyCadence;
  studyWeekday: number;
  defaultStudyTime?: string;
  defaultLocation?: string;
}

/**
 * Synchronizes an event list with the active study cadence ('biweekly' | 'weekly')
 * and study weekday (0..6).
 *
 * Guarantees:
 * - All non-study events (fellowship, birthday) remain untouched.
 * - Core study IDs (`evt-MM-study-1`, `evt-MM-study-2`) are ALWAYS preserved so
 *   existing attendance records never break.
 * - Switching biweekly -> weekly generates deterministic supplemental studies
 *   (`evt-MM-study-3..5`) from the curated monthly curriculum.
 * - Switching weekly -> biweekly removes ONLY unmodified auto-generated supplemental
 *   studies (`evt-MM-study-3..5`), keeping custom and manually edited studies intact.
 */
export function syncEventsWithStudySchedule(
  events: CalendarEvent[],
  options: SyncStudyScheduleOptions
): CalendarEvent[] {
  const year = clampCalendarYear(options.year);
  const studyCadence = normalizeStudyCadence(options.studyCadence);
  const studyWeekday = normalizeStudyWeekday(options.studyWeekday);
  const defaultTime = (options.defaultStudyTime || '').trim() || '19:30';
  const defaultLocation = (options.defaultLocation || '').trim() || 'A definir pelo grupo';

  const gf = getGoodFriday(year);
  const goodFridayIso = formatIsoDateYmd(gf.year, gf.month, gf.day);

  const byId = new Map<string, CalendarEvent>();
  for (const evt of events) {
    byId.set(evt.id, evt);
  }

  const defaultCoreById = new Map<string, CalendarEvent>();
  for (const evt of DEFAULT_EVENTS_2027) {
    if (evt.category === 'study') {
      defaultCoreById.set(evt.id, evt);
    }
  }

  const autoStudyIdRegex = /^evt-(\d{2})-study-(\d+)$/;

  // Keep all non-auto-generated-study events untouched (fellowships, birthdays, custom studies)
  const keptEvents: CalendarEvent[] = [];
  for (const evt of events) {
    const match = autoStudyIdRegex.exec(evt.id);
    if (!match || evt.category !== 'study' || evt.isCustom) {
      keptEvents.push({
        ...evt,
        checklist: evt.checklist.map((c) => ({ ...c })),
      });
    }
  }

  const generatedStudies: CalendarEvent[] = [];

  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, '0');
    const studyDates = pickStudyDatesForMonth(year, m, goodFridayIso, studyCadence, studyWeekday);
    const supplements = WEEKLY_STUDY_SUPPLEMENTS[m] ?? [];

    // Collect any manually modified supplemental studies (slot >= 3) that would otherwise be dropped in biweekly mode
    const existingAutoSlots = new Map<number, CalendarEvent>();
    for (const evt of events) {
      const match = autoStudyIdRegex.exec(evt.id);
      if (match && evt.category === 'study' && !evt.isCustom && Number(match[1]) === m) {
        existingAutoSlots.set(Number(match[2]), evt);
      }
    }

    studyDates.forEach((isoDate, idx) => {
      const slot = idx + 1;
      const slotId = `evt-${mm}-study-${slot}`;
      const existing = byId.get(slotId);

      if (existing) {
        generatedStudies.push({
          ...existing,
          date: isoDate,
          checklist: existing.checklist.map((c) => ({ ...c })),
        });
        return;
      }

      if (slot <= 2) {
        const coreTemplate = defaultCoreById.get(slotId);
        if (coreTemplate) {
          generatedStudies.push({
            ...coreTemplate,
            date: isoDate,
            title: updateTextYearMentions(coreTemplate.title, 2027, year),
            description: coreTemplate.description
              ? updateTextYearMentions(coreTemplate.description, 2027, year)
              : coreTemplate.description,
            notes: coreTemplate.notes
              ? updateTextYearMentions(coreTemplate.notes, 2027, year)
              : '',
            checklist: coreTemplate.checklist.map((c) => ({ ...c })),
          });
          return;
        }
      }

      // Supplemental weekly study (slots 3, 4, 5)
      const supIdx = Math.max(0, slot - 3);
      const template = supplements[supIdx] ?? supplements[supplements.length - 1];
      generatedStudies.push({
        id: slotId,
        date: isoDate,
        category: 'study',
        label: 'Estudo',
        title: template
          ? updateTextYearMentions(template.title, 2027, year)
          : `Estudo semanal do casal (${slot}ª semana)`,
        description: template
          ? updateTextYearMentions(template.description, 2027, year)
          : 'Encontro semanal de estudo bíblico e edificação para casais.',
        time: defaultTime,
        location: defaultLocation,
        host: '',
        verseRef: template?.verseRef,
        verseText: template?.verseText,
        notes: '',
        checklist: (template?.checklist ?? ['Confirmar casa anfitriã']).map((text, ci) => ({
          id: `c${ci + 1}`,
          text,
          done: false,
        })),
      });
    });

    // Preserve any manually modified supplemental studies beyond active slots
    for (const [slot, evt] of existingAutoSlots.entries()) {
      if (slot > studyDates.length && evt.isModified) {
        generatedStudies.push({
          ...evt,
          checklist: evt.checklist.map((c) => ({ ...c })),
        });
      }
    }
  }

  return [...keptEvents, ...generatedStudies].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
  );
}

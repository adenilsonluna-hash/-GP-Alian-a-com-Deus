import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { AppSettings, BirthdayCadence, CalendarEvent } from '../types/calendar';

export const MIN_CALENDAR_YEAR = 2000;
export const MAX_CALENDAR_YEAR = 2099;
export const QUICK_YEAR_MIN = 2020;
export const QUICK_YEAR_MAX = 2035;

export interface SpecialDateInfo {
  date: string;
  title: string;
  note: string;
}

export interface YearOverviewInfo {
  year: number;
  isLeap: boolean;
  easterDateIso: string;
  easterFormatted: string;
  goodFridayIso: string;
  goodFridayFormatted: string;
  totalWednesdays: number;
  totalSundays: number;
  totalChurchServices: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function clampCalendarYear(year: number): number {
  if (!Number.isFinite(year)) return 2027;
  return Math.max(MIN_CALENDAR_YEAR, Math.min(MAX_CALENDAR_YEAR, Math.round(year)));
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInCalendarMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function formatIsoDateYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function formatDayMonthBr(month: number, day: number): string {
  return `${pad2(day)}/${pad2(month)}`;
}

/**
 * Anonymous Gregorian algorithm (Meeus/Jones/Butcher) for Easter Sunday.
 * Exact for all Gregorian calendar years.
 */
export function computeEasterSunday(year: number): { year: number; month: number; day: number } {
  const y = clampCalendarYear(year);
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { year: y, month, day };
}

export function getGoodFriday(year: number): { year: number; month: number; day: number } {
  const easter = computeEasterSunday(year);
  const dt = new Date(Date.UTC(easter.year, easter.month - 1, easter.day));
  dt.setUTCDate(dt.getUTCDate() - 2);
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

export function getSpecialDatesForYear(year: number): SpecialDateInfo[] {
  const y = clampCalendarYear(year);
  const gf = getGoodFriday(y);
  const easter = computeEasterSunday(y);

  return [
    {
      date: formatIsoDateYmd(gf.year, gf.month, gf.day),
      title: 'Sexta-feira Santa',
      note: 'Sem reunião do GP',
    },
    {
      date: formatIsoDateYmd(easter.year, easter.month, easter.day),
      title: 'Domingo de Páscoa',
      note: 'Culto especial na igreja',
    },
    {
      date: formatIsoDateYmd(y, 12, 24),
      title: 'Véspera de Natal',
      note: 'Sem reunião do GP',
    },
  ];
}

export function buildDefaultFooterNoticeForYear(year: number, studyWeekday: number = 5): string {
  const y = clampCalendarYear(year);
  const gf = getGoodFriday(y);
  const gfStr = formatDayMonthBr(gf.month, gf.day);
  const dec24Weekday = new Date(y, 11, 24).getDay();

  if (studyWeekday !== 5) {
    return `Sem reunião nos feriados de Sexta-feira Santa (${gfStr}), Natal (24–25/12) e Ano Novo (31/12–01/01). Datas podem ser ajustadas pelo grupo.`;
  }

  if (dec24Weekday === 5) {
    return `Sem reunião nas sextas ${gfStr} (Sexta-feira Santa) e 24/12 (véspera de Natal). Datas podem ser ajustadas pelo grupo.`;
  }
  return `Sem reunião na Sexta-feira Santa (${gfStr}) e na véspera de Natal (24/12). Datas podem ser ajustadas pelo grupo.`;
}

export function getYearOverviewInfo(year: number): YearOverviewInfo {
  const y = clampCalendarYear(year);
  const easter = computeEasterSunday(y);
  const gf = getGoodFriday(y);

  let totalWednesdays = 0;
  let totalSundays = 0;
  for (let m = 1; m <= 12; m++) {
    const days = getDaysInCalendarMonth(y, m);
    for (let d = 1; d <= days; d++) {
      const dow = new Date(y, m - 1, d).getDay();
      if (dow === 3) totalWednesdays += 1;
      if (dow === 0) totalSundays += 1;
    }
  }

  return {
    year: y,
    isLeap: isLeapYear(y),
    easterDateIso: formatIsoDateYmd(easter.year, easter.month, easter.day),
    easterFormatted: formatDayMonthBr(easter.month, easter.day),
    goodFridayIso: formatIsoDateYmd(gf.year, gf.month, gf.day),
    goodFridayFormatted: formatDayMonthBr(gf.month, gf.day),
    totalWednesdays,
    totalSundays,
    totalChurchServices: totalWednesdays + totalSundays,
  };
}

export function getWeekdaysInMonth(year: number, month: number, weekday: number): number[] {
  const daysInMonth = getDaysInCalendarMonth(year, month);
  const result: number[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    if (new Date(year, month - 1, d).getDay() === weekday) {
      result.push(d);
    }
  }
  return result;
}

/**
 * Picks two valid Friday study dates in a given month, avoiding Good Friday,
 * Christmas Eve/Day, New Year's Eve/Day, and favoring a biweekly cadence (14 days apart).
 */
export function pickStudyFridaysForMonth(
  year: number,
  month: number,
  goodFridayIso: string
): [string, string] {
  const allFridays = getWeekdaysInMonth(year, month, 5);
  const blocked = new Set([
    goodFridayIso,
    formatIsoDateYmd(year, 1, 1),
    formatIsoDateYmd(year, 12, 24),
    formatIsoDateYmd(year, 12, 25),
    formatIsoDateYmd(year, 12, 31),
  ]);

  const validDays = allFridays.filter((d) => !blocked.has(formatIsoDateYmd(year, month, d)));
  const candidates = validDays.length >= 2 ? validDays : allFridays;

  // December: prefer early Fridays before Christmas recess (1st & 2nd or 1st & 3rd before Dec 20)
  if (month === 12) {
    const beforeChristmas = candidates.filter((d) => d <= 20);
    if (beforeChristmas.length >= 2) {
      // Prefer two Fridays before Christmas; if 3 available, pick 1st & 2nd or 1st & 3rd (biweekly)
      if (beforeChristmas.length >= 3 && beforeChristmas[2] - beforeChristmas[0] === 14) {
        return [
          formatIsoDateYmd(year, month, beforeChristmas[0]),
          formatIsoDateYmd(year, month, beforeChristmas[2]),
        ];
      }
      return [
        formatIsoDateYmd(year, month, beforeChristmas[0]),
        formatIsoDateYmd(year, month, beforeChristmas[1]),
      ];
    }
  }

  // Prefer 2nd & 4th Fridays (days ~8..14 and ~22..28, 14 days apart), else 1st & 3rd
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      if (candidates[j] - candidates[i] === 14) {
        pairs.push([candidates[i], candidates[j]]);
      }
    }
  }

  if (pairs.length > 0) {
    // Prefer pair starting on day >= 8 (2nd Friday), otherwise first biweekly pair
    const ideal = pairs.find(([first]) => first >= 8 && first <= 14) ?? pairs[0];
    return [formatIsoDateYmd(year, month, ideal[0]), formatIsoDateYmd(year, month, ideal[1])];
  }

  const first = candidates[0] ?? 8;
  const second = candidates[candidates.length - 1] ?? Math.min(first + 14, 28);
  return [formatIsoDateYmd(year, month, first), formatIsoDateYmd(year, month, second)];
}

/**
 * Picks a Saturday fellowship/birthday date for the given month.
 * Avoids Dec 24/25/31 and Jan 1.
 */
export function pickFellowshipSaturdayForMonth(
  year: number,
  month: number,
  isBirthday: boolean,
  studyDates: string[]
): string {
  const allSaturdays = getWeekdaysInMonth(year, month, 6);
  const blocked = new Set([
    formatIsoDateYmd(year, 1, 1),
    formatIsoDateYmd(year, 12, 24),
    formatIsoDateYmd(year, 12, 25),
    formatIsoDateYmd(year, 12, 31),
  ]);
  const valid = allSaturdays.filter((d) => !blocked.has(formatIsoDateYmd(year, month, d)));
  const pool = valid.length > 0 ? valid : allSaturdays;

  if (month === 12) {
    // Prefer a Saturday between Dec 12 and Dec 22 for the year-end celebration
    const decChoice =
      pool.find((d) => d >= 14 && d <= 21) ??
      pool.find((d) => d >= 12 && d <= 23) ??
      pool[pool.length - 1];
    return formatIsoDateYmd(year, month, decChoice);
  }

  if (isBirthday && studyDates.length >= 2) {
    const secondStudyDay = Number(studyDates[1].split('-')[2]);
    // Prefer the Saturday immediately following the 2nd Friday study (day + 1)
    if (pool.includes(secondStudyDay + 1)) {
      return formatIsoDateYmd(year, month, secondStudyDay + 1);
    }
    const afterSecond = pool.find((d) => d >= secondStudyDay);
    if (afterSecond) return formatIsoDateYmd(year, month, afterSecond);
  }

  // Regular monthly fellowship: prefer the Saturday between the two studies (3rd Saturday, ~15..22)
  const midSat =
    pool.find((d) => d >= 15 && d <= 22) ??
    pool[Math.min(2, pool.length - 1)] ??
    pool[0];
  return formatIsoDateYmd(year, month, midSat);
}

/**
 * Replaces references to `fromYear` and `fromYear + 1` in text in a single pass
 * (preventing double-replacement), and updates "Páscoa em DD/MM" to the target year's Easter.
 */
export function updateTextYearMentions(
  text: string,
  fromYear: number,
  toYear: number
): string {
  if (!text) return text;
  let result = text;

  if (fromYear !== toYear) {
    const fromStr = String(fromYear);
    const nextFromStr = String(fromYear + 1);
    const toStr = String(toYear);
    const nextToStr = String(toYear + 1);
    const regex = new RegExp(`\\b(${fromStr}|${nextFromStr})\\b`, 'g');
    result = result.replace(regex, (match) => (match === fromStr ? toStr : nextToStr));
  }

  // Update "Páscoa em DD/MM" if present
  if (/Páscoa em \d{2}\/\d{2}/i.test(result)) {
    const easter = computeEasterSunday(toYear);
    result = result.replace(
      /Páscoa em \d{2}\/\d{2}/gi,
      `Páscoa em ${formatDayMonthBr(easter.month, easter.day)}`
    );
  }

  return result;
}

/**
 * Maps an arbitrary date from `fromYear` to the matching weekday + week-of-month
 * occurrence in `toYear` (e.g., 2nd Thursday of March -> 2nd Thursday of March).
 */
export function mapDateByWeekdayOccurrence(
  isoDate: string,
  toYear: number
): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return formatIsoDateYmd(toYear, 1, 15);
  }
  const [origYear, month, day] = parts;
  const origDate = new Date(origYear, month - 1, day);
  const targetWeekday = origDate.getDay();
  const occurrenceIndex = Math.floor((day - 1) / 7); // 0 = 1st, 1 = 2nd, etc.

  const targetDays = getWeekdaysInMonth(toYear, month, targetWeekday);
  if (targetDays.length === 0) {
    const clampedDay = Math.min(day, getDaysInCalendarMonth(toYear, month));
    return formatIsoDateYmd(toYear, month, clampedDay);
  }
  const picked = targetDays[Math.min(occurrenceIndex, targetDays.length - 1)];
  return formatIsoDateYmd(toYear, month, picked);
}

/**
 * Builds the default 36-event schedule for ANY calendar year.
 * For 2027, preserves the exact canonical dates of DEFAULT_EVENTS_2027.
 */
export function buildDefaultEventsForYear(
  year: number,
  birthdayCadence: BirthdayCadence = 3
): CalendarEvent[] {
  const targetYear = clampCalendarYear(year);
  const baseClone: CalendarEvent[] = DEFAULT_EVENTS_2027.map((evt) => ({
    ...evt,
    checklist: evt.checklist.map((item) => ({ ...item })),
  }));

  const remapped =
    targetYear === 2027 ? baseClone : remapEventsToYear(baseClone, 2027, targetYear);

  if (birthdayCadence === 3) {
    return remapped;
  }

  // Apply birthday cadence labels/categories without circular import
  const celebrationMonths = new Set<number>();
  for (let m = birthdayCadence; m <= 12; m += birthdayCadence) {
    celebrationMonths.add(m);
  }

  const shortNames = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const fullNames = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ];

  return remapped.map((evt) => {
    if (evt.category === 'study') return evt;
    const month = Number(evt.date.split('-')[1]);
    const shouldBeBirthday = celebrationMonths.has(month);
    if (shouldBeBirthday) {
      const startMonth = Math.max(1, month - birthdayCadence + 1);
      const covered: number[] = [];
      for (let cm = startMonth; cm <= month; cm++) covered.push(cm);
      const label =
        covered.length === 1
          ? `Aniversariantes de ${fullNames[month - 1]}`
          : covered.length === 2
            ? `Aniversariantes de ${shortNames[covered[0] - 1]} e ${shortNames[covered[1] - 1]}`
            : `Aniversariantes de ${covered.slice(0, -1).map((cm) => shortNames[cm - 1]).join(', ')} e ${shortNames[covered[covered.length - 1] - 1]}`;
      return {
        ...evt,
        category: 'birthday',
        label,
      };
    }
    if (evt.category === 'birthday') {
      return {
        ...evt,
        category: 'fellowship',
        label: 'Confraternização',
      };
    }
    return evt;
  });
}

/**
 * Remaps an existing list of events from `fromYear` to `toYear`.
 * Preserves ALL event IDs (keeping attendance links intact), custom titles,
 * hosts, locations, notes, checklists, and leadership assignments while
 * calculating accurate Fridays/Saturdays (avoiding Good Friday & Christmas)
 * and updating year/Easter text mentions automatically.
 */
export function remapEventsToYear(
  events: CalendarEvent[],
  fromYear: number,
  toYear: number
): CalendarEvent[] {
  const safeFrom = clampCalendarYear(fromYear);
  const safeTo = clampCalendarYear(toYear);
  if (safeFrom === safeTo) return events;

  const gf = getGoodFriday(safeTo);
  const goodFridayIso = formatIsoDateYmd(gf.year, gf.month, gf.day);

  // Group events by month (1..12)
  const byMonth = new Map<number, CalendarEvent[]>();
  for (const evt of events) {
    const parts = evt.date.split('-').map(Number);
    const m = parts.length === 3 && parts[1] >= 1 && parts[1] <= 12 ? parts[1] : 1;
    const list = byMonth.get(m) ?? [];
    list.push(evt);
    byMonth.set(m, list);
  }

  const remapped: CalendarEvent[] = [];

  for (let m = 1; m <= 12; m++) {
    const monthEvents = (byMonth.get(m) ?? []).sort((a, b) => a.date.localeCompare(b.date));
    if (monthEvents.length === 0) continue;

    const studyFridays = pickStudyFridaysForMonth(safeTo, m, goodFridayIso);

    const fridayStudies = monthEvents.filter((e) => {
      if (e.category !== 'study') return false;
      const [ey, em, ed] = e.date.split('-').map(Number);
      return new Date(ey, em - 1, ed).getDay() === 5;
    });

    const satSocials = monthEvents.filter((e) => {
      if (e.category !== 'fellowship' && e.category !== 'birthday') return false;
      const [ey, em, ed] = e.date.split('-').map(Number);
      return new Date(ey, em - 1, ed).getDay() === 6;
    });

    const assignedDates = new Map<string, string>();

    // Map the first 2 Friday studies cleanly to the new year's biweekly Fridays
    fridayStudies.forEach((evt, idx) => {
      if (idx < 2) {
        assignedDates.set(evt.id, studyFridays[idx]);
      } else {
        assignedDates.set(evt.id, mapDateByWeekdayOccurrence(evt.date, safeTo));
      }
    });

    // Map the primary Saturday fellowship/birthday event cleanly
    satSocials.forEach((evt, idx) => {
      if (idx === 0) {
        assignedDates.set(
          evt.id,
          pickFellowshipSaturdayForMonth(safeTo, m, evt.category === 'birthday', studyFridays)
        );
      } else {
        assignedDates.set(evt.id, mapDateByWeekdayOccurrence(evt.date, safeTo));
      }
    });

    // Map any remaining events (non-Friday studies, custom events, etc.) by weekday occurrence
    for (const evt of monthEvents) {
      const nextDate = assignedDates.get(evt.id) ?? mapDateByWeekdayOccurrence(evt.date, safeTo);
      remapped.push({
        ...evt,
        date: nextDate,
        title: updateTextYearMentions(evt.title, safeFrom, safeTo),
        description: evt.description
          ? updateTextYearMentions(evt.description, safeFrom, safeTo)
          : evt.description,
        notes: evt.notes ? updateTextYearMentions(evt.notes, safeFrom, safeTo) : evt.notes,
        checklist: evt.checklist.map((c) => ({ ...c })),
      });
    }
  }

  return remapped.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/**
 * Automatically updates AppSettings fields (year, title, readingStartDate, footerNotice)
 * when switching the calendar to a past or future year.
 */
export function updateSettingsForYear(settings: AppSettings, nextYear: number): AppSettings {
  const targetYear = clampCalendarYear(nextYear);
  const prevYear = clampCalendarYear(settings.calendarYear ?? 2027);

  // Update title if it contains the previous year or any 4-digit year (20xx)
  let nextTitle = settings.calendarTitle;
  if (nextTitle.includes(String(prevYear))) {
    nextTitle = nextTitle.replace(new RegExp(`\\b${prevYear}\\b`, 'g'), String(targetYear));
  } else if (/\b20\d{2}\b/.test(nextTitle)) {
    nextTitle = nextTitle.replace(/\b20\d{2}\b/, String(targetYear));
  }

  // Update readingStartDate year while keeping month & day valid
  let nextReadingStart = `${targetYear}-01-01`;
  const rMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(settings.readingStartDate || '');
  if (rMatch) {
    const rMonth = Math.max(1, Math.min(12, Number(rMatch[2])));
    const rDay = Math.min(Number(rMatch[3]), getDaysInCalendarMonth(targetYear, rMonth));
    nextReadingStart = formatIsoDateYmd(targetYear, rMonth, rDay);
  }

  // Update holiday footerNotice automatically if it follows the default holiday notice
  const isDefaultHolidayNotice =
    !settings.footerNotice.trim() ||
    /Sexta-feira Santa/i.test(settings.footerNotice) ||
    /véspera de Natal/i.test(settings.footerNotice) ||
    /Natal \(24–25\/12\)/i.test(settings.footerNotice);

  const nextFooterNotice = isDefaultHolidayNotice
    ? buildDefaultFooterNoticeForYear(targetYear, settings.studyWeekday ?? 5)
    : updateTextYearMentions(settings.footerNotice, prevYear, targetYear);

  return {
    ...settings,
    calendarYear: targetYear,
    calendarTitle: nextTitle,
    readingStartDate: nextReadingStart,
    footerNotice: nextFooterNotice,
  };
}

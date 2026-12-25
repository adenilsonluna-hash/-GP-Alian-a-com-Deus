import {
  CALENDAR_YEAR,
  DEFAULT_EVENTS_2027,
  MONTHS_2027,
  WEEKDAY_FULL,
  WEEKDAY_SHORT,
} from '../data/calendar2027';
import {
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  BirthdaySchedulePreset,
  CalendarCategoryConfig,
  CalendarEvent,
  CalendarFilterState,
  EventCategory,
  MonthMeta,
} from '../types/calendar';
import { formatBirthdayNoteShort, formatFirstNamesDisplay } from './nameFormat';

export interface ParsedDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
}

export interface MonthDayCell {
  day: number | null;
  isoDate: string | null;
  dayOfWeek: number;
  isChurchService: boolean;
  events: CalendarEvent[];
  primaryMarker: EventCategory | 'church' | null;
}

export interface ChurchServiceSummary {
  month: number;
  wednesdays: number[];
  sundays: number[];
}

export interface QuarterBirthdayGroup {
  quarter: 1 | 2 | 3 | 4;
  title: string;
  monthsLabel: string;
  celebrationMonth: number;
  celebrationDate: string;
  members: BirthdayMember[];
}

export interface BirthdayCelebrationGroup {
  id: string;
  index: number;
  cadence: BirthdayCadence;
  title: string;
  subtitle?: string;
  months: number[];
  monthsLabel: string;
  celebrationMonth: number;
  celebrationEvent: CalendarEvent | null;
  members: BirthdayMember[];
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function parseIsoDate(isoDate: string): ParsedDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return {
    year,
    month,
    day,
    dayOfWeek: dt.getUTCDay(),
  };
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

export function formatShortDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return `${WEEKDAY_SHORT[parsed.dayOfWeek]} ${pad2(parsed.day)}/${pad2(parsed.month)}`;
}

export function formatFullDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  const monthMeta = MONTHS_2027.find((m) => m.month === parsed.month);
  const monthName = monthMeta ? monthMeta.name.toLowerCase() : pad2(parsed.month);
  return `${WEEKDAY_FULL[parsed.dayOfWeek]}, ${parsed.day} de ${monthName} de ${parsed.year}`;
}

export function getChurchServicesForMonth(
  month: number,
  year: number = CALENDAR_YEAR
): ChurchServiceSummary {
  const daysCount = getDaysInMonth(year, month);
  const wednesdays: number[] = [];
  const sundays: number[] = [];

  for (let day = 1; day <= daysCount; day++) {
    const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (dow === 0) sundays.push(day);
    if (dow === 3) wednesdays.push(day);
  }

  return { month, wednesdays, sundays };
}

export function getPrimaryMarker(
  events: CalendarEvent[],
  isChurchService: boolean,
  showChurchServices: boolean = true
): EventCategory | 'church' | null {
  if (events.some((e) => e.category === 'birthday')) return 'birthday';
  if (events.some((e) => e.category === 'study')) return 'study';
  const customEvt = events.find(
    (e) => e.category !== 'birthday' && e.category !== 'study' && e.category !== 'fellowship'
  );
  if (customEvt) return customEvt.category;
  if (events.some((e) => e.category === 'fellowship')) return 'fellowship';
  if (isChurchService && showChurchServices) return 'church';
  return null;
}

export function buildMonthGrid(
  month: number,
  events: CalendarEvent[],
  options: {
    year?: number;
    showChurchServices?: boolean;
  } = {}
): MonthDayCell[][] {
  const year = options.year ?? CALENDAR_YEAR;
  const showChurchServices = options.showChurchServices ?? true;
  const daysCount = getDaysInMonth(year, month);
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  const eventsByDay = new Map<number, CalendarEvent[]>();
  for (const evt of events) {
    const parsed = parseIsoDate(evt.date);
    if (parsed && parsed.year === year && parsed.month === month) {
      const existing = eventsByDay.get(parsed.day) ?? [];
      existing.push(evt);
      eventsByDay.set(parsed.day, existing);
    }
  }

  const weeks: MonthDayCell[][] = [];
  let currentWeek: MonthDayCell[] = [];

  for (let i = 0; i < firstDow; i++) {
    currentWeek.push({
      day: null,
      isoDate: null,
      dayOfWeek: i,
      isChurchService: false,
      events: [],
      primaryMarker: null,
    });
  }

  for (let day = 1; day <= daysCount; day++) {
    const dow = (firstDow + day - 1) % 7;
    const isChurchService = dow === 0 || dow === 3;
    const dayEvents = eventsByDay.get(day) ?? [];

    currentWeek.push({
      day,
      isoDate: toIsoDate(year, month, day),
      dayOfWeek: dow,
      isChurchService,
      events: dayEvents,
      primaryMarker: getPrimaryMarker(dayEvents, isChurchService, showChurchServices),
    });

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push({
        day: null,
        isoDate: null,
        dayOfWeek: currentWeek.length,
        isChurchService: false,
        events: [],
        primaryMarker: null,
      });
    }
    weeks.push(currentWeek);
  }

  return weeks;
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getMonthMeta(month: number): MonthMeta | undefined {
  return MONTHS_2027.find((m) => m.month === month);
}

export function getQuarterForMonth(month: number): 1 | 2 | 3 | 4 {
  if (month <= 3) return 1;
  if (month <= 6) return 2;
  if (month <= 9) return 3;
  return 4;
}

export function filterEvents(
  events: CalendarEvent[],
  filter: CalendarFilterState
): CalendarEvent[] {
  const query = normalizeText(filter.search);

  return events
    .filter((evt) => {
      const parsed = parseIsoDate(evt.date);
      if (!parsed) return false;

      if (filter.quarter === 'monthly') {
        const targetMonth = filter.month ?? 1;
        if (parsed.month !== targetMonth) {
          return false;
        }
      } else if (filter.quarter !== 'all') {
        if (getQuarterForMonth(parsed.month) !== filter.quarter) {
          return false;
        }
      }

      if (filter.category !== 'all' && filter.category !== 'church') {
        if (evt.category !== filter.category) return false;
      }

      if (filter.category === 'church') {
        return false;
      }

      if (query) {
        const monthMeta = getMonthMeta(parsed.month);
        const searchable = normalizeText(
          [
            evt.title,
            evt.label,
            evt.description ?? '',
            evt.location,
            evt.host,
            evt.verseRef ?? '',
            evt.verseText ?? '',
            evt.notes,
            monthMeta?.name ?? '',
            monthMeta?.theme ?? '',
            formatShortDate(evt.date),
          ].join(' ')
        );
        return searchable.includes(query);
      }

      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}

export function filterMonthsForGrid(
  months: MonthMeta[],
  events: CalendarEvent[],
  filter: CalendarFilterState
): { month: MonthMeta; events: CalendarEvent[]; showChurchServices: boolean }[] {
  const query = normalizeText(filter.search);
  const matchedEvents = filterEvents(events, filter);

  return months
    .filter((m) => {
      if (filter.quarter === 'monthly') {
        const targetMonth = filter.month ?? 1;
        if (m.month !== targetMonth) {
          return false;
        }
      } else if (filter.quarter !== 'all' && m.quarter !== filter.quarter) {
        return false;
      }

      const monthEvents = matchedEvents.filter((evt) => {
        const p = parseIsoDate(evt.date);
        return p?.month === m.month;
      });

      if (filter.category === 'church') {
        if (!query) return true;
        const monthText = normalizeText(`${m.name} ${m.theme} culto igreja quarta domingo`);
        return monthText.includes(query);
      }

      if (query) {
        const monthText = normalizeText(`${m.name} ${m.theme} ${m.specialNote ?? ''}`);
        return monthEvents.length > 0 || monthText.includes(query);
      }

      if (filter.category !== 'all') {
        return monthEvents.length > 0;
      }

      return true;
    })
    .map((m) => {
      const monthEvents = matchedEvents.filter((evt) => {
        const p = parseIsoDate(evt.date);
        return p?.month === m.month;
      });

      const showChurchServices = filter.category === 'all' || filter.category === 'church';

      return {
        month: m,
        events: monthEvents,
        showChurchServices,
      };
    });
}

export function getNextUpcomingEvent(
  events: CalendarEvent[],
  referenceIsoDate: string
): CalendarEvent | null {
  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) return null;
  const upcoming = sorted.find((evt) => evt.date >= referenceIsoDate);
  return upcoming ?? sorted[0];
}

export function getCategoryDisplayName(
  category: EventCategory,
  categories?: CalendarCategoryConfig[]
): string {
  if (categories && categories.length > 0) {
    const matched = categories.find((c) => c.id === category);
    if (matched) return matched.name;
    if (category === 'fellowship') {
      const study = categories.find((c) => c.id === 'study');
      if (study) return study.name;
    }
  }
  switch (category) {
    case 'study':
      return 'Reunião de Casais';
    case 'birthday':
      return 'Aniversariantes';
    case 'church':
      return 'Culto na Igreja';
    case 'fellowship':
      return 'Reunião de Casais';
    default:
      return 'Reunião de Casais';
  }
}

export function formatWhatsAppInvite(
  event: CalendarEvent,
  birthdayNames: string[] = [],
  categories?: CalendarCategoryConfig[]
): string {
  const parsed = parseIsoDate(event.date);
  const monthMeta = parsed ? getMonthMeta(parsed.month) : undefined;
  const lines: string[] = [
    `*GP Aliança com Deus · ${getCategoryDisplayName(event.category, categories)}*`,
    '',
    `📅 *Data:* ${formatFullDate(event.date)}`,
    `⏰ *Horário:* ${event.time || '19:30'}`,
  ];

  if (monthMeta) {
    lines.push(`✨ *Tema do mês:* ${monthMeta.theme}`);
  }

  lines.push(`📌 *Encontro:* ${event.label} — ${event.title}`);

  if (event.location && event.location.trim()) {
    lines.push(`📍 *Local:* ${event.location.trim()}`);
  }

  if (event.host && event.host.trim()) {
    lines.push(`🏠 *Anfitriões / Responsáveis:* ${event.host.trim()}`);
  }

  if (event.category === 'birthday' && birthdayNames.length > 0) {
    lines.push(`🎂 *Celebrando:* ${birthdayNames.join(', ')}`);
  }

  if (event.verseRef && event.verseText) {
    lines.push('', `_"${event.verseText}"_ (${event.verseRef})`);
  }

  if (event.notes && event.notes.trim()) {
    lines.push('', `📝 *Obs.:* ${event.notes.trim()}`);
  }

  lines.push('', 'Esperamos vocês! Confirmem presença por aqui. 🙏');
  return lines.join('\n');
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function generateIcsContent(
  events: CalendarEvent[],
  calendarName: string = 'GP Aliança com Deus · Calendário 2027',
  year: number = CALENDAR_YEAR
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//GP Alianca com Deus//Calendario ${year}//PT-BR`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:America/Sao_Paulo',
  ];

  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));

  for (const evt of sorted) {
    const parsed = parseIsoDate(evt.date);
    if (!parsed) continue;

    const [hourStr = '19', minStr = '30'] = (evt.time || '19:30').split(':');
    const startHour = Number(hourStr) || 19;
    const startMin = Number(minStr) || 0;
    const endHour = Math.min(startHour + 2, 23);

    const dateStamp = `${parsed.year}${pad2(parsed.month)}${pad2(parsed.day)}`;
    const dtStart = `${dateStamp}T${pad2(startHour)}${pad2(startMin)}00`;
    const dtEnd = `${dateStamp}T${pad2(endHour)}${pad2(startMin)}00`;

    const monthMeta = getMonthMeta(parsed.month);
    const descriptionParts = [
      monthMeta ? `Tema do mês: ${monthMeta.theme}` : '',
      evt.description ?? '',
      evt.host ? `Responsáveis: ${evt.host}` : '',
      evt.verseRef && evt.verseText ? `${evt.verseText} (${evt.verseRef})` : '',
      evt.notes ? `Observações: ${evt.notes}` : '',
    ].filter(Boolean);

    lines.push(
      'BEGIN:VEVENT',
      `UID:${evt.id}@gp-alianca-com-deus-${parsed.year}`,
      `DTSTAMP:${parsed.year}0101T000000Z`,
      `DTSTART;TZID=America/Sao_Paulo:${dtStart}`,
      `DTEND;TZID=America/Sao_Paulo:${dtEnd}`,
      `SUMMARY:${escapeIcsText(`GP Aliança · ${evt.label}: ${evt.title}`)}`,
      `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
      `LOCATION:${escapeIcsText(evt.location || 'A definir pelo grupo')}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function groupBirthdaysByQuarter(
  members: BirthdayMember[],
  events: CalendarEvent[],
  year: number = CALENDAR_YEAR
): QuarterBirthdayGroup[] {
  const quarterDefinitions: {
    quarter: 1 | 2 | 3 | 4;
    title: string;
    monthsLabel: string;
    celebrationMonth: number;
    defaultDate: string;
  }[] = [
    {
      quarter: 1,
      title: '1º Trimestre',
      monthsLabel: 'Janeiro, Fevereiro e Março',
      celebrationMonth: 3,
      defaultDate: `${year}-03-20`,
    },
    {
      quarter: 2,
      title: '2º Trimestre',
      monthsLabel: 'Abril, Maio e Junho',
      celebrationMonth: 6,
      defaultDate: `${year}-06-26`,
    },
    {
      quarter: 3,
      title: '3º Trimestre',
      monthsLabel: 'Julho, Agosto e Setembro',
      celebrationMonth: 9,
      defaultDate: `${year}-09-25`,
    },
    {
      quarter: 4,
      title: '4º Trimestre',
      monthsLabel: 'Outubro, Novembro e Dezembro',
      celebrationMonth: 12,
      defaultDate: `${year}-12-18`,
    },
  ];

  return quarterDefinitions.map((q) => {
    const celebrationEvt = events.find((e) => {
      if (e.category !== 'birthday') return false;
      const p = parseIsoDate(e.date);
      return p ? getQuarterForMonth(p.month) === q.quarter : false;
    });

    const quarterMembers = members
      .filter((m) => getQuarterForMonth(m.month) === q.quarter)
      .sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name));

    return {
      quarter: q.quarter,
      title: q.title,
      monthsLabel: q.monthsLabel,
      celebrationMonth: q.celebrationMonth,
      celebrationDate: celebrationEvt?.date ?? q.defaultDate,
      members: quarterMembers,
    };
  });
}

export function getBirthdayCadenceLabel(cadence: BirthdayCadence): string {
  switch (cadence) {
    case 1:
      return 'A cada mês (mensal)';
    case 2:
      return 'A cada 2 meses (bimestral)';
    case 3:
      return 'A cada 3 meses (trimestral)';
  }
}

export function cadenceToPreset(cadence: BirthdayCadence): BirthdaySchedulePreset {
  if (cadence === 1) return 'monthly';
  if (cadence === 2) return 'bimonthly';
  return 'quarterly';
}

export function buildPresetBirthdaySchedule(
  presetOrCadence: BirthdaySchedulePreset | BirthdayCadence
): BirthdayCelebrationRule[] {
  const preset: BirthdaySchedulePreset =
    typeof presetOrCadence === 'number' ? cadenceToPreset(presetOrCadence) : presetOrCadence;

  const step =
    preset === 'monthly'
      ? 1
      : preset === 'bimonthly'
        ? 2
        : preset === 'quarterly'
          ? 3
          : preset === 'quadrimestral'
            ? 4
            : 6;

  const rules: BirthdayCelebrationRule[] = [];
  let idx = 1;
  for (let start = 1; start <= 12; start += step) {
    const end = Math.min(12, start + step - 1);
    const months: number[] = [];
    for (let m = start; m <= end; m++) {
      months.push(m);
    }
    rules.push({
      id: `cel-${preset}-${idx}`,
      celebrationMonth: end,
      months,
    });
    idx++;
  }
  return rules;
}

export function normalizeBirthdaySchedule(
  rules: unknown,
  fallbackCadence: BirthdayCadence = 1
): BirthdayCelebrationRule[] {
  if (!Array.isArray(rules) || rules.length === 0) {
    return buildPresetBirthdaySchedule(fallbackCadence);
  }

  const usedMonths = new Set<number>();
  const cleaned: BirthdayCelebrationRule[] = [];

  for (let i = 0; i < rules.length; i++) {
    const raw = rules[i] as Partial<BirthdayCelebrationRule> | null;
    if (!raw || typeof raw !== 'object') continue;
    const rawMonths = Array.isArray(raw.months) ? raw.months : [];
    const months = Array.from(
      new Set(
        rawMonths.filter(
          (m): m is number =>
            typeof m === 'number' && Number.isInteger(m) && m >= 1 && m <= 12 && !usedMonths.has(m)
        )
      )
    ).sort((a, b) => a - b);

    for (const m of months) {
      usedMonths.add(m);
    }

    const fallbackCelMonth =
      months.length > 0 ? months[months.length - 1] : Math.min(12, i + 1);
    const celebrationMonth =
      typeof raw.celebrationMonth === 'number' &&
      Number.isInteger(raw.celebrationMonth) &&
      raw.celebrationMonth >= 1 &&
      raw.celebrationMonth <= 12
        ? raw.celebrationMonth
        : fallbackCelMonth;

    const id =
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `cel-custom-${i + 1}`;

    cleaned.push({
      id,
      celebrationMonth,
      months,
    });
  }

  if (cleaned.length === 0) {
    return buildPresetBirthdaySchedule(fallbackCadence);
  }

  // Keep chronological order by first month (or celebrationMonth if a rule is temporarily empty)
  return cleaned.sort((a, b) => {
    const aKey = a.months[0] ?? a.celebrationMonth;
    const bKey = b.months[0] ?? b.celebrationMonth;
    return aKey - bKey || a.celebrationMonth - b.celebrationMonth;
  });
}

export function resolveEffectiveBirthdaySchedule(
  cadence: BirthdayCadence,
  schedule?: BirthdayCelebrationRule[]
): BirthdayCelebrationRule[] {
  if (Array.isArray(schedule)) {
    if (schedule.length === 0) return [];
    return normalizeBirthdaySchedule(schedule, cadence);
  }
  return buildPresetBirthdaySchedule(cadence);
}

export function detectBirthdaySchedulePreset(
  rules: BirthdayCelebrationRule[]
): BirthdaySchedulePreset | 'custom' {
  const presets: BirthdaySchedulePreset[] = [
    'monthly',
    'bimonthly',
    'quarterly',
    'quadrimestral',
    'semiannual',
  ];

  for (const preset of presets) {
    const ref = buildPresetBirthdaySchedule(preset);
    if (ref.length !== rules.length) continue;
    const matches = ref.every((refRule, idx) => {
      const curr = rules[idx];
      return (
        curr.celebrationMonth === refRule.celebrationMonth &&
        curr.months.length === refRule.months.length &&
        curr.months.every((m, mIdx) => m === refRule.months[mIdx])
      );
    });
    if (matches) return preset;
  }

  return 'custom';
}

export function getBirthdayScheduleSummaryLabel(
  rules: BirthdayCelebrationRule[]
): string {
  const activeRules = rules.filter((r) => r.months.length > 0);
  const count = activeRules.length;
  const preset = detectBirthdaySchedulePreset(rules);
  switch (preset) {
    case 'monthly':
      return 'Mensal (12 comemorações)';
    case 'bimonthly':
      return 'Bimestral (6 comemorações)';
    case 'quarterly':
      return 'Trimestral (4 comemorações)';
    case 'quadrimestral':
      return 'Quadrimestral (3 comemorações)';
    case 'semiannual':
      return 'Semestral (2 comemorações)';
    case 'custom':
      return `Personalizado (${count} ${count === 1 ? 'comemoração' : 'comemorações'})`;
  }
}

export function getUnassignedBirthdayMonths(rules: BirthdayCelebrationRule[]): number[] {
  const assigned = new Set<number>();
  for (const rule of rules) {
    for (const m of rule.months) {
      assigned.add(m);
    }
  }
  const missing: number[] = [];
  for (let m = 1; m <= 12; m++) {
    if (!assigned.has(m)) missing.push(m);
  }
  return missing;
}

/**
 * Toggles a month checkbox (1..12) inside a specific celebration rule.
 * - Checking a month adds it to `ruleId` and moves it out of any other rule (preventing duplicates).
 * - If another rule loses all its months due to moving, that empty rule is cleaned up automatically.
 * - Smartly keeps `celebrationMonth` aligned with the last checked month when it previously tracked it.
 */
export function toggleMonthInCelebrationRule(
  rules: BirthdayCelebrationRule[],
  ruleId: string,
  month: number
): BirthdayCelebrationRule[] {
  if (!Number.isInteger(month) || month < 1 || month > 12) return rules;
  const target = rules.find((r) => r.id === ruleId);
  if (!target) return rules;

  const isRemoving = target.months.includes(month);

  if (isRemoving) {
    const next = rules.map((r) => {
      if (r.id !== ruleId) return r;
      const prevLast = r.months[r.months.length - 1];
      const nextMonths = r.months.filter((m) => m !== month);
      const nextCelMonth =
        nextMonths.length > 0 && (r.celebrationMonth === month || r.celebrationMonth === prevLast)
          ? nextMonths[nextMonths.length - 1]
          : r.celebrationMonth;
      return {
        ...r,
        months: nextMonths,
        celebrationMonth: nextCelMonth,
      };
    });
    return next;
  }

  // Adding `month` to `ruleId`: move it out of any other rule first
  const updated = rules
    .map((r) => {
      if (r.id === ruleId) {
        const prevLast = r.months[r.months.length - 1];
        const nextMonths = [...r.months, month].sort((a, b) => a - b);
        const shouldTrackLast =
          r.months.length === 0 || r.celebrationMonth === prevLast;
        return {
          ...r,
          months: nextMonths,
          celebrationMonth: shouldTrackLast
            ? nextMonths[nextMonths.length - 1]
            : r.celebrationMonth,
        };
      }

      if (!r.months.includes(month)) return r;
      const prevLast = r.months[r.months.length - 1];
      const nextMonths = r.months.filter((m) => m !== month);
      const nextCelMonth =
        nextMonths.length > 0 && (r.celebrationMonth === month || r.celebrationMonth === prevLast)
          ? nextMonths[nextMonths.length - 1]
          : r.celebrationMonth;
      return {
        ...r,
        months: nextMonths,
        celebrationMonth: nextCelMonth,
      };
    })
    .filter((r) => r.id === ruleId || r.months.length > 0);

  return updated.sort((a, b) => {
    const aKey = a.months[0] ?? a.celebrationMonth;
    const bKey = b.months[0] ?? b.celebrationMonth;
    return aKey - bKey || a.celebrationMonth - b.celebrationMonth;
  });
}

export function setCelebrationMonthForRule(
  rules: BirthdayCelebrationRule[],
  ruleId: string,
  celebrationMonth: number
): BirthdayCelebrationRule[] {
  if (!Number.isInteger(celebrationMonth) || celebrationMonth < 1 || celebrationMonth > 12) {
    return rules;
  }
  return rules.map((r) =>
    r.id === ruleId ? { ...r, celebrationMonth } : r
  );
}

export function addCelebrationRule(
  rules: BirthdayCelebrationRule[]
): BirthdayCelebrationRule[] {
  if (rules.length >= 12) return rules;
  const unassigned = getUnassignedBirthdayMonths(rules);
  const newId = `cel-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const months = unassigned.length > 0 ? unassigned : [];
  const celebrationMonth =
    months.length > 0 ? months[months.length - 1] : Math.min(12, rules.length + 1);
  return [
    ...rules,
    {
      id: newId,
      celebrationMonth,
      months,
    },
  ];
}

export function removeCelebrationRule(
  rules: BirthdayCelebrationRule[],
  ruleId: string
): BirthdayCelebrationRule[] {
  if (rules.length <= 1) return rules;
  return rules.filter((r) => r.id !== ruleId);
}

/**
 * Returns a map from month number (1..12) to the locked celebration rule that owns it.
 */
export function getLockedBirthdayMonthsMap(
  rules: BirthdayCelebrationRule[]
): Map<number, { ruleId: string; order: number }> {
  const map = new Map<number, { ruleId: string; order: number }>();
  rules.forEach((rule, idx) => {
    for (const m of rule.months) {
      if (!map.has(m)) {
        map.set(m, { ruleId: rule.id, order: idx + 1 });
      }
    }
  });
  return map;
}

/**
 * Locks a new celebration rule made from currently open (unlocked) months.
 * Months already locked in `rules` are ignored so locked celebrations stay protected.
 */
export function lockCelebrationRule(
  rules: BirthdayCelebrationRule[],
  selectedMonths: number[],
  celebrationMonth?: number
): BirthdayCelebrationRule[] {
  const lockedMap = getLockedBirthdayMonthsMap(rules);
  const cleanMonths = Array.from(
    new Set(
      selectedMonths.filter(
        (m) => Number.isInteger(m) && m >= 1 && m <= 12 && !lockedMap.has(m)
      )
    )
  ).sort((a, b) => a - b);

  if (cleanMonths.length === 0) return rules;

  const resolvedCelebrationMonth =
    typeof celebrationMonth === 'number' &&
    Number.isInteger(celebrationMonth) &&
    celebrationMonth >= 1 &&
    celebrationMonth <= 12
      ? celebrationMonth
      : cleanMonths[cleanMonths.length - 1];

  const newRule: BirthdayCelebrationRule = {
    id: `cel-lock-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    celebrationMonth: resolvedCelebrationMonth,
    months: cleanMonths,
  };

  return [...rules, newRule].sort((a, b) => {
    const aKey = a.months[0] ?? a.celebrationMonth;
    const bKey = b.months[0] ?? b.celebrationMonth;
    return aKey - bKey || a.celebrationMonth - b.celebrationMonth;
  });
}

/**
 * Unlocks a specific celebration rule, releasing its months back to the open pool.
 */
export function unlockCelebrationRule(
  rules: BirthdayCelebrationRule[],
  ruleId: string
): {
  nextRules: BirthdayCelebrationRule[];
  releasedMonths: number[];
  releasedCelebrationMonth: number | null;
} {
  const target = rules.find((r) => r.id === ruleId);
  if (!target) {
    return { nextRules: rules, releasedMonths: [], releasedCelebrationMonth: null };
  }
  return {
    nextRules: rules.filter((r) => r.id !== ruleId),
    releasedMonths: [...target.months].sort((a, b) => a - b),
    releasedCelebrationMonth: target.celebrationMonth,
  };
}

export function getCelebrationMonthsForCadence(cadence: BirthdayCadence): number[] {
  if (cadence === 1) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  if (cadence === 2) return [2, 4, 6, 8, 10, 12];
  return [3, 6, 9, 12];
}

export function getCelebrationMonthsForSchedule(
  rules: BirthdayCelebrationRule[]
): number[] {
  return Array.from(
    new Set(
      rules
        .filter((r) => r.months.length > 0)
        .map((r) => r.celebrationMonth)
    )
  ).sort((a, b) => a - b);
}

export function getCycleMonthsForCelebrationMonth(
  celebrationMonth: number,
  cadence: BirthdayCadence,
  schedule?: BirthdayCelebrationRule[]
): number[] {
  if (Array.isArray(schedule)) {
    if (schedule.length === 0) return [];
    const matched = schedule.filter(
      (r) => r.months.length > 0 && r.celebrationMonth === celebrationMonth
    );
    if (matched.length > 0) {
      return Array.from(new Set(matched.flatMap((r) => r.months))).sort((a, b) => a - b);
    }
    return [];
  }
  if (cadence === 1) return [celebrationMonth];
  if (cadence === 2) {
    const end = celebrationMonth % 2 === 0 ? celebrationMonth : Math.min(12, celebrationMonth + 1);
    return [end - 1, end];
  }
  const quarter = getQuarterForMonth(celebrationMonth);
  const end = quarter * 3;
  return [end - 2, end - 1, end];
}

export function getBirthdayMembersForCelebrationMonth(
  members: BirthdayMember[],
  celebrationMonth: number,
  cadence: BirthdayCadence,
  schedule?: BirthdayCelebrationRule[]
): BirthdayMember[] {
  const cycleMonths = new Set(
    getCycleMonthsForCelebrationMonth(celebrationMonth, cadence, schedule)
  );
  if (cycleMonths.size === 0) return [];
  return members
    .filter((m) => cycleMonths.has(m.month))
    .sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name));
}

export function formatMonthsListPt(monthNumbers: number[], short = false): string {
  const sorted = [...monthNumbers].sort((a, b) => a - b);
  const names = sorted.map((m) => {
    const meta = MONTHS_2027.find((item) => item.month === m);
    if (!meta) return String(m);
    return short ? meta.shortName.toLowerCase() : meta.name;
  });
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

export function formatMonthsShortTitle(monthNumbers: number[]): string {
  const sorted = [...monthNumbers].sort((a, b) => a - b);
  if (sorted.length === 0) return 'Sem meses marcados';
  if (sorted.length === 1) {
    return MONTHS_2027.find((m) => m.month === sorted[0])?.name ?? `Mês ${sorted[0]}`;
  }
  const shortNames = sorted.map(
    (m) => MONTHS_2027.find((item) => item.month === m)?.shortName ?? String(m)
  );
  if (shortNames.length === 2) return `${shortNames[0]} e ${shortNames[1]}`;
  if (shortNames.length <= 4) {
    return `${shortNames.slice(0, -1).join(', ')} e ${shortNames[shortNames.length - 1]}`;
  }
  // Check if contiguous range (e.g., Jan a Jun)
  const isContiguous = sorted.every((m, idx) => idx === 0 || m === sorted[idx - 1] + 1);
  if (isContiguous) {
    return `${shortNames[0]} a ${shortNames[shortNames.length - 1]}`;
  }
  return `${shortNames.slice(0, -1).join(', ')} e ${shortNames[shortNames.length - 1]}`;
}

export function groupBirthdaysBySchedule(
  members: BirthdayMember[],
  events: CalendarEvent[],
  rules: BirthdayCelebrationRule[]
): BirthdayCelebrationGroup[] {
  const preset = detectBirthdaySchedulePreset(rules);
  const effectiveCadence: BirthdayCadence =
    preset === 'monthly' ? 1 : preset === 'bimonthly' ? 2 : 3;

  return rules.map((rule, idx) => {
    const index = idx + 1;
    const months = [...rule.months].sort((a, b) => a - b);
    const celMeta = MONTHS_2027.find((m) => m.month === rule.celebrationMonth);

    const title = formatMonthsShortTitle(months);
    const monthsLabel =
      months.length === 0
        ? 'Marque os meses desta comemoração'
        : months.length === 1
          ? celMeta?.theme || (MONTHS_2027.find((m) => m.month === months[0])?.name ?? '')
          : formatMonthsListPt(months, false);

    const subtitle =
      months.length === 1 && months[0] === rule.celebrationMonth
        ? `Festa em ${celMeta?.name ?? `Mês ${rule.celebrationMonth}`}`
        : `${index}ª comemoração · Festa em ${celMeta?.name ?? `Mês ${rule.celebrationMonth}`}`;

    const monthEvents = events.filter(
      (e) => parseIsoDate(e.date)?.month === rule.celebrationMonth
    );
    const celebrationEvent =
      monthEvents.find((e) => e.category === 'birthday') ??
      monthEvents.find((e) => e.category === 'fellowship') ??
      null;

    const cycleSet = new Set(months);
    const cycleMembers = members
      .filter((m) => cycleSet.has(m.month))
      .sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name));

    return {
      id: rule.id,
      index,
      cadence: effectiveCadence,
      title,
      subtitle,
      months,
      monthsLabel,
      celebrationMonth: rule.celebrationMonth,
      celebrationEvent,
      members: cycleMembers,
    };
  });
}

export function groupBirthdaysByCadence(
  members: BirthdayMember[],
  events: CalendarEvent[],
  cadence: BirthdayCadence
): BirthdayCelebrationGroup[] {
  const celebrationMonths = getCelebrationMonthsForCadence(cadence);

  return celebrationMonths.map((celMonth, idx) => {
    const months = getCycleMonthsForCelebrationMonth(celMonth, cadence);
    const monthMeta = MONTHS_2027.find((m) => m.month === celMonth);
    const index = idx + 1;

    let title: string;
    let monthsLabel: string;
    if (cadence === 1) {
      title = monthMeta?.name ?? `Mês ${celMonth}`;
      monthsLabel = monthMeta ? monthMeta.theme : '';
    } else if (cadence === 2) {
      title = `${index}º Bimestre`;
      monthsLabel = formatMonthsListPt(months, false);
    } else {
      title = `${index}º Trimestre`;
      monthsLabel = formatMonthsListPt(months, false);
    }

    const monthEvents = events.filter((e) => parseIsoDate(e.date)?.month === celMonth);
    const celebrationEvent =
      monthEvents.find((e) => e.category === 'birthday') ??
      monthEvents.find((e) => e.category === 'fellowship') ??
      null;

    const cycleSet = new Set(months);
    const cycleMembers = members
      .filter((m) => cycleSet.has(m.month))
      .sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name));

    return {
      id: `cadence-${cadence}-${index}`,
      index,
      cadence,
      title,
      months,
      monthsLabel,
      celebrationMonth: celMonth,
      celebrationEvent,
      members: cycleMembers,
    };
  });
}

function buildExpectedBirthdayLabelForMonths(months: number[], celebrationMonth: number): string {
  const sorted = [...months].sort((a, b) => a - b);
  if (sorted.length <= 1) {
    const m = sorted[0] ?? celebrationMonth;
    return `Aniversariantes de ${(MONTHS_2027[m - 1]?.name ?? '').toLowerCase()}`;
  }
  return `Aniversariantes de ${formatMonthsListPt(sorted, true)}`;
}

export function isCalendarSyncedWithSchedule(
  events: CalendarEvent[],
  rules: BirthdayCelebrationRule[]
): boolean {
  const activeRules = rules.filter((r) => r.months.length > 0);
  const expectedMonthsByCel = new Map<number, number[]>();
  for (const r of activeRules) {
    const existing = expectedMonthsByCel.get(r.celebrationMonth) ?? [];
    expectedMonthsByCel.set(
      r.celebrationMonth,
      Array.from(new Set([...existing, ...r.months])).sort((a, b) => a - b)
    );
  }

  const birthdayEventsByMonth = new Map<number, CalendarEvent[]>();
  for (const evt of events) {
    if (evt.category === 'birthday') {
      const p = parseIsoDate(evt.date);
      if (p) {
        const list = birthdayEventsByMonth.get(p.month) ?? [];
        list.push(evt);
        birthdayEventsByMonth.set(p.month, list);
      }
    }
  }

  if (birthdayEventsByMonth.size !== expectedMonthsByCel.size) return false;

  for (const [celMonth, months] of expectedMonthsByCel.entries()) {
    const evts = birthdayEventsByMonth.get(celMonth);
    if (!evts || evts.length === 0) return false;
    const expectedLabel = buildExpectedBirthdayLabelForMonths(months, celMonth);
    const hasExpectedLabel = evts.some(
      (e) => normalizeText(e.label) === normalizeText(expectedLabel)
    );
    if (!hasExpectedLabel) return false;
  }

  return true;
}

export function isCalendarSyncedWithCadence(
  events: CalendarEvent[],
  cadence: BirthdayCadence
): boolean {
  const targetMonths = new Set(getCelebrationMonthsForCadence(cadence));
  const birthdayMonths = new Set<number>();

  for (const evt of events) {
    if (evt.category === 'birthday') {
      const p = parseIsoDate(evt.date);
      if (p) birthdayMonths.add(p.month);
    }
  }

  if (birthdayMonths.size !== targetMonths.size) return false;
  for (const m of targetMonths) {
    if (!birthdayMonths.has(m)) return false;
  }
  return true;
}

export function syncEventsWithBirthdaySchedule(
  events: CalendarEvent[],
  rules: BirthdayCelebrationRule[]
): CalendarEvent[] {
  const activeRules = rules.filter((r) => r.months.length > 0);
  const monthsByCelMonth = new Map<number, number[]>();
  for (const r of activeRules) {
    const existing = monthsByCelMonth.get(r.celebrationMonth) ?? [];
    monthsByCelMonth.set(
      r.celebrationMonth,
      Array.from(new Set([...existing, ...r.months])).sort((a, b) => a - b)
    );
  }

  const defaultById = new Map(DEFAULT_EVENTS_2027.map((e) => [e.id, e]));

  // Identify one primary Saturday social/birthday event per month
  const primarySocialIdByMonth = new Map<number, string>();
  for (let m = 1; m <= 12; m++) {
    const monthEvents = events.filter((e) => parseIsoDate(e.date)?.month === m);
    const social =
      monthEvents.find((e) => e.category === 'birthday') ??
      monthEvents.find((e) => e.category === 'fellowship');
    if (social) {
      primarySocialIdByMonth.set(m, social.id);
    }
  }

  return events.map((evt) => {
    const parsed = parseIsoDate(evt.date);
    if (!parsed) return evt;
    const primaryId = primarySocialIdByMonth.get(parsed.month);
    if (primaryId !== evt.id) return evt;

    const orig = defaultById.get(evt.id);
    const coveredMonths = monthsByCelMonth.get(parsed.month);

    if (coveredMonths && coveredMonths.length > 0) {
      const label = buildExpectedBirthdayLabelForMonths(coveredMonths, parsed.month);
      const baseTitle = orig?.title ?? evt.title;
      const alreadyMentionsCake = /bolo|aniversariante|ceia/i.test(baseTitle);
      const title =
        orig && orig.category === 'birthday'
          ? orig.title
          : alreadyMentionsCake
            ? baseTitle
            : `${baseTitle.replace(/\.$/, '')} + bolo dos aniversariantes.`;

      return {
        ...evt,
        category: 'birthday',
        label,
        title,
        isModified: true,
      };
    }

    // Non-celebration month: revert to fellowship
    if (evt.category === 'birthday') {
      if (orig && orig.category === 'fellowship') {
        return {
          ...evt,
          category: 'fellowship',
          label: orig.label,
          title: orig.title,
          isModified: true,
        };
      }
      return {
        ...evt,
        category: 'fellowship',
        label: 'Confraternização',
        title: 'Encontro mensal de comunhão do grupo com as famílias.',
        isModified: true,
      };
    }

    return evt;
  });
}

export function syncEventsWithBirthdayCadence(
  events: CalendarEvent[],
  cadence: BirthdayCadence
): CalendarEvent[] {
  return syncEventsWithBirthdaySchedule(events, buildPresetBirthdaySchedule(cadence));
}

export function getNextUpcomingBirthdays(
  members: BirthdayMember[],
  refMonth: number,
  refDay: number,
  limit = 4,
  year: number = CALENDAR_YEAR
): (BirthdayMember & { daysUntil: number })[] {
  if (members.length === 0) return [];
  const refUtc = Date.UTC(year, refMonth - 1, refDay);
  const dayMs = 86_400_000;

  return members
    .map((m) => {
      const safeDay = Math.min(m.day, getDaysInMonth(year, m.month));
      let targetUtc = Date.UTC(year, m.month - 1, safeDay);
      if (targetUtc < refUtc) {
        const nextYear = year + 1;
        targetUtc = Date.UTC(nextYear, m.month - 1, Math.min(m.day, getDaysInMonth(nextYear, m.month)));
      }
      const daysUntil = Math.round((targetUtc - refUtc) / dayMs);
      return { ...m, daysUntil };
    })
    .sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/**
 * Picks the current or next upcoming celebration rule relative to `refMonth`.
 * Prefers a rule covering `refMonth`, otherwise the first rule with `celebrationMonth >= refMonth`,
 * wrapping around to the earliest non-empty rule in the year.
 */
export function pickNextCelebrationRule(
  rules: BirthdayCelebrationRule[],
  refMonth: number
): BirthdayCelebrationRule | null {
  const active = rules.filter((r) => r.months.length > 0);
  if (active.length === 0) return null;

  const coveringCurrent = active.find((r) => r.months.includes(refMonth));
  if (coveringCurrent) return coveringCurrent;

  const upcomingByCelMonth = active.find((r) => r.celebrationMonth >= refMonth);
  if (upcomingByCelMonth) return upcomingByCelMonth;

  return active[0];
}

/**
 * Returns all birthday/anniversary members whose month is included in `months`,
 * enriched with `daysUntil` relative to (refMonth, refDay, year) and sorted chronologically.
 */
export function getBirthdaysForMonths(
  members: BirthdayMember[],
  months: number[],
  refMonth: number,
  refDay: number,
  year: number = CALENDAR_YEAR
): (BirthdayMember & { daysUntil: number })[] {
  if (members.length === 0 || months.length === 0) return [];
  const monthSet = new Set(months);
  const refUtc = Date.UTC(year, refMonth - 1, refDay);
  const dayMs = 86_400_000;

  return members
    .filter((m) => monthSet.has(m.month))
    .map((m) => {
      const safeDay = Math.min(m.day, getDaysInMonth(year, m.month));
      let targetUtc = Date.UTC(year, m.month - 1, safeDay);
      if (targetUtc < refUtc) {
        const nextYear = year + 1;
        targetUtc = Date.UTC(
          nextYear,
          m.month - 1,
          Math.min(m.day, getDaysInMonth(nextYear, m.month))
        );
      }
      const daysUntil = Math.round((targetUtc - refUtc) / dayMs);
      return { ...m, daysUntil };
    })
    .sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name));
}

export function formatBirthdayGroupWhatsApp(
  group: BirthdayCelebrationGroup,
  groupName: string,
  year: number = CALENDAR_YEAR
): string {
  const headerSubtitle =
    group.months.length <= 1
      ? `${group.title} · ${year}`
      : group.subtitle
        ? `${group.monthsLabel} · ${year}`
        : `${group.title} (${group.monthsLabel})`;
  const lines: string[] = [
    `*${groupName} · Aniversariantes — ${headerSubtitle}*`,
    '',
  ];

  if (group.celebrationEvent) {
    lines.push(
      `🎉 *Celebração:* ${formatShortDate(group.celebrationEvent.date)} às ${
        group.celebrationEvent.time || '19:00'
      }`
    );
    if (group.celebrationEvent.location && group.celebrationEvent.location !== 'A definir pelo grupo') {
      lines.push(`📍 *Local:* ${group.celebrationEvent.location}`);
    }
    lines.push('');
  }

  if (group.members.length === 0) {
    lines.push('Ainda não há aniversariantes cadastrados neste período.');
  } else {
    for (const m of group.members) {
      const tag = m.kind === 'anniversary' ? '💍 Casamento' : '🎂 Aniversário';
      const shortNote = formatBirthdayNoteShort(m.note);
      const noteSuffix = shortNote ? ` (${shortNote})` : '';
      lines.push(
        `• *${pad2(m.day)}/${pad2(m.month)}* — ${formatFirstNamesDisplay(m.name)} · ${tag}${noteSuffix}`
      );
    }
  }

  lines.push('', 'Deus abençoe cada vida e cada família! 🙏');
  return lines.join('\n');
}

export function formatIndividualBirthdayWhatsApp(
  member: BirthdayMember,
  groupName: string
): string {
  const shortName = formatFirstNamesDisplay(member.name);
  const dateStr = `${pad2(member.day)}/${pad2(member.month)}`;

  if (member.kind === 'anniversary') {
    return [
      `💍 *Feliz Aniversário de Casamento, ${shortName}!*`,
      '',
      `Hoje (${dateStr}) celebramos com alegria a aliança de vocês! Que Deus continue abençoando, fortalecendo e renovando o amor e a união do lar de vocês a cada ano.`,
      '',
      `Com carinho, *${groupName}* 🙏✨`,
    ].join('\n');
  }

  return [
    `🎂 *Feliz Aniversário, ${shortName}!*`,
    '',
    `Hoje (${dateStr}) agradecemos a Deus pela sua vida! Que o Senhor derrame saúde, paz, sabedoria e muitas bênçãos sobre você e sua família neste novo ciclo.`,
    '',
    `Com carinho, *${groupName}* 🙏✨`,
  ].join('\n');
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateEventInput(
  input: {
    title: string;
    label: string;
    date: string;
    time: string;
  },
  targetYear: number = CALENDAR_YEAR
): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.title.trim()) {
    errors.title = 'Informe o título ou descrição do encontro.';
  }
  if (!input.label.trim()) {
    errors.label = 'Informe o subtítulo do evento (ex: Estudo, Churrasco).';
  }

  const parsed = parseIsoDate(input.date);
  if (!parsed) {
    errors.date = 'Informe uma data válida no formato AAAA-MM-DD.';
  } else if (parsed.year !== targetYear) {
    errors.date = `A data precisa estar no ano de ${targetYear}.`;
  }

  if (input.time.trim() && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time.trim())) {
    errors.time = 'Use o formato HH:MM (ex: 19:30).';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateBirthdayInput(input: {
  name: string;
  day: number;
  month: number;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.name.trim()) {
    errors.name = 'Informe o nome do membro ou casal.';
  }
  if (!Number.isInteger(input.month) || input.month < 1 || input.month > 12) {
    errors.month = 'Selecione um mês válido.';
  } else {
    const maxDay = getDaysInMonth(2028, input.month); // allow Feb 29 for birthdays
    if (!Number.isInteger(input.day) || input.day < 1 || input.day > maxDay) {
      errors.day = `Informe um dia entre 1 e ${maxDay}.`;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

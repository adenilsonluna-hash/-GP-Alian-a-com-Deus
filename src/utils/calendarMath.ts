import {
  CALENDAR_YEAR,
  DEFAULT_EVENTS_2027,
  MONTHS_2027,
  WEEKDAY_FULL,
  WEEKDAY_SHORT,
} from '../data/calendar2027';
import {
  BirthdayCadence,
  BirthdayMember,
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

export function getCategoryDisplayName(category: EventCategory): string {
  switch (category) {
    case 'study':
      return 'Estudo de Casais';
    case 'fellowship':
      return 'Confraternização do GP';
    case 'birthday':
      return 'Festa de Aniversariantes';
  }
}

export function formatWhatsAppInvite(
  event: CalendarEvent,
  birthdayNames: string[] = []
): string {
  const parsed = parseIsoDate(event.date);
  const monthMeta = parsed ? getMonthMeta(parsed.month) : undefined;
  const lines: string[] = [
    `*GP Aliança com Deus · ${getCategoryDisplayName(event.category)}*`,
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

export function getCelebrationMonthsForCadence(cadence: BirthdayCadence): number[] {
  if (cadence === 1) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  if (cadence === 2) return [2, 4, 6, 8, 10, 12];
  return [3, 6, 9, 12];
}

export function getCycleMonthsForCelebrationMonth(
  celebrationMonth: number,
  cadence: BirthdayCadence
): number[] {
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
  cadence: BirthdayCadence
): BirthdayMember[] {
  const cycleMonths = new Set(getCycleMonthsForCelebrationMonth(celebrationMonth, cadence));
  return members
    .filter((m) => cycleMonths.has(m.month))
    .sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name));
}

function formatMonthsListPt(monthNumbers: number[], short = false): string {
  const names = monthNumbers
    .map((m) => {
      const meta = MONTHS_2027.find((item) => item.month === m);
      if (!meta) return String(m);
      return short ? meta.shortName.toLowerCase() : meta.name;
    });
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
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

export function syncEventsWithBirthdayCadence(
  events: CalendarEvent[],
  cadence: BirthdayCadence
): CalendarEvent[] {
  const targetMonths = new Set(getCelebrationMonthsForCadence(cadence));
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
    const isCelebration = targetMonths.has(parsed.month);

    if (isCelebration) {
      const cycleMonths = getCycleMonthsForCelebrationMonth(parsed.month, cadence);
      const label =
        cadence === 1
          ? `Aniversariantes de ${(MONTHS_2027[parsed.month - 1]?.name ?? '').toLowerCase()}`
          : `Aniversariantes de ${formatMonthsListPt(cycleMonths, true)}`;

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

export function formatBirthdayGroupWhatsApp(
  group: BirthdayCelebrationGroup,
  groupName: string,
  year: number = CALENDAR_YEAR
): string {
  const headerSubtitle =
    group.cadence === 1
      ? `${group.title} · ${year}`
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

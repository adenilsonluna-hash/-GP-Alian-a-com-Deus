import { MONTHS_2027 } from '../data/calendar2027';
import {
  AnalyticsQuarterFilter,
  AttendanceMap,
  AttendanceRecord,
  CalendarEvent,
  EventCategory,
  GroupCouple,
  MeetingGuest,
  ReadingProgressState,
} from '../types/calendar';
import { pad2, parseIsoDate } from './calendarMath';
import { formatCoupleBirthdaysShort, getCoupleFirstNames } from './nameFormat';

export interface OverviewKpis {
  averageFrequencyPct: number;
  averageCouplesPerMeeting: number;
  studyParticipationPct: number;
  studiesCompletedCount: number;
  totalStudiesCount: number;
  overallProgressPct: number;
  completedMeetingsCount: number;
  totalMeetingsCount: number;
  activeCouplesCount: number;
  totalVisitorsCount: number;
}

export interface QuarterlyProgressPoint {
  quarter: 1 | 2 | 3 | 4;
  label: string;
  shortLabel: string;
  frequenciaCasais: number;
  participacaoEstudos: number;
  confraternizacoes: number;
  progressoGeral: number;
  mediaCasais: number;
  visitantes: number;
  encontrosRealizados: number;
  totalEncontros: number;
}

export interface BiweeklyStudyPoint {
  eventId: string;
  date: string;
  dateLabel: string;
  title: string;
  monthName: string;
  monthTheme: string;
  quarter: 1 | 2 | 3 | 4;
  casaisPresentes: number;
  visitantes: number;
  taxaPresenca: number;
  meta: number;
  completed: boolean;
}

export interface CoupleFrequencyItem {
  id: string;
  names: string;
  shortName: string;
  birthdaysShort?: string;
  estudosPresentes: number;
  totalEstudos: number;
  confraternizacoesPresentes: number;
  totalConfraternizacoes: number;
  totalPresentes: number;
  totalEncontros: number;
  taxaGeral: number;
  status: 'Constante' | 'Regular' | 'Atenção';
}

export function getEventQuarter(event: CalendarEvent): 1 | 2 | 3 | 4 {
  const parsed = parseIsoDate(event.date);
  if (!parsed) return 1;
  return (Math.floor((parsed.month - 1) / 3) + 1) as 1 | 2 | 3 | 4;
}

export function filterEventsByAnalyticsQuarter(
  events: CalendarEvent[],
  quarter: AnalyticsQuarterFilter
): CalendarEvent[] {
  const sorted = [...events]
    .filter((evt) => evt.status !== 'cancelada')
    .sort((a, b) => a.date.localeCompare(b.date));
  if (quarter === 'all') return sorted;
  return sorted.filter((evt) => getEventQuarter(evt) === quarter);
}

function getActiveCouples(couples: GroupCouple[]): GroupCouple[] {
  return couples.filter((c) => c.active && c.groupStatus !== 'afastado');
}

function getSafeRecord(attendance: AttendanceMap, eventId: string): AttendanceRecord {
  return (
    attendance[eventId] ?? {
      eventId,
      presentCoupleIds: [],
      visitorsCount: 0,
      completed: false,
    }
  );
}

function countValidPresent(record: AttendanceRecord, activeIds: Set<string>): number {
  let count = 0;
  for (const id of record.presentCoupleIds) {
    if (activeIds.has(id)) count++;
  }
  return count;
}

export function isGuestConfirmedPresent(guest: MeetingGuest): boolean {
  return guest.attended === true;
}

export function countConfirmedGuests(record: AttendanceRecord | undefined): number {
  if (!record) return 0;
  if (record.guests && record.guests.length > 0) {
    return record.guests.filter(isGuestConfirmedPresent).length;
  }
  return Math.max(0, record.visitorsCount || 0);
}

export function computeOverviewKpis(
  couples: GroupCouple[],
  events: CalendarEvent[],
  attendance: AttendanceMap,
  readingProgress: ReadingProgressState,
  quarter: AnalyticsQuarterFilter
): OverviewKpis {
  const activeCouples = getActiveCouples(couples);
  const activeIds = new Set(activeCouples.map((c) => c.id));
  const activeCount = activeCouples.length;

  const scopedEvents = filterEventsByAnalyticsQuarter(events, quarter);
  const completedEvents = scopedEvents.filter((evt) => getSafeRecord(attendance, evt.id).completed);

  const studyEvents = scopedEvents.filter((evt) => evt.category === 'study');
  const completedStudies = studyEvents.filter((evt) => getSafeRecord(attendance, evt.id).completed);

  let totalPresentAll = 0;
  let totalVisitors = 0;
  for (const evt of completedEvents) {
    const rec = getSafeRecord(attendance, evt.id);
    totalPresentAll += countValidPresent(rec, activeIds);
    totalVisitors += countConfirmedGuests(rec);
  }

  let totalPresentStudies = 0;
  for (const evt of completedStudies) {
    const rec = getSafeRecord(attendance, evt.id);
    totalPresentStudies += countValidPresent(rec, activeIds);
  }

  const averageFrequencyPct =
    completedEvents.length > 0 && activeCount > 0
      ? Math.round((totalPresentAll / (completedEvents.length * activeCount)) * 100)
      : 0;

  const averageCouplesPerMeeting =
    completedEvents.length > 0
      ? Math.round((totalPresentAll / completedEvents.length) * 10) / 10
      : 0;

  const studyParticipationPct =
    completedStudies.length > 0 && activeCount > 0
      ? Math.round((totalPresentStudies / (completedStudies.length * activeCount)) * 100)
      : 0;

  const meetingsCompletionPct =
    scopedEvents.length > 0
      ? Math.round((completedEvents.length / scopedEvents.length) * 100)
      : 0;

  const readingPct = Math.round((readingProgress.completedDays.length / 365) * 100);

  // Overall progress combines meeting execution (45%), couple attendance (45%), and reading engagement (10%)
  const overallProgressPct = Math.min(
    100,
    Math.round(meetingsCompletionPct * 0.45 + averageFrequencyPct * 0.45 + readingPct * 0.1)
  );

  return {
    averageFrequencyPct,
    averageCouplesPerMeeting,
    studyParticipationPct,
    studiesCompletedCount: completedStudies.length,
    totalStudiesCount: studyEvents.length,
    overallProgressPct,
    completedMeetingsCount: completedEvents.length,
    totalMeetingsCount: scopedEvents.length,
    activeCouplesCount: activeCount,
    totalVisitorsCount: totalVisitors,
  };
}

export function computeQuarterlyProgressSeries(
  couples: GroupCouple[],
  events: CalendarEvent[],
  attendance: AttendanceMap,
  readingProgress: ReadingProgressState
): QuarterlyProgressPoint[] {
  const activeCouples = getActiveCouples(couples);
  const activeIds = new Set(activeCouples.map((c) => c.id));
  const activeCount = activeCouples.length;

  const quarters: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
  const quarterNames: Record<1 | 2 | 3 | 4, string> = {
    1: '1º Trim (Jan–Mar)',
    2: '2º Trim (Abr–Jun)',
    3: '3º Trim (Jul–Set)',
    4: '4º Trim (Out–Dez)',
  };

  // Approximate reading days belonging to each quarter (Q1: 1-90, Q2: 91-181, Q3: 182-273, Q4: 274-365)
  const readingRanges: Record<1 | 2 | 3 | 4, [number, number]> = {
    1: [1, 90],
    2: [91, 181],
    3: [182, 273],
    4: [274, 365],
  };

  return quarters.map((q) => {
    const qEvents = filterEventsByAnalyticsQuarter(events, q);
    const completed = qEvents.filter((evt) => getSafeRecord(attendance, evt.id).completed);

    const qStudies = completed.filter((evt) => evt.category === 'study');
    const qSocial = completed.filter(
      (evt) => evt.category === 'fellowship' || evt.category === 'birthday'
    );

    const sumPresent = (list: CalendarEvent[]) =>
      list.reduce((acc, evt) => acc + countValidPresent(getSafeRecord(attendance, evt.id), activeIds), 0);

    const totalPresent = sumPresent(completed);
    const studyPresent = sumPresent(qStudies);
    const socialPresent = sumPresent(qSocial);
    const visitantes = completed.reduce(
      (acc, evt) => acc + countConfirmedGuests(getSafeRecord(attendance, evt.id)),
      0
    );

    const frequenciaCasais =
      completed.length > 0 && activeCount > 0
        ? Math.round((totalPresent / (completed.length * activeCount)) * 100)
        : 0;

    const participacaoEstudos =
      qStudies.length > 0 && activeCount > 0
        ? Math.round((studyPresent / (qStudies.length * activeCount)) * 100)
        : 0;

    const confraternizacoes =
      qSocial.length > 0 && activeCount > 0
        ? Math.round((socialPresent / (qSocial.length * activeCount)) * 100)
        : 0;

    const [startDay, endDay] = readingRanges[q];
    const qReadingDone = readingProgress.completedDays.filter(
      (d) => d >= startDay && d <= endDay
    ).length;
    const qReadingPct = Math.round((qReadingDone / (endDay - startDay + 1)) * 100);

    const executionPct =
      qEvents.length > 0 ? Math.round((completed.length / qEvents.length) * 100) : 0;

    const progressoGeral = Math.min(
      100,
      Math.round(executionPct * 0.45 + frequenciaCasais * 0.45 + qReadingPct * 0.1)
    );

    const mediaCasais =
      completed.length > 0 ? Math.round((totalPresent / completed.length) * 10) / 10 : 0;

    return {
      quarter: q,
      label: quarterNames[q],
      shortLabel: `${q}º Trim`,
      frequenciaCasais,
      participacaoEstudos,
      confraternizacoes,
      progressoGeral,
      mediaCasais,
      visitantes,
      encontrosRealizados: completed.length,
      totalEncontros: qEvents.length,
    };
  });
}

export function computeBiweeklyStudySeries(
  couples: GroupCouple[],
  events: CalendarEvent[],
  attendance: AttendanceMap,
  quarter: AnalyticsQuarterFilter
): BiweeklyStudyPoint[] {
  const activeCouples = getActiveCouples(couples);
  const activeIds = new Set(activeCouples.map((c) => c.id));
  const activeCount = activeCouples.length;

  const studyEvents = filterEventsByAnalyticsQuarter(events, quarter).filter(
    (evt) => evt.category === 'study'
  );

  return studyEvents.map((evt) => {
    const parsed = parseIsoDate(evt.date);
    const monthMeta = parsed ? MONTHS_2027.find((m) => m.month === parsed.month) : undefined;
    const rec = getSafeRecord(attendance, evt.id);
    const casaisPresentes = rec.completed ? countValidPresent(rec, activeIds) : 0;
    const visitantes = rec.completed ? countConfirmedGuests(rec) : 0;
    const taxaPresenca =
      rec.completed && activeCount > 0 ? Math.round((casaisPresentes / activeCount) * 100) : 0;

    return {
      eventId: evt.id,
      date: evt.date,
      dateLabel: parsed ? `${pad2(parsed.day)}/${pad2(parsed.month)}` : evt.date,
      title: evt.title,
      monthName: monthMeta?.name ?? '',
      monthTheme: monthMeta?.theme ?? '',
      quarter: getEventQuarter(evt),
      casaisPresentes,
      visitantes,
      taxaPresenca,
      meta: Math.max(1, Math.round(activeCount * 0.8)),
      completed: rec.completed,
    };
  });
}

export function computeCoupleFrequencyRanking(
  couples: GroupCouple[],
  events: CalendarEvent[],
  attendance: AttendanceMap,
  quarter: AnalyticsQuarterFilter
): CoupleFrequencyItem[] {
  const activeCouples = getActiveCouples(couples);
  const completedEvents = filterEventsByAnalyticsQuarter(events, quarter).filter(
    (evt) => getSafeRecord(attendance, evt.id).completed
  );

  const studyEvents = completedEvents.filter((evt) => evt.category === 'study');
  const socialEvents = completedEvents.filter(
    (evt) => evt.category === 'fellowship' || evt.category === 'birthday'
  );

  return activeCouples
    .map((couple) => {
      const estudosPresentes = studyEvents.filter((evt) =>
        getSafeRecord(attendance, evt.id).presentCoupleIds.includes(couple.id)
      ).length;
      const confraternizacoesPresentes = socialEvents.filter((evt) =>
        getSafeRecord(attendance, evt.id).presentCoupleIds.includes(couple.id)
      ).length;

      const totalPresentes = estudosPresentes + confraternizacoesPresentes;
      const totalEncontros = completedEvents.length;
      const taxaGeral =
        totalEncontros > 0 ? Math.round((totalPresentes / totalEncontros) * 100) : 0;

      const status: CoupleFrequencyItem['status'] =
        taxaGeral >= 80 ? 'Constante' : taxaGeral >= 60 ? 'Regular' : 'Atenção';

      const firstNames = getCoupleFirstNames(couple);
      const shortName =
        firstNames.length > 18 ? `${firstNames.slice(0, 17).trim()}…` : firstNames;
      const birthdaysShort = formatCoupleBirthdaysShort(couple) || undefined;

      return {
        id: couple.id,
        names: firstNames,
        shortName,
        birthdaysShort,
        estudosPresentes,
        totalEstudos: studyEvents.length,
        confraternizacoesPresentes,
        totalConfraternizacoes: socialEvents.length,
        totalPresentes,
        totalEncontros,
        taxaGeral,
        status,
      };
    })
    .sort((a, b) => b.taxaGeral - a.taxaGeral || a.names.localeCompare(b.names, 'pt-BR'));
}

export function toggleCoupleAttendance(
  attendance: AttendanceMap,
  eventId: string,
  coupleId: string
): AttendanceMap {
  const existing = getSafeRecord(attendance, eventId);
  const exists = existing.presentCoupleIds.includes(coupleId);
  const nextPresent = exists
    ? existing.presentCoupleIds.filter((id) => id !== coupleId)
    : [...existing.presentCoupleIds, coupleId];

  return {
    ...attendance,
    [eventId]: {
      ...existing,
      presentCoupleIds: nextPresent,
      completed: nextPresent.length > 0 ? true : existing.completed,
    },
  };
}

export function updateEventAttendanceMeta(
  attendance: AttendanceMap,
  eventId: string,
  patch: Partial<
    Pick<
      AttendanceRecord,
      'visitorsCount' | 'completed' | 'presentCoupleIds' | 'locked' | 'closedAt' | 'lastUnlockedAt'
    >
  >
): AttendanceMap {
  const existing = getSafeRecord(attendance, eventId);
  const nextCoupleStatuses =
    patch.presentCoupleIds !== undefined
      ? Object.fromEntries(patch.presentCoupleIds.map((id) => [id, 'present' as const]))
      : existing.coupleStatuses;
  return {
    ...attendance,
    [eventId]: {
      ...existing,
      ...patch,
      coupleStatuses: nextCoupleStatuses,
      visitorsCount:
        patch.visitorsCount !== undefined
          ? Math.max(0, Math.min(30, Math.floor(patch.visitorsCount)))
          : existing.visitorsCount,
    },
  };
}

export function getNextEventByCategories(
  events: CalendarEvent[],
  categories: EventCategory[],
  referenceIsoDate: string
): CalendarEvent | null {
  const allowed = new Set(categories);
  const sorted = [...events]
    .filter((evt) => allowed.has(evt.category))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length === 0) return null;
  const upcoming = sorted.find((evt) => evt.date >= referenceIsoDate);
  return upcoming ?? sorted[0];
}

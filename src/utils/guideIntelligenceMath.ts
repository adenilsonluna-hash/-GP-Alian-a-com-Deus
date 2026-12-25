import { MONTHS_2027 } from '../data/calendar2027';
import {
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  GroupAction,
  GroupCouple,
  MeetingStudyPlan,
  MonthlyThemePlan,
  ReadingProgressState,
} from '../types/calendar';
import {
  RoletaActiveRound,
  RoletaCategory,
  RoletaScoreAuditEntry,
} from '../types/roleta';
import { pad2, parseIsoDate, toIsoDate } from './calendarMath';
import {
  COUPLE_STATUS_LABELS,
  CoupleDetailedParticipation,
  CoupleMeetingHistoryEntry,
  computeDetailedCoupleParticipation,
  getCoupleEffectiveStatus,
  getEffectiveMeetingStatus,
} from './guidePlannerMath';
import { countConfirmedGuests } from './loyaltyMath';
import { getCoupleFirstNames } from './nameFormat';
import { countMembersAndFamily } from './pastoralMath';
import { getRoundDateIso, isMeetingHeld } from './roletaReportsMath';

export type GuideOverviewPeriodType =
  | 'month'
  | 'quarter'
  | 'semester'
  | 'year'
  | 'all'
  | 'custom';

export type GuideOverviewActivityFilter =
  | 'all'
  | 'reunioes'
  | 'aniversariantes'
  | 'especiais'
  | 'roleta'
  | 'projetos';

export interface GuideOverviewFilterState {
  periodType: GuideOverviewPeriodType;
  year: number;
  /** 1..12 */
  month?: number;
  quarter?: 1 | 2 | 3 | 4;
  semester?: 1 | 2;
  startDate?: string;
  endDate?: string;
  /** 'all' | 'couple:<id>' | 'spouse1:<id>' | 'spouse2:<id>' */
  coupleOrMemberKey: string;
  activityType: GuideOverviewActivityFilter;
}

export interface GuideDateRange {
  startDate: string | null;
  endDate: string | null;
  label: string;
}

export interface CoupleEvolutionRow {
  coupleId: string;
  shortName: string;
  fullName: string;
  registrationCode: string;
  active: boolean;
  statusLabel: string;
  meetingsEvaluated: number;
  presencaCount: number;
  frequenciaPct: number | null;
  roletaRounds: number;
  roletaQuestions: number;
  roletaHits: number;
  roletaPoints: number;
  roletaAccuracyPct: number | null;
  /** Real count of biblical project engagements (studies/actions/Roleta challenges) */
  projetosCount: number;
  projetosPct: number | null;
  /** Real comparative evolution vs previous period (percentage points) */
  evolucaoDeltaPct: number | null;
  evolucaoTrend: 'crescimento' | 'estabilidade' | 'atencao' | 'sem_base';
  guestsBrought: number;
  needsAttention: boolean;
  attentionReason?: string;
  /** Normalized 0..100 chart values for clear visual comparison */
  chartFrequencia: number;
  chartRoletaScore: number;
  chartProjetos: number;
  chartPresencaPct: number;
}

export interface MemberEvolutionRow {
  memberKey: string;
  coupleId: string;
  coupleShortName: string;
  memberName: string;
  roleLabel: string;
  active: boolean;
  meetingsEvaluated: number;
  presencaCount: number;
  frequenciaPct: number | null;
  roletaPoints: number;
  roletaQuestions: number;
  projetosCount: number;
  evolucaoDeltaPct: number | null;
  evolucaoTrend: 'crescimento' | 'estabilidade' | 'atencao' | 'sem_base';
  chartFrequencia: number;
  chartRoletaScore: number;
  chartProjetos: number;
}

export interface OverviewPeriodPoint {
  key: string;
  label: string;
  reunioesRealizadas: number;
  reunioesPlanejadas: number;
  frequenciaPct: number;
  roletaRodadas: number;
  roletaPerguntas: number;
  roletaPontos: number;
  convidados: number;
}

export interface UpcomingActivityItem {
  id: string;
  date: string;
  label: string;
  title: string;
  subtitle: string;
  kind: 'reuniao' | 'aniversario' | 'especial';
  eventId?: string;
}

export interface CoupleDetailProfile {
  couple: GroupCouple;
  shortName: string;
  statusLabel: string;
  spouse1Name: string;
  spouse2Name: string;
  familyMembers: Array<{ id: string; name: string; relationship: string; birthDate?: string }>;
  participation: CoupleDetailedParticipation | null;
  evolution: CoupleEvolutionRow | null;
  meetingHistory: CoupleMeetingHistoryEntry[];
  roletaRoundsParticipated: number;
  roletaQuestionsAnswered: number;
  roletaHits: number;
  roletaAccuracyPct: number | null;
  roletaPoints: number;
  roletaRecentTurns: Array<{
    dateIso: string;
    roundTitle: string;
    categoryName: string;
    prompt: string;
    bibleRefLabel: string;
    outcome: string;
    points: number;
  }>;
  biblicalProjects: {
    groupReadingCompletedDays: number;
    groupReadingPct: number;
    groupActionsTargeted: GroupAction[];
    roletaBiblicalCategories: Array<{ name: string; count: number }>;
  };
  pastoralNotes: string;
  careRecordsCount: number;
}

export interface GuideUnifiedIntelligence {
  range: GuideDateRange;
  previousRange: GuideDateRange | null;
  filter: GuideOverviewFilterState;
  kpis: {
    totalCouplesRegistered: number;
    activeCouplesRegistered: number;
    totalMembersRegistered: number;
    totalFamilyMembers: number;
    meetingsHeldCount: number;
    plannedActivitiesCount: number;
    averagePresencePct: number | null;
    participationRatePct: number | null;
    roletaAccumulatedPoints: number | null;
    biblicalProjectsParticipationPct: number | null;
    guestsReceivedCount: number;
    groupEvolutionDeltaPct: number | null;
    groupEvolutionTrend: 'crescimento' | 'estabilidade' | 'reducao' | 'sem_base';
  };
  coupleEvolutionSeries: CoupleEvolutionRow[];
  memberEvolutionSeries: MemberEvolutionRow[];
  periodTimeline: OverviewPeriodPoint[];
  attendanceSummary: {
    meetingsHeld: number;
    meetingsCanceled: number;
    avgCouplesPerMeeting: number | null;
    regularCouplesCount: number;
    attentionCouplesCount: number;
    driftingCouples: CoupleDetailedParticipation[];
    totalGuestsConfirmed: number;
    totalPartialPresences: number;
  };
  roletaSummary: {
    roundsCount: number;
    questionsAnswered: number;
    hitsCount: number;
    accuracyPct: number | null;
    totalPoints: number;
    hasScoringData: boolean;
    topCategories: Array<{ id: string; name: string; color: string; count: number; pct: number }>;
    recentCorrections: RoletaScoreAuditEntry[];
    recentRounds: Array<{
      id: string;
      dateIso: string;
      title: string;
      questionsCount: number;
      participantsCount: number;
      totalPoints: number;
    }>;
  };
  biblicalProjectsSummary: {
    readingCompletedDays: number;
    readingTotalDays: number;
    readingPct: number;
    readingNotesCount: number;
    studiesPublished: number;
    studiesDraft: number;
    studiesTotal: number;
    actionsCompleted: number;
    actionsPlanned: number;
    actionsPending: number;
    hasAnyProjectData: boolean;
  };
  activityLifecycle: {
    planejadas: number;
    publicadas: number;
    realizadas: number;
    pendentes: number;
    canceladas: number;
    rascunhosNaoPublicados: number;
  };
  upcomingTimeline: UpcomingActivityItem[];
  filteredCouples: GroupCouple[];
  filteredEvents: CalendarEvent[];
}

export function resolveOverviewDateRange(filter: GuideOverviewFilterState): GuideDateRange {
  const y = filter.year;

  if (filter.periodType === 'all') {
    return {
      startDate: null,
      endDate: null,
      label: 'Histórico completo',
    };
  }

  if (filter.periodType === 'month') {
    const m = Math.max(1, Math.min(12, filter.month ?? 1));
    const lastDay = new Date(y, m, 0).getDate();
    const meta = MONTHS_2027.find((item) => item.month === m);
    return {
      startDate: toIsoDate(y, m, 1),
      endDate: toIsoDate(y, m, lastDay),
      label: `${meta?.name ?? `Mês ${m}`} de ${y}`,
    };
  }

  if (filter.periodType === 'quarter') {
    const q = filter.quarter ?? 1;
    const startM = (q - 1) * 3 + 1;
    const endM = startM + 2;
    const lastDay = new Date(y, endM, 0).getDate();
    return {
      startDate: toIsoDate(y, startM, 1),
      endDate: toIsoDate(y, endM, lastDay),
      label: `${q}º Trimestre de ${y}`,
    };
  }

  if (filter.periodType === 'semester') {
    const s = filter.semester ?? 1;
    const startM = s === 1 ? 1 : 7;
    const endM = s === 1 ? 6 : 12;
    const lastDay = new Date(y, endM, 0).getDate();
    return {
      startDate: toIsoDate(y, startM, 1),
      endDate: toIsoDate(y, endM, lastDay),
      label: `${s}º Semestre de ${y}`,
    };
  }

  if (filter.periodType === 'custom' && filter.startDate && filter.endDate) {
    const startDate = filter.startDate <= filter.endDate ? filter.startDate : filter.endDate;
    const endDate = filter.startDate <= filter.endDate ? filter.endDate : filter.startDate;
    return {
      startDate,
      endDate,
      label: `${startDate} a ${endDate}`,
    };
  }

  return {
    startDate: `${y}-01-01`,
    endDate: `${y}-12-31`,
    label: `Ano de ${y}`,
  };
}

export function resolvePreviousOverviewRange(
  filter: GuideOverviewFilterState
): GuideDateRange | null {
  const y = filter.year;

  if (filter.periodType === 'all') return null;

  if (filter.periodType === 'month') {
    const m = Math.max(1, Math.min(12, filter.month ?? 1));
    const prevYear = m === 1 ? y - 1 : y;
    const prevMonth = m === 1 ? 12 : m - 1;
    return resolveOverviewDateRange({
      ...filter,
      periodType: 'month',
      year: prevYear,
      month: prevMonth,
    });
  }

  if (filter.periodType === 'quarter') {
    const q = filter.quarter ?? 1;
    const prevYear = q === 1 ? y - 1 : y;
    const prevQ = (q === 1 ? 4 : q - 1) as 1 | 2 | 3 | 4;
    return resolveOverviewDateRange({
      ...filter,
      periodType: 'quarter',
      year: prevYear,
      quarter: prevQ,
    });
  }

  if (filter.periodType === 'semester') {
    const s = filter.semester ?? 1;
    const prevYear = s === 1 ? y - 1 : y;
    const prevS = (s === 1 ? 2 : 1) as 1 | 2;
    return resolveOverviewDateRange({
      ...filter,
      periodType: 'semester',
      year: prevYear,
      semester: prevS,
    });
  }

  if (filter.periodType === 'custom' && filter.startDate && filter.endDate) {
    const s = parseIsoDate(filter.startDate);
    const e = parseIsoDate(filter.endDate);
    if (!s || !e) return null;
    const startMs = new Date(s.year, s.month - 1, s.day).getTime();
    const endMs = new Date(e.year, e.month - 1, e.day).getTime();
    const spanDays = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
    const prevEnd = new Date(startMs - 86400000);
    const prevStart = new Date(prevEnd.getTime() - (spanDays - 1) * 86400000);
    const prevStartIso = toIsoDate(
      prevStart.getFullYear(),
      prevStart.getMonth() + 1,
      prevStart.getDate()
    );
    const prevEndIso = toIsoDate(
      prevEnd.getFullYear(),
      prevEnd.getMonth() + 1,
      prevEnd.getDate()
    );
    return {
      startDate: prevStartIso,
      endDate: prevEndIso,
      label: `${prevStartIso} a ${prevEndIso}`,
    };
  }

  return resolveOverviewDateRange({
    ...filter,
    periodType: 'year',
    year: y - 1,
  });
}

function isInRange(iso: string, range: GuideDateRange): boolean {
  if (!iso) return false;
  if (range.startDate && iso < range.startDate) return false;
  if (range.endDate && iso > range.endDate) return false;
  return true;
}

function eventMatchesActivityFilter(
  evt: CalendarEvent,
  activityType: GuideOverviewActivityFilter
): boolean {
  if (activityType === 'all') return true;
  if (activityType === 'reunioes') return evt.category === 'study';
  if (activityType === 'aniversariantes') return evt.category === 'birthday';
  if (activityType === 'especiais') {
    return evt.category !== 'study' && evt.category !== 'birthday';
  }
  if (activityType === 'projetos') {
    return evt.category === 'study' || Boolean(evt.studyId);
  }
  if (activityType === 'roleta') {
    return Boolean(evt.specialActivity?.toLowerCase().includes('roleta')) || evt.category === 'study';
  }
  return true;
}

function parseCoupleFilterKey(key: string): {
  mode: 'all' | 'couple' | 'spouse1' | 'spouse2';
  coupleId?: string;
} {
  if (!key || key === 'all') return { mode: 'all' };
  if (key.startsWith('couple:')) return { mode: 'couple', coupleId: key.slice(7) };
  if (key.startsWith('spouse1:')) return { mode: 'spouse1', coupleId: key.slice(8) };
  if (key.startsWith('spouse2:')) return { mode: 'spouse2', coupleId: key.slice(8) };
  return { mode: 'couple', coupleId: key };
}

function isCoupleParticipantInRound(coupleId: string, round: RoletaActiveRound): boolean {
  if (round.participants.some((p) => p.coupleId === coupleId || p.id === coupleId)) return true;
  return round.turns.some(
    (t) =>
      !t.annulled &&
      t.outcome !== 'annulled' &&
      (t.answeringParticipantId === coupleId || t.assignedParticipantId === coupleId)
  );
}

function isTurnByCoupleId(
  coupleId: string,
  round: RoletaActiveRound,
  participantId: string
): boolean {
  if (participantId === coupleId) return true;
  const p = round.participants.find((item) => item.id === participantId);
  return p?.coupleId === coupleId;
}

export function computeGuideUnifiedIntelligence(params: {
  filter: GuideOverviewFilterState;
  todayIso: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  draftEvents?: CalendarEvent[];
  attendance: AttendanceMap;
  birthdays: BirthdayMember[];
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  actions: GroupAction[];
  readingProgress: ReadingProgressState;
  roletaHistory: RoletaActiveRound[];
  roletaCategories: RoletaCategory[];
  roletaAuditLog: RoletaScoreAuditEntry[];
}): GuideUnifiedIntelligence {
  const {
    filter,
    todayIso,
    couples,
    events,
    draftEvents = events,
    attendance,
    birthdays,
    studies,
    actions,
    readingProgress,
    roletaHistory,
    roletaCategories,
    roletaAuditLog,
  } = params;

  const range = resolveOverviewDateRange(filter);
  const previousRange = resolvePreviousOverviewRange(filter);
  const parsedCoupleFilter = parseCoupleFilterKey(filter.coupleOrMemberKey);

  // Filter couples if a specific couple or spouse is selected
  const filteredCouples =
    parsedCoupleFilter.mode === 'all'
      ? couples
      : couples.filter((c) => c.id === parsedCoupleFilter.coupleId);

  const peopleTotals = countMembersAndFamily(filteredCouples);
  const activeCouplesList = filteredCouples.filter(
    (c) => c.active && getCoupleEffectiveStatus(c) !== 'afastado'
  );

  // Filter official events by date range & activity type
  const eventsInRangeAll = events
    .filter((e) => isInRange(e.date, range) && eventMatchesActivityFilter(e, filter.activityType))
    .sort((a, b) => a.date.localeCompare(b.date));

  const meetingEventsInRange = eventsInRangeAll.filter(
    (e) => e.category !== 'birthday' && e.status !== 'cancelada'
  );
  const canceledEventsInRange = eventsInRangeAll.filter((e) => e.status === 'cancelada');
  const heldMeetingsInRange = meetingEventsInRange.filter((e) => isMeetingHeld(e, attendance));

  // Previous-period held meetings for real comparative evolution
  const prevHeldMeetings = previousRange
    ? events.filter(
        (e) =>
          isInRange(e.date, previousRange) &&
          eventMatchesActivityFilter(e, filter.activityType) &&
          e.category !== 'birthday' &&
          e.status !== 'cancelada' &&
          isMeetingHeld(e, attendance)
      )
    : [];

  // Detailed couple participation for current & previous periods
  const detailedCurrent = computeDetailedCoupleParticipation({
    couples: filteredCouples,
    events: meetingEventsInRange,
    attendance,
    startDate: range.startDate ?? undefined,
    endDate: range.endDate ?? undefined,
  });
  const detailedCurrentMap = new Map(detailedCurrent.map((d) => [d.coupleId, d]));

  const detailedPrev = previousRange
    ? computeDetailedCoupleParticipation({
        couples: filteredCouples,
        events: prevHeldMeetings,
        attendance,
        startDate: previousRange.startDate ?? undefined,
        endDate: previousRange.endDate ?? undefined,
      })
    : [];
  const detailedPrevMap = new Map(detailedPrev.map((d) => [d.coupleId, d]));

  // Roleta rounds in range (excluding annulled)
  const validRoundsInRange =
    filter.activityType === 'aniversariantes'
      ? []
      : roletaHistory.filter((r) => {
          if (r.status === 'annulled') return false;
          const iso = getRoundDateIso(r);
          if (!isInRange(iso, range)) return false;
          if (parsedCoupleFilter.coupleId) {
            return isCoupleParticipantInRound(parsedCoupleFilter.coupleId, r);
          }
          return true;
        });

  const validRoundsPrev = previousRange
    ? roletaHistory.filter((r) => {
        if (r.status === 'annulled') return false;
        const iso = getRoundDateIso(r);
        return isInRange(iso, previousRange);
      })
    : [];

  // Aggregate Roleta metrics per couple & overall
  const catMap = new Map(roletaCategories.map((c) => [c.id, c]));
  const catCounts = new Map<string, number>();
  let totalRoletaQuestions = 0;
  let totalRoletaHits = 0;
  let totalRoletaPoints = 0;
  let hasRoletaScoring = false;

  const coupleRoletaMap = new Map<
    string,
    { rounds: number; questions: number; hits: number; points: number }
  >();
  const couplePrevRoletaPoints = new Map<string, number>();

  for (const r of validRoundsPrev) {
    const scoringOn = r.scoringEnabled !== false;
    for (const t of r.turns) {
      if (t.annulled || t.outcome === 'annulled') continue;
      if (!scoringOn) continue;
      for (const c of filteredCouples) {
        if (isTurnByCoupleId(c.id, r, t.answeringParticipantId)) {
          couplePrevRoletaPoints.set(c.id, (couplePrevRoletaPoints.get(c.id) ?? 0) + t.pointsAwarded);
        }
      }
    }
  }

  for (const r of validRoundsInRange) {
    const scoringOn = r.scoringEnabled !== false;
    if (scoringOn) hasRoletaScoring = true;

    for (const c of filteredCouples) {
      if (isCoupleParticipantInRound(c.id, r)) {
        const cur = coupleRoletaMap.get(c.id) ?? { rounds: 0, questions: 0, hits: 0, points: 0 };
        cur.rounds += 1;
        coupleRoletaMap.set(c.id, cur);
      }
    }

    for (const t of r.turns) {
      if (t.annulled || t.outcome === 'annulled') continue;
      const matchesFilteredCouple = parsedCoupleFilter.coupleId
        ? isTurnByCoupleId(parsedCoupleFilter.coupleId, r, t.answeringParticipantId)
        : true;
      if (!matchesFilteredCouple) continue;

      totalRoletaQuestions += 1;
      catCounts.set(t.categoryId, (catCounts.get(t.categoryId) ?? 0) + 1);
      if (t.outcome === 'correct' || t.outcome === 'passed_correct') {
        totalRoletaHits += 1;
      }
      if (scoringOn) {
        totalRoletaPoints += t.pointsAwarded;
      }

      for (const c of filteredCouples) {
        if (isTurnByCoupleId(c.id, r, t.answeringParticipantId)) {
          const cur = coupleRoletaMap.get(c.id) ?? { rounds: 0, questions: 0, hits: 0, points: 0 };
          cur.questions += 1;
          if (t.outcome === 'correct' || t.outcome === 'passed_correct') cur.hits += 1;
          if (scoringOn) cur.points += t.pointsAwarded;
          coupleRoletaMap.set(c.id, cur);
        }
      }
    }
  }

  const roletaAccuracyPct =
    totalRoletaQuestions > 0 ? Math.round((totalRoletaHits / totalRoletaQuestions) * 100) : null;

  const topCategories = Array.from(catCounts.entries())
    .map(([id, count]) => {
      const cat = catMap.get(id);
      return {
        id,
        name: cat?.name ?? id,
        color: cat?.color ?? '#d9b24c',
        count,
        pct: totalRoletaQuestions > 0 ? Math.round((count / totalRoletaQuestions) * 100) : 0,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const rangeRoundIds = new Set(validRoundsInRange.map((r) => r.id));
  const recentCorrections = roletaAuditLog
    .filter((entry) => {
      if (rangeRoundIds.has(entry.roundId)) return true;
      return isInRange(entry.timestamp.slice(0, 10), range);
    })
    .slice(0, 12);

  // Biblical Projects summary (real data only — zero fabricated metrics)
  const readingCompletedDays = readingProgress.completedDays.length;
  const readingPct = Math.round((readingCompletedDays / 365) * 100);
  const readingNotesCount = Object.values(readingProgress.notes ?? {}).filter((n) =>
    Boolean(n && n.trim())
  ).length;

  const studiesInRange = studies.filter((s) => {
    if (s.date) return isInRange(s.date, range);
    const approxIso = toIsoDate(s.year, s.month, 15);
    return isInRange(approxIso, range);
  });
  const studiesPublished = studiesInRange.filter((s) => s.status === 'publicado').length;
  const studiesDraft = studiesInRange.filter((s) => s.status !== 'publicado').length;

  const actionsInRange = actions.filter((a) => isInRange(a.date, range));
  const actionsCompleted = actionsInRange.filter((a) => a.status === 'realizada').length;
  const actionsPlanned = actionsInRange.filter((a) => a.status === 'planejada').length;
  const actionsPending = actionsInRange.filter((a) => a.status === 'pendente').length;

  const hasAnyProjectData =
    readingCompletedDays > 0 || studiesPublished > 0 || actionsCompleted > 0 || validRoundsInRange.length > 0;

  // Real average presence & guests (strictly excluding guests from member counts!)
  const activeDetailed = detailedCurrent.filter((d) => d.active);
  const evaluatedCouples = activeDetailed.filter((d) => d.meetingsEvaluated > 0);
  const averagePresencePct =
    evaluatedCouples.length > 0
      ? Math.round(
          evaluatedCouples.reduce((acc, item) => acc + item.attendancePct, 0) /
            evaluatedCouples.length
        )
      : null;

  const prevActiveEvaluated = detailedPrev.filter((d) => d.active && d.meetingsEvaluated > 0);
  const prevAveragePresencePct =
    prevActiveEvaluated.length > 0
      ? Math.round(
          prevActiveEvaluated.reduce((acc, item) => acc + item.attendancePct, 0) /
            prevActiveEvaluated.length
        )
      : null;

  // Guests received in held meetings
  let guestsReceivedCount = 0;
  let totalPresenceCouplesSum = 0;
  let totalPartialPresences = 0;
  const activeIds = new Set(activeCouplesList.map((c) => c.id));
  for (const evt of heldMeetingsInRange) {
    const rec = attendance[evt.id];
    if (!rec) continue;
    guestsReceivedCount += countConfirmedGuests(rec);
    const presentActive = rec.presentCoupleIds.filter((id) => activeIds.has(id)).length;
    totalPresenceCouplesSum += presentActive;
    for (const id of activeIds) {
      if (rec.coupleStatuses?.[id] === 'partial') totalPartialPresences += 1;
    }
  }

  const avgCouplesPerMeeting =
    heldMeetingsInRange.length > 0
      ? Math.round((totalPresenceCouplesSum / heldMeetingsInRange.length) * 10) / 10
      : null;

  // Participation rate (meetings + Roleta participation ratio of active couples)
  let participationRatePct: number | null = averagePresencePct;
  if (participationRatePct === null && validRoundsInRange.length > 0 && activeCouplesList.length > 0) {
    const reached = new Set<string>();
    for (const r of validRoundsInRange) {
      for (const c of activeCouplesList) {
        if (isCoupleParticipantInRound(c.id, r)) reached.add(c.id);
      }
    }
    participationRatePct = Math.round((reached.size / activeCouplesList.length) * 100);
  }

  // Biblical projects participation percentage (computed ONLY from real recorded indicators)
  let biblicalProjectsParticipationPct: number | null = null;
  const projectComponents: number[] = [];
  if (readingCompletedDays > 0) projectComponents.push(readingPct);
  if (studiesInRange.length > 0) {
    projectComponents.push(Math.round((studiesPublished / studiesInRange.length) * 100));
  }
  if (actionsInRange.length > 0) {
    projectComponents.push(Math.round((actionsCompleted / actionsInRange.length) * 100));
  }
  if (projectComponents.length > 0) {
    biblicalProjectsParticipationPct = Math.round(
      projectComponents.reduce((a, b) => a + b, 0) / projectComponents.length
    );
  }

  // Group evolution vs previous period
  let groupEvolutionDeltaPct: number | null = null;
  let groupEvolutionTrend: 'crescimento' | 'estabilidade' | 'reducao' | 'sem_base' = 'sem_base';
  if (averagePresencePct !== null && prevAveragePresencePct !== null) {
    groupEvolutionDeltaPct = averagePresencePct - prevAveragePresencePct;
    if (groupEvolutionDeltaPct >= 3) groupEvolutionTrend = 'crescimento';
    else if (groupEvolutionDeltaPct <= -3) groupEvolutionTrend = 'reducao';
    else groupEvolutionTrend = 'estabilidade';
  }

  // Build Hero Comparative Series: ALL registered couples (filtered if selected)
  const maxRoletaPoints = Math.max(
    1,
    ...filteredCouples.map((c) => coupleRoletaMap.get(c.id)?.points ?? 0)
  );
  const coupleActionsCountMap = new Map<string, number>();
  for (const act of actionsInRange) {
    if (act.targetCoupleId && act.status === 'realizada') {
      coupleActionsCountMap.set(
        act.targetCoupleId,
        (coupleActionsCountMap.get(act.targetCoupleId) ?? 0) + 1
      );
    }
  }

  const coupleEvolutionSeries: CoupleEvolutionRow[] = filteredCouples.map((couple) => {
    const det = detailedCurrentMap.get(couple.id);
    const prevDet = detailedPrevMap.get(couple.id);
    const rol = coupleRoletaMap.get(couple.id) ?? { rounds: 0, questions: 0, hits: 0, points: 0 };

    const meetingsEvaluated = det?.meetingsEvaluated ?? 0;
    const presencaCount =
      (det?.couplePresentCount ?? 0) +
      (det?.spouse1OnlyCount ?? 0) +
      (det?.spouse2OnlyCount ?? 0);
    const frequenciaPct = meetingsEvaluated > 0 ? (det?.attendancePct ?? 0) : null;
    const prevFreq =
      prevDet && prevDet.meetingsEvaluated > 0 ? prevDet.attendancePct : null;

    const roletaAccuracy =
      rol.questions > 0 ? Math.round((rol.hits / rol.questions) * 100) : null;

    const coupleTargetActions = coupleActionsCountMap.get(couple.id) ?? 0;
    const projetosCount = rol.rounds + coupleTargetActions;
    const projetosDenom = Math.max(1, validRoundsInRange.length + (coupleTargetActions > 0 ? 1 : 0));
    const projetosPct =
      validRoundsInRange.length > 0 || coupleTargetActions > 0
        ? Math.min(100, Math.round((projetosCount / projetosDenom) * 100))
        : null;

    let evolucaoDeltaPct: number | null = null;
    let evolucaoTrend: 'crescimento' | 'estabilidade' | 'atencao' | 'sem_base' = 'sem_base';
    if (frequenciaPct !== null && prevFreq !== null) {
      evolucaoDeltaPct = frequenciaPct - prevFreq;
      if (evolucaoDeltaPct >= 5) evolucaoTrend = 'crescimento';
      else if (evolucaoDeltaPct <= -5) evolucaoTrend = 'atencao';
      else evolucaoTrend = 'estabilidade';
    } else if (det?.needsAttention) {
      evolucaoTrend = 'atencao';
    } else if (frequenciaPct !== null && frequenciaPct >= 75) {
      evolucaoTrend = 'estabilidade';
    }

    const status = getCoupleEffectiveStatus(couple);

    return {
      coupleId: couple.id,
      shortName: getCoupleFirstNames(couple) || couple.names,
      fullName: couple.names,
      registrationCode: couple.registrationCode || '',
      active: couple.active && status !== 'afastado',
      statusLabel: COUPLE_STATUS_LABELS[status],
      meetingsEvaluated,
      presencaCount,
      frequenciaPct,
      roletaRounds: rol.rounds,
      roletaQuestions: rol.questions,
      roletaHits: rol.hits,
      roletaPoints: rol.points,
      roletaAccuracyPct: roletaAccuracy,
      projetosCount,
      projetosPct,
      evolucaoDeltaPct,
      evolucaoTrend,
      guestsBrought: det?.guestsBroughtCount ?? 0,
      needsAttention: Boolean(det?.needsAttention),
      attentionReason: det?.attentionReason,
      chartFrequencia: frequenciaPct ?? 0,
      chartRoletaScore: rol.points > 0 ? Math.round((rol.points / maxRoletaPoints) * 100) : 0,
      chartProjetos: projetosPct ?? 0,
      chartPresencaPct:
        heldMeetingsInRange.length > 0
          ? Math.round((presencaCount / heldMeetingsInRange.length) * 100)
          : 0,
    };
  });

  // Build Individual Member Series (Por Integrante)
  const memberEvolutionSeries: MemberEvolutionRow[] = [];
  for (const row of coupleEvolutionSeries) {
    const det = detailedCurrentMap.get(row.coupleId);
    const prevDet = detailedPrevMap.get(row.coupleId);
    if (!det) continue;

    if (parsedCoupleFilter.mode !== 'spouse2') {
      const s1Freq = det.meetingsEvaluated > 0 ? det.spouse1Pct : null;
      const prevS1 = prevDet && prevDet.meetingsEvaluated > 0 ? prevDet.spouse1Pct : null;
      const delta = s1Freq !== null && prevS1 !== null ? s1Freq - prevS1 : null;
      memberEvolutionSeries.push({
        memberKey: `spouse1:${row.coupleId}`,
        coupleId: row.coupleId,
        coupleShortName: row.shortName,
        memberName: det.spouse1Name,
        roleLabel: det.isLinkedCouple ? 'Cônjuge 1' : 'Integrante',
        active: row.active,
        meetingsEvaluated: det.meetingsEvaluated,
        presencaCount: det.spouse1PresentCount,
        frequenciaPct: s1Freq,
        roletaPoints: row.roletaPoints,
        roletaQuestions: row.roletaQuestions,
        projetosCount: row.projetosCount,
        evolucaoDeltaPct: delta,
        evolucaoTrend:
          delta === null
            ? row.evolucaoTrend
            : delta >= 5
              ? 'crescimento'
              : delta <= -5
                ? 'atencao'
                : 'estabilidade',
        chartFrequencia: s1Freq ?? 0,
        chartRoletaScore: row.chartRoletaScore,
        chartProjetos: row.chartProjetos,
      });
    }

    if (det.isLinkedCouple && det.spouse2Name && parsedCoupleFilter.mode !== 'spouse1') {
      const s2Freq = det.meetingsEvaluated > 0 ? det.spouse2Pct : null;
      const prevS2 = prevDet && prevDet.meetingsEvaluated > 0 ? prevDet.spouse2Pct : null;
      const delta = s2Freq !== null && prevS2 !== null ? s2Freq - prevS2 : null;
      memberEvolutionSeries.push({
        memberKey: `spouse2:${row.coupleId}`,
        coupleId: row.coupleId,
        coupleShortName: row.shortName,
        memberName: det.spouse2Name,
        roleLabel: 'Cônjuge 2',
        active: row.active,
        meetingsEvaluated: det.meetingsEvaluated,
        presencaCount: det.spouse2PresentCount,
        frequenciaPct: s2Freq,
        roletaPoints: row.roletaPoints,
        roletaQuestions: row.roletaQuestions,
        projetosCount: row.projetosCount,
        evolucaoDeltaPct: delta,
        evolucaoTrend:
          delta === null
            ? row.evolucaoTrend
            : delta >= 5
              ? 'crescimento'
              : delta <= -5
                ? 'atencao'
                : 'estabilidade',
        chartFrequencia: s2Freq ?? 0,
        chartRoletaScore: row.chartRoletaScore,
        chartProjetos: row.chartProjetos,
      });
    }
  }

  // Period evolution timeline (monthly buckets for selected year or spanned months)
  const timelineMonths = MONTHS_2027.filter((m) => {
    if (filter.periodType === 'month') return m.month === (filter.month ?? 1);
    if (filter.periodType === 'quarter') {
      const q = filter.quarter ?? 1;
      const startM = (q - 1) * 3 + 1;
      return m.month >= startM && m.month <= startM + 2;
    }
    if (filter.periodType === 'semester') {
      const s = filter.semester ?? 1;
      return s === 1 ? m.month <= 6 : m.month >= 7;
    }
    return true;
  });

  const periodTimeline: OverviewPeriodPoint[] = timelineMonths.map((m) => {
    const mEvents = meetingEventsInRange.filter((e) => {
      const p = parseIsoDate(e.date);
      if (!p) return false;
      if (filter.periodType !== 'all' && p.year !== filter.year) return false;
      return p.month === m.month;
    });
    const mHeld = mEvents.filter((e) => isMeetingHeld(e, attendance));
    let mPresent = 0;
    let mGuests = 0;
    for (const evt of mHeld) {
      const rec = attendance[evt.id];
      if (!rec) continue;
      mPresent += rec.presentCoupleIds.filter((id) => activeIds.has(id)).length;
      mGuests += countConfirmedGuests(rec);
    }
    const freqPct =
      mHeld.length > 0 && activeCouplesList.length > 0
        ? Math.round((mPresent / (mHeld.length * activeCouplesList.length)) * 100)
        : 0;

    const mRounds = validRoundsInRange.filter((r) => {
      const p = parseIsoDate(getRoundDateIso(r));
      if (!p) return false;
      if (filter.periodType !== 'all' && p.year !== filter.year) return false;
      return p.month === m.month;
    });
    let mQuestions = 0;
    let mPoints = 0;
    for (const r of mRounds) {
      const scoringOn = r.scoringEnabled !== false;
      for (const t of r.turns) {
        if (t.annulled || t.outcome === 'annulled') continue;
        mQuestions += 1;
        if (scoringOn) mPoints += t.pointsAwarded;
      }
    }

    return {
      key: `${filter.year}-${pad2(m.month)}`,
      label: m.shortName,
      reunioesRealizadas: mHeld.length,
      reunioesPlanejadas: mEvents.length,
      frequenciaPct: freqPct,
      roletaRodadas: mRounds.length,
      roletaPerguntas: mQuestions,
      roletaPontos: mPoints,
      convidados: mGuests,
    };
  });

  // Activity lifecycle counters
  const officialIds = new Set(events.map((e) => e.id));
  const draftInRange = draftEvents.filter(
    (e) => isInRange(e.date, range) && eventMatchesActivityFilter(e, filter.activityType)
  );
  const rascunhosNaoPublicados = draftInRange.filter((e) => !officialIds.has(e.id)).length;
  const pendentesCount = eventsInRangeAll.filter(
    (e) =>
      e.status !== 'cancelada' &&
      !isMeetingHeld(e, attendance) &&
      (e.status === 'adiada' || e.date < todayIso)
  ).length;

  // Compact upcoming timeline: próximas reuniões, próximos aniversariantes, programações especiais
  const upcomingTimeline: UpcomingActivityItem[] = [];
  const futureEvents = events
    .filter(
      (e) =>
        e.status !== 'cancelada' &&
        !isMeetingHeld(e, attendance) &&
        e.date >= todayIso
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const evt of futureEvents.slice(0, 5)) {
    upcomingTimeline.push({
      id: `up-evt-${evt.id}`,
      date: evt.date,
      label: evt.label || (evt.category === 'study' ? 'Reunião' : 'Programação'),
      title: evt.title,
      subtitle: [evt.time, evt.host || evt.location || 'Local a definir'].filter(Boolean).join(' · '),
      kind: evt.category === 'study' ? 'reuniao' : evt.category === 'birthday' ? 'aniversario' : 'especial',
      eventId: evt.id,
    });
  }

  // Upcoming birthdays in current or next month
  const parsedToday = parseIsoDate(todayIso);
  const curMonth = parsedToday?.month ?? 1;
  const curDay = parsedToday?.day ?? 1;
  const upcomingBirthdays = [...birthdays]
    .filter((b) => b.month > curMonth || (b.month === curMonth && b.day >= curDay))
    .sort((a, b) => a.month - b.month || a.day - b.day)
    .slice(0, 4);

  for (const b of upcomingBirthdays) {
    upcomingTimeline.push({
      id: `up-bday-${b.id}`,
      date: toIsoDate(filter.year, b.month, b.day),
      label: b.kind === 'anniversary' ? 'Aniversário de Casamento' : 'Aniversariante',
      title: b.name,
      subtitle: `${pad2(b.day)}/${pad2(b.month)}`,
      kind: 'aniversario',
    });
  }

  upcomingTimeline.sort((a, b) => a.date.localeCompare(b.date));

  const recentRounds = [...validRoundsInRange]
    .sort((a, b) => getRoundDateIso(b).localeCompare(getRoundDateIso(a)))
    .slice(0, 8)
    .map((r) => {
      const validTurns = r.turns.filter((t) => !t.annulled && t.outcome !== 'annulled');
      return {
        id: r.id,
        dateIso: getRoundDateIso(r),
        title: r.title,
        questionsCount: validTurns.length,
        participantsCount: r.participants.length,
        totalPoints:
          r.scoringEnabled !== false
            ? validTurns.reduce((acc, t) => acc + t.pointsAwarded, 0)
            : 0,
      };
    });

  return {
    range,
    previousRange,
    filter,
    kpis: {
      totalCouplesRegistered: filteredCouples.length,
      activeCouplesRegistered: activeCouplesList.length,
      totalMembersRegistered: peopleTotals.spousesCount,
      totalFamilyMembers: peopleTotals.familyMembersCount,
      meetingsHeldCount: heldMeetingsInRange.length,
      plannedActivitiesCount: draftInRange.filter((e) => e.status !== 'cancelada').length,
      averagePresencePct,
      participationRatePct,
      roletaAccumulatedPoints:
        validRoundsInRange.length > 0 && hasRoletaScoring ? totalRoletaPoints : null,
      biblicalProjectsParticipationPct,
      guestsReceivedCount,
      groupEvolutionDeltaPct,
      groupEvolutionTrend,
    },
    coupleEvolutionSeries,
    memberEvolutionSeries,
    periodTimeline,
    attendanceSummary: {
      meetingsHeld: heldMeetingsInRange.length,
      meetingsCanceled: canceledEventsInRange.length,
      avgCouplesPerMeeting,
      regularCouplesCount: activeDetailed.filter((d) => d.engagementStatus === 'regular').length,
      attentionCouplesCount: activeDetailed.filter((d) => d.needsAttention).length,
      driftingCouples: activeDetailed.filter((d) => d.needsAttention),
      totalGuestsConfirmed: guestsReceivedCount,
      totalPartialPresences,
    },
    roletaSummary: {
      roundsCount: validRoundsInRange.length,
      questionsAnswered: totalRoletaQuestions,
      hitsCount: totalRoletaHits,
      accuracyPct: roletaAccuracyPct,
      totalPoints: totalRoletaPoints,
      hasScoringData: hasRoletaScoring && validRoundsInRange.length > 0,
      topCategories,
      recentCorrections,
      recentRounds,
    },
    biblicalProjectsSummary: {
      readingCompletedDays,
      readingTotalDays: 365,
      readingPct,
      readingNotesCount,
      studiesPublished,
      studiesDraft,
      studiesTotal: studiesInRange.length,
      actionsCompleted,
      actionsPlanned,
      actionsPending,
      hasAnyProjectData,
    },
    activityLifecycle: {
      planejadas: draftInRange.filter((e) => e.status !== 'cancelada').length,
      publicadas: eventsInRangeAll.filter((e) => e.status !== 'cancelada').length,
      realizadas: heldMeetingsInRange.length,
      pendentes: pendentesCount,
      canceladas: canceledEventsInRange.length,
      rascunhosNaoPublicados,
    },
    upcomingTimeline: upcomingTimeline.slice(0, 8),
    filteredCouples,
    filteredEvents: eventsInRangeAll,
  };
}

export function buildCoupleDetailProfile(params: {
  couple: GroupCouple;
  intelligence: GuideUnifiedIntelligence;
  events: CalendarEvent[];
  attendance: AttendanceMap;
  roletaHistory: RoletaActiveRound[];
  roletaCategories: RoletaCategory[];
  actions: GroupAction[];
  readingProgress: ReadingProgressState;
}): CoupleDetailProfile {
  const {
    couple,
    intelligence,
    events,
    attendance,
    roletaHistory,
    roletaCategories,
    actions,
    readingProgress,
  } = params;

  const range = intelligence.range;
  const detailed = computeDetailedCoupleParticipation({
    couples: [couple],
    events,
    attendance,
    startDate: range.startDate ?? undefined,
    endDate: range.endDate ?? undefined,
  })[0] ?? null;

  const evolution =
    intelligence.coupleEvolutionSeries.find((c) => c.coupleId === couple.id) ?? null;

  const catMap = new Map(roletaCategories.map((c) => [c.id, c]));
  const catCounts = new Map<string, number>();
  const roletaRecentTurns: CoupleDetailProfile['roletaRecentTurns'] = [];
  let roletaRoundsParticipated = 0;
  let roletaQuestionsAnswered = 0;
  let roletaHits = 0;
  let roletaPoints = 0;

  const validRounds = roletaHistory
    .filter((r) => r.status !== 'annulled' && isInRange(getRoundDateIso(r), range))
    .sort((a, b) => getRoundDateIso(b).localeCompare(getRoundDateIso(a)));

  for (const r of validRounds) {
    if (isCoupleParticipantInRound(couple.id, r)) {
      roletaRoundsParticipated += 1;
    }
    const scoringOn = r.scoringEnabled !== false;
    for (const t of r.turns) {
      if (t.annulled || t.outcome === 'annulled') continue;
      if (!isTurnByCoupleId(couple.id, r, t.answeringParticipantId)) continue;
      roletaQuestionsAnswered += 1;
      if (t.outcome === 'correct' || t.outcome === 'passed_correct') roletaHits += 1;
      if (scoringOn) roletaPoints += t.pointsAwarded;
      const catName = catMap.get(t.categoryId)?.name ?? t.categoryId;
      catCounts.set(catName, (catCounts.get(catName) ?? 0) + 1);
      roletaRecentTurns.push({
        dateIso: getRoundDateIso(r),
        roundTitle: r.title,
        categoryName: catName,
        prompt: t.questionPrompt,
        bibleRefLabel: t.bibleRefLabel,
        outcome: t.outcome,
        points: scoringOn ? t.pointsAwarded : 0,
      });
    }
  }

  const groupActionsTargeted = actions.filter((a) => a.targetCoupleId === couple.id);
  const status = getCoupleEffectiveStatus(couple);

  return {
    couple,
    shortName: getCoupleFirstNames(couple) || couple.names,
    statusLabel: COUPLE_STATUS_LABELS[status],
    spouse1Name: detailed?.spouse1Name || couple.spouse1?.name || couple.names,
    spouse2Name: detailed?.spouse2Name || couple.spouse2?.name || '',
    familyMembers: (couple.familyMembers ?? []).map((fm) => ({
      id: fm.id,
      name: fm.name,
      relationship: fm.relationship,
      birthDate: fm.birthDate,
    })),
    participation: detailed,
    evolution,
    meetingHistory: detailed?.meetingHistory ?? [],
    roletaRoundsParticipated,
    roletaQuestionsAnswered,
    roletaHits,
    roletaAccuracyPct:
      roletaQuestionsAnswered > 0 ? Math.round((roletaHits / roletaQuestionsAnswered) * 100) : null,
    roletaPoints,
    roletaRecentTurns: roletaRecentTurns.slice(0, 15),
    biblicalProjects: {
      groupReadingCompletedDays: readingProgress.completedDays.length,
      groupReadingPct: Math.round((readingProgress.completedDays.length / 365) * 100),
      groupActionsTargeted,
      roletaBiblicalCategories: Array.from(catCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
    },
    pastoralNotes:
      [
        couple.notes,
        couple.careProfile?.participationNotes,
        couple.careProfile?.needsAttentionNotes,
      ]
        .filter((s) => Boolean(s && s.trim()))
        .join(' · ') || '',
    careRecordsCount: couple.careProfile?.records?.length ?? 0,
  };
}

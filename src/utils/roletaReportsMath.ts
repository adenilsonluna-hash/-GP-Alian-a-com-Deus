import {
  AttendanceMap,
  CalendarEvent,
  GroupAction,
  GroupCouple,
} from '../types/calendar';
import {
  RoletaActiveRound,
  RoletaCategory,
  RoletaScoreAuditEntry,
  RoletaTurnOutcome,
} from '../types/roleta';
import { getCoupleFirstNames } from './nameFormat';

export type RoletaReportPeriodType = 'month' | 'quarter' | 'year';

export interface RoletaPeriodFilter {
  periodType: RoletaReportPeriodType;
  year: number;
  /** 1..12 when periodType === 'month' */
  month?: number;
  /** 1..4 when periodType === 'quarter' */
  quarter?: number;
}

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function getRoundDateIso(round: RoletaActiveRound): string {
  const raw = round.eventDate || round.finishedAt || round.createdAt || '';
  return raw.slice(0, 10);
}

export function formatRoundDuration(durationSeconds?: number): string {
  if (!durationSeconds || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return '—';
  }
  const totalSec = Math.round(durationSeconds);
  if (totalSec < 60) {
    return `${totalSec}s`;
  }
  const min = Math.floor(totalSec / 60);
  const rem = totalSec % 60;
  return rem === 0 ? `${min} min` : `${min} min ${rem}s`;
}

/**
 * Strictly determines the calendar year of a Roleta round so records from
 * different years are never mixed.
 */
export function getRoundCalendarYear(round: RoletaActiveRound): number {
  if (typeof round.year === 'number' && Number.isFinite(round.year) && round.year >= 2000) {
    return round.year;
  }
  const iso = getRoundDateIso(round);
  const parsed = Number(iso.slice(0, 4));
  if (Number.isFinite(parsed) && parsed >= 2000) return parsed;
  return new Date().getFullYear();
}

export function getIsoMonth(iso: string): number {
  const m = Number((iso || '').slice(5, 7));
  return Number.isFinite(m) && m >= 1 && m <= 12 ? m : 1;
}

export function getIsoYear(iso: string): number {
  const y = Number((iso || '').slice(0, 4));
  return Number.isFinite(y) && y >= 2000 ? y : new Date().getFullYear();
}

export function getQuarterForMonth(month: number): 1 | 2 | 3 | 4 {
  if (month <= 3) return 1;
  if (month <= 6) return 2;
  if (month <= 9) return 3;
  return 4;
}

export function isDateInPeriod(iso: string, period: RoletaPeriodFilter): boolean {
  if (!iso || iso.length < 7) return false;
  const y = getIsoYear(iso);
  if (y !== period.year) return false;
  if (period.periodType === 'year') return true;
  const m = getIsoMonth(iso);
  if (period.periodType === 'month') {
    return m === (period.month ?? 1);
  }
  const q = getQuarterForMonth(m);
  return q === (period.quarter ?? 1);
}

export function getPeriodLabel(period: RoletaPeriodFilter): string {
  if (period.periodType === 'year') return `Ano de ${period.year}`;
  if (period.periodType === 'month') {
    const m = Math.min(12, Math.max(1, period.month ?? 1));
    return `${MONTH_NAMES_PT[m - 1]} de ${period.year}`;
  }
  const q = Math.min(4, Math.max(1, period.quarter ?? 1));
  return `${q}º Trimestre de ${period.year}`;
}

export function getPreviousPeriod(period: RoletaPeriodFilter): RoletaPeriodFilter {
  if (period.periodType === 'year') {
    return { periodType: 'year', year: period.year - 1 };
  }
  if (period.periodType === 'month') {
    const m = period.month ?? 1;
    if (m <= 1) {
      return { periodType: 'month', year: period.year - 1, month: 12 };
    }
    return { periodType: 'month', year: period.year, month: m - 1 };
  }
  const q = period.quarter ?? 1;
  if (q <= 1) {
    return { periodType: 'quarter', year: period.year - 1, quarter: 4 };
  }
  return { periodType: 'quarter', year: period.year, quarter: q - 1 };
}

export function getAvailableRoletaYears(
  rounds: RoletaActiveRound[],
  fallbackYear: number
): number[] {
  const set = new Set<number>([fallbackYear]);
  for (const r of rounds) {
    set.add(getRoundCalendarYear(r));
  }
  return Array.from(set).sort((a, b) => b - a);
}

export function filterRoundsByPeriod(
  rounds: RoletaActiveRound[],
  period: RoletaPeriodFilter,
  includeAnnulled = false
): RoletaActiveRound[] {
  return rounds.filter((r) => {
    if (!includeAnnulled && r.status === 'annulled') return false;
    const roundYear = getRoundCalendarYear(r);
    if (roundYear !== period.year) return false;
    if (period.periodType === 'year') return true;
    const iso = getRoundDateIso(r);
    const m = getIsoMonth(iso);
    if (period.periodType === 'month') {
      return m === (period.month ?? 1);
    }
    return getQuarterForMonth(m) === (period.quarter ?? 1);
  });
}

/**
 * Checks whether a calendar event represents a meeting that actually took place.
 * Strictly ignores records that only carry `roletaLedger` without presence/completion.
 */
export function isMeetingHeld(
  event: CalendarEvent,
  attendance: AttendanceMap
): boolean {
  if (event.status === 'cancelada') return false;
  if (event.category === 'birthday') return false;
  const record = attendance[event.id];
  if (record?.completed) return true;
  if (record && (record.presentCoupleIds?.length ?? 0) > 0) return true;
  if (event.status === 'realizada') return true;
  return false;
}

/**
 * Checks whether a couple had recorded meeting presence (present or partial).
 * Strictly separated from Roleta participation!
 */
export function wasCouplePresentAtMeeting(
  coupleId: string,
  eventId: string,
  attendance: AttendanceMap
): boolean {
  const record = attendance[eventId];
  if (!record) return false;
  const explicit = record.coupleStatuses?.[coupleId];
  if (explicit === 'present' || explicit === 'partial') return true;
  if (explicit === 'absent') return false;
  return Array.isArray(record.presentCoupleIds) && record.presentCoupleIds.includes(coupleId);
}

function isCoupleInRound(coupleId: string, round: RoletaActiveRound): boolean {
  const listed = round.participants.some(
    (p) => p.coupleId === coupleId || p.id === coupleId
  );
  if (listed) return true;
  return round.turns.some(
    (t) => !t.annulled && (t.answeringParticipantId === coupleId || t.assignedParticipantId === coupleId)
  );
}

function isTurnByCouple(coupleId: string, round: RoletaActiveRound, participantId: string): boolean {
  if (participantId === coupleId) return true;
  const p = round.participants.find((item) => item.id === participantId);
  return p?.coupleId === coupleId;
}

export interface CoupleCategoryStudyStat {
  categoryId: string;
  categoryName: string;
  color: string;
  count: number;
  hits: number;
}

export interface CoupleParticipationHistoryItem {
  roundId: string;
  roundTitle: string;
  dateIso: string;
  turnId: string;
  turnNumber: number;
  categoryId: string;
  categoryName: string;
  prompt: string;
  bibleRefLabel: string;
  outcome: RoletaTurnOutcome;
  pointsAwarded: number;
  scoringEnabled: boolean;
  annulled: boolean;
  selectedAnswerText?: string;
  correctAnswerText?: string;
  specialResourceUsed?: string;
  teamId?: 'homens' | 'mulheres';
  representativeName?: string;
}

export interface CoupleRoletaReport {
  coupleId: string;
  coupleName: string;
  coupleShortName: string;
  period: RoletaPeriodFilter;
  periodLabel: string;
  meetingsHeldInPeriod: number;
  meetingsAttendedInPeriod: number;
  meetingPresenceRatePct: number;
  roletaActivitiesInPeriod: number;
  roundsParticipated: number;
  questionsAnswered: number;
  hitsCount: number;
  needsComplementCount: number;
  wrongOrSkippedCount: number;
  accuracyPct: number;
  categoriesStudied: CoupleCategoryStudyStat[];
  accumulatedPoints: number;
  hasScoringData: boolean;
  participationHistory: CoupleParticipationHistoryItem[];
  correctionsLog: RoletaScoreAuditEntry[];
  previousPeriodComparison: {
    previousPeriodLabel: string;
    previousRoundsParticipated: number;
    roundsDelta: number;
    previousQuestionsAnswered: number;
    questionsDelta: number;
    previousAccuracyPct: number;
    accuracyDelta: number;
  };
}

function computeCouplePeriodTotals(
  coupleId: string,
  rounds: RoletaActiveRound[]
): {
  roundsParticipated: number;
  questionsAnswered: number;
  hitsCount: number;
  needsComplementCount: number;
  wrongOrSkippedCount: number;
  accuracyPct: number;
} {
  let roundsParticipated = 0;
  let questionsAnswered = 0;
  let hitsCount = 0;
  let needsComplementCount = 0;
  let wrongOrSkippedCount = 0;

  for (const r of rounds) {
    if (r.status === 'annulled') continue;
    if (isCoupleInRound(coupleId, r)) {
      roundsParticipated += 1;
    }
    for (const t of r.turns) {
      if (t.annulled || t.outcome === 'annulled') continue;
      if (!isTurnByCouple(coupleId, r, t.answeringParticipantId)) continue;
      questionsAnswered += 1;
      if (t.outcome === 'correct' || t.outcome === 'passed_correct') {
        hitsCount += 1;
      } else if (t.outcome === 'needs_complement') {
        needsComplementCount += 1;
      } else {
        wrongOrSkippedCount += 1;
      }
    }
  }

  const accuracyPct =
    questionsAnswered > 0 ? Math.round((hitsCount / questionsAnswered) * 100) : 0;

  return {
    roundsParticipated,
    questionsAnswered,
    hitsCount,
    needsComplementCount,
    wrongOrSkippedCount,
    accuracyPct,
  };
}

export function buildCoupleRoletaReport(params: {
  couple: GroupCouple;
  rounds: RoletaActiveRound[];
  categories: RoletaCategory[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  auditLog: RoletaScoreAuditEntry[];
  period: RoletaPeriodFilter;
}): CoupleRoletaReport {
  const { couple, rounds, categories, events, attendance, auditLog, period } = params;
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const periodRounds = filterRoundsByPeriod(rounds, period, false);
  const previousPeriod = getPreviousPeriod(period);
  const previousRounds = filterRoundsByPeriod(rounds, previousPeriod, false);

  // Meeting attendance in period (strictly separated from Roleta!)
  const heldEventsInPeriod = events.filter(
    (e) => isDateInPeriod(e.date, period) && isMeetingHeld(e, attendance)
  );
  const meetingsHeldInPeriod = heldEventsInPeriod.length;
  const meetingsAttendedInPeriod = heldEventsInPeriod.filter((e) =>
    wasCouplePresentAtMeeting(couple.id, e.id, attendance)
  ).length;
  const meetingPresenceRatePct =
    meetingsHeldInPeriod > 0
      ? Math.round((meetingsAttendedInPeriod / meetingsHeldInPeriod) * 100)
      : 0;

  const totals = computeCouplePeriodTotals(couple.id, periodRounds);
  const prevTotals = computeCouplePeriodTotals(couple.id, previousRounds);

  let accumulatedPoints = 0;
  let hasScoringData = false;
  const catAccumulator = new Map<string, CoupleCategoryStudyStat>();
  const participationHistory: CoupleParticipationHistoryItem[] = [];

  const sortedRounds = [...periodRounds].sort((a, b) =>
    getRoundDateIso(b).localeCompare(getRoundDateIso(a))
  );

  for (const r of sortedRounds) {
    const scoringActive = r.scoringEnabled !== false;
    const coupleParticipated = isCoupleInRound(couple.id, r);
    if (coupleParticipated && scoringActive) {
      hasScoringData = true;
    }

    for (const t of r.turns) {
      if (!isTurnByCouple(couple.id, r, t.answeringParticipantId)) continue;
      const cat = catMap.get(t.categoryId);
      const catName = cat?.name ?? t.categoryId;
      const catColor = cat?.color ?? '#d9b24c';
      const isAnnulled = Boolean(t.annulled || t.outcome === 'annulled');

      participationHistory.push({
        roundId: r.id,
        roundTitle: r.title,
        dateIso: getRoundDateIso(r),
        turnId: t.turnId,
        turnNumber: t.turnNumber,
        categoryId: t.categoryId,
        categoryName: catName,
        prompt: t.questionPrompt,
        bibleRefLabel: t.bibleRefLabel,
        outcome: t.outcome,
        pointsAwarded: scoringActive && !isAnnulled ? t.pointsAwarded : 0,
        scoringEnabled: scoringActive,
        annulled: isAnnulled,
        selectedAnswerText: t.selectedAnswerText,
        correctAnswerText: t.correctAnswerText ?? t.questionAnswer,
        specialResourceUsed: t.specialResourceUsed,
        teamId: t.teamId,
        representativeName: t.representativeName,
      });

      if (isAnnulled) continue;

      if (scoringActive) {
        accumulatedPoints += t.pointsAwarded;
      }

      const prevCat = catAccumulator.get(t.categoryId) ?? {
        categoryId: t.categoryId,
        categoryName: catName,
        color: catColor,
        count: 0,
        hits: 0,
      };
      prevCat.count += 1;
      if (t.outcome === 'correct' || t.outcome === 'passed_correct') {
        prevCat.hits += 1;
      }
      catAccumulator.set(t.categoryId, prevCat);
    }
  }

  const periodRoundIds = new Set(
    filterRoundsByPeriod(rounds, period, true).map((r) => r.id)
  );
  const correctionsLog = auditLog.filter(
    (entry) =>
      periodRoundIds.has(entry.roundId) &&
      (entry.coupleId === couple.id || entry.coupleId === 'round')
  );

  const categoriesStudied = Array.from(catAccumulator.values()).sort(
    (a, b) => b.count - a.count
  );

  return {
    coupleId: couple.id,
    coupleName: couple.names,
    coupleShortName: getCoupleFirstNames(couple),
    period,
    periodLabel: getPeriodLabel(period),
    meetingsHeldInPeriod,
    meetingsAttendedInPeriod,
    meetingPresenceRatePct,
    roletaActivitiesInPeriod: periodRounds.length,
    roundsParticipated: totals.roundsParticipated,
    questionsAnswered: totals.questionsAnswered,
    hitsCount: totals.hitsCount,
    needsComplementCount: totals.needsComplementCount,
    wrongOrSkippedCount: totals.wrongOrSkippedCount,
    accuracyPct: totals.accuracyPct,
    categoriesStudied,
    accumulatedPoints,
    hasScoringData,
    participationHistory,
    correctionsLog,
    previousPeriodComparison: {
      previousPeriodLabel: getPeriodLabel(previousPeriod),
      previousRoundsParticipated: prevTotals.roundsParticipated,
      roundsDelta: totals.roundsParticipated - prevTotals.roundsParticipated,
      previousQuestionsAnswered: prevTotals.questionsAnswered,
      questionsDelta: totals.questionsAnswered - prevTotals.questionsAnswered,
      previousAccuracyPct: prevTotals.accuracyPct,
      accuracyDelta: totals.accuracyPct - prevTotals.accuracyPct,
    },
  };
}

export interface AnnualRoletaReport {
  year: number;
  generatedAt: string;
  /** Section 1: Resumo geral das atividades do ano */
  summary: {
    year: number;
    totalRounds: number;
    validRounds: number;
    annulledRounds: number;
    totalValidQuestions: number;
    activeCouplesReached: number;
    totalActiveCouples: number;
    overallHits: number;
    overallNeedsComplement: number;
    overallWrongOrSkipped: number;
    overallAccuracyPct: number;
  };
  /** Section 2: Total de reuniões realizadas com a Roleta da Verdade */
  meetingsWithRoleta: {
    totalMeetingsWithRoleta: number;
    meetings: Array<{
      roundId: string;
      dateIso: string;
      title: string;
      eventTitle?: string;
      questionsCount: number;
      participantsCount: number;
    }>;
  };
  /** Section 3: Total de rodadas e perguntas aplicadas */
  roundsAndQuestions: {
    validRounds: number;
    annulledRounds: number;
    totalValidQuestions: number;
    annulledQuestions: number;
    hitsCount: number;
    needsComplementCount: number;
    wrongOrSkippedCount: number;
    accuracyPct: number;
  };
  /** Section 4: Participação geral do grupo e por casal (educativo, sem ranking competitivo forçado) */
  participationByCouple: Array<{
    coupleId: string;
    coupleName: string;
    coupleShortName: string;
    roundsParticipated: number;
    questionsAnswered: number;
    hitsCount: number;
    needsComplementCount: number;
    accuracyPct: number;
    accumulatedPoints: number;
    hasScoringData: boolean;
  }>;
  /** Section 5: Categorias e temas bíblicos mais trabalhados */
  topCategories: Array<{
    categoryId: string;
    categoryName: string;
    color: string;
    count: number;
    percentage: number;
  }>;
  /** Section 6: Evolução mensal */
  monthlyEvolution: Array<{
    month: number;
    monthShort: string;
    monthName: string;
    roundsCount: number;
    questionsCount: number;
    uniqueCouplesCount: number;
  }>;
  /** Section 7: Relatórios individuais por casal */
  individualReports: CoupleRoletaReport[];
  /** Section 8: Correções e anulações registradas */
  correctionsAndAnnulments: {
    auditEntries: RoletaScoreAuditEntry[];
    annulledRounds: Array<{
      roundId: string;
      title: string;
      dateIso: string;
      reason: string;
    }>;
    annulledTurnsCount: number;
  };
  /** Section 9: Observações gerais do Guia do grupo */
  guideObservations: string;
}

export function buildAnnualRoletaReport(params: {
  year: number;
  rounds: RoletaActiveRound[];
  couples: GroupCouple[];
  categories: RoletaCategory[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  auditLog: RoletaScoreAuditEntry[];
  guideObservations: string;
}): AnnualRoletaReport {
  const { year, rounds, couples, categories, events, attendance, auditLog, guideObservations } =
    params;

  const yearPeriod: RoletaPeriodFilter = { periodType: 'year', year };
  const allYearRounds = filterRoundsByPeriod(rounds, yearPeriod, true);
  const validRounds = allYearRounds.filter((r) => r.status !== 'annulled');
  const annulledRoundsList = allYearRounds.filter((r) => r.status === 'annulled');

  const catMap = new Map(categories.map((c) => [c.id, c]));
  let totalValidQuestions = 0;
  let annulledQuestions = 0;
  let hitsCount = 0;
  let needsComplementCount = 0;
  let wrongOrSkippedCount = 0;

  const uniqueActiveCoupleIds = new Set<string>();
  const categoryCounts = new Map<string, number>();

  // Monthly buckets (1..12)
  const monthlyBuckets = Array.from({ length: 12 }, (_, idx) => ({
    month: idx + 1,
    monthShort: MONTH_SHORT_PT[idx],
    monthName: MONTH_NAMES_PT[idx],
    roundsCount: 0,
    questionsCount: 0,
    couplesSet: new Set<string>(),
  }));

  for (const r of validRounds) {
    const mIdx = getIsoMonth(getRoundDateIso(r)) - 1;
    const bucket = monthlyBuckets[mIdx] ?? monthlyBuckets[0];
    bucket.roundsCount += 1;

    for (const p of r.participants) {
      const cid = p.coupleId || p.id;
      uniqueActiveCoupleIds.add(cid);
      bucket.couplesSet.add(cid);
    }

    for (const t of r.turns) {
      if (t.annulled || t.outcome === 'annulled') {
        annulledQuestions += 1;
        continue;
      }
      totalValidQuestions += 1;
      bucket.questionsCount += 1;
      categoryCounts.set(t.categoryId, (categoryCounts.get(t.categoryId) ?? 0) + 1);
      if (t.outcome === 'correct' || t.outcome === 'passed_correct') {
        hitsCount += 1;
      } else if (t.outcome === 'needs_complement') {
        needsComplementCount += 1;
      } else {
        wrongOrSkippedCount += 1;
      }
    }
  }

  for (const r of annulledRoundsList) {
    annulledQuestions += r.turns.length;
  }

  const activeCouples = couples.filter((c) => c.active && c.groupStatus !== 'afastado');
  const sortedCouples = [...couples].sort((a, b) =>
    getCoupleFirstNames(a).localeCompare(getCoupleFirstNames(b), 'pt-BR')
  );

  const individualReports = sortedCouples.map((couple) =>
    buildCoupleRoletaReport({
      couple,
      rounds,
      categories,
      events,
      attendance,
      auditLog,
      period: yearPeriod,
    })
  );

  const participationByCouple = individualReports.map((rep) => ({
    coupleId: rep.coupleId,
    coupleName: rep.coupleName,
    coupleShortName: rep.coupleShortName,
    roundsParticipated: rep.roundsParticipated,
    questionsAnswered: rep.questionsAnswered,
    hitsCount: rep.hitsCount,
    needsComplementCount: rep.needsComplementCount,
    accuracyPct: rep.accuracyPct,
    accumulatedPoints: rep.accumulatedPoints,
    hasScoringData: rep.hasScoringData,
  }));

  const topCategories = Array.from(categoryCounts.entries())
    .map(([categoryId, count]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        categoryName: cat?.name ?? categoryId,
        color: cat?.color ?? '#d9b24c',
        count,
        percentage:
          totalValidQuestions > 0 ? Math.round((count / totalValidQuestions) * 100) : 0,
      };
    })
    .sort((a, b) => b.count - a.count);

  const meetings = [...validRounds]
    .sort((a, b) => getRoundDateIso(a).localeCompare(getRoundDateIso(b)))
    .map((r) => ({
      roundId: r.id,
      dateIso: getRoundDateIso(r),
      title: r.title,
      eventTitle: r.eventTitle,
      questionsCount: r.turns.filter((t) => !t.annulled && t.outcome !== 'annulled').length,
      participantsCount: r.participants.length,
    }));

  // Distinct meeting keys (eventId or dateIso)
  const distinctMeetingKeys = new Set(
    validRounds.map((r) => r.eventId || getRoundDateIso(r))
  );

  const yearRoundIds = new Set(allYearRounds.map((r) => r.id));
  const yearAuditEntries = auditLog.filter(
    (entry) =>
      yearRoundIds.has(entry.roundId) || getIsoYear(entry.timestamp) === year
  );

  const overallAccuracyPct =
    totalValidQuestions > 0 ? Math.round((hitsCount / totalValidQuestions) * 100) : 0;

  return {
    year,
    generatedAt: new Date().toISOString(),
    summary: {
      year,
      totalRounds: allYearRounds.length,
      validRounds: validRounds.length,
      annulledRounds: annulledRoundsList.length,
      totalValidQuestions,
      activeCouplesReached: uniqueActiveCoupleIds.size,
      totalActiveCouples: activeCouples.length,
      overallHits: hitsCount,
      overallNeedsComplement: needsComplementCount,
      overallWrongOrSkipped: wrongOrSkippedCount,
      overallAccuracyPct,
    },
    meetingsWithRoleta: {
      totalMeetingsWithRoleta: distinctMeetingKeys.size,
      meetings,
    },
    roundsAndQuestions: {
      validRounds: validRounds.length,
      annulledRounds: annulledRoundsList.length,
      totalValidQuestions,
      annulledQuestions,
      hitsCount,
      needsComplementCount,
      wrongOrSkippedCount,
      accuracyPct: overallAccuracyPct,
    },
    participationByCouple,
    topCategories,
    monthlyEvolution: monthlyBuckets.map((b) => ({
      month: b.month,
      monthShort: b.monthShort,
      monthName: b.monthName,
      roundsCount: b.roundsCount,
      questionsCount: b.questionsCount,
      uniqueCouplesCount: b.couplesSet.size,
    })),
    individualReports,
    correctionsAndAnnulments: {
      auditEntries: yearAuditEntries,
      annulledRounds: annulledRoundsList.map((r) => ({
        roundId: r.id,
        title: r.title,
        dateIso: getRoundDateIso(r),
        reason: r.annulReason || 'Anulada pelo Guia',
      })),
      annulledTurnsCount: annulledQuestions,
    },
    guideObservations,
  };
}

export interface GuideCoupleTrackingItem {
  coupleId: string;
  coupleName: string;
  coupleShortName: string;
  groupStatus: string;
  meetingsAttended: number;
  meetingsHeld: number;
  presenceRatePct: number;
  roletaRounds: number;
  roletaQuestions: number;
  roletaHits: number;
  lastMeetingDate: string | null;
  lastRoletaDate: string | null;
  lastParticipationDate: string | null;
  isRecentParticipant: boolean;
  needsPastoralFollowUp: boolean;
  followUpNote: string;
  trend: 'crescente' | 'estavel' | 'atencao';
}

export interface GuideIntegratedDashboardMetrics {
  period: RoletaPeriodFilter;
  periodLabel: string;
  /** 8 Main KPI Cards */
  kpis: {
    totalCouplesRegistered: number;
    totalCouplesActive: number;
    totalMeetingsHeld: number;
    totalRoletaActivities: number;
    groupParticipationRatePct: number;
    totalQuestionsAnswered: number;
    totalActivitiesCompleted: number;
    upcomingActivitiesCount: number;
  };
  /** Couple tracking with strict separation of meeting presence vs Roleta participation */
  coupleTracking: GuideCoupleTrackingItem[];
  recentParticipantsCount: number;
  followUpNeededCount: number;
  /** 6 Chart datasets */
  charts: {
    /** 1. Participação mensal */
    monthlyParticipation: Array<{
      month: number;
      monthShort: string;
      presencePct: number;
      roletaCouples: number;
      roletaQuestions: number;
    }>;
    /** 2. Evolução anual */
    annualEvolution: Array<{
      label: string;
      meetingsHeld: number;
      roletaActivities: number;
      questionsAnswered: number;
      presencePct: number;
    }>;
    /** 3. Reuniões realizadas por período */
    meetingsByPeriod: Array<{
      label: string;
      realizadas: number;
      programadas: number;
      comRoleta: number;
    }>;
    /** 4. Participação por casal (presença vs. Roleta separadas) */
    participationByCouple: Array<{
      coupleId: string;
      name: string;
      reunioes: number;
      roleta: number;
      perguntas: number;
    }>;
    /** 5. Categorias bíblicas mais trabalhadas */
    topBiblicalCategories: Array<{
      categoryId: string;
      name: string;
      count: number;
      color: string;
    }>;
    /** 6. Atividades realizadas e pendentes */
    activitiesCompletedVsPending: Array<{
      label: string;
      realizadas: number;
      pendentes: number;
    }>;
  };
}

export function buildGuideIntegratedDashboardMetrics(params: {
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  roletaHistory: RoletaActiveRound[];
  roletaCategories: RoletaCategory[];
  actions: GroupAction[];
  period: RoletaPeriodFilter;
  todayIso: string;
}): GuideIntegratedDashboardMetrics {
  const {
    couples,
    events,
    attendance,
    roletaHistory,
    roletaCategories,
    actions,
    period,
    todayIso,
  } = params;

  const activeCouples = couples.filter((c) => c.active && c.groupStatus !== 'afastado');
  const periodEvents = events.filter(
    (e) => e.category !== 'birthday' && e.status !== 'cancelada' && isDateInPeriod(e.date, period)
  );
  const heldMeetingsInPeriod = periodEvents.filter((e) => isMeetingHeld(e, attendance));
  const upcomingMeetings = events.filter(
    (e) =>
      e.category !== 'birthday' &&
      e.status !== 'cancelada' &&
      !isMeetingHeld(e, attendance) &&
      e.date >= todayIso
  );

  const periodRounds = filterRoundsByPeriod(roletaHistory, period, false);
  const previousPeriod = getPreviousPeriod(period);
  const previousRounds = filterRoundsByPeriod(roletaHistory, previousPeriod, false);

  const periodActions = actions.filter((a) => isDateInPeriod(a.date, period));
  const completedActionsInPeriod = periodActions.filter((a) => a.status === 'realizada');
  const pendingActions = actions.filter((a) => a.status !== 'realizada');

  // Total valid Roleta questions in period
  let totalQuestionsAnswered = 0;
  const catCountMap = new Map<string, number>();
  for (const r of periodRounds) {
    for (const t of r.turns) {
      if (t.annulled || t.outcome === 'annulled') continue;
      totalQuestionsAnswered += 1;
      catCountMap.set(t.categoryId, (catCountMap.get(t.categoryId) ?? 0) + 1);
    }
  }

  // Group participation rate in period (average meeting attendance among active couples,
  // or Roleta engagement rate when no meetings have been recorded yet)
  let totalPresenceSlots = 0;
  let totalPresenceHits = 0;
  for (const evt of heldMeetingsInPeriod) {
    for (const c of activeCouples) {
      totalPresenceSlots += 1;
      if (wasCouplePresentAtMeeting(c.id, evt.id, attendance)) {
        totalPresenceHits += 1;
      }
    }
  }

  let groupParticipationRatePct = 0;
  if (totalPresenceSlots > 0) {
    groupParticipationRatePct = Math.round((totalPresenceHits / totalPresenceSlots) * 100);
  } else if (periodRounds.length > 0 && activeCouples.length > 0) {
    const roletaCouples = new Set<string>();
    for (const r of periodRounds) {
      for (const p of r.participants) {
        roletaCouples.add(p.coupleId || p.id);
      }
    }
    groupParticipationRatePct = Math.min(
      100,
      Math.round((roletaCouples.size / activeCouples.length) * 100)
    );
  }

  const totalActivitiesCompleted =
    heldMeetingsInPeriod.length + periodRounds.length + completedActionsInPeriod.length;
  const upcomingActivitiesCount = upcomingMeetings.length + pendingActions.length;

  // Couple tracking (sorted by short name)
  const recentMeetingsDesc = [...heldMeetingsInPeriod].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const recentRoundsDesc = [...periodRounds].sort((a, b) =>
    getRoundDateIso(b).localeCompare(getRoundDateIso(a))
  );

  const coupleTracking: GuideCoupleTrackingItem[] = [...activeCouples]
    .sort((a, b) => getCoupleFirstNames(a).localeCompare(getCoupleFirstNames(b), 'pt-BR'))
    .map((couple) => {
      const attendedMeetings = recentMeetingsDesc.filter((e) =>
        wasCouplePresentAtMeeting(couple.id, e.id, attendance)
      );
      const meetingsAttended = attendedMeetings.length;
      const meetingsHeld = heldMeetingsInPeriod.length;
      const presenceRatePct =
        meetingsHeld > 0 ? Math.round((meetingsAttended / meetingsHeld) * 100) : 0;

      const coupleRounds = recentRoundsDesc.filter((r) => isCoupleInRound(couple.id, r));
      let roletaQuestions = 0;
      let roletaHits = 0;
      for (const r of coupleRounds) {
        for (const t of r.turns) {
          if (t.annulled || t.outcome === 'annulled') continue;
          if (!isTurnByCouple(couple.id, r, t.answeringParticipantId)) continue;
          roletaQuestions += 1;
          if (t.outcome === 'correct' || t.outcome === 'passed_correct') {
            roletaHits += 1;
          }
        }
      }

      const lastMeetingDate = attendedMeetings[0]?.date ?? null;
      const lastRoletaDate = coupleRounds[0] ? getRoundDateIso(coupleRounds[0]) : null;
      const lastParticipationDate =
        lastMeetingDate && lastRoletaDate
          ? lastMeetingDate >= lastRoletaDate
            ? lastMeetingDate
            : lastRoletaDate
          : lastMeetingDate || lastRoletaDate;

      const latestMeetingId = recentMeetingsDesc[0]?.id;
      const latestRound = recentRoundsDesc[0];
      const isRecentParticipant = Boolean(
        (latestMeetingId && wasCouplePresentAtMeeting(couple.id, latestMeetingId, attendance)) ||
          (latestRound && isCoupleInRound(couple.id, latestRound))
      );

      // Discreet, respectful pastoral follow-up indicator
      const hasLowMeetingPresence = meetingsHeld >= 2 && presenceRatePct < 50;
      const absentFromLastTwo =
        recentMeetingsDesc.length >= 2 &&
        !wasCouplePresentAtMeeting(couple.id, recentMeetingsDesc[0].id, attendance) &&
        !wasCouplePresentAtMeeting(couple.id, recentMeetingsDesc[1].id, attendance);
      const flaggedInCare = couple.careProfile?.integrationLevel === 'precisa-cuidado';
      const needsPastoralFollowUp = hasLowMeetingPresence || absentFromLastTwo || flaggedInCare;

      let followUpNote = 'Participação regular no período';
      if (flaggedInCare) {
        followUpNote = 'Em cuidado pastoral dedicado';
      } else if (absentFromLastTwo) {
        followUpNote = 'Ausente nos últimos encontros — enviar mensagem de carinho';
      } else if (hasLowMeetingPresence) {
        followUpNote = 'Baixa presença no período — convidar para o próximo encontro';
      } else if (coupleRounds.length > 0 && meetingsAttended > 0) {
        followUpNote = 'Ativo nas reuniões e na Roleta da Verdade';
      } else if (coupleRounds.length > 0) {
        followUpNote = 'Participou na Roleta da Verdade';
      }

      const prevRoletaCount = previousRounds.filter((r) => isCoupleInRound(couple.id, r)).length;
      const trend: 'crescente' | 'estavel' | 'atencao' = needsPastoralFollowUp
        ? 'atencao'
        : coupleRounds.length > prevRoletaCount
        ? 'crescente'
        : 'estavel';

      return {
        coupleId: couple.id,
        coupleName: couple.names,
        coupleShortName: getCoupleFirstNames(couple),
        groupStatus: couple.groupStatus || 'ativo',
        meetingsAttended,
        meetingsHeld,
        presenceRatePct,
        roletaRounds: coupleRounds.length,
        roletaQuestions,
        roletaHits,
        lastMeetingDate,
        lastRoletaDate,
        lastParticipationDate,
        isRecentParticipant,
        needsPastoralFollowUp,
        followUpNote,
        trend,
      };
    });

  // Chart 1 & 3: Monthly breakdown for period.year (1..12)
  const yearEvents = events.filter(
    (e) =>
      e.category !== 'birthday' &&
      e.status !== 'cancelada' &&
      getIsoYear(e.date) === period.year
  );
  const yearRounds = filterRoundsByPeriod(
    roletaHistory,
    { periodType: 'year', year: period.year },
    false
  );

  const monthlyParticipation = Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    const mEvents = yearEvents.filter((e) => getIsoMonth(e.date) === month);
    const mHeld = mEvents.filter((e) => isMeetingHeld(e, attendance));
    let slots = 0;
    let hits = 0;
    for (const evt of mHeld) {
      for (const c of activeCouples) {
        slots += 1;
        if (wasCouplePresentAtMeeting(c.id, evt.id, attendance)) hits += 1;
      }
    }
    const mRounds = yearRounds.filter((r) => getIsoMonth(getRoundDateIso(r)) === month);
    const mCouples = new Set<string>();
    let mQuestions = 0;
    for (const r of mRounds) {
      for (const p of r.participants) mCouples.add(p.coupleId || p.id);
      mQuestions += r.turns.filter((t) => !t.annulled && t.outcome !== 'annulled').length;
    }
    return {
      month,
      monthShort: MONTH_SHORT_PT[idx],
      presencePct: slots > 0 ? Math.round((hits / slots) * 100) : 0,
      roletaCouples: mCouples.size,
      roletaQuestions: mQuestions,
    };
  });

  const meetingsByPeriod = Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    const mEvents = yearEvents.filter((e) => getIsoMonth(e.date) === month);
    const realizadas = mEvents.filter((e) => isMeetingHeld(e, attendance)).length;
    const programadas = mEvents.length - realizadas;
    const comRoleta = yearRounds.filter(
      (r) => getIsoMonth(getRoundDateIso(r)) === month
    ).length;
    return {
      label: MONTH_SHORT_PT[idx],
      realizadas,
      programadas: Math.max(0, programadas),
      comRoleta,
    };
  });

  // Chart 2: Evolução anual (by quarter of period.year if only 1 year has data, else across years)
  const availableYears = Array.from(
    new Set([
      period.year,
      ...events.map((e) => getIsoYear(e.date)),
      ...roletaHistory.map((r) => getRoundCalendarYear(r)),
    ])
  ).sort((a, b) => a - b);

  const annualEvolution =
    availableYears.length > 1
      ? availableYears.map((yr) => {
          const yEvents = events.filter(
            (e) =>
              e.category !== 'birthday' &&
              e.status !== 'cancelada' &&
              getIsoYear(e.date) === yr &&
              isMeetingHeld(e, attendance)
          );
          const yRounds = filterRoundsByPeriod(
            roletaHistory,
            { periodType: 'year', year: yr },
            false
          );
          let slots = 0;
          let hits = 0;
          for (const evt of yEvents) {
            for (const c of activeCouples) {
              slots += 1;
              if (wasCouplePresentAtMeeting(c.id, evt.id, attendance)) hits += 1;
            }
          }
          const qCount = yRounds.reduce(
            (acc, r) => acc + r.turns.filter((t) => !t.annulled && t.outcome !== 'annulled').length,
            0
          );
          return {
            label: String(yr),
            meetingsHeld: yEvents.length,
            roletaActivities: yRounds.length,
            questionsAnswered: qCount,
            presencePct: slots > 0 ? Math.round((hits / slots) * 100) : 0,
          };
        })
      : ([1, 2, 3, 4] as const).map((q) => {
          const qPeriod: RoletaPeriodFilter = {
            periodType: 'quarter',
            year: period.year,
            quarter: q,
          };
          const qEvents = events.filter(
            (e) =>
              e.category !== 'birthday' &&
              e.status !== 'cancelada' &&
              isDateInPeriod(e.date, qPeriod) &&
              isMeetingHeld(e, attendance)
          );
          const qRounds = filterRoundsByPeriod(roletaHistory, qPeriod, false);
          let slots = 0;
          let hits = 0;
          for (const evt of qEvents) {
            for (const c of activeCouples) {
              slots += 1;
              if (wasCouplePresentAtMeeting(c.id, evt.id, attendance)) hits += 1;
            }
          }
          const qCount = qRounds.reduce(
            (acc, r) => acc + r.turns.filter((t) => !t.annulled && t.outcome !== 'annulled').length,
            0
          );
          return {
            label: `${q}º Trim/${period.year}`,
            meetingsHeld: qEvents.length,
            roletaActivities: qRounds.length,
            questionsAnswered: qCount,
            presencePct: slots > 0 ? Math.round((hits / slots) * 100) : 0,
          };
        });

  // Chart 4: Participação por casal
  const participationByCouple = coupleTracking.map((item) => ({
    coupleId: item.coupleId,
    name: item.coupleShortName,
    reunioes: item.meetingsAttended,
    roleta: item.roletaRounds,
    perguntas: item.roletaQuestions,
  }));

  // Chart 5: Categorias bíblicas mais trabalhadas
  const catMap = new Map(roletaCategories.map((c) => [c.id, c]));
  const topBiblicalCategories = Array.from(catCountMap.entries())
    .map(([categoryId, count]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? categoryId,
        count,
        color: cat?.color ?? '#d9b24c',
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Chart 6: Atividades realizadas e pendentes
  const activitiesCompletedVsPending = [
    {
      label: 'Reuniões',
      realizadas: heldMeetingsInPeriod.length,
      pendentes: Math.max(0, periodEvents.length - heldMeetingsInPeriod.length),
    },
    {
      label: 'Roleta da Verdade',
      realizadas: periodRounds.filter((r) => r.status === 'finished').length,
      pendentes: periodRounds.filter((r) => r.status !== 'finished' && r.status !== 'annulled')
        .length,
    },
    {
      label: 'Ações do Grupo',
      realizadas: completedActionsInPeriod.length,
      pendentes: periodActions.filter((a) => a.status !== 'realizada').length,
    },
  ];

  return {
    period,
    periodLabel: getPeriodLabel(period),
    kpis: {
      totalCouplesRegistered: couples.length,
      totalCouplesActive: activeCouples.length,
      totalMeetingsHeld: heldMeetingsInPeriod.length,
      totalRoletaActivities: periodRounds.length,
      groupParticipationRatePct,
      totalQuestionsAnswered,
      totalActivitiesCompleted,
      upcomingActivitiesCount,
    },
    coupleTracking,
    recentParticipantsCount: coupleTracking.filter((c) => c.isRecentParticipant).length,
    followUpNeededCount: coupleTracking.filter((c) => c.needsPastoralFollowUp).length,
    charts: {
      monthlyParticipation,
      annualEvolution,
      meetingsByPeriod,
      participationByCouple,
      topBiblicalCategories,
      activitiesCompletedVsPending,
    },
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ROLETA_CATEGORIES,
  DEFAULT_ROLETA_SETTINGS,
  SEED_ROLETA_QUESTIONS,
} from '../data/roletaSeed';
import {
  AttendanceMap,
  CalendarEvent,
  GroupAction,
  GroupCouple,
} from '../types/calendar';
import { RoletaActiveRound, RoletaParticipant, RoletaScoreAuditEntry } from '../types/roleta';
import { createRoletaRound, resolveRoletaTurn } from './roletaEngine';
import {
  annulRound,
  annulTurn,
  correctTurnCouple,
  correctTurnOutcomeAndPoints,
  correctTurnQuestionAndCategory,
  recalculateRoundScoresAndStreaks,
  recoverInterruptedRound,
  registerMissedTurn,
  reopenClosedRound,
  reorderRoundParticipants,
  restoreRound,
  restoreTurn,
  validateJustification,
} from './roletaCorrections';
import {
  buildAnnualRoletaReport,
  buildCoupleRoletaReport,
  buildGuideIntegratedDashboardMetrics,
  isMeetingHeld,
  wasCouplePresentAtMeeting,
} from './roletaReportsMath';

const COUPLES: GroupCouple[] = [
  {
    id: 'couple-1',
    names: 'Carlos Silva & Mariana Silva',
    active: true,
    joinedDate: '2026-01-10',
    groupStatus: 'ativo',
  },
  {
    id: 'couple-2',
    names: 'André Souza & Patrícia Souza',
    active: true,
    joinedDate: '2026-01-10',
    groupStatus: 'ativo',
  },
  {
    id: 'couple-3',
    names: 'Lucas Lima & Raquel Lima',
    active: true,
    joinedDate: '2026-02-01',
    groupStatus: 'ativo',
    careProfile: { integrationLevel: 'precisa-cuidado', records: [] },
  },
];

const PARTICIPANTS: RoletaParticipant[] = [
  {
    id: 'couple-1',
    coupleId: 'couple-1',
    name: 'Carlos & Mariana',
    spouse1Name: 'Carlos',
    spouse2Name: 'Mariana',
    isGuest: false,
  },
  {
    id: 'couple-2',
    coupleId: 'couple-2',
    name: 'André & Patrícia',
    spouse1Name: 'André',
    spouse2Name: 'Patrícia',
    isGuest: false,
  },
  {
    id: 'couple-3',
    coupleId: 'couple-3',
    name: 'Lucas & Raquel',
    spouse1Name: 'Lucas',
    spouse2Name: 'Raquel',
    isGuest: false,
  },
];

function makeSampleRound(overrides?: Partial<RoletaActiveRound>): RoletaActiveRound {
  const base = createRoletaRound({
    title: 'Roleta da Verdade · Março 2027',
    eventId: 'evt-2027-03-10',
    eventTitle: 'Reunião de Casais — Março',
    eventDate: '2027-03-10',
    mainMode: 'conhecimento_geral',
    modalityId: 'roleta_tradicional',
    selectedCategoryIds: [],
    difficultyFilter: 'all',
    totalPlannedQuestions: 3,
    timerSec: 30,
    participants: PARTICIPANTS.slice(0, 2),
    settings: DEFAULT_ROLETA_SETTINGS,
  });

  const q1 = SEED_ROLETA_QUESTIONS[0];
  const q2 = SEED_ROLETA_QUESTIONS[1];

  let r: RoletaActiveRound = { ...base, scoringEnabled: true, currentTimerRemaining: 5 };
  r = resolveRoletaTurn({
    round: r,
    question: q1,
    outcome: 'correct',
    scoring: DEFAULT_ROLETA_SETTINGS.scoring,
  });
  r = { ...r, currentParticipantIndex: 1, currentTimerRemaining: 5 };
  r = resolveRoletaTurn({
    round: r,
    question: q2,
    outcome: 'needs_complement',
    scoring: DEFAULT_ROLETA_SETTINGS.scoring,
  });

  return {
    ...r,
    year: 2027,
    status: 'finished',
    finishedAt: '2027-03-10T21:15:00.000Z',
    ...overrides,
  };
}

test('1. validateJustification rejects empty or < 4 char reasons and accepts clean >= 4 chars', () => {
  assert.equal(validateJustification('').ok, false);
  assert.equal(validateJustification('   ').ok, false);
  assert.equal(validateJustification('abc').ok, false);
  const ok = validateJustification('  Ajuste manual do Guia  ');
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.clean, 'Ajuste manual do Guia');
});

test('2. All 10 roletaCorrections operations enforce justification, maintain audit log, and recalculate deterministically without duplication', () => {
  const initial = makeSampleRound();
  const turn1 = initial.turns[0];
  const turn2 = initial.turns[1];

  // Rejects short justification
  assert.throws(() =>
    correctTurnCouple({
      round: initial,
      turnId: turn1.turnId,
      newParticipant: PARTICIPANTS[2],
      reason: 'err',
      actor: 'Guia',
    })
  );

  // Op 1: Alterar casal selecionado
  const op1 = correctTurnCouple({
    round: initial,
    turnId: turn1.turnId,
    newParticipant: PARTICIPANTS[2],
    reason: 'Casal selecionado por engano na primeira pergunta',
    actor: 'Pr. João',
  });
  assert.equal(op1.round.turns.length, 2); // zero duplication
  assert.equal(op1.round.turns[0].answeringParticipantId, 'couple-3');
  assert.equal(op1.round.scores['couple-1'], 0);
  assert.ok(op1.round.scores['couple-3'] > 0);
  assert.equal(op1.auditEntry.action, 'corrigir');

  // Op 2 & 3: Corrigir resposta e pontuação
  const op2 = correctTurnOutcomeAndPoints({
    round: op1.round,
    turnId: turn2.turnId,
    newOutcome: 'correct',
    newPoints: 5,
    reason: 'Casal complementou a referência bíblica corretamente',
    actor: 'Pr. João',
  });
  assert.equal(op2.round.turns[1].outcome, 'correct');
  assert.equal(op2.round.scores['couple-2'], 5);
  assert.equal(op2.auditEntry.newPoints, 5);

  // Op 4: Anular pergunta e Restaurar pergunta
  const op4Annul = annulTurn({
    round: op2.round,
    turnId: turn2.turnId,
    reason: 'Pergunta sorteada fora do tema da noite',
    actor: 'Pr. João',
  });
  assert.equal(op4Annul.round.turns.length, 2); // kept in auditable history
  assert.equal(op4Annul.round.turns[1].annulled, true);
  assert.equal(op4Annul.round.scores['couple-2'], 0);
  assert.equal(op4Annul.auditEntry.action, 'anular');

  const op4Restore = restoreTurn({
    round: op4Annul.round,
    turnId: turn2.turnId,
    reason: 'Decisão do grupo de manter a pergunta válida',
    actor: 'Pr. João',
  });
  assert.equal(op4Restore.round.turns[1].annulled, false);
  assert.equal(op4Restore.round.turns[1].outcome, 'correct');
  assert.equal(op4Restore.round.scores['couple-2'], 5);
  assert.equal(op4Restore.auditEntry.action, 'restaurar');

  // Op 5: Anular rodada inteira e Restaurar rodada
  const op5Annul = annulRound({
    round: op4Restore.round,
    reason: 'Rodada de teste antes da reunião oficial',
    actor: 'Pr. João',
  });
  assert.equal(op5Annul.round.status, 'annulled');
  assert.ok(op5Annul.round.annulledAt);

  const op5Restore = restoreRound({
    round: op5Annul.round,
    reason: 'Confirmada como rodada válida do encontro',
    actor: 'Pr. João',
  });
  assert.equal(op5Restore.round.status, 'finished');
  assert.equal(op5Restore.round.annulledAt, undefined);

  // Op 6: Reabrir rodada encerrada por engano
  const op6Reopen = reopenClosedRound({
    round: op5Restore.round,
    reason: 'Faltou o último casal girar a roleta',
    actor: 'Pr. João',
  });
  assert.equal(op6Reopen.round.status, 'idle');
  assert.equal(op6Reopen.round.finishedAt, undefined);
  assert.ok(op6Reopen.round.totalPlannedQuestions >= 3);
  assert.equal(op6Reopen.auditEntry.action, 'reabrir');

  // Op 7: Corrigir pergunta e categoria
  const op7Question = correctTurnQuestionAndCategory({
    round: op6Reopen.round,
    turnId: turn1.turnId,
    newPrompt: 'Qual foi o primeiro milagre de Jesus em Caná da Galileia?',
    newCategoryId: 'livros_biblia',
    newCategoryName: 'Livros da Bíblia',
    newBibleRefLabel: 'João 2:1-11',
    reason: 'Ajuste de categoria e referência bíblica',
    actor: 'Pr. João',
  });
  assert.equal(op7Question.round.turns[0].categoryId, 'livros_biblia');
  assert.equal(op7Question.round.turns[0].bibleRefLabel, 'João 2:1-11');

  // Op 8: Registrar participação esquecida
  const op8Missed = registerMissedTurn({
    round: op7Question.round,
    participant: PARTICIPANTS[0],
    categoryId: 'vida_cotidiana',
    questionPrompt: 'Como praticar o perdão no cotidiano conjugal segundo Efésios 4:32?',
    questionAnswer: 'Sendo benignos, compassivos e perdoando-vos uns aos outros.',
    bibleRefLabel: 'Efésios 4:32',
    outcome: 'correct',
    pointsAwarded: 4,
    reason: 'Participação oral do casal não registrada durante o giro',
    actor: 'Pr. João',
  });
  assert.equal(op8Missed.round.turns.length, 3);
  assert.equal(op8Missed.round.scores['couple-1'], 4);
  assert.equal(op8Missed.auditEntry.action, 'registrar_participacao');

  // Op 9: Reordenar ordem de participação dos casais
  const op9Order = reorderRoundParticipants({
    round: op8Missed.round,
    orderedParticipantIds: ['couple-2', 'couple-3', 'couple-1'],
    reason: 'Casal precisou sair mais cedo e girou primeiro',
    actor: 'Pr. João',
  });
  assert.deepEqual(
    op9Order.round.participants.map((p) => p.id),
    ['couple-2', 'couple-3', 'couple-1']
  );
  assert.equal(op9Order.auditEntry.action, 'reordenar');

  // Op 10: Recuperar atividade interrompida
  const op10Recover = recoverInterruptedRound({
    round: { ...op9Order.round, status: 'paused' },
    reason: 'Retomada após queda de energia na igreja',
    actor: 'Pr. João',
  });
  assert.equal(op10Recover.round.status, 'idle');
  assert.equal(op10Recover.round.turns.length, 3);
  assert.equal(op10Recover.auditEntry.action, 'recuperar');

  // Verify idempotent recalculation when scoring is disabled
  const noScoreRound = recalculateRoundScoresAndStreaks({
    ...op10Recover.round,
    scoringEnabled: false,
  });
  assert.equal(noScoreRound.scores['couple-1'], 0);
  assert.equal(noScoreRound.scores['couple-2'], 0);
  assert.equal(noScoreRound.scores['couple-3'], 0);
});

test('3. buildCoupleRoletaReport strictly separates meeting presence from Roleta participation and compares previous period', () => {
  const events: CalendarEvent[] = [
    {
      id: 'evt-feb-1',
      date: '2027-02-12',
      category: 'study',
      label: 'Reunião de Casais',
      title: 'Reunião de Fevereiro',
      time: '19:30',
      location: 'Igreja',
      host: 'Carlos & Mariana',
      notes: '',
      checklist: [],
      status: 'realizada',
    },
    {
      id: 'evt-mar-1',
      date: '2027-03-10',
      category: 'study',
      label: 'Reunião de Casais',
      title: 'Reunião de Março 1',
      time: '19:30',
      location: 'Igreja',
      host: 'Carlos & Mariana',
      notes: '',
      checklist: [],
      status: 'realizada',
    },
    {
      id: 'evt-mar-roleta-only',
      date: '2027-03-20',
      category: 'study',
      label: 'Reunião de Casais',
      title: 'Reunião ainda não realizada com ledger isolado',
      time: '19:30',
      location: 'Igreja',
      host: 'André & Patrícia',
      notes: '',
      checklist: [],
      // NOT marked realizada, NOT completed, NO presentCoupleIds — only roletaLedger!
    },
  ];

  const attendance: AttendanceMap = {
    'evt-feb-1': {
      eventId: 'evt-feb-1',
      presentCoupleIds: ['couple-1'],
      visitorsCount: 0,
      completed: true,
    },
    'evt-mar-1': {
      eventId: 'evt-mar-1',
      presentCoupleIds: ['couple-1'],
      coupleStatuses: { 'couple-1': 'present', 'couple-2': 'absent' },
      visitorsCount: 0,
      completed: true,
    },
    'evt-mar-roleta-only': {
      eventId: 'evt-mar-roleta-only',
      presentCoupleIds: [],
      visitorsCount: 0,
      completed: false,
      roletaLedger: {
        'k-1': {
          idempotencyKey: 'k-1',
          roundId: 'r-mar',
          roundTitle: 'Roleta',
          turnId: 't-1',
          coupleId: 'couple-2',
          points: 3,
          createdAt: '2027-03-20T20:00:00.000Z',
          reason: 'Roleta',
        },
      },
    },
  };

  // Strict separation sanity checks
  assert.equal(isMeetingHeld(events[1], attendance), true);
  assert.equal(isMeetingHeld(events[2], attendance), false);
  assert.equal(wasCouplePresentAtMeeting('couple-2', 'evt-mar-roleta-only', attendance), false);

  const febRound = makeSampleRound({
    id: 'round-feb',
    eventId: 'evt-feb-1',
    eventDate: '2027-02-12',
    year: 2027,
    scoringEnabled: false,
  });
  const marRound = makeSampleRound({
    id: 'round-mar',
    eventId: 'evt-mar-1',
    eventDate: '2027-03-10',
    year: 2027,
    scoringEnabled: true,
  });

  // Couple 2 was ABSENT from March meeting, yet participated in March Roleta!
  const c2March = buildCoupleRoletaReport({
    couple: COUPLES[1],
    rounds: [febRound, marRound],
    categories: DEFAULT_ROLETA_CATEGORIES,
    events,
    attendance,
    auditLog: [],
    period: { periodType: 'month', year: 2027, month: 3 },
  });

  assert.equal(c2March.meetingsHeldInPeriod, 1);
  assert.equal(c2March.meetingsAttendedInPeriod, 0);
  assert.equal(c2March.meetingPresenceRatePct, 0);
  assert.equal(c2March.roundsParticipated, 1);
  assert.equal(c2March.questionsAnswered, 1);
  assert.equal(c2March.needsComplementCount, 1);
  assert.equal(c2March.hasScoringData, true);
  assert.equal(c2March.previousPeriodComparison.previousRoundsParticipated, 1);

  // Scoring disabled in February -> hasScoringData = false, accumulatedPoints = 0
  const c1Feb = buildCoupleRoletaReport({
    couple: COUPLES[0],
    rounds: [febRound, marRound],
    categories: DEFAULT_ROLETA_CATEGORIES,
    events,
    attendance,
    auditLog: [],
    period: { periodType: 'month', year: 2027, month: 2 },
  });
  assert.equal(c1Feb.hasScoringData, false);
  assert.equal(c1Feb.accumulatedPoints, 0);
  assert.equal(c1Feb.meetingsAttendedInPeriod, 1);
});

test('4. buildAnnualRoletaReport strictly isolates calendar years (2026 vs 2027) and populates all 9 sections', () => {
  const round2026 = makeSampleRound({
    id: 'round-2026',
    title: 'Encontro 2026',
    eventDate: '2026-11-15',
    year: 2026,
  });
  const round2027Valid = makeSampleRound({
    id: 'round-2027-ok',
    title: 'Encontro Março 2027',
    eventDate: '2027-03-10',
    year: 2027,
  });
  const { round: round2027Annulled, auditEntry } = annulRound({
    round: makeSampleRound({
      id: 'round-2027-annulled',
      title: 'Teste Anulado 2027',
      eventDate: '2027-04-05',
      year: 2027,
    }),
    reason: 'Rodada de teste desconsiderada',
    actor: 'Guia',
  });

  const audit2026: RoletaScoreAuditEntry = {
    ...auditEntry,
    id: 'aud-2026',
    roundId: 'round-2026',
    timestamp: '2026-11-15T20:00:00.000Z',
  };

  const report2027 = buildAnnualRoletaReport({
    year: 2027,
    rounds: [round2026, round2027Valid, round2027Annulled],
    couples: COUPLES,
    categories: DEFAULT_ROLETA_CATEGORIES,
    events: [],
    attendance: {},
    auditLog: [audit2026, auditEntry],
    guideObservations: 'Excelente engajamento dos casais no 1º semestre de 2027.',
  });

  // Strict year isolation: 2026 round is completely excluded from 2027 report
  assert.equal(report2027.year, 2027);
  assert.equal(report2027.summary.totalRounds, 2); // 1 valid + 1 annulled in 2027 only
  assert.equal(report2027.summary.validRounds, 1);
  assert.equal(report2027.summary.annulledRounds, 1);
  assert.equal(report2027.summary.totalValidQuestions, 2);
  assert.equal(report2027.meetingsWithRoleta.totalMeetingsWithRoleta, 1);
  assert.equal(report2027.roundsAndQuestions.annulledQuestions, 2);
  assert.equal(report2027.participationByCouple.length, COUPLES.length);
  assert.ok(report2027.topCategories.length >= 1);
  assert.equal(report2027.monthlyEvolution.length, 12);
  assert.equal(report2027.monthlyEvolution[2].roundsCount, 1); // March (index 2)
  assert.equal(report2027.individualReports.length, COUPLES.length);
  assert.equal(report2027.correctionsAndAnnulments.annulledRounds.length, 1);
  assert.equal(report2027.correctionsAndAnnulments.auditEntries.length, 1); // excludes 2026 audit
  assert.equal(
    report2027.guideObservations,
    'Excelente engajamento dos casais no 1º semestre de 2027.'
  );
});

test('5. buildGuideIntegratedDashboardMetrics computes all 8 KPIs, separated couple tracking, and all 6 chart datasets across periods', () => {
  const events: CalendarEvent[] = [
    {
      id: 'evt-1',
      date: '2027-01-15',
      category: 'study',
      label: 'Reunião de Casais',
      title: 'Reunião Jan',
      time: '19:30',
      location: 'Igreja',
      host: 'Carlos & Mariana',
      notes: '',
      checklist: [],
      status: 'realizada',
    },
    {
      id: 'evt-2',
      date: '2027-03-10',
      category: 'study',
      label: 'Reunião de Casais',
      title: 'Reunião Mar',
      time: '19:30',
      location: 'Igreja',
      host: 'Carlos & Mariana',
      notes: '',
      checklist: [],
      status: 'realizada',
    },
    {
      id: 'evt-future',
      date: '2027-05-20',
      category: 'study',
      label: 'Reunião de Casais',
      title: 'Reunião Mai',
      time: '19:30',
      location: 'Igreja',
      host: 'André & Patrícia',
      notes: '',
      checklist: [],
    },
  ];

  const attendance: AttendanceMap = {
    'evt-1': {
      eventId: 'evt-1',
      presentCoupleIds: ['couple-1', 'couple-2'],
      visitorsCount: 0,
      completed: true,
    },
    'evt-2': {
      eventId: 'evt-2',
      presentCoupleIds: ['couple-1'],
      visitorsCount: 0,
      completed: true,
    },
  };

  const actions: GroupAction[] = [
    {
      id: 'act-1',
      title: 'Visita pastoral',
      category: 'visita',
      date: '2027-03-12',
      responsible: 'Guia',
      targetAudience: 'Casal Lucas & Raquel',
      objective: 'Acompanhamento pastoral',
      status: 'realizada',
    },
    {
      id: 'act-2',
      title: 'Jantar de comunhão',
      category: 'comunhao',
      date: '2027-04-20',
      responsible: 'Guia',
      targetAudience: 'Todos os casais',
      objective: 'Integração do grupo',
      status: 'planejada',
    },
  ];

  const rounds = [makeSampleRound()];

  const yearly = buildGuideIntegratedDashboardMetrics({
    couples: COUPLES,
    events,
    attendance,
    roletaHistory: rounds,
    roletaCategories: DEFAULT_ROLETA_CATEGORIES,
    actions,
    period: { periodType: 'year', year: 2027 },
    todayIso: '2027-03-15',
  });

  // 8 KPI cards
  assert.equal(yearly.kpis.totalCouplesRegistered, 3);
  assert.equal(yearly.kpis.totalCouplesActive, 3);
  assert.equal(yearly.kpis.totalMeetingsHeld, 2);
  assert.equal(yearly.kpis.totalRoletaActivities, 1);
  assert.equal(yearly.kpis.groupParticipationRatePct, 50); // 3 presences / 6 slots
  assert.equal(yearly.kpis.totalQuestionsAnswered, 2);
  assert.equal(yearly.kpis.totalActivitiesCompleted, 4); // 2 meetings + 1 roleta + 1 action
  assert.equal(yearly.kpis.upcomingActivitiesCount, 2); // 1 future meeting + 1 pending action

  // Couple tracking (strictly separated)
  assert.equal(yearly.coupleTracking.length, 3);
  const lucas = yearly.coupleTracking.find((c) => c.coupleId === 'couple-3')!;
  assert.equal(lucas.needsPastoralFollowUp, true);
  assert.equal(lucas.meetingsAttended, 0);
  assert.equal(lucas.roletaRounds, 0);

  const carlos = yearly.coupleTracking.find((c) => c.coupleId === 'couple-1')!;
  assert.equal(carlos.meetingsAttended, 2);
  assert.equal(carlos.roletaRounds, 1);
  assert.equal(carlos.needsPastoralFollowUp, false);

  // All 6 chart datasets populated
  assert.equal(yearly.charts.monthlyParticipation.length, 12);
  assert.equal(yearly.charts.annualEvolution.length, 4); // 4 quarters when single year
  assert.equal(yearly.charts.meetingsByPeriod.length, 12);
  assert.equal(yearly.charts.participationByCouple.length, 3);
  assert.ok(yearly.charts.topBiblicalCategories.length >= 1);
  assert.equal(yearly.charts.activitiesCompletedVsPending.length, 3);

  // Quarter filter isolates Q1 (Jan-Mar) cleanly
  const q1 = buildGuideIntegratedDashboardMetrics({
    couples: COUPLES,
    events,
    attendance,
    roletaHistory: rounds,
    roletaCategories: DEFAULT_ROLETA_CATEGORIES,
    actions,
    period: { periodType: 'quarter', year: 2027, quarter: 1 },
    todayIso: '2027-03-15',
  });
  assert.equal(q1.kpis.totalMeetingsHeld, 2);
  assert.equal(q1.kpis.totalRoletaActivities, 1);

  // Month filter isolates January (1 meeting, 0 Roleta rounds)
  const jan = buildGuideIntegratedDashboardMetrics({
    couples: COUPLES,
    events,
    attendance,
    roletaHistory: rounds,
    roletaCategories: DEFAULT_ROLETA_CATEGORIES,
    actions,
    period: { periodType: 'month', year: 2027, month: 1 },
    todayIso: '2027-03-15',
  });
  assert.equal(jan.kpis.totalMeetingsHeld, 1);
  assert.equal(jan.kpis.totalRoletaActivities, 0);
});

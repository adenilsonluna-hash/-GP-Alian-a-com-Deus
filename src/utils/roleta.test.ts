import test from 'node:test';
import assert from 'node:assert/strict';
import { READING_PLAN_365 } from '../data/readingPlan365';
import {
  DEFAULT_ROLETA_CATEGORIES,
  DEFAULT_ROLETA_SETTINGS,
  DEFAULT_ROLETA_TEMPLATES,
  ROLETA_MODALITIES,
  SEED_ROLETA_QUESTIONS,
} from '../data/roletaSeed';
import {
  AttendanceMap,
  CalendarEvent,
  GroupCouple,
} from '../types/calendar';
import { Reading365FilterConfig, RoletaParticipant, RoletaQuestion } from '../types/roleta';
import { computeLoyaltyLeaderboard, DEFAULT_LOYALTY_CONFIG } from './loyaltyMath';
import {
  advanceOrFinishRound,
  buildIdempotentRoletaLedgerEntries,
  buildWheelSectors,
  computeTurnPoints,
  createBattleState,
  createRoletaRound,
  drawQuestionForTurn,
  drawRandomSpouseName,
  eliminateOneWrongAlternative,
  getBattleBalancedDifficulty,
  getEligibleQuestions,
  getRecentlyUsedQuestionIds,
  recordBattleTurnAndAdvance,
  resolveRoletaTurn,
} from './roletaEngine';
import {
  filterQuestionsByReading365,
  isQuestionInReadingScope,
  parseReadingPassage,
  resolveReading365Scope,
  summarizeScopeBooks,
} from './roletaReading365';
import { validateRoletaQuestion } from './roletaValidation';

const SAMPLE_PARTICIPANTS: RoletaParticipant[] = [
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
  {
    id: 'couple-4',
    coupleId: 'couple-4',
    name: 'Marcos & Priscila',
    spouse1Name: 'Marcos',
    spouse2Name: 'Priscila',
    isGuest: false,
  },
];

test('1. All 365 READING_PLAN_365 passages parse cleanly with zero failures', () => {
  assert.equal(READING_PLAN_365.length, 365);
  const failures: Array<{ day: number; passage: string }> = [];
  for (const entry of READING_PLAN_365) {
    const parsed = parseReadingPassage(entry.passage);
    if (parsed.length === 0) {
      failures.push({ day: entry.day, passage: entry.passage });
    }
  }
  assert.deepEqual(failures, []);
});

test('2. Jan 2027 Reading 365 range (01/01–30/01) resolves to Gênesis 1–50, Jó 1–42, Êxodo 1–10', () => {
  const cfg: Reading365FilterConfig = {
    scopeType: 'range',
    strategy: 'mensal',
    mixMode: 'exclusive_reading',
    readingPercentage: 100,
    year: 2027,
    startDateIso: '2027-01-01',
    endDateIso: '2027-01-30',
  };
  const scope = resolveReading365Scope(cfg, '2027-01-01');
  assert.equal(scope.dayNumbers.length, 30);
  const summaries = summarizeScopeBooks(scope);
  assert.ok(summaries.some((s) => s.includes('Gênesis 1–50')), `Expected Gênesis 1–50 in ${summaries.join(', ')}`);
  assert.ok(summaries.some((s) => s.includes('Jó 1–42')), `Expected Jó 1–42 in ${summaries.join(', ')}`);
  assert.ok(summaries.some((s) => s.includes('Êxodo 1–10')), `Expected Êxodo 1–10 in ${summaries.join(', ')}`);
  assert.ok(!scope.allowedChapterKeys.has('ex:11'), 'Êxodo 11 should not be inside 01/01–30/01');
});

test('3. Daily, weekly, monthly, and cumulative Reading 365 scopes resolve accurately', () => {
  const day1 = resolveReading365Scope(
    { scopeType: 'day', strategy: 'dia', mixMode: 'exclusive_reading', readingPercentage: 100, year: 2027, day: 1 },
    '2027-01-01'
  );
  assert.deepEqual(day1.dayNumbers, [1]);
  assert.ok(day1.allowedChapterKeys.has('gn:1'));
  assert.ok(day1.allowedChapterKeys.has('gn:2'));

  const week1 = resolveReading365Scope(
    { scopeType: 'week', strategy: 'semanal', mixMode: 'exclusive_reading', readingPercentage: 100, year: 2027, week: 1 },
    '2027-01-01'
  );
  assert.equal(week1.dayNumbers.length, 7);

  const feb = resolveReading365Scope(
    { scopeType: 'month', strategy: 'mensal', mixMode: 'exclusive_reading', readingPercentage: 100, year: 2027, month: 2 },
    '2027-01-01'
  );
  assert.equal(feb.dayNumbers.length, 28);

  const cumulativeFeb = resolveReading365Scope(
    { scopeType: 'month', strategy: 'acumulativa', mixMode: 'cumulative', readingPercentage: 100, year: 2027, month: 2 },
    '2027-01-01'
  );
  assert.equal(cumulativeFeb.dayNumbers.length, 59); // 31 (Jan) + 28 (Feb)
  assert.ok(cumulativeFeb.allowedChapterKeys.has('gn:1'));
});

test('4. Mode A exclusive_reading excludes external chapters while mixed blends proportionally', () => {
  const janConfig: Reading365FilterConfig = {
    scopeType: 'month',
    strategy: 'mensal',
    mixMode: 'exclusive_reading',
    readingPercentage: 100,
    year: 2027,
    month: 1,
  };
  const scope = resolveReading365Scope(janConfig, '2027-01-01');
  const exclusive = filterQuestionsByReading365(SEED_ROLETA_QUESTIONS, scope, janConfig);
  assert.ok(exclusive.readingMatches.length > 0);
  assert.equal(exclusive.generalMatches.length, 0);
  for (const q of exclusive.combinedPool) {
    assert.ok(isQuestionInReadingScope(q, scope), `Question ${q.id} (${q.bibleRef.label}) escaped Reading 365 scope`);
  }

  const mixedConfig: Reading365FilterConfig = {
    ...janConfig,
    mixMode: 'mixed',
    readingPercentage: 70,
  };
  const mixed = filterQuestionsByReading365(SEED_ROLETA_QUESTIONS, scope, mixedConfig, 10);
  assert.ok(mixed.readingMatches.length > 0);
  assert.ok(mixed.generalMatches.length > 0);
  assert.equal(mixed.combinedPool.length, 10);
  const inScopeCount = mixed.combinedPool.filter((q) => isQuestionInReadingScope(q, scope)).length;
  assert.ok(inScopeCount >= 5 && inScopeCount <= 8, `Expected ~70% reading questions, got ${inScopeCount}/10`);
});

test('5. All 26 default categories, 21 modalities, 13 templates, and all 75+ seed questions validate cleanly', () => {
  assert.equal(DEFAULT_ROLETA_CATEGORIES.length, 26);
  assert.ok(DEFAULT_ROLETA_CATEGORIES.some((c) => c.id === 'livros_biblia'));
  assert.ok(DEFAULT_ROLETA_CATEGORIES.some((c) => c.id === 'vida_cotidiana'));
  assert.equal(ROLETA_MODALITIES.length, 21);
  assert.equal(DEFAULT_ROLETA_TEMPLATES.length, 13);
  assert.ok(SEED_ROLETA_QUESTIONS.length >= 75, `Expected >= 75 seed questions, got ${SEED_ROLETA_QUESTIONS.length}`);

  const categoryIds = new Set(DEFAULT_ROLETA_CATEGORIES.map((c) => c.id));
  for (const q of SEED_ROLETA_QUESTIONS) {
    assert.ok(categoryIds.has(q.categoryId), `Unknown categoryId ${q.categoryId} on ${q.id}`);
    const report = validateRoletaQuestion(q, SEED_ROLETA_QUESTIONS);
    assert.equal(
      report.valid,
      true,
      `Seed question ${q.id} failed validation: ${report.issues.map((i) => i.message).join('; ')}`
    );
  }
});

test('6. 7-step validator rejects invalid chapters, unknown books, duplicates, mismatched alternatives, and out-of-scope Reading 365 chapters', () => {
  const invalidChapter = validateRoletaQuestion(
    {
      id: 'bad-ch',
      prompt: 'Qual evento acontece no capítulo 55 de Gênesis?',
      answer: 'Nenhum',
      explanation: 'Gênesis só possui 50 capítulos.',
      bibleRef: { bookId: 'gn', bookName: 'Gênesis', chapter: 55, label: 'Gênesis 55' },
    },
    SEED_ROLETA_QUESTIONS
  );
  assert.equal(invalidChapter.valid, false);
  assert.equal(invalidChapter.stepResults.step1BookChapter, false);

  const unknownBook = validateRoletaQuestion(
    {
      id: 'bad-book',
      prompt: 'O que diz o livro fictício de Hesíodo 1:1?',
      answer: 'Nada',
      explanation: 'Não existe na Bíblia.',
      bibleRef: { bookId: 'xyz', bookName: 'Hesíodo', chapter: 1, label: 'Hesíodo 1' },
    },
    SEED_ROLETA_QUESTIONS
  );
  assert.equal(unknownBook.valid, false);

  const duplicate = validateRoletaQuestion(
    {
      ...SEED_ROLETA_QUESTIONS[0],
      id: 'dup-new-id',
    },
    SEED_ROLETA_QUESTIONS
  );
  assert.equal(duplicate.valid, false);
  assert.equal(duplicate.stepResults.step4NoDuplicates, false);

  const mismatchedAlts = validateRoletaQuestion(
    {
      id: 'bad-alts',
      prompt: 'Quem construiu a arca segundo o livro de Gênesis?',
      answer: 'Noé',
      alternatives: ['Abraão', 'Moisés', 'Davi', 'Josué'],
      explanation: 'Deus ordenou a Noé que construísse a arca.',
      bibleRef: { bookId: 'gn', bookName: 'Gênesis', chapter: 6, verseStart: 14, label: 'Gênesis 6:14' },
    },
    []
  );
  assert.equal(mismatchedAlts.valid, false);
  assert.equal(mismatchedAlts.stepResults.step2AnswerAlignment, false);

  const janScope = resolveReading365Scope(
    { scopeType: 'day', strategy: 'dia', mixMode: 'exclusive_reading', readingPercentage: 100, year: 2027, day: 1 },
    '2027-01-01'
  );
  const outOfScope = validateRoletaQuestion(
    {
      id: 'out-scope',
      prompt: 'Quem pregou no dia de Pentecostes conforme Atos 2?',
      answer: 'Pedro',
      explanation: 'Pedro levantou-se com os onze e pregou em Jerusalém.',
      bibleRef: { bookId: 'at', bookName: 'Atos', chapter: 2, verseStart: 14, label: 'Atos 2:14' },
    },
    [],
    janScope
  );
  assert.equal(outOfScope.valid, false);
  assert.equal(outOfScope.stepResults.step3ReadingScope, false);
});

test('7. Wheel excludes exhausted categories, archived questions, and unapproved drafts', () => {
  const customQuestions: RoletaQuestion[] = [
    { ...SEED_ROLETA_QUESTIONS[0], id: 'q-ok', categoryId: 'casamento', archived: false, approvalStatus: 'approved' },
    { ...SEED_ROLETA_QUESTIONS[1], id: 'q-arch', categoryId: 'familia', archived: true, approvalStatus: 'approved' },
    { ...SEED_ROLETA_QUESTIONS[2], id: 'q-draft', categoryId: 'oracao', archived: false, approvalStatus: 'draft' },
  ];

  const eligible = getEligibleQuestions({
    questions: customQuestions,
    mainMode: 'conhecimento_geral',
    selectedCategoryIds: [],
    difficultyFilter: 'all',
    excludedIds: new Set(),
  });
  assert.deepEqual(
    eligible.map((q) => q.id),
    ['q-ok']
  );

  const sectors = buildWheelSectors({
    categories: DEFAULT_ROLETA_CATEGORIES,
    eligibleQuestions: eligible,
    drawMode: 'category',
    maxSectors: 8,
    mainMode: 'conhecimento_geral',
  });
  const catSectors = sectors.filter((s) => s.kind === 'category');
  assert.equal(catSectors.length, 1);
  assert.equal(catSectors[0].categoryId, 'casamento');
});

test('8. Repetition policies (same_round, same_meeting, same_month, same_year) and override work cleanly', () => {
  const pastRound = createRoletaRound({
    title: 'Rodada Passada',
    eventId: 'evt-1',
    eventDate: '2027-02-12',
    mainMode: 'conhecimento_geral',
    modalityId: 'roleta_tradicional',
    selectedCategoryIds: [],
    difficultyFilter: 'all',
    totalPlannedQuestions: 5,
    timerSec: 30,
    participants: SAMPLE_PARTICIPANTS.slice(0, 2),
    settings: DEFAULT_ROLETA_SETTINGS,
  });
  pastRound.usedQuestionIds = ['q-past-1'];

  const sameRound = getRecentlyUsedQuestionIds([pastRound], ['q-curr'], 'same_round', 'evt-1', '2027-02-12');
  assert.equal(sameRound.has('q-curr'), true);
  assert.equal(sameRound.has('q-past-1'), false);

  const sameMeeting = getRecentlyUsedQuestionIds([pastRound], [], 'same_meeting', 'evt-1', '2027-02-12');
  assert.equal(sameMeeting.has('q-past-1'), true);

  const diffMeetingSameMonth = getRecentlyUsedQuestionIds([pastRound], [], 'same_month', 'evt-2', '2027-02-26');
  assert.equal(diffMeetingSameMonth.has('q-past-1'), true);

  const diffMonthSameYear = getRecentlyUsedQuestionIds([pastRound], [], 'same_year', 'evt-3', '2027-08-10');
  assert.equal(diffMonthSameYear.has('q-past-1'), true);

  // Override ignores excludedIds
  const withOverride = getEligibleQuestions({
    questions: [SEED_ROLETA_QUESTIONS[0]],
    mainMode: 'conhecimento_geral',
    selectedCategoryIds: [],
    difficultyFilter: 'all',
    excludedIds: new Set([SEED_ROLETA_QUESTIONS[0].id]),
    allowRepetitionOverride: true,
  });
  assert.equal(withOverride.length, 1);
});

test('9. Scoring math covers difficulty, bonus, final challenge, speed, streak, hints, wrong penalty, and steal', () => {
  const scoring = { ...DEFAULT_ROLETA_SETTINGS.scoring };

  const easy = computeTurnPoints({
    difficulty: 'facil',
    modalityId: 'roleta_tradicional',
    outcome: 'correct',
    hintsUsed: 0,
    timeRemainingSec: 5,
    timerSec: 30,
    streakBefore: 0,
    scoring,
  });
  assert.equal(easy.pointsAwarded, scoring.facilPoints);

  // Verify hint deduction on a low-point question floors at 1 and never inflates points
  const easyWithHint = computeTurnPoints({
    difficulty: 'facil',
    modalityId: 'roleta_tradicional',
    outcome: 'correct',
    hintsUsed: 2,
    timeRemainingSec: 5,
    timerSec: 30,
    streakBefore: 0,
    scoring,
  });
  assert.equal(easyWithHint.pointsAwarded, 1);

  const hardBonusFastStreak = computeTurnPoints({
    difficulty: 'dificil',
    modalityId: 'pergunta_bonus',
    outcome: 'correct',
    hintsUsed: 1,
    timeRemainingSec: 20,
    timerSec: 30,
    streakBefore: 2, // reaches threshold 3
    scoring,
  });
  // 3 (dificil) + 5 (bonus) + 1 (speed) + 2 (streak) - 1 (1 hint) = 10
  assert.equal(hardBonusFastStreak.pointsAwarded, 10);

  const finalChallenge = computeTurnPoints({
    difficulty: 'intermediaria',
    modalityId: 'grande_desafio_final',
    outcome: 'correct',
    hintsUsed: 0,
    timeRemainingSec: 10,
    timerSec: 30,
    streakBefore: 0,
    scoring,
  });
  // 2 (intermediaria) + 5 (finalChallenge) = 7
  assert.equal(finalChallenge.pointsAwarded, 7);

  const wrongWithPenalty = computeTurnPoints({
    difficulty: 'facil',
    modalityId: 'roleta_tradicional',
    outcome: 'wrong',
    hintsUsed: 0,
    timerSec: 30,
    streakBefore: 1,
    scoring: { ...scoring, enableWrongPenalty: true, wrongPenaltyPoints: 2 },
  });
  assert.equal(wrongWithPenalty.pointsAwarded, -2);

  const steal = computeTurnPoints({
    difficulty: 'intermediaria',
    modalityId: 'desafio_adversario',
    outcome: 'correct',
    hintsUsed: 0,
    timeRemainingSec: 5,
    timerSec: 30,
    streakBefore: 0,
    scoring: { ...scoring, enableAdversarySteal: true, adversaryStealPoints: 2 },
  });
  assert.equal(steal.stolenPoints, 2);
});

test('10. Spouse draw selects individual spouse and eliminateOneWrongAlternative never removes correct answer', () => {
  const s1 = drawRandomSpouseName(SAMPLE_PARTICIPANTS[0], () => 0.1);
  const s2 = drawRandomSpouseName(SAMPLE_PARTICIPANTS[0], () => 0.9);
  assert.equal(s1, 'Carlos');
  assert.equal(s2, 'Mariana');

  const mcq = SEED_ROLETA_QUESTIONS.find((q) => (q.alternatives?.length ?? 0) >= 4)!;
  assert.ok(mcq, 'Expected at least one 4-option seed question');
  const eliminated: string[] = [];
  for (let i = 0; i < 3; i++) {
    const removed = eliminateOneWrongAlternative(mcq, eliminated, () => 0);
    assert.ok(removed, 'Expected a wrong option to be eliminated');
    assert.notEqual(removed.trim().toLowerCase(), mcq.answer.trim().toLowerCase());
    eliminated.push(removed);
  }
  // 4th attempt should return null (only correct answer left)
  assert.equal(eliminateOneWrongAlternative(mcq, eliminated, () => 0), null);
});

test('11. Cooperative mode accumulates collective points and emits no individual ledger unless goalAchieved + awardIndividualOnWin', () => {
  let round = createRoletaRound({
    title: 'Missão Cooperativa',
    eventId: 'evt-coop',
    mainMode: 'conhecimento_geral',
    modalityId: 'rodada_cooperativa',
    selectedCategoryIds: [],
    difficultyFilter: 'all',
    totalPlannedQuestions: 2,
    timerSec: 30,
    participants: SAMPLE_PARTICIPANTS.slice(0, 2),
    settings: DEFAULT_ROLETA_SETTINGS,
    cooperative: {
      enabled: true,
      targetPoints: 3,
      currentPoints: 0,
      targetQuestions: 2,
      awardIndividualOnWin: false,
      goalAchieved: false,
    },
  });

  const hardQ = SEED_ROLETA_QUESTIONS.find((q) => q.difficulty === 'dificil')!;
  round = resolveRoletaTurn({
    round,
    question: hardQ,
    outcome: 'correct',
    scoring: DEFAULT_ROLETA_SETTINGS.scoring,
  });

  assert.ok((round.cooperative?.currentPoints ?? 0) >= 3);
  assert.equal(round.cooperative?.goalAchieved, true);
  assert.equal(round.scores['couple-1'], 0); // collective pool only

  // awardIndividualOnWin is false -> zero individual ledger entries
  assert.equal(buildIdempotentRoletaLedgerEntries(round, DEFAULT_ROLETA_SETTINGS.scoring).length, 0);

  // When awardIndividualOnWin is true and goalAchieved -> emits 1 bonus per registered couple
  const roundWithBonus = {
    ...round,
    cooperative: { ...round.cooperative!, awardIndividualOnWin: true },
  };
  const bonusEntries = buildIdempotentRoletaLedgerEntries(roundWithBonus, DEFAULT_ROLETA_SETTINGS.scoring);
  assert.equal(bonusEntries.length, 2);
  assert.equal(bonusEntries[0].points, DEFAULT_ROLETA_SETTINGS.scoring.cooperativeIndividualBonus);
});

test('12. Battle mode enforces balanced difficulty parity and advances Semifinals -> Final -> Champion', () => {
  let battle = createBattleState(SAMPLE_PARTICIPANTS, 2, true);
  assert.equal(battle.matches.length, 3); // SF1, SF2, Final
  assert.equal(battle.activeMatchId, 'match-sf-1');

  // Balanced parity: both turns 0 and 1 face 'facil'
  assert.equal(getBattleBalancedDifficulty(battle), 'facil');
  battle = recordBattleTurnAndAdvance(battle, 'couple-1', 20);
  assert.equal(getBattleBalancedDifficulty(battle), 'facil');
  battle = recordBattleTurnAndAdvance(battle, 'couple-2', 0);

  // SF1 finished -> couple-1 won -> moved to SF2
  assert.equal(battle.matches[0].winnerId, 'couple-1');
  assert.equal(battle.activeMatchId, 'match-sf-2');

  // SF2 -> couple-4 wins
  battle = recordBattleTurnAndAdvance(battle, 'couple-3', 0);
  battle = recordBattleTurnAndAdvance(battle, 'couple-4', 20);
  assert.equal(battle.matches[1].winnerId, 'couple-4');
  assert.equal(battle.activeMatchId, 'match-final');
  assert.equal(battle.matches[2].participantAId, 'couple-1');
  assert.equal(battle.matches[2].participantBId, 'couple-4');

  // Final -> couple-1 becomes champion
  battle = recordBattleTurnAndAdvance(battle, 'couple-1', 30);
  battle = recordBattleTurnAndAdvance(battle, 'couple-4', 10);
  assert.equal(battle.championId, 'couple-1');
});

test('13. Tiebreaker triggers automatically when top leaders tie at planned end', () => {
  let round = createRoletaRound({
    title: 'Rodada Empatada',
    mainMode: 'conhecimento_geral',
    modalityId: 'roleta_tradicional',
    selectedCategoryIds: [],
    difficultyFilter: 'all',
    totalPlannedQuestions: 2,
    timerSec: 30,
    participants: SAMPLE_PARTICIPANTS.slice(0, 2),
    settings: DEFAULT_ROLETA_SETTINGS,
  });

  const easyQ = SEED_ROLETA_QUESTIONS.find((q) => q.difficulty === 'facil')!;
  round.currentTimerRemaining = 5; // avoid speed bonus variance
  round = resolveRoletaTurn({ round, question: easyQ, outcome: 'correct', scoring: DEFAULT_ROLETA_SETTINGS.scoring });
  round = advanceOrFinishRound(round);
  round.currentTimerRemaining = 5;
  round = resolveRoletaTurn({ round, question: easyQ, outcome: 'correct', scoring: DEFAULT_ROLETA_SETTINGS.scoring });
  const afterTie = advanceOrFinishRound(round);

  assert.equal(afterTie.status, 'tiebreaker');
  assert.deepEqual(afterTie.tiedParticipantIds, ['couple-1', 'couple-2']);
});

test('14. Idempotent Roleta ledger never duplicates points and flows directly into unified GP loyalty leaderboard', () => {
  let round = createRoletaRound({
    title: 'Encontro de Fevereiro',
    eventId: 'evt-feb',
    eventDate: '2027-02-12',
    mainMode: 'conhecimento_geral',
    modalityId: 'roleta_tradicional',
    selectedCategoryIds: [],
    difficultyFilter: 'all',
    totalPlannedQuestions: 1,
    timerSec: 30,
    participants: SAMPLE_PARTICIPANTS.slice(0, 2),
    settings: DEFAULT_ROLETA_SETTINGS,
  });

  const hardQ = SEED_ROLETA_QUESTIONS.find((q) => q.difficulty === 'dificil')!;
  round.currentTimerRemaining = 5;
  round = resolveRoletaTurn({ round, question: hardQ, outcome: 'correct', scoring: DEFAULT_ROLETA_SETTINGS.scoring });

  const entriesFirstSync = buildIdempotentRoletaLedgerEntries(round, DEFAULT_ROLETA_SETTINGS.scoring);
  const entriesSecondSync = buildIdempotentRoletaLedgerEntries(round, DEFAULT_ROLETA_SETTINGS.scoring);
  assert.equal(entriesFirstSync.length, 1);
  assert.equal(entriesFirstSync[0].idempotencyKey, entriesSecondSync[0].idempotencyKey);

  // Merge twice into AttendanceRecord.roletaLedger (simulating reload/re-sync)
  const roletaLedger: Record<string, typeof entriesFirstSync[0]> = {};
  for (const e of [...entriesFirstSync, ...entriesSecondSync]) {
    roletaLedger[e.idempotencyKey] = e;
  }
  assert.equal(Object.keys(roletaLedger).length, 1);

  const couples: GroupCouple[] = [
    {
      id: 'couple-1',
      names: 'Carlos & Mariana',
      active: true,
      joinedDate: '2027-01-01',
    },
    {
      id: 'couple-2',
      names: 'André & Patrícia',
      active: true,
      joinedDate: '2027-01-01',
    },
  ];

  const events: CalendarEvent[] = [
    {
      id: 'evt-feb',
      date: '2027-02-12',
      category: 'study',
      label: 'Reunião de Casais',
      title: 'Reunião de Casais',
      time: '19:30',
      location: 'Casa do GP',
      host: 'Carlos & Mariana',
      notes: '',
      checklist: [],
    },
  ];

  const attendance: AttendanceMap = {
    'evt-feb': {
      eventId: 'evt-feb',
      presentCoupleIds: ['couple-1', 'couple-2'],
      visitorsCount: 0,
      completed: true,
      roletaLedger,
    },
  };

  const leaderboard = computeLoyaltyLeaderboard(
    couples,
    events,
    attendance,
    DEFAULT_LOYALTY_CONFIG,
    'all'
  );
  const c1 = leaderboard.find((r) => r.coupleId === 'couple-1')!;
  const c2 = leaderboard.find((r) => r.coupleId === 'couple-2')!;
  assert.equal(c1.roletaPoints, 3);
  assert.equal(c2.roletaPoints, 0);
  assert.equal(c1.totalPoints - c2.totalPoints, 3);

  // Verify drawQuestionForTurn works seamlessly
  const drawn = drawQuestionForTurn({
    eligibleQuestions: SEED_ROLETA_QUESTIONS,
    roundModalityId: 'roleta_tradicional',
    turnsPlayedCount: 0,
    rng: () => 0.25,
  });
  assert.ok(drawn?.question);
});

test('15. Standardized Christian nomenclature is preserved in modalities, templates, scoring breakdown, and bracket labels', () => {
  const battleMod = ROLETA_MODALITIES.find((m) => m.id === 'batalha_casais');
  assert.equal(battleMod?.name, 'Desafio entre Equipes');
  assert.equal(battleMod?.shortName, 'Desafio entre equipes');

  const battleTpl = DEFAULT_ROLETA_TEMPLATES.find((t) => t.id === 'tpl-batalha-casais');
  assert.equal(battleTpl?.name, 'Desafio entre Equipes');

  const finalTpl = DEFAULT_ROLETA_TEMPLATES.find((t) => t.id === 'tpl-grande-final');
  assert.equal(finalTpl?.name, 'Desafio de Encerramento');

  const bracket = createBattleState(SAMPLE_PARTICIPANTS, 2, true);
  assert.equal(bracket.matches[2]?.label, 'Desafio de Encerramento');

  const wrongRes = computeTurnPoints({
    difficulty: 'facil',
    modalityId: 'roleta_tradicional',
    outcome: 'wrong',
    hintsUsed: 0,
    timerSec: 30,
    streakBefore: 0,
    scoring: { ...DEFAULT_ROLETA_SETTINGS.scoring, enableWrongPenalty: true, wrongPenaltyPoints: 2 },
  });
  assert.ok(
    wrongRes.breakdown.some((line) => line.includes('Desafio adicional por erro')),
    `Expected standardized breakdown, got: ${wrongRes.breakdown.join('; ')}`
  );
});


import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROLETA_SPECIAL_RESOURCES,
  SPECIAL_RESOURCE_BY_ID,
  prepareShuffledAlternatives,
  createInitialSpecialResourceState,
  drawFairSpecialResource,
  computeSpecialResourcePoints,
  computeSpecialResourceTimer,
  buildMenVsWomenTeams,
  moveMemberBetweenTeams,
  createMenVsWomenState,
  pickNextTeamRepresentative,
} from './roletaShuffle';
import {
  createRoletaRound,
  createBattleState,
  applyDrawnQuestionToRound,
  resolveRoletaTurn,
  advanceOrFinishRound,
} from './roletaEngine';
import { validateRoletaQuestion } from './roletaValidation';
import {
  correctTurnOutcomeAndPoints,
  annulTurn,
  restoreTurn,
} from './roletaCorrections';
import {
  DEFAULT_ROLETA_SETTINGS,
  SEED_ROLETA_QUESTIONS,
} from '../data/roletaSeed';
import type { GroupCouple } from '../types/calendar';
import type { RoletaParticipant, RoletaQuestion } from '../types/roleta';

function createSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function makeSampleQuestion(overrides: Partial<RoletaQuestion> = {}): RoletaQuestion {
  return {
    id: overrides.id ?? 'q-sample-1',
    categoryId: overrides.categoryId ?? 'conhecimentos_biblicos',
    modalityId: overrides.modalityId ?? 'roleta_tradicional',
    difficulty: overrides.difficulty ?? 'intermediaria',
    prompt: overrides.prompt ?? 'Quem construiu a arca segundo o livro de Gênesis?',
    alternatives: overrides.alternatives ?? ['Noé', 'Abraão', 'Moisés', 'Davi'],
    answer: overrides.answer ?? 'Noé',
    bibleRef: overrides.bibleRef ?? {
      bookId: 'gn',
      bookName: 'Gênesis',
      chapter: 6,
      verseStart: 14,
      label: 'Gênesis 6:14',
    },
    explanation: overrides.explanation ?? 'Deus instruiu Noé a construir a arca de madeira de gofer.',
    practicalApplication: overrides.practicalApplication ?? 'Obedecer à direção de Deus protege nossa família.',
    bibleVersion: overrides.bibleVersion ?? 'ARA',
    origin: overrides.origin ?? 'seed',
    approvalStatus: overrides.approvalStatus ?? 'approved',
    createdBy: overrides.createdBy ?? 'Guia',
    createdAt: overrides.createdAt ?? '2026-01-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-01-01T00:00:00.000Z',
  };
}

const SAMPLE_COUPLES: GroupCouple[] = [
  {
    id: 'c-1',
    names: 'Carlos e Ana',
    spouse1: { name: 'Carlos', birthDate: '1988-03-10' },
    spouse2: { name: 'Ana', birthDate: '1990-07-15' },
    active: true,
  },
  {
    id: 'c-2',
    names: 'Pedro e Mariana',
    spouse1: { name: 'Pedro', birthDate: '1985-05-20' },
    spouse2: { name: 'Mariana', birthDate: '1987-11-02' },
    active: true,
  },
  {
    id: 'c-3',
    names: 'Lucas e Beatriz',
    spouse1: { name: 'Lucas', birthDate: '1991-01-12' },
    spouse2: { name: 'Beatriz', birthDate: '1992-09-25' },
    active: true,
  },
  {
    id: 'c-inactive',
    names: 'Marcos e Julia',
    spouse1: { name: 'Marcos', birthDate: '1980-02-01' },
    spouse2: { name: 'Julia', birthDate: '1982-04-04' },
    active: false,
  },
];

// 1. Balanced shuffle across 200 turns
test('prepareShuffledAlternatives distributes correct answer across A/B/C/D without >2 consecutive repeats', () => {
  const rng = createSeededRng(12345);
  const question = makeSampleQuestion();
  const counts = [0, 0, 0, 0];
  let recent: number[] = [];
  let maxConsecutive = 1;
  let currentStreak = 0;
  let lastIndex = -1;

  for (let i = 0; i < 200; i += 1) {
    const result = prepareShuffledAlternatives(question, recent, rng);
    assert.equal(result.shuffledAlternatives.length, 4);
    assert.equal(result.shuffledAlternatives[result.correctIndex], question.answer);
    assert.equal(result.correctLetter, ['A', 'B', 'C', 'D'][result.correctIndex]);
    counts[result.correctIndex] += 1;

    if (result.correctIndex === lastIndex) {
      currentStreak += 1;
      maxConsecutive = Math.max(maxConsecutive, currentStreak);
    } else {
      lastIndex = result.correctIndex;
      currentStreak = 1;
    }
    recent = result.nextRecentPositions;
  }

  for (let slot = 0; slot < 4; slot += 1) {
    const ratio = counts[slot] / 200;
    assert.ok(
      ratio >= 0.15 && ratio <= 0.35,
      `Slot ${slot} ratio ${ratio.toFixed(3)} out of balanced range [0.15, 0.35]`,
    );
  }
  assert.ok(maxConsecutive <= 2, `Expected max consecutive <= 2, got ${maxConsecutive}`);
});

// 2. AI-generated question alternative shuffling eliminates index-0 bias
test('AI-generated questions with answer initially at index 0 are evenly shuffled across all slots', () => {
  const rng = createSeededRng(98765);
  const counts = [0, 0, 0, 0];
  let recent: number[] = [];

  for (let i = 0; i < 80; i += 1) {
    const aiQuestion = makeSampleQuestion({
      id: `ai-q-${i}`,
      origin: 'ia',
      alternatives: ['Resposta Correta IA', 'Distrator 1', 'Distrator 2', 'Distrator 3'],
      answer: 'Resposta Correta IA',
    });
    const res = prepareShuffledAlternatives(aiQuestion, recent, rng);
    assert.equal(res.shuffledAlternatives[res.correctIndex], 'Resposta Correta IA');
    counts[res.correctIndex] += 1;
    recent = res.nextRecentPositions;
  }

  for (let slot = 0; slot < 4; slot += 1) {
    assert.ok(counts[slot] >= 10, `Expected slot ${slot} >= 10, got ${counts[slot]}`);
    assert.ok(counts[slot] <= 32, `Expected slot ${slot} <= 32, got ${counts[slot]}`);
  }
});

// 3. Homens x Mulheres rosters, rotation, rebound, and automatic tiebreaker
test('Homens x Mulheres team building, manual move, representative rotation, rebound, and tiebreaker', () => {
  const rosters = buildMenVsWomenTeams(SAMPLE_COUPLES);
  assert.equal(rosters.homens.length, 3);
  assert.equal(rosters.mulheres.length, 3);
  assert.ok(!rosters.homens.some((m) => m.name === 'Marcos'));
  assert.ok(!rosters.mulheres.some((m) => m.name === 'Julia'));

  // Move Carlos from Homens to Mulheres and back
  const carlosId = rosters.homens[0].id;
  const moved = moveMemberBetweenTeams(rosters, carlosId);
  assert.equal(moved.homens.length, 2);
  assert.equal(moved.mulheres.length, 4);
  const movedBack = moveMemberBetweenTeams(moved, carlosId);
  assert.equal(movedBack.homens.length, 3);
  assert.equal(movedBack.mulheres.length, 3);

  // Representative rotation visits every member before repeating
  const mvwInitial = createMenVsWomenState({
    homens: rosters.homens,
    mulheres: rosters.mulheres,
    representativeMode: 'auto',
    alternateTeamsPerRound: true,
    allowOpponentRebound: true,
  });
  const seenHomens = new Set<string>();
  let state = mvwInitial;
  for (let i = 0; i < 3; i += 1) {
    const pick = pickNextTeamRepresentative(state, 'homens', createSeededRng(10 + i));
    assert.ok(pick.member);
    seenHomens.add(pick.member!.id);
    state = {
      ...state,
      usedRepresentativeIds: {
        ...state.usedRepresentativeIds,
        homens: pick.nextUsedIds,
      },
    };
  }
  assert.equal(seenHomens.size, 3);

  // Full round flow with rebound and tiebreaker
  const participants: RoletaParticipant[] = [
    { id: 'team-homens', name: 'Equipe Homens' },
    { id: 'team-mulheres', name: 'Equipe Mulheres' },
  ];

  let round = createRoletaRound({
    title: 'Desafio Homens x Mulheres',
    mainMode: 'conhecimento_geral',
    modalityId: 'homens_vs_mulheres',
    selectedCategoryIds: ['conhecimentos_biblicos'],
    difficultyFilter: 'all',
    totalPlannedQuestions: 2,
    timerSec: 45,
    participants,
    settings: DEFAULT_ROLETA_SETTINGS,
    menVsWomen: mvwInitial,
  });

  const q1 = makeSampleQuestion({ id: 'q-mvw-1', difficulty: 'intermediaria' });
  const q2 = makeSampleQuestion({ id: 'q-mvw-2', difficulty: 'intermediaria' });
  const q3 = makeSampleQuestion({ id: 'q-mvw-3', difficulty: 'intermediaria' });

  // Turn 1: Homens answer correctly (+2 pts)
  round = applyDrawnQuestionToRound({
    round,
    question: q1,
    effectiveModalityId: 'homens_vs_mulheres',
    drawnTeamId: 'homens',
    rng: createSeededRng(1),
  });
  assert.equal(round.menVsWomen?.activeTeam, 'homens');
  assert.ok(round.menVsWomen?.activeRepresentativeName);

  const baseScoring = { ...DEFAULT_ROLETA_SETTINGS.scoring, speedBonusPoints: 0 };

  round = resolveRoletaTurn({
    round,
    question: q1,
    outcome: 'correct',
    scoring: baseScoring,
    selectedAnswerText: q1.answer,
  });
  assert.equal(round.menVsWomen?.teamStats.homens.points, 2);
  assert.equal(round.menVsWomen?.teamStats.homens.correct, 1);

  // Turn 2: Homens miss, Mulheres steal via Direito de Resposta (rebound -> +2 pts, tied 2x2)
  round = applyDrawnQuestionToRound({
    round,
    question: q2,
    effectiveModalityId: 'homens_vs_mulheres',
    drawnTeamId: 'homens',
    rng: createSeededRng(2),
  });
  round = resolveRoletaTurn({
    round,
    question: q2,
    outcome: 'correct',
    scoring: baseScoring,
    selectedAnswerText: q2.answer,
    isRebound: true,
    reboundTeamId: 'mulheres',
  });
  assert.equal(round.menVsWomen?.teamStats.homens.wrong, 1);
  assert.equal(round.menVsWomen?.teamStats.mulheres.points, 2);
  assert.equal(round.menVsWomen?.teamStats.mulheres.correct, 1);

  // Advance triggers automatic tiebreaker because 2 == 2 after 2 planned questions
  round = advanceOrFinishRound(round);
  assert.equal(round.status, 'tiebreaker');
  assert.equal(round.menVsWomen?.tiebreakerActive, true);

  // Tiebreaker turn won by Mulheres
  round = applyDrawnQuestionToRound({
    round,
    question: q3,
    effectiveModalityId: 'homens_vs_mulheres',
    drawnTeamId: 'mulheres',
    rng: createSeededRng(3),
  });
  round = resolveRoletaTurn({
    round,
    question: q3,
    outcome: 'correct',
    scoring: DEFAULT_ROLETA_SETTINGS.scoring,
    selectedAnswerText: q3.answer,
  });
  round = advanceOrFinishRound(round);
  assert.equal(round.status, 'finished');
  assert.equal(round.menVsWomen?.tiebreakerWinner, 'mulheres');
  assert.ok(typeof round.durationSeconds === 'number' && round.durationSeconds >= 0);
});

// 4. Couple-vs-Couple joint (conjunto) vs individual spouse rotation
test('Couple-vs-Couple respects conjunto vs individual spouse answer modes', () => {
  const coupleParticipants: RoletaParticipant[] = [
    {
      id: 'p-c1',
      coupleId: 'c-1',
      name: 'Carlos e Ana',
      spouse1Name: 'Carlos',
      spouse2Name: 'Ana',
    },
    {
      id: 'p-c2',
      coupleId: 'c-2',
      name: 'Pedro e Mariana',
      spouse1Name: 'Pedro',
      spouse2Name: 'Mariana',
    },
  ];
  const battle = createBattleState(coupleParticipants, 4, false);
  const q = makeSampleQuestion({ id: 'q-couple-1' });

  const jointRound = createRoletaRound({
    title: 'Casais Conjunto',
    mainMode: 'conhecimento_geral',
    modalityId: 'batalha_casais',
    selectedCategoryIds: ['conhecimentos_biblicos'],
    difficultyFilter: 'all',
    totalPlannedQuestions: 4,
    timerSec: 45,
    participants: coupleParticipants,
    settings: DEFAULT_ROLETA_SETTINGS,
    battle,
    coupleAnswerMode: 'conjunto',
  });
  const revealedJoint = applyDrawnQuestionToRound({
    round: jointRound,
    question: q,
    effectiveModalityId: 'batalha_casais',
    rng: createSeededRng(7),
  });
  assert.equal(revealedJoint.currentSpouseName, undefined);

  const individualRound = createRoletaRound({
    title: 'Casais Individual',
    mainMode: 'conhecimento_geral',
    modalityId: 'batalha_casais',
    selectedCategoryIds: ['conhecimentos_biblicos'],
    difficultyFilter: 'all',
    totalPlannedQuestions: 4,
    timerSec: 45,
    participants: coupleParticipants,
    settings: DEFAULT_ROLETA_SETTINGS,
    battle,
    coupleAnswerMode: 'individual',
  });
  const revealedInd = applyDrawnQuestionToRound({
    round: individualRound,
    question: q,
    effectiveModalityId: 'batalha_casais',
    rng: createSeededRng(7),
  });
  assert.ok(
    revealedInd.currentSpouseName === 'Carlos' || revealedInd.currentSpouseName === 'Ana',
    `Expected spouse1 or spouse2 name, got ${revealedInd.currentSpouseName}`,
  );
});

// 5. All 8 Special Resources: points, timer, and fairness cap
test('All 8 special resources compute points/timers accurately and enforce fairness balance', () => {
  assert.equal(ROLETA_SPECIAL_RESOURCES.length, 8);
  for (const r of ROLETA_SPECIAL_RESOURCES) {
    assert.equal(SPECIAL_RESOURCE_BY_ID[r.id]?.id, r.id);
  }

  assert.equal(computeSpecialResourcePoints(2, 'dobro_pontos').finalPoints, 4);
  assert.equal(computeSpecialResourcePoints(2, 'desafio_surpresa').finalPoints, 4);
  assert.equal(computeSpecialResourcePoints(2, 'pergunta_relampago').finalPoints, 3);
  assert.equal(computeSpecialResourcePoints(2, null).finalPoints, 2);

  assert.equal(computeSpecialResourceTimer(40, 'pergunta_relampago'), 20);
  assert.equal(computeSpecialResourceTimer(20, 'pergunta_relampago'), 15);
  assert.equal(computeSpecialResourceTimer(45, 'dobro_pontos'), 45);

  // Fairness cap: blocks owner who already has >=2 more uses than lowest owner
  const baseState = createInitialSpecialResourceState(true, 'aleatorio');
  const skewedState = {
    ...baseState,
    usageCountByOwner: { team_homens: 2, team_mulheres: 0 },
  };
  const blocked = drawFairSpecialResource(
    skewedState,
    'team_homens',
    ['team_homens', 'team_mulheres'],
    createSeededRng(99),
  );
  assert.equal(blocked.blockedByFairness, true);
  assert.equal(blocked.resourceId, null);

  const allowed = drawFairSpecialResource(
    skewedState,
    'team_mulheres',
    ['team_homens', 'team_mulheres'],
    createSeededRng(99),
  );
  assert.equal(allowed.blockedByFairness, false);
  assert.ok(allowed.resourceId !== null);
});

// 6. Strict currentTurnNonce idempotency guard
test('resolveRoletaTurn enforces strict currentTurnNonce idempotency against double scoring', () => {
  const participants: RoletaParticipant[] = [
    { id: 'p-1', name: 'Casal Alfa' },
  ];
  let round = createRoletaRound({
    title: 'Teste Idempotência',
    mainMode: 'conhecimento_geral',
    modalityId: 'roleta_tradicional',
    selectedCategoryIds: ['conhecimentos_biblicos'],
    difficultyFilter: 'all',
    totalPlannedQuestions: 3,
    timerSec: 45,
    participants,
    settings: DEFAULT_ROLETA_SETTINGS,
  });
  const q = makeSampleQuestion({ id: 'q-idem-1', difficulty: 'intermediaria' });
  round = applyDrawnQuestionToRound({
    round,
    question: q,
    effectiveModalityId: 'roleta_tradicional',
    rng: createSeededRng(5),
  });
  const nonceBefore = round.currentTurnNonce;
  const baseScoring = { ...DEFAULT_ROLETA_SETTINGS.scoring, speedBonusPoints: 0 };
  const afterFirst = resolveRoletaTurn({
    round,
    question: q,
    outcome: 'correct',
    scoring: baseScoring,
    selectedAnswerText: q.answer,
  });
  assert.equal(afterFirst.turns.length, 1);
  assert.equal(afterFirst.scores['p-1'], 2);

  // Simulate duplicate submission with same turnNonce already recorded
  const staleDuplicateAttempt = resolveRoletaTurn({
    round: { ...afterFirst, currentTurnNonce: nonceBefore },
    question: q,
    outcome: 'correct',
    scoring: baseScoring,
    selectedAnswerText: q.answer,
  });
  assert.equal(staleDuplicateAttempt.turns.length, 1);
  assert.equal(staleDuplicateAttempt.scores['p-1'], 2);
});

// 7. Reload / JSON serialization preserves shuffled alternatives and turn state
test('Active round JSON round-trip preserves shuffled alternatives, correctIndex, recent positions, and nonce', () => {
  const participants: RoletaParticipant[] = [
    { id: 'p-1', name: 'Casal Beta' },
  ];
  let round = createRoletaRound({
    title: 'Teste Reload',
    mainMode: 'conhecimento_geral',
    modalityId: 'roleta_tradicional',
    selectedCategoryIds: ['conhecimentos_biblicos'],
    difficultyFilter: 'all',
    totalPlannedQuestions: 3,
    timerSec: 45,
    participants,
    settings: DEFAULT_ROLETA_SETTINGS,
  });
  const q = makeSampleQuestion({ id: 'q-reload-1' });
  round = applyDrawnQuestionToRound({
    round,
    question: q,
    effectiveModalityId: 'roleta_tradicional',
    rng: createSeededRng(42),
  });

  const restored = JSON.parse(JSON.stringify(round));
  assert.deepEqual(restored.currentShuffledAlternatives, round.currentShuffledAlternatives);
  assert.equal(restored.currentCorrectIndex, round.currentCorrectIndex);
  assert.deepEqual(restored.recentCorrectPositions, round.recentCorrectPositions);
  assert.equal(restored.currentTurnNonce, round.currentTurnNonce);
});

// 8. Strict validation blocks duplicate, blank, and mismatched alternatives
test('validateRoletaQuestion blocks blank, duplicate, and mismatched alternatives', () => {
  const duplicateAlts = validateRoletaQuestion(
    makeSampleQuestion({
      id: 'q-val-dup',
      prompt: 'Qual o nome do primeiro rei de Israel segundo 1 Samuel?',
      alternatives: ['Saul', 'Saul', 'Davi', 'Salomão'],
      answer: 'Saul',
    }),
    SEED_ROLETA_QUESTIONS,
  );
  assert.equal(duplicateAlts.valid, false);
  assert.ok(duplicateAlts.issues.some((i) => i.code === 'ALTERNATIVES_MISMATCH'));

  const blankAlts = validateRoletaQuestion(
    makeSampleQuestion({
      id: 'q-val-blank',
      prompt: 'Qual o nome do primeiro rei de Israel segundo 1 Samuel?',
      alternatives: ['Saul', '   ', 'Davi', 'Salomão'],
      answer: 'Saul',
    }),
    SEED_ROLETA_QUESTIONS,
  );
  assert.equal(blankAlts.valid, false);

  const mismatchedAnswer = validateRoletaQuestion(
    makeSampleQuestion({
      id: 'q-val-mismatch',
      prompt: 'Qual o nome do primeiro rei de Israel segundo 1 Samuel?',
      alternatives: ['Davi', 'Salomão', 'Josias', 'Ezequias'],
      answer: 'Saul',
    }),
    SEED_ROLETA_QUESTIONS,
  );
  assert.equal(mismatchedAnswer.valid, false);
  assert.ok(mismatchedAnswer.issues.some((i) => i.code === 'ALTERNATIVES_MISMATCH'));
});

// 9. Audited correction integrity (correct, annul, restore)
test('Audited corrections recalculate participant scores and emit audit entries cleanly', () => {
  const participants: RoletaParticipant[] = [
    { id: 'p-1', name: 'Casal Gama' },
  ];
  let round = createRoletaRound({
    title: 'Teste Auditoria',
    mainMode: 'conhecimento_geral',
    modalityId: 'roleta_tradicional',
    selectedCategoryIds: ['conhecimentos_biblicos'],
    difficultyFilter: 'all',
    totalPlannedQuestions: 3,
    timerSec: 45,
    participants,
    settings: DEFAULT_ROLETA_SETTINGS,
  });
  const q = makeSampleQuestion({ id: 'q-audit-1', difficulty: 'intermediaria' });
  round = applyDrawnQuestionToRound({
    round,
    question: q,
    effectiveModalityId: 'roleta_tradicional',
    rng: createSeededRng(11),
  });
  round = resolveRoletaTurn({
    round,
    question: q,
    outcome: 'wrong',
    scoring: DEFAULT_ROLETA_SETTINGS.scoring,
    selectedAnswerText: 'Abraão',
  });
  assert.equal(round.scores['p-1'], 0);
  const turnId = round.turns[0].turnId;

  const corrected = correctTurnOutcomeAndPoints({
    round,
    turnId,
    newOutcome: 'correct',
    newPoints: 2,
    reason: 'Resposta confirmada oralmente pelo guia',
    actor: 'Guia',
  });
  assert.equal(corrected.round.scores['p-1'], 2);
  assert.equal(corrected.round.turns[0].outcome, 'correct');
  assert.ok(Boolean(corrected.auditEntry.action));

  const annulled = annulTurn({
    round: corrected.round,
    turnId,
    reason: 'Pergunta repetida na reunião',
    actor: 'Guia',
  });
  assert.equal(annulled.round.scores['p-1'], 0);
  assert.equal(annulled.round.turns[0].annulled, true);

  const restored = restoreTurn({
    round: annulled.round,
    turnId,
    reason: 'Confirmada como válida após revisão',
    actor: 'Guia',
  });
  assert.equal(restored.round.scores['p-1'], 2);
  assert.equal(restored.round.turns[0].annulled, false);
});

import { ROLETA_MODALITY_BY_ID, ROLETA_MODALITIES } from '../data/roletaSeed';
import {
  BattleMatch,
  BattleState,
  CooperativeState,
  MenVsWomenState,
  MenVsWomenTeamId,
  Reading365FilterConfig,
  RepetitionPolicy,
  ResolvedReading365Scope,
  RoletaActiveRound,
  RoletaCategory,
  RoletaDifficulty,
  RoletaMainMode,
  RoletaModalityId,
  RoletaParticipant,
  RoletaQuestion,
  RoletaScoreLedgerEntry,
  RoletaScoringSettings,
  RoletaSettings,
  RoletaTurnOutcome,
  RoletaTurnRecord,
  RoundSpecialResourceState,
  WheelDrawMode,
} from '../types/roleta';
import { isQuestionInReadingScope } from './roletaReading365';
import {
  computeSpecialResourcePoints,
  computeSpecialResourceTimer,
  createInitialSpecialResourceState,
  getEffectiveSpecialResourceId,
  pickNextTeamRepresentative,
  prepareShuffledAlternatives,
} from './roletaShuffle';

export interface WheelSector {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  kind: 'category' | 'modality' | 'full' | 'team';
  categoryId?: string;
  modalityId?: RoletaModalityId;
  teamId?: MenVsWomenTeamId;
  weight: number;
  availableQuestionsCount: number;
}

/**
 * Builds alternating Homens (royal blue) vs. Mulheres (warm rose/burgundy) sectors
 * for the live Team Challenge spin wheel.
 */
export function buildTeamWheelSectors(availableQuestionsCount: number): WheelSector[] {
  const safeCount = Math.max(1, availableQuestionsCount);
  const slices: Array<{ id: string; teamId: MenVsWomenTeamId; label: string; shortLabel: string; color: string }> = [
    { id: 'team-homens-1', teamId: 'homens', label: 'Equipe Homens', shortLabel: 'HOMENS', color: '#1d4ed8' },
    { id: 'team-mulheres-1', teamId: 'mulheres', label: 'Equipe Mulheres', shortLabel: 'MULHERES', color: '#be185d' },
    { id: 'team-homens-2', teamId: 'homens', label: 'Equipe Homens', shortLabel: 'HOMENS', color: '#2563eb' },
    { id: 'team-mulheres-2', teamId: 'mulheres', label: 'Equipe Mulheres', shortLabel: 'MULHERES', color: '#9d174d' },
    { id: 'team-homens-3', teamId: 'homens', label: 'Equipe Homens', shortLabel: 'HOMENS', color: '#1e40af' },
    { id: 'team-mulheres-3', teamId: 'mulheres', label: 'Equipe Mulheres', shortLabel: 'MULHERES', color: '#db2777' },
    { id: 'team-homens-4', teamId: 'homens', label: 'Equipe Homens', shortLabel: 'HOMENS', color: '#1d4ed8' },
    { id: 'team-mulheres-4', teamId: 'mulheres', label: 'Equipe Mulheres', shortLabel: 'MULHERES', color: '#be185d' },
  ];
  return slices.map((s) => ({
    ...s,
    kind: 'team',
    weight: 1,
    availableQuestionsCount: safeCount,
  }));
}

export function createDeterministicId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

/**
 * Collects question IDs that must be excluded based on the active repetition policy.
 */
export function getRecentlyUsedQuestionIds(
  history: RoletaActiveRound[],
  currentUsedIds: string[],
  policy: RepetitionPolicy,
  currentEventId?: string,
  currentDateIso?: string
): Set<string> {
  const used = new Set<string>(currentUsedIds);
  if (policy === 'same_round') return used;

  const refDate = currentDateIso || new Date().toISOString().slice(0, 10);
  const refMonth = refDate.slice(0, 7); // YYYY-MM
  const refYear = refDate.slice(0, 4); // YYYY

  for (const round of history) {
    const roundDate = round.eventDate || round.createdAt.slice(0, 10);
    if (policy === 'same_meeting') {
      if (currentEventId && round.eventId === currentEventId) {
        round.usedQuestionIds.forEach((id) => used.add(id));
      } else if (!currentEventId && roundDate === refDate) {
        round.usedQuestionIds.forEach((id) => used.add(id));
      }
    } else if (policy === 'same_month') {
      if (roundDate.slice(0, 7) === refMonth) {
        round.usedQuestionIds.forEach((id) => used.add(id));
      }
    } else if (policy === 'same_year') {
      if (roundDate.slice(0, 4) === refYear) {
        round.usedQuestionIds.forEach((id) => used.add(id));
      }
    }
  }

  return used;
}

/**
 * Returns eligible approved, non-archived questions for a round context.
 */
export function getEligibleQuestions(params: {
  questions: RoletaQuestion[];
  mainMode: RoletaMainMode;
  selectedCategoryIds: string[];
  difficultyFilter: 'all' | RoletaDifficulty;
  excludedIds: Set<string>;
  allowRepetitionOverride?: boolean;
  readingScope?: ResolvedReading365Scope | null;
  readingConfig?: Reading365FilterConfig | null;
  activeCategoryIds?: Set<string>;
}): RoletaQuestion[] {
  const {
    questions,
    mainMode,
    selectedCategoryIds,
    difficultyFilter,
    excludedIds,
    allowRepetitionOverride,
    readingScope,
    readingConfig,
    activeCategoryIds,
  } = params;

  const selectedSet = new Set(selectedCategoryIds);

  return questions.filter((q) => {
    if (q.archived || q.approvalStatus !== 'approved') return false;
    if (!allowRepetitionOverride && excludedIds.has(q.id)) return false;
    if (activeCategoryIds && !activeCategoryIds.has(q.categoryId)) return false;
    if (selectedSet.size > 0 && mainMode === 'conhecimento_geral' && !selectedSet.has(q.categoryId)) {
      return false;
    }
    if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;

    if (mainMode === 'leitura365' && readingScope) {
      const strictReading =
        !readingConfig ||
        readingConfig.mixMode === 'exclusive_reading' ||
        readingConfig.mixMode === 'cumulative';
      if (strictReading && !isQuestionInReadingScope(q, readingScope)) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Builds wheel sectors dynamically, automatically removing exhausted categories/modalities
 * so the wheel never lands on an empty sector.
 */
export function buildWheelSectors(params: {
  categories: RoletaCategory[];
  eligibleQuestions: RoletaQuestion[];
  drawMode: WheelDrawMode;
  maxSectors: number;
  selectedCategoryIds?: string[];
  mainMode: RoletaMainMode;
}): WheelSector[] {
  const { categories, eligibleQuestions, drawMode, maxSectors, selectedCategoryIds, mainMode } = params;
  const clampedMax = Math.max(4, Math.min(12, maxSectors || 8));

  if (drawMode === 'modality') {
    const sectors: WheelSector[] = [];
    // Prioritize interactive modalities that fit live group spins
    const modalityCandidates = ROLETA_MODALITIES.filter(
      (m) => m.id !== 'batalha_casais' && m.id !== 'rodada_cooperativa' && m.id !== 'homens_vs_mulheres'
    );
    for (const mod of modalityCandidates) {
      const exactMatches = eligibleQuestions.filter((q) => q.modalityId === mod.id);
      const count = exactMatches.length > 0 ? exactMatches.length : eligibleQuestions.length;
      if (count <= 0) continue;
      sectors.push({
        id: `mod-${mod.id}`,
        label: mod.name,
        shortLabel: mod.shortName,
        color: mod.accentColor,
        kind: 'modality',
        modalityId: mod.id,
        weight: 1,
        availableQuestionsCount: count,
      });
      if (sectors.length >= clampedMax) break;
    }
    return sectors;
  }

  // Category or Full mode: build from active categories that still have eligible questions
  const selectedSet = new Set(selectedCategoryIds ?? []);
  const activeCategories = categories.filter((c) => {
    if (!c.active) return false;
    if (mainMode === 'conhecimento_geral' && selectedSet.size > 0 && !selectedSet.has(c.id)) {
      return false;
    }
    return true;
  });

  const categorySectors: WheelSector[] = [];
  for (const cat of activeCategories) {
    const count = eligibleQuestions.filter((q) => q.categoryId === cat.id).length;
    if (count <= 0) continue;
    categorySectors.push({
      id: `cat-${cat.id}`,
      label: cat.name,
      shortLabel: cat.name.length > 18 ? `${cat.name.slice(0, 16)}…` : cat.name,
      color: cat.color,
      kind: drawMode === 'full' ? 'full' : 'category',
      categoryId: cat.id,
      weight: Math.max(1, Math.min(5, cat.priority || 1)),
      availableQuestionsCount: count,
    });
  }

  // Sort by highest question availability & priority so the wheel stays rich and varied
  const sorted = categorySectors.sort(
    (a, b) => b.availableQuestionsCount - a.availableQuestionsCount || b.weight - a.weight
  );

  // If in Reading 365 mode and fewer than 4 categories have questions, distribute sectors across available modalities/specials
  if (sorted.length < 4 && eligibleQuestions.length > 0) {
    const fallbackMods: RoletaModalityId[] = [
      'especial_leitura_365',
      'pergunta_com_pistas',
      'verdadeiro_ou_falso',
      'passa_ou_repassa',
      'pergunta_bonus',
      'desafio_relampago',
    ];
    for (const modId of fallbackMods) {
      if (sorted.length >= Math.min(6, clampedMax)) break;
      const mod = ROLETA_MODALITY_BY_ID[modId];
      if (!mod) continue;
      sorted.push({
        id: `mod-${mod.id}-${sorted.length}`,
        label: mod.name,
        shortLabel: mod.shortName,
        color: mod.accentColor,
        kind: 'modality',
        modalityId: mod.id,
        weight: 1,
        availableQuestionsCount: eligibleQuestions.length,
      });
    }
  }

  return sorted.slice(0, clampedMax);
}

/**
 * Unbiased (or priority-weighted when configured) sector selection.
 */
export function drawWheelSector(
  sectors: WheelSector[],
  usePriorityWeighting: boolean,
  rng: () => number = Math.random
): { sector: WheelSector; index: number } | null {
  if (sectors.length === 0) return null;
  if (!usePriorityWeighting) {
    const index = Math.floor(rng() * sectors.length) % sectors.length;
    return { sector: sectors[index], index };
  }

  const totalWeight = sectors.reduce((sum, s) => sum + Math.max(1, s.weight), 0);
  let target = rng() * totalWeight;
  for (let i = 0; i < sectors.length; i++) {
    target -= Math.max(1, sectors[i].weight);
    if (target <= 0) {
      return { sector: sectors[i], index: i };
    }
  }
  return { sector: sectors[sectors.length - 1], index: sectors.length - 1 };
}

/**
 * Draws the next question matching sector, modality, optional battle difficulty parity, and repetition exclusions.
 */
export function drawQuestionForTurn(params: {
  eligibleQuestions: RoletaQuestion[];
  sector?: WheelSector | null;
  roundModalityId: RoletaModalityId;
  requiredDifficulty?: RoletaDifficulty;
  readingScope?: ResolvedReading365Scope | null;
  readingConfig?: Reading365FilterConfig | null;
  turnsPlayedCount: number;
  rng?: () => number;
}): { question: RoletaQuestion; effectiveModalityId: RoletaModalityId } | null {
  const {
    eligibleQuestions,
    sector,
    roundModalityId,
    requiredDifficulty,
    readingScope,
    readingConfig,
    turnsPlayedCount,
    rng = Math.random,
  } = params;

  if (eligibleQuestions.length === 0) return null;

  let pool = eligibleQuestions;

  // In Mode A mixed mode, respect target reading % rhythm
  if (readingScope && readingConfig?.mixMode === 'mixed') {
    const pct = Math.max(10, Math.min(90, readingConfig.readingPercentage || 70));
    const bucket = (turnsPlayedCount * pct) % 100;
    const preferReading = bucket < pct;
    const filtered = pool.filter((q) =>
      preferReading ? isQuestionInReadingScope(q, readingScope) : !isQuestionInReadingScope(q, readingScope)
    );
    if (filtered.length > 0) pool = filtered;
  }

  // Match difficulty parity (e.g. Battle balanced mode)
  if (requiredDifficulty) {
    const diffMatches = pool.filter((q) => q.difficulty === requiredDifficulty);
    if (diffMatches.length > 0) pool = diffMatches;
  }

  // Match sector category if present
  if (sector?.categoryId) {
    const catMatches = pool.filter((q) => q.categoryId === sector.categoryId);
    if (catMatches.length > 0) pool = catMatches;
  }

  // Resolve effective modality
  let effectiveModalityId: RoletaModalityId = sector?.modalityId ?? roundModalityId;
  if (sector?.kind === 'full') {
    const dynamicModalities: RoletaModalityId[] = [
      'roleta_tradicional',
      'passa_ou_repassa',
      'desafio_relampago',
      'pergunta_com_pistas',
      'elimine_alternativa',
      'pergunta_bonus',
      'resposta_individual',
      'dupla_resposta',
    ];
    effectiveModalityId = dynamicModalities[Math.floor(rng() * dynamicModalities.length)];
  }

  // Prefer questions whose native modality matches if available
  const modMatches = pool.filter((q) => q.modalityId === effectiveModalityId);
  const finalPool = modMatches.length > 0 ? modMatches : pool;

  const picked = finalPool[Math.floor(rng() * finalPool.length) % finalPool.length];
  return { question: picked, effectiveModalityId };
}

/**
 * Randomly selects which spouse answers in "Resposta Individual" modality.
 */
export function drawRandomSpouseName(
  participant: RoletaParticipant,
  rng: () => number = Math.random
): string {
  const options = [participant.spouse1Name, participant.spouse2Name].filter(
    (s): s is string => Boolean(s && s.trim())
  );
  if (options.length === 2) {
    return options[rng() < 0.5 ? 0 : 1];
  }
  if (options.length === 1) return options[0];

  // Fallback: split "Nome1 & Nome2" or "Nome1 e Nome2"
  const split = participant.name.split(/\s*(?:&| e )\s*/i).filter(Boolean);
  if (split.length >= 2) {
    return split[rng() < 0.5 ? 0 : 1];
  }
  return participant.name;
}

/**
 * Eliminates one wrong alternative for "Elimine uma Alternativa".
 */
export function eliminateOneWrongAlternative(
  question: RoletaQuestion,
  alreadyEliminated: string[],
  rng: () => number = Math.random
): string | null {
  if (!question.alternatives || question.alternatives.length < 3) return null;
  const eliminatedSet = new Set(alreadyEliminated);
  const normAns = question.answer.trim().toLowerCase();
  const wrongCandidates = question.alternatives.filter(
    (opt) =>
      !eliminatedSet.has(opt) &&
      opt.trim().toLowerCase() !== normAns
  );
  if (wrongCandidates.length === 0) return null;
  return wrongCandidates[Math.floor(rng() * wrongCandidates.length) % wrongCandidates.length];
}

/**
 * Computes points awarded (and optional adversary steal) for any turn across all 20 modalities.
 */
export function computeTurnPoints(params: {
  difficulty: RoletaDifficulty;
  modalityId: RoletaModalityId;
  outcome: RoletaTurnOutcome;
  hintsUsed: number;
  timeRemainingSec?: number;
  timerSec: number;
  streakBefore: number;
  scoring: RoletaScoringSettings;
}): { pointsAwarded: number; stolenPoints: number; breakdown: string[] } {
  const {
    difficulty,
    modalityId,
    outcome,
    hintsUsed,
    timeRemainingSec,
    timerSec,
    streakBefore,
    scoring,
  } = params;

  const breakdown: string[] = [];

  if (outcome === 'skipped' || outcome === 'annulled') {
    return {
      pointsAwarded: 0,
      stolenPoints: 0,
      breakdown: [outcome === 'annulled' ? 'Pergunta anulada (0 pts)' : 'Pergunta pulada (0 pts)'],
    };
  }

  if (outcome === 'needs_complement') {
    return {
      pointsAwarded: 0,
      stolenPoints: 0,
      breakdown: ['Resposta registrada para complementação bíblica (0 pts)'],
    };
  }

  if (outcome === 'wrong' || outcome === 'passed_wrong') {
    const penalty = scoring.enableWrongPenalty ? -Math.abs(scoring.wrongPenaltyPoints) : 0;
    if (penalty < 0) breakdown.push(`Desafio adicional por erro (${penalty} pts)`);
    return { pointsAwarded: penalty, stolenPoints: 0, breakdown };
  }

  // Base difficulty points
  let base = scoring.facilPoints;
  if (difficulty === 'intermediaria') base = scoring.intermediariaPoints;
  if (difficulty === 'dificil') base = scoring.dificilPoints;
  breakdown.push(`Base (${difficulty}): +${base}`);

  let total = base;

  // Modality bonuses
  if (modalityId === 'pergunta_bonus' || modalityId === 'pergunta_surpresa') {
    total += scoring.bonusPoints;
    breakdown.push(`Bônus especial: +${scoring.bonusPoints}`);
  } else if (modalityId === 'grande_desafio_final') {
    total += scoring.finalChallengePoints;
    breakdown.push(`Grande Desafio Final: +${scoring.finalChallengePoints}`);
  }

  // Speed bonus (e.g. Desafio Relâmpago or fast response > 50% time remaining)
  if (
    timeRemainingSec !== undefined &&
    timerSec > 0 &&
    timeRemainingSec >= Math.ceil(timerSec * 0.5) &&
    (modalityId === 'desafio_relampago' || scoring.speedBonusPoints > 0)
  ) {
    total += scoring.speedBonusPoints;
    breakdown.push(`Rapidez: +${scoring.speedBonusPoints}`);
  }

  // Streak bonus
  const nextStreak = streakBefore + 1;
  if (
    scoring.streakThreshold > 0 &&
    nextStreak >= scoring.streakThreshold &&
    (modalityId === 'sequencia_acertos' || nextStreak % scoring.streakThreshold === 0)
  ) {
    total += scoring.streakBonusPoints;
    breakdown.push(`Sequência (${nextStreak} acertos): +${scoring.streakBonusPoints}`);
  }

  // Progressive hints deduction (never drops below 1 point on a correct answer and never increases total)
  if (hintsUsed > 0 && scoring.hintDeductionPoints > 0) {
    const deduction = hintsUsed * scoring.hintDeductionPoints;
    const minFloor = Math.min(1, total);
    total = Math.max(minFloor, total - deduction);
    breakdown.push(`Dicas usadas (${hintsUsed}): -${deduction}`);
  }

  // Adversary steal when enabled in Desafio do Adversário
  const stolenPoints =
    modalityId === 'desafio_adversario' && scoring.enableAdversarySteal
      ? Math.max(0, scoring.adversaryStealPoints)
      : 0;

  return { pointsAwarded: total, stolenPoints, breakdown };
}

/**
 * Creates a Couple Battle bracket (2 couples = direct duel; 4..8 couples = knockout bracket + Final).
 */
export function createBattleState(
  participants: RoletaParticipant[],
  questionsPerMatch: number,
  balancedDifficulty: boolean
): BattleState {
  const safeQpm = Math.max(2, Math.min(20, questionsPerMatch || 6));
  const matches: BattleMatch[] = [];

  if (participants.length <= 2) {
    const a = participants[0];
    const b = participants[1] ?? participants[0];
    matches.push({
      id: 'match-unico',
      stage: 'unico',
      label: 'Duelo Direto',
      participantAId: a.id,
      participantBId: b.id,
      scoreA: 0,
      scoreB: 0,
      questionsPlayed: 0,
      completed: false,
    });
  } else if (participants.length <= 4) {
    const p = participants;
    matches.push({
      id: 'match-sf-1',
      stage: 'semifinal',
      label: 'Semifinal 1',
      participantAId: p[0].id,
      participantBId: p[1].id,
      scoreA: 0,
      scoreB: 0,
      questionsPlayed: 0,
      completed: false,
    });
    if (p.length >= 4) {
      matches.push({
        id: 'match-sf-2',
        stage: 'semifinal',
        label: 'Semifinal 2',
        participantAId: p[2].id,
        participantBId: p[3].id,
        scoreA: 0,
        scoreB: 0,
        questionsPlayed: 0,
        completed: false,
      });
      matches.push({
        id: 'match-final',
        stage: 'final',
        label: 'Desafio de Encerramento',
        participantAId: '',
        participantBId: '',
        scoreA: 0,
        scoreB: 0,
        questionsPlayed: 0,
        completed: false,
      });
    } else {
      // 3 participants: Winner of SF1 plays p[2] in Final
      matches.push({
        id: 'match-final',
        stage: 'final',
        label: 'Desafio de Encerramento',
        participantAId: '',
        participantBId: p[2].id,
        scoreA: 0,
        scoreB: 0,
        questionsPlayed: 0,
        completed: false,
      });
    }
  } else {
    // 5..8 participants -> Quartas + Semifinais + Final
    const capped = participants.slice(0, 8);
    const pairCount = Math.floor(capped.length / 2);
    for (let i = 0; i < pairCount; i++) {
      matches.push({
        id: `match-qf-${i + 1}`,
        stage: 'quartas',
        label: `Quartas ${i + 1}`,
        participantAId: capped[i * 2].id,
        participantBId: capped[i * 2 + 1].id,
        scoreA: 0,
        scoreB: 0,
        questionsPlayed: 0,
        completed: false,
      });
    }
    matches.push(
      {
        id: 'match-sf-1',
        stage: 'semifinal',
        label: 'Semifinal 1',
        participantAId: '',
        participantBId: '',
        scoreA: 0,
        scoreB: 0,
        questionsPlayed: 0,
        completed: false,
      },
      {
        id: 'match-sf-2',
        stage: 'semifinal',
        label: 'Semifinal 2',
        participantAId: '',
        participantBId: '',
        scoreA: 0,
        scoreB: 0,
        questionsPlayed: 0,
        completed: false,
      },
      {
        id: 'match-final',
        stage: 'final',
        label: 'Desafio de Encerramento',
        participantAId: '',
        participantBId: '',
        scoreA: 0,
        scoreB: 0,
        questionsPlayed: 0,
        completed: false,
      }
    );
  }

  return {
    enabled: true,
    balancedDifficulty,
    questionsPerMatch: safeQpm,
    matches,
    activeMatchId: matches[0]?.id ?? 'match-unico',
  };
}

/**
 * Returns the target difficulty for balanced battle parity (both couples in each pair of turns face the same difficulty).
 */
export function getBattleBalancedDifficulty(battle: BattleState | undefined): RoletaDifficulty | undefined {
  if (!battle?.enabled || !battle.balancedDifficulty) return undefined;
  const active = battle.matches.find((m) => m.id === battle.activeMatchId);
  if (!active) return undefined;
  const pairIndex = Math.floor(active.questionsPlayed / 2);
  const sequence: RoletaDifficulty[] = ['facil', 'intermediaria', 'dificil'];
  return sequence[pairIndex % sequence.length];
}

/**
 * Updates active battle match score and automatically advances winners through Semifinal -> Final -> Champion.
 */
export function recordBattleTurnAndAdvance(
  battle: BattleState,
  answeringParticipantId: string,
  pointsAwarded: number
): BattleState {
  const matches = battle.matches.map((m) => ({ ...m }));
  const activeIndex = matches.findIndex((m) => m.id === battle.activeMatchId);
  if (activeIndex < 0) return battle;

  const active = matches[activeIndex];
  if (answeringParticipantId === active.participantAId) {
    active.scoreA += pointsAwarded;
  } else if (answeringParticipantId === active.participantBId) {
    active.scoreB += pointsAwarded;
  }
  active.questionsPlayed += 1;

  let nextActiveId = battle.activeMatchId;
  let championId = battle.championId;

  // Match finishes when questionsPlayed >= questionsPerMatch AND scores are not tied
  if (active.questionsPlayed >= battle.questionsPerMatch && active.scoreA !== active.scoreB) {
    active.completed = true;
    active.winnerId = active.scoreA > active.scoreB ? active.participantAId : active.participantBId;

    // Seed winner into the next knockout slot
    if (active.stage === 'quartas') {
      const qfIndex = matches.filter((m) => m.stage === 'quartas').findIndex((m) => m.id === active.id);
      const sfTarget = matches.find((m) => m.id === (qfIndex < 2 ? 'match-sf-1' : 'match-sf-2'));
      if (sfTarget) {
        if (!sfTarget.participantAId) sfTarget.participantAId = active.winnerId;
        else if (!sfTarget.participantBId) sfTarget.participantBId = active.winnerId;
      }
    } else if (active.stage === 'semifinal') {
      const finalMatch = matches.find((m) => m.id === 'match-final');
      if (finalMatch) {
        if (!finalMatch.participantAId) finalMatch.participantAId = active.winnerId;
        else if (!finalMatch.participantBId) finalMatch.participantBId = active.winnerId;
      }
    } else if (active.stage === 'final' || active.stage === 'unico') {
      championId = active.winnerId;
    }

    // Move to next playable incomplete match
    const nextMatch = matches.find(
      (m) => !m.completed && Boolean(m.participantAId) && Boolean(m.participantBId)
    );
    if (nextMatch) {
      nextActiveId = nextMatch.id;
    }
  }

  return {
    ...battle,
    matches,
    activeMatchId: nextActiveId,
    championId,
  };
}

export function createRoletaRound(params: {
  title: string;
  eventId?: string;
  eventTitle?: string;
  eventDate?: string;
  mainMode: RoletaMainMode;
  modalityId: RoletaModalityId;
  readingConfig?: Reading365FilterConfig;
  readingScopeLabel?: string;
  selectedCategoryIds: string[];
  difficultyFilter: 'all' | RoletaDifficulty;
  totalPlannedQuestions: number;
  timerSec: number;
  participants: RoletaParticipant[];
  settings: RoletaSettings;
  battle?: BattleState;
  cooperative?: CooperativeState;
  menVsWomen?: MenVsWomenState;
  specialResources?: RoundSpecialResourceState;
  coupleAnswerMode?: 'conjunto' | 'individual';
}): RoletaActiveRound {
  const now = new Date().toISOString();
  const scores: Record<string, number> = {};
  const streaks: Record<string, number> = {};
  for (const p of params.participants) {
    scores[p.id] = 0;
    streaks[p.id] = 0;
  }

  const isCoop = params.modalityId === 'rodada_cooperativa' || Boolean(params.cooperative?.enabled);
  const cooperative: CooperativeState | undefined = isCoop
    ? params.cooperative ?? {
        enabled: true,
        targetPoints: params.settings.scoring.cooperativeDefaultGoal,
        currentPoints: 0,
        targetQuestions: params.totalPlannedQuestions,
        awardIndividualOnWin: params.settings.scoring.cooperativeAwardIndividualOnWin,
        goalAchieved: false,
      }
    : undefined;

  const specialResources: RoundSpecialResourceState =
    params.specialResources ??
    createInitialSpecialResourceState(
      params.settings.specialResourcesEnabled ?? true,
      params.settings.specialResourcesMode ?? 'aleatorio'
    );

  const derivedYear = (() => {
    const source = params.eventDate || now;
    const y = Number(String(source).slice(0, 4));
    return Number.isFinite(y) && y >= 2000 ? y : new Date().getFullYear();
  })();

  const initialParticipantIndex =
    params.settings.participationOrder === 'sorteio' && params.participants.length > 1
      ? Math.floor(Math.random() * params.participants.length)
      : 0;

  return {
    id: createDeterministicId('round'),
    title: params.title,
    year: derivedYear,
    createdAt: now,
    startedAt: now,
    updatedAt: now,
    eventId: params.eventId,
    eventTitle: params.eventTitle,
    eventDate: params.eventDate,
    mainMode: params.mainMode,
    modalityId: params.modalityId,
    readingConfig: params.readingConfig,
    readingScopeLabel: params.readingScopeLabel,
    selectedCategoryIds: params.selectedCategoryIds,
    difficultyFilter: params.difficultyFilter,
    totalPlannedQuestions: Math.max(1, params.totalPlannedQuestions),
    timerSec: Math.max(5, params.timerSec),
    timerEnabled: params.settings.timerEnabled ?? true,
    scoringEnabled: params.settings.scoringEnabled ?? true,
    participationOrder: params.settings.participationOrder ?? 'sequencia',
    playScope: params.settings.playScope ?? 'casal',
    closureModel: params.settings.closureModel ?? 'resumo_educativo',
    status: 'idle',
    participants: params.participants,
    currentParticipantIndex: initialParticipantIndex,
    scores,
    streaks,
    turns: [],
    usedQuestionIds: [],
    recentCorrectPositions: [],
    currentTurnNonce: 0,
    selectedAlternativeIndex: null,
    secondChanceRemaining: false,
    secondChanceEliminatedIndex: null,
    reboundActive: false,
    currentHintsRevealed: 0,
    currentEliminatedOptions: [],
    currentTimerRemaining: Math.max(5, params.timerSec),
    timerRunning: false,
    presenterMode: false,
    familyMode: params.settings.familyMode,
    silentMode: params.settings.silentMode,
    accessibilityMode: params.settings.accessibilityMode,
    syncToRanking: params.settings.autoSyncToRanking && (params.settings.scoringEnabled ?? true),
    allowRepetitionOverride: Boolean(params.settings.allowRepetition),
    coupleAnswerMode: params.coupleAnswerMode ?? 'conjunto',
    battle: params.battle,
    cooperative,
    menVsWomen: params.menVsWomen,
    specialResources,
  };
}

/**
 * Applies a drawn question to the active round, permanently freezing its balanced
 * shuffled alternatives, exact correctIndex, and turnNonce so reloads never re-shuffle
 * mid-turn and double-clicks can never double-score.
 */
export function applyDrawnQuestionToRound(params: {
  round: RoletaActiveRound;
  question: RoletaQuestion;
  sector?: WheelSector | null;
  effectiveModalityId: RoletaModalityId;
  drawnTeamId?: MenVsWomenTeamId;
  rng?: () => number;
}): RoletaActiveRound {
  const { round, question, sector, effectiveModalityId, drawnTeamId, rng = Math.random } = params;
  const now = new Date().toISOString();

  const shuffle = prepareShuffledAlternatives(question, round.recentCorrectPositions ?? [], rng);
  const nextTurnNonce = (round.currentTurnNonce ?? 0) + 1;
  const effectiveResource = getEffectiveSpecialResourceId(round.specialResources);
  const effectiveTimerSec = computeSpecialResourceTimer(round.timerSec, effectiveResource);

  let nextMenVsWomen = round.menVsWomen;
  if (nextMenVsWomen?.enabled) {
    const activeTeam: MenVsWomenTeamId =
      drawnTeamId ??
      nextMenVsWomen.activeTeam ??
      (rng() < 0.5 ? 'homens' : 'mulheres');
    const startingTeam = nextMenVsWomen.startingTeam ?? activeTeam;

    let activeRepresentativeId = nextMenVsWomen.activeRepresentativeId;
    let activeRepresentativeName = nextMenVsWomen.activeRepresentativeName;
    const usedRepresentativeIds = {
      homens: [...(nextMenVsWomen.usedRepresentativeIds?.homens ?? [])],
      mulheres: [...(nextMenVsWomen.usedRepresentativeIds?.mulheres ?? [])],
    };

    // Ensure representative belongs to activeTeam; pick automatically if auto mode or missing
    const roster = activeTeam === 'homens' ? nextMenVsWomen.homens : nextMenVsWomen.mulheres;
    const currentStillInTeam = roster.some((m) => m.id === activeRepresentativeId);
    if (nextMenVsWomen.representativeMode === 'auto' || !currentStillInTeam) {
      const picked = pickNextTeamRepresentative(nextMenVsWomen, activeTeam, rng);
      activeRepresentativeId = picked.member?.id;
      activeRepresentativeName = picked.member?.name;
      usedRepresentativeIds[activeTeam] = picked.nextUsedIds;
    }

    nextMenVsWomen = {
      ...nextMenVsWomen,
      startingTeam,
      activeTeam,
      activeRepresentativeId,
      activeRepresentativeName,
      reboundPendingForTeam: null,
      usedRepresentativeIds,
    };
  }

  // Handle spouse selection when in resposta_individual or Battle individual mode
  let currentSpouseName: string | undefined;
  if (
    effectiveModalityId === 'resposta_individual' ||
    (round.battle?.enabled && round.coupleAnswerMode === 'individual')
  ) {
    const activeParticipant = getActiveTurnParticipant(round);
    if (activeParticipant) {
      currentSpouseName = drawRandomSpouseName(activeParticipant, rng);
    }
  }

  return {
    ...round,
    status: 'question_revealed',
    updatedAt: now,
    currentSectorId: sector?.id ?? round.currentSectorId,
    currentSectorLabel: sector?.label ?? round.currentSectorLabel,
    currentModalityId: effectiveModalityId,
    currentQuestionId: question.id,
    currentSpouseName,
    currentShuffledAlternatives: shuffle.shuffledAlternatives,
    currentCorrectIndex: shuffle.correctIndex,
    recentCorrectPositions: shuffle.nextRecentPositions,
    currentTurnNonce: nextTurnNonce,
    selectedAlternativeIndex: null,
    secondChanceRemaining: effectiveResource === 'segunda_chance',
    secondChanceEliminatedIndex: null,
    reboundActive: false,
    currentHintsRevealed: 0,
    currentEliminatedOptions: [],
    currentPassedToParticipantId: undefined,
    currentTimerRemaining: effectiveTimerSec,
    timerRunning: round.timerEnabled !== false,
    menVsWomen: nextMenVsWomen,
  };
}

/**
 * Determines which participant is currently answering (respecting Battle active match & Passa ou Repassa).
 */
export function getActiveTurnParticipant(round: RoletaActiveRound): RoletaParticipant | null {
  if (round.participants.length === 0) return null;

  if (round.currentPassedToParticipantId) {
    const passed = round.participants.find((p) => p.id === round.currentPassedToParticipantId);
    if (passed) return passed;
  }

  if (round.battle?.enabled) {
    const match = round.battle.matches.find((m) => m.id === round.battle?.activeMatchId);
    if (match) {
      const targetId = match.questionsPlayed % 2 === 0 ? match.participantAId : match.participantBId;
      const found = round.participants.find((p) => p.id === targetId);
      if (found) return found;
    }
  }

  if (round.status === 'tiebreaker' && round.tiedParticipantIds && round.tiedParticipantIds.length > 0) {
    const idx = round.turns.length % round.tiedParticipantIds.length;
    const found = round.participants.find((p) => p.id === round.tiedParticipantIds![idx]);
    if (found) return found;
  }

  return round.participants[round.currentParticipantIndex % round.participants.length];
}

/**
 * Resolves the active turn, updates scores, streaks, cooperative progress, and battle bracket.
 */
export function resolveRoletaTurn(params: {
  round: RoletaActiveRound;
  question: RoletaQuestion;
  outcome: RoletaTurnOutcome;
  scoring: RoletaScoringSettings;
  adversaryTargetId?: string;
  selectedAnswerText?: string;
  isRebound?: boolean;
  reboundTeamId?: MenVsWomenTeamId;
}): RoletaActiveRound {
  const {
    round,
    question,
    outcome,
    scoring,
    adversaryTargetId,
    selectedAnswerText,
    isRebound,
    reboundTeamId,
  } = params;

  // Strict idempotency guard: prevent double-click / duplicate scoring for the exact same drawn turn
  if (
    round.currentTurnNonce &&
    round.currentTurnNonce > 0 &&
    round.turns.some((t) => t.turnNonce === round.currentTurnNonce && !t.annulled)
  ) {
    return round;
  }

  const assignedParticipant =
    round.participants[round.currentParticipantIndex % Math.max(1, round.participants.length)] ??
    round.participants[0] ?? {
      id: 'grupo',
      name: 'Grupo de Casais',
    };
  const answeringParticipant = getActiveTurnParticipant(round) ?? assignedParticipant;
  const effectiveModality = round.currentModalityId ?? round.modalityId;
  const streakBefore = round.streaks[answeringParticipant.id] ?? 0;

  const effectiveResource = getEffectiveSpecialResourceId(round.specialResources);
  const scoringActive = round.scoringEnabled !== false;
  const computedPoints = scoringActive
    ? computeTurnPoints({
        difficulty: question.difficulty,
        modalityId: effectiveModality,
        outcome,
        hintsUsed: round.currentHintsRevealed,
        timeRemainingSec: round.timerEnabled === false ? undefined : round.currentTimerRemaining,
        timerSec: round.timerSec,
        streakBefore,
        scoring,
      })
    : { pointsAwarded: 0, stolenPoints: 0, breakdown: ['Pontuação desativada'] };

  const resourceAdjusted = scoringActive
    ? computeSpecialResourcePoints(computedPoints.pointsAwarded, effectiveResource)
    : { finalPoints: 0 };
  const pointsAwarded = resourceAdjusted.finalPoints;
  const stolenPoints = computedPoints.stolenPoints;

  const turnNumber = round.turns.length + 1;
  const turnId = `turn-${turnNumber}`;

  // Resolve active team & representative if in Homens x Mulheres mode
  let nextMenVsWomen = round.menVsWomen
    ? {
        ...round.menVsWomen,
        teamStats: {
          homens: { ...round.menVsWomen.teamStats.homens },
          mulheres: { ...round.menVsWomen.teamStats.mulheres },
        },
      }
    : undefined;

  let resolvedTeamId: MenVsWomenTeamId | undefined;
  let resolvedRepName: string | undefined;
  let resolvedAnsweringId = answeringParticipant.id;
  let resolvedAnsweringName = answeringParticipant.name;

  if (nextMenVsWomen?.enabled) {
    resolvedTeamId =
      (isRebound && reboundTeamId)
        ? reboundTeamId
        : (nextMenVsWomen.activeTeam ?? 'homens');
    resolvedRepName = isRebound
      ? (resolvedTeamId === 'homens' ? 'Equipe Homens (Direito de Resposta)' : 'Equipe Mulheres (Direito de Resposta)')
      : nextMenVsWomen.activeRepresentativeName;
    resolvedAnsweringId = `team-${resolvedTeamId}`;
    resolvedAnsweringName = resolvedTeamId === 'homens' ? 'Equipe Homens' : 'Equipe Mulheres';

    if (outcome !== 'skipped' && outcome !== 'annulled') {
      const stats = nextMenVsWomen.teamStats[resolvedTeamId];
      stats.answered += 1;
      if (outcome === 'correct' || outcome === 'passed_correct') {
        stats.correct += 1;
        if (scoringActive) {
          stats.points = Math.max(0, stats.points + pointsAwarded);
        }
        if (isRebound) {
          stats.reboundsWon += 1;
        }
      } else if (outcome === 'wrong' || outcome === 'passed_wrong') {
        stats.wrong += 1;
        if (scoringActive && pointsAwarded < 0) {
          stats.points = Math.max(0, stats.points + pointsAwarded);
        }
      }
      // If a rebound happened after original team missed, count the original team's attempt as wrong too
      if (isRebound && nextMenVsWomen.activeTeam && nextMenVsWomen.activeTeam !== resolvedTeamId) {
        const origStats = nextMenVsWomen.teamStats[nextMenVsWomen.activeTeam];
        origStats.answered += 1;
        origStats.wrong += 1;
      }
    }

    nextMenVsWomen.reboundPendingForTeam = null;
    if (nextMenVsWomen.tiebreakerActive) {
      const hPts = nextMenVsWomen.teamStats.homens.points;
      const mPts = nextMenVsWomen.teamStats.mulheres.points;
      if (hPts !== mPts) {
        nextMenVsWomen.tiebreakerWinner = hPts > mPts ? 'homens' : 'mulheres';
      }
    }
  }

  const coupleId = nextMenVsWomen?.enabled ? undefined : answeringParticipant.coupleId;
  const ledgerIdempotencyKey = coupleId ? `${round.id}__${turnId}__${coupleId}` : undefined;

  const nextScores = { ...round.scores };
  const nextStreaks = { ...round.streaks };

  // In Cooperative Mode, points go to the collective pool, NOT individual couple scores
  let nextCoop = round.cooperative ? { ...round.cooperative } : undefined;
  if (nextCoop?.enabled) {
    if (pointsAwarded > 0) {
      nextCoop.currentPoints += pointsAwarded;
    }
    nextCoop.goalAchieved = nextCoop.currentPoints >= nextCoop.targetPoints;
  } else if (nextMenVsWomen?.enabled && resolvedTeamId) {
    nextScores[`team-${resolvedTeamId}`] = nextMenVsWomen.teamStats[resolvedTeamId].points;
  } else if (scoringActive) {
    nextScores[answeringParticipant.id] = Math.max(
      0,
      (nextScores[answeringParticipant.id] ?? 0) + pointsAwarded
    );
    if (stolenPoints > 0 && adversaryTargetId && adversaryTargetId !== answeringParticipant.id) {
      const deducted = Math.min(nextScores[adversaryTargetId] ?? 0, stolenPoints);
      nextScores[adversaryTargetId] = Math.max(0, (nextScores[adversaryTargetId] ?? 0) - deducted);
      nextScores[answeringParticipant.id] += deducted;
    }
  }

  if (outcome === 'correct' || outcome === 'passed_correct') {
    nextStreaks[resolvedAnsweringId] = streakBefore + 1;
  } else if (outcome === 'wrong' || outcome === 'passed_wrong') {
    nextStreaks[resolvedAnsweringId] = 0;
  }

  // Record Special Resource usage in round history
  let nextSpecialResources = round.specialResources;
  if (nextSpecialResources?.enabled && effectiveResource) {
    const ownerId = resolvedTeamId ?? answeringParticipant.id;
    const ownerName = resolvedAnsweringName;
    nextSpecialResources = {
      ...nextSpecialResources,
      usageCountByOwner: {
        ...nextSpecialResources.usageCountByOwner,
        [ownerId]: (nextSpecialResources.usageCountByOwner[ownerId] ?? 0) + 1,
      },
      history: [
        ...nextSpecialResources.history,
        {
          turnNumber,
          resourceId: effectiveResource,
          ownerId,
          ownerName,
        },
      ],
    };
  }

  const turnRecord: RoletaTurnRecord = {
    turnId,
    turnNumber,
    turnNonce: round.currentTurnNonce,
    questionId: question.id,
    questionPrompt: question.prompt,
    questionAnswer: question.answer,
    selectedAnswerText,
    correctAnswerText: question.answer,
    questionExplanation: question.explanation,
    bibleRefLabel: question.bibleRef.label,
    bibleBookId: question.bibleRef.bookId,
    bibleChapter: question.bibleRef.chapter,
    categoryId: question.categoryId,
    modalityId: effectiveModality,
    difficulty: question.difficulty,
    assignedParticipantId: nextMenVsWomen?.enabled ? `team-${nextMenVsWomen.activeTeam ?? 'homens'}` : assignedParticipant.id,
    assignedParticipantName: nextMenVsWomen?.enabled
      ? (nextMenVsWomen.activeTeam === 'mulheres' ? 'Equipe Mulheres' : 'Equipe Homens')
      : assignedParticipant.name,
    answeringParticipantId: resolvedAnsweringId,
    answeringParticipantName: resolvedAnsweringName,
    selectedSpouseName: round.currentSpouseName,
    teamId: resolvedTeamId,
    representativeName: resolvedRepName,
    specialResourceUsed: effectiveResource ?? undefined,
    isRebound: Boolean(isRebound),
    isTiebreaker: Boolean(round.status === 'tiebreaker' || nextMenVsWomen?.tiebreakerActive),
    passedFromParticipantId: round.currentPassedToParticipantId ? assignedParticipant.id : undefined,
    hintsUsed: round.currentHintsRevealed,
    eliminatedOptions: [...round.currentEliminatedOptions],
    timeRemainingSec: round.timerEnabled === false ? undefined : round.currentTimerRemaining,
    outcome,
    pointsAwarded,
    stolenFromParticipantId: stolenPoints > 0 ? adversaryTargetId : undefined,
    stolenPoints: stolenPoints > 0 ? stolenPoints : undefined,
    timestamp: new Date().toISOString(),
    ledgerIdempotencyKey,
  };

  const nextUsedIds = round.usedQuestionIds.includes(question.id)
    ? round.usedQuestionIds
    : [...round.usedQuestionIds, question.id];

  let nextBattle = round.battle;
  if (nextBattle?.enabled) {
    nextBattle = recordBattleTurnAndAdvance(
      nextBattle,
      answeringParticipant.id,
      pointsAwarded
    );
  }

  return {
    ...round,
    updatedAt: new Date().toISOString(),
    scores: nextScores,
    streaks: nextStreaks,
    turns: [...round.turns, turnRecord],
    usedQuestionIds: nextUsedIds,
    battle: nextBattle,
    cooperative: nextCoop,
    menVsWomen: nextMenVsWomen,
    specialResources: nextSpecialResources,
    secondChanceRemaining: false,
    reboundActive: false,
    status: 'answer_revealed',
    timerRunning: false,
  };
}

function computeRoundDurationSeconds(round: RoletaActiveRound, finishedIso: string): number {
  const startStr = round.startedAt || round.createdAt;
  const startMs = Date.parse(startStr);
  const endMs = Date.parse(finishedIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return 0;
  return Math.max(1, Math.round((endMs - startMs) / 1000));
}

function clearPerTurnTransientState(round: RoletaActiveRound) {
  return {
    currentQuestionId: undefined,
    currentSectorId: undefined,
    currentSectorLabel: undefined,
    currentSpouseName: undefined,
    currentShuffledAlternatives: undefined,
    currentCorrectIndex: undefined,
    selectedAlternativeIndex: null,
    secondChanceRemaining: false,
    secondChanceEliminatedIndex: null,
    reboundActive: false,
    currentPassedToParticipantId: undefined,
    currentHintsRevealed: 0,
    currentEliminatedOptions: [] as string[],
    currentTimerRemaining: round.timerSec,
    timerRunning: false,
    specialResources: round.specialResources
      ? {
          ...round.specialResources,
          activeResourceId: null,
          resolvedCoringaResourceId: null,
        }
      : undefined,
  };
}

/**
 * Advances to the next turn, triggers Tiebreaker if top leaders are tied at planned end, or finishes the round.
 */
export function advanceOrFinishRound(round: RoletaActiveRound): RoletaActiveRound {
  const now = new Date().toISOString();

  const validTurnsCount = round.turns.filter((t) => !t.annulled && t.outcome !== 'annulled').length;
  const cleared = clearPerTurnTransientState(round);

  // Homens vs. Mulheres Team Challenge progression & automatic tiebreaker
  if (round.menVsWomen?.enabled) {
    const mvw = round.menVsWomen;
    const hPts = mvw.teamStats.homens.points;
    const mPts = mvw.teamStats.mulheres.points;

    if (validTurnsCount >= round.totalPlannedQuestions) {
      // Automatic tiebreaker when teams are tied on points
      if (round.scoringEnabled !== false && hPts === mPts) {
        const nextTeam: MenVsWomenTeamId = mvw.activeTeam === 'homens' ? 'mulheres' : 'homens';
        const picked = pickNextTeamRepresentative(mvw, nextTeam);
        return {
          ...round,
          ...cleared,
          status: 'tiebreaker',
          updatedAt: now,
          menVsWomen: {
            ...mvw,
            activeTeam: nextTeam,
            activeRepresentativeId: picked.member?.id,
            activeRepresentativeName: picked.member?.name,
            tiebreakerActive: true,
            reboundPendingForTeam: null,
            usedRepresentativeIds: {
              ...mvw.usedRepresentativeIds,
              [nextTeam]: picked.nextUsedIds,
            },
          },
        };
      }

      return {
        ...round,
        ...cleared,
        status: 'finished',
        finishedAt: now,
        durationSeconds: computeRoundDurationSeconds(round, now),
        updatedAt: now,
        menVsWomen: {
          ...mvw,
          reboundPendingForTeam: null,
          tiebreakerWinner: hPts === mPts ? null : hPts > mPts ? 'homens' : 'mulheres',
        },
      };
    }

    // Continue Homens x Mulheres round: alternate teams if configured
    const nextTeam: MenVsWomenTeamId | null = mvw.alternateTeamsPerRound
      ? (mvw.activeTeam === 'homens' ? 'mulheres' : 'homens')
      : null;

    let nextRepId = mvw.activeRepresentativeId;
    let nextRepName = mvw.activeRepresentativeName;
    const nextUsed = {
      homens: [...(mvw.usedRepresentativeIds?.homens ?? [])],
      mulheres: [...(mvw.usedRepresentativeIds?.mulheres ?? [])],
    };

    if (nextTeam && mvw.representativeMode === 'auto') {
      const picked = pickNextTeamRepresentative(mvw, nextTeam);
      nextRepId = picked.member?.id;
      nextRepName = picked.member?.name;
      nextUsed[nextTeam] = picked.nextUsedIds;
    } else if (!nextTeam) {
      nextRepId = undefined;
      nextRepName = undefined;
    }

    return {
      ...round,
      ...cleared,
      status: 'idle',
      updatedAt: now,
      menVsWomen: {
        ...mvw,
        activeTeam: nextTeam,
        activeRepresentativeId: nextRepId,
        activeRepresentativeName: nextRepName,
        reboundPendingForTeam: null,
        usedRepresentativeIds: nextUsed,
      },
    };
  }

  // Cooperative mode finishes when target questions played OR goal achieved + planned done
  if (round.cooperative?.enabled) {
    if (validTurnsCount >= round.totalPlannedQuestions) {
      return {
        ...round,
        ...cleared,
        status: 'finished',
        finishedAt: now,
        durationSeconds: computeRoundDurationSeconds(round, now),
        updatedAt: now,
      };
    }
  } else if (round.battle?.enabled) {
    if (round.battle.championId) {
      return {
        ...round,
        ...cleared,
        status: 'finished',
        finishedAt: now,
        durationSeconds: computeRoundDurationSeconds(round, now),
        updatedAt: now,
      };
    }
  } else {
    // Standard / competitive round: check planned question completion + tiebreaker (only when scoring enabled)
    if (validTurnsCount >= round.totalPlannedQuestions) {
      if (round.scoringEnabled !== false && round.participants.length >= 2) {
        const ranked = [...round.participants].sort(
          (a, b) => (round.scores[b.id] ?? 0) - (round.scores[a.id] ?? 0)
        );
        const topScore = round.scores[ranked[0].id] ?? 0;
        const tiedLeaders = ranked.filter((p) => (round.scores[p.id] ?? 0) === topScore);
        // Only enter tiebreaker if topScore > 0 and 2+ participants tied AND we haven't completed an even tiebreaker step
        const extraTurns = validTurnsCount - round.totalPlannedQuestions;
        const finishedTiebreakerCycle = extraTurns > 0 && extraTurns % tiedLeaders.length === 0;
        if (topScore > 0 && tiedLeaders.length >= 2 && !finishedTiebreakerCycle) {
          return {
            ...round,
            ...cleared,
            status: 'tiebreaker',
            tiedParticipantIds: tiedLeaders.map((p) => p.id),
            updatedAt: now,
          };
        }
      }

      return {
        ...round,
        ...cleared,
        status: 'finished',
        finishedAt: now,
        durationSeconds: computeRoundDurationSeconds(round, now),
        updatedAt: now,
      };
    }
  }

  // Pick next participant respecting 'sorteio' vs 'sequencia'
  const count = Math.max(1, round.participants.length);
  let nextIndex = (round.currentParticipantIndex + 1) % count;
  if (round.participationOrder === 'sorteio' && count > 1) {
    // Prefer participants with fewer non-annulled turns so everyone participates evenly, then random among them
    const turnCounts = new Map<string, number>();
    for (const p of round.participants) turnCounts.set(p.id, 0);
    for (const t of round.turns) {
      if (t.annulled || t.outcome === 'annulled') continue;
      turnCounts.set(t.answeringParticipantId, (turnCounts.get(t.answeringParticipantId) ?? 0) + 1);
    }
    const minTurns = Math.min(...Array.from(turnCounts.values()));
    let candidates = round.participants
      .map((p, idx) => ({ idx, id: p.id, turns: turnCounts.get(p.id) ?? 0 }))
      .filter((c) => c.turns === minTurns && c.idx !== round.currentParticipantIndex);
    if (candidates.length === 0) {
      candidates = round.participants
        .map((p, idx) => ({ idx, id: p.id, turns: turnCounts.get(p.id) ?? 0 }))
        .filter((c) => c.idx !== round.currentParticipantIndex);
    }
    if (candidates.length > 0) {
      nextIndex = candidates[Math.floor(Math.random() * candidates.length)].idx;
    }
  }

  return {
    ...round,
    ...cleared,
    status: 'idle',
    updatedAt: now,
    currentParticipantIndex: nextIndex,
  };
}

/**
 * Builds deterministic, idempotent score ledger entries to merge into AttendanceRecord.roletaLedger.
 * Calling this repeatedly for the same round produces identical keys so points are NEVER duplicated.
 * Skips annulled rounds/turns and emits nothing when scoringEnabled is false.
 */
export function buildIdempotentRoletaLedgerEntries(
  round: RoletaActiveRound,
  scoring: RoletaScoringSettings
): RoletaScoreLedgerEntry[] {
  if (!round.syncToRanking || round.scoringEnabled === false || round.status === 'annulled') return [];

  const entries: RoletaScoreLedgerEntry[] = [];
  const participantById = new Map(round.participants.map((p) => [p.id, p]));

  if (round.cooperative?.enabled) {
    if (round.cooperative.awardIndividualOnWin && round.cooperative.goalAchieved && scoring.cooperativeIndividualBonus > 0) {
      for (const participant of round.participants) {
        if (!participant.coupleId) continue;
        const key = `${round.id}__coop_bonus__${participant.coupleId}`;
        entries.push({
          idempotencyKey: key,
          roundId: round.id,
          roundTitle: round.title,
          turnId: 'coop_bonus',
          coupleId: participant.coupleId,
          points: scoring.cooperativeIndividualBonus,
          reason: `Meta coletiva atingida · ${round.title}`,
          createdAt: round.finishedAt || round.updatedAt,
        });
      }
    }
    return entries;
  }

  // Standard / Battle rounds: deterministic per-turn ledger entry for registered couples
  for (const turn of round.turns) {
    if (turn.annulled || turn.outcome === 'annulled') continue;
    const answering = participantById.get(turn.answeringParticipantId);
    if (!answering?.coupleId) continue;
    if (turn.pointsAwarded === 0) continue;

    const key = turn.ledgerIdempotencyKey || `${round.id}__${turn.turnId}__${answering.coupleId}`;
    entries.push({
      idempotencyKey: key,
      roundId: round.id,
      roundTitle: round.title,
      turnId: turn.turnId,
      coupleId: answering.coupleId,
      points: turn.pointsAwarded,
      reason: `Roleta da Verdade · ${round.title} (Pergunta #${turn.turnNumber})`,
      createdAt: turn.timestamp,
    });
  }

  return entries;
}

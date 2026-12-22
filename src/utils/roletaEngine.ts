import { ROLETA_MODALITY_BY_ID, ROLETA_MODALITIES } from '../data/roletaSeed';
import {
  BattleMatch,
  BattleState,
  CooperativeState,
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
  WheelDrawMode,
} from '../types/roleta';
import { isQuestionInReadingScope } from './roletaReading365';

export interface WheelSector {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  kind: 'category' | 'modality' | 'full';
  categoryId?: string;
  modalityId?: RoletaModalityId;
  weight: number;
  availableQuestionsCount: number;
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
      (m) => m.id !== 'batalha_casais' && m.id !== 'rodada_cooperativa'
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

  if (outcome === 'skipped') {
    return { pointsAwarded: 0, stolenPoints: 0, breakdown: ['Pergunta pulada (0 pts)'] };
  }

  if (outcome === 'wrong' || outcome === 'passed_wrong') {
    const penalty = scoring.enableWrongPenalty ? -Math.abs(scoring.wrongPenaltyPoints) : 0;
    if (penalty < 0) breakdown.push(`Penalidade por erro (${penalty} pts)`);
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
        label: 'Grande Final',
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
        label: 'Grande Final',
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
        label: 'Grande Final',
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

  return {
    id: createDeterministicId('round'),
    title: params.title,
    createdAt: now,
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
    status: 'idle',
    participants: params.participants,
    currentParticipantIndex: 0,
    scores,
    streaks,
    turns: [],
    usedQuestionIds: [],
    currentHintsRevealed: 0,
    currentEliminatedOptions: [],
    currentTimerRemaining: Math.max(5, params.timerSec),
    timerRunning: false,
    presenterMode: false,
    familyMode: params.settings.familyMode,
    silentMode: params.settings.silentMode,
    accessibilityMode: params.settings.accessibilityMode,
    syncToRanking: params.settings.autoSyncToRanking,
    allowRepetitionOverride: false,
    battle: params.battle,
    cooperative,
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
}): RoletaActiveRound {
  const { round, question, outcome, scoring, adversaryTargetId } = params;
  const assignedParticipant =
    round.participants[round.currentParticipantIndex % Math.max(1, round.participants.length)] ??
    round.participants[0];
  const answeringParticipant = getActiveTurnParticipant(round) ?? assignedParticipant;
  const effectiveModality = round.currentModalityId ?? round.modalityId;
  const streakBefore = round.streaks[answeringParticipant.id] ?? 0;

  const { pointsAwarded, stolenPoints } = computeTurnPoints({
    difficulty: question.difficulty,
    modalityId: effectiveModality,
    outcome,
    hintsUsed: round.currentHintsRevealed,
    timeRemainingSec: round.currentTimerRemaining,
    timerSec: round.timerSec,
    streakBefore,
    scoring,
  });

  const turnNumber = round.turns.length + 1;
  const turnId = `turn-${turnNumber}`;
  const coupleId = answeringParticipant.coupleId;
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
  } else {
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
    nextStreaks[answeringParticipant.id] = streakBefore + 1;
  } else if (outcome === 'wrong' || outcome === 'passed_wrong') {
    nextStreaks[answeringParticipant.id] = 0;
  }

  const turnRecord: RoletaTurnRecord = {
    turnId,
    turnNumber,
    questionId: question.id,
    questionPrompt: question.prompt,
    questionAnswer: question.answer,
    bibleRefLabel: question.bibleRef.label,
    bibleBookId: question.bibleRef.bookId,
    bibleChapter: question.bibleRef.chapter,
    categoryId: question.categoryId,
    modalityId: effectiveModality,
    difficulty: question.difficulty,
    assignedParticipantId: assignedParticipant.id,
    assignedParticipantName: assignedParticipant.name,
    answeringParticipantId: answeringParticipant.id,
    answeringParticipantName: answeringParticipant.name,
    selectedSpouseName: round.currentSpouseName,
    passedFromParticipantId: round.currentPassedToParticipantId ? assignedParticipant.id : undefined,
    hintsUsed: round.currentHintsRevealed,
    eliminatedOptions: [...round.currentEliminatedOptions],
    timeRemainingSec: round.currentTimerRemaining,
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
    status: 'answer_revealed',
    timerRunning: false,
  };
}

/**
 * Advances to the next turn, triggers Tiebreaker if top leaders are tied at planned end, or finishes the round.
 */
export function advanceOrFinishRound(round: RoletaActiveRound): RoletaActiveRound {
  const now = new Date().toISOString();

  // Cooperative mode finishes when target questions played OR goal achieved + planned done
  if (round.cooperative?.enabled) {
    if (round.turns.length >= round.totalPlannedQuestions) {
      return {
        ...round,
        status: 'finished',
        finishedAt: now,
        updatedAt: now,
        currentQuestionId: undefined,
        currentSectorId: undefined,
        currentPassedToParticipantId: undefined,
        currentHintsRevealed: 0,
        currentEliminatedOptions: [],
        timerRunning: false,
      };
    }
  } else if (round.battle?.enabled) {
    if (round.battle.championId) {
      return {
        ...round,
        status: 'finished',
        finishedAt: now,
        updatedAt: now,
        currentQuestionId: undefined,
        currentSectorId: undefined,
        currentPassedToParticipantId: undefined,
        currentHintsRevealed: 0,
        currentEliminatedOptions: [],
        timerRunning: false,
      };
    }
  } else {
    // Standard / competitive round: check planned question completion + tiebreaker
    if (round.turns.length >= round.totalPlannedQuestions) {
      if (round.participants.length >= 2) {
        const ranked = [...round.participants].sort(
          (a, b) => (round.scores[b.id] ?? 0) - (round.scores[a.id] ?? 0)
        );
        const topScore = round.scores[ranked[0].id] ?? 0;
        const tiedLeaders = ranked.filter((p) => (round.scores[p.id] ?? 0) === topScore);
        // Only enter tiebreaker if topScore > 0 and 2+ participants tied AND we haven't completed an even tiebreaker step
        const extraTurns = round.turns.length - round.totalPlannedQuestions;
        const finishedTiebreakerCycle = extraTurns > 0 && extraTurns % tiedLeaders.length === 0;
        if (topScore > 0 && tiedLeaders.length >= 2 && !finishedTiebreakerCycle) {
          return {
            ...round,
            status: 'tiebreaker',
            tiedParticipantIds: tiedLeaders.map((p) => p.id),
            updatedAt: now,
            currentQuestionId: undefined,
            currentSectorId: undefined,
            currentSpouseName: undefined,
            currentPassedToParticipantId: undefined,
            currentHintsRevealed: 0,
            currentEliminatedOptions: [],
            currentTimerRemaining: round.timerSec,
            timerRunning: false,
          };
        }
      }

      return {
        ...round,
        status: 'finished',
        finishedAt: now,
        updatedAt: now,
        currentQuestionId: undefined,
        currentSectorId: undefined,
        currentSpouseName: undefined,
        currentPassedToParticipantId: undefined,
        currentHintsRevealed: 0,
        currentEliminatedOptions: [],
        timerRunning: false,
      };
    }
  }

  return {
    ...round,
    status: 'idle',
    updatedAt: now,
    currentParticipantIndex: (round.currentParticipantIndex + 1) % Math.max(1, round.participants.length),
    currentQuestionId: undefined,
    currentSectorId: undefined,
    currentSectorLabel: undefined,
    currentSpouseName: undefined,
    currentPassedToParticipantId: undefined,
    currentHintsRevealed: 0,
    currentEliminatedOptions: [],
    currentTimerRemaining: round.timerSec,
    timerRunning: false,
  };
}

/**
 * Builds deterministic, idempotent score ledger entries to merge into AttendanceRecord.roletaLedger.
 * Calling this repeatedly for the same round produces identical keys so points are NEVER duplicated.
 * In Cooperative Mode, individual couple points are ONLY emitted if awardIndividualOnWin is enabled AND goalAchieved.
 */
export function buildIdempotentRoletaLedgerEntries(
  round: RoletaActiveRound,
  scoring: RoletaScoringSettings
): RoletaScoreLedgerEntry[] {
  if (!round.syncToRanking) return [];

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

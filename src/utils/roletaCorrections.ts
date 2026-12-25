import {
  RoletaActiveRound,
  RoletaCorrectionAction,
  RoletaParticipant,
  RoletaScoreAuditEntry,
  RoletaTurnOutcome,
  RoletaTurnRecord,
} from '../types/roleta';

export interface CorrectionResult {
  round: RoletaActiveRound;
  auditEntry: RoletaScoreAuditEntry;
}

const OUTCOME_LABELS: Record<RoletaTurnOutcome, string> = {
  correct: 'Acerto',
  needs_complement: 'Resposta a complementar',
  wrong: 'Não acertou',
  passed_correct: 'Acerto após repasse',
  passed_wrong: 'Erro após repasse',
  skipped: 'Pulada',
  annulled: 'Anulada',
};

export function getTurnOutcomeLabel(outcome: RoletaTurnOutcome): string {
  return OUTCOME_LABELS[outcome] ?? outcome;
}

export function validateJustification(reason: string): { ok: true; clean: string } | { ok: false; error: string } {
  const clean = reason.trim();
  if (clean.length < 4) {
    return {
      ok: false,
      error: 'Informe uma justificativa simples com pelo menos 4 caracteres para registrar na auditoria.',
    };
  }
  return { ok: true, clean };
}

function createAuditEntry(params: {
  round: RoletaActiveRound;
  action: RoletaCorrectionAction;
  targetType: 'turn' | 'round' | 'order';
  turnId?: string;
  coupleId?: string;
  coupleName?: string;
  fieldLabel: string;
  previousValue: string;
  correctedValue: string;
  previousPoints?: number;
  newPoints?: number;
  reason: string;
  actor: string;
}): RoletaScoreAuditEntry {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    roundId: params.round.id,
    roundTitle: params.round.title,
    eventId: params.round.eventId,
    coupleId: params.coupleId ?? '',
    coupleName: params.coupleName ?? 'Grupo geral',
    previousPoints: params.previousPoints ?? 0,
    newPoints: params.newPoints ?? 0,
    reason: params.reason.trim(),
    actor: params.actor.trim() || 'Guia do Grupo',
    action: params.action,
    targetType: params.targetType,
    turnId: params.turnId,
    fieldLabel: params.fieldLabel,
    previousValue: params.previousValue,
    correctedValue: params.correctedValue,
  };
}

/**
 * Recalculates participant scores, streaks, and cooperative pool deterministically
 * from non-annulled turns so edits, annulations, and restorations never duplicate or drift.
 */
export function recalculateRoundScoresAndStreaks(round: RoletaActiveRound): RoletaActiveRound {
  const scores: Record<string, number> = {};
  const streaks: Record<string, number> = {};
  for (const p of round.participants) {
    scores[p.id] = 0;
    streaks[p.id] = 0;
  }

  let coopPoints = 0;
  const scoringActive = round.scoringEnabled !== false;

  for (const turn of round.turns) {
    if (turn.annulled || turn.outcome === 'annulled') continue;
    const pid = turn.answeringParticipantId;
    if (!(pid in scores)) {
      scores[pid] = 0;
      streaks[pid] = 0;
    }

    const pts = scoringActive ? turn.pointsAwarded : 0;

    if (round.cooperative?.enabled) {
      if (pts > 0) coopPoints += pts;
    } else {
      scores[pid] = Math.max(0, (scores[pid] ?? 0) + pts);
      if (scoringActive && turn.stolenPoints && turn.stolenPoints > 0 && turn.stolenFromParticipantId) {
        const fromId = turn.stolenFromParticipantId;
        const deducted = Math.min(scores[fromId] ?? 0, turn.stolenPoints);
        scores[fromId] = Math.max(0, (scores[fromId] ?? 0) - deducted);
        scores[pid] = (scores[pid] ?? 0) + deducted;
      }
    }

    if (turn.outcome === 'correct' || turn.outcome === 'passed_correct') {
      streaks[pid] = (streaks[pid] ?? 0) + 1;
    } else if (turn.outcome === 'wrong' || turn.outcome === 'passed_wrong') {
      streaks[pid] = 0;
    }
  }

  const nextCoop = round.cooperative
    ? {
        ...round.cooperative,
        currentPoints: coopPoints,
        goalAchieved: coopPoints >= round.cooperative.targetPoints,
      }
    : undefined;

  let nextMenVsWomen = round.menVsWomen;
  if (round.menVsWomen?.enabled) {
    const teamStats = {
      homens: { points: 0, answered: 0, correct: 0, wrong: 0, reboundsWon: 0 },
      mulheres: { points: 0, answered: 0, correct: 0, wrong: 0, reboundsWon: 0 },
    };
    for (const turn of round.turns) {
      if (turn.annulled || turn.outcome === 'annulled' || turn.outcome === 'skipped') continue;
      const teamId =
        turn.teamId ??
        (turn.answeringParticipantId === 'team-homens'
          ? 'homens'
          : turn.answeringParticipantId === 'team-mulheres'
          ? 'mulheres'
          : undefined);
      if (!teamId) continue;
      const stats = teamStats[teamId];
      stats.answered += 1;
      const pts = scoringActive ? turn.pointsAwarded : 0;
      if (turn.outcome === 'correct' || turn.outcome === 'passed_correct') {
        stats.correct += 1;
        stats.points = Math.max(0, stats.points + pts);
        if (turn.isRebound) stats.reboundsWon += 1;
      } else if (turn.outcome === 'wrong' || turn.outcome === 'passed_wrong') {
        stats.wrong += 1;
        if (pts < 0) stats.points = Math.max(0, stats.points + pts);
      }
      if (turn.isRebound) {
        const origTeam = teamId === 'homens' ? 'mulheres' : 'homens';
        teamStats[origTeam].answered += 1;
        teamStats[origTeam].wrong += 1;
      }
    }
    scores['team-homens'] = teamStats.homens.points;
    scores['team-mulheres'] = teamStats.mulheres.points;
    nextMenVsWomen = {
      ...round.menVsWomen,
      teamStats,
    };
  }

  return {
    ...round,
    scores,
    streaks,
    cooperative: nextCoop,
    menVsWomen: nextMenVsWomen,
  };
}

/**
 * 1) Alterar casal selecionado por engano em uma pergunta/rodada.
 */
export function correctTurnCouple(params: {
  round: RoletaActiveRound;
  turnId: string;
  newParticipant: RoletaParticipant;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const existing = params.round.turns.find((t) => t.turnId === params.turnId);
  if (!existing) throw new Error('Pergunta da rodada não encontrada.');

  const now = new Date().toISOString();
  const hasParticipant = params.round.participants.some((p) => p.id === params.newParticipant.id);
  const nextParticipants = hasParticipant
    ? params.round.participants
    : [...params.round.participants, params.newParticipant];

  const nextTurns = params.round.turns.map((turn) => {
    if (turn.turnId !== params.turnId) return turn;
    return {
      ...turn,
      assignedParticipantId: params.newParticipant.id,
      assignedParticipantName: params.newParticipant.name,
      answeringParticipantId: params.newParticipant.id,
      answeringParticipantName: params.newParticipant.name,
      ledgerIdempotencyKey: params.newParticipant.coupleId
        ? `${params.round.id}__${turn.turnId}__${params.newParticipant.coupleId}`
        : undefined,
      lastCorrectedAt: now,
      correctionCount: (turn.correctionCount ?? 0) + 1,
    };
  });

  const nextRound = recalculateRoundScoresAndStreaks({
    ...params.round,
    participants: nextParticipants,
    turns: nextTurns,
    updatedAt: now,
  });

  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'corrigir',
    targetType: 'turn',
    turnId: existing.turnId,
    coupleId: params.newParticipant.coupleId || params.newParticipant.id,
    coupleName: params.newParticipant.name,
    fieldLabel: `Casal participante (Pergunta #${existing.turnNumber})`,
    previousValue: existing.answeringParticipantName,
    correctedValue: params.newParticipant.name,
    previousPoints: existing.pointsAwarded,
    newPoints: existing.pointsAwarded,
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * 2 & 3) Corrigir resposta registrada (resultado) e/ou alterar pontuação atribuída.
 */
export function correctTurnOutcomeAndPoints(params: {
  round: RoletaActiveRound;
  turnId: string;
  newOutcome: RoletaTurnOutcome;
  newPoints: number;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const existing = params.round.turns.find((t) => t.turnId === params.turnId);
  if (!existing) throw new Error('Pergunta da rodada não encontrada.');

  const safePoints = params.round.scoringEnabled === false
    ? 0
    : Math.max(0, Math.round(Number.isFinite(params.newPoints) ? params.newPoints : existing.pointsAwarded));
  const now = new Date().toISOString();

  const nextTurns = params.round.turns.map((turn) => {
    if (turn.turnId !== params.turnId) return turn;
    return {
      ...turn,
      outcome: params.newOutcome,
      annulled: params.newOutcome === 'annulled',
      pointsAwarded: params.newOutcome === 'annulled' ? 0 : safePoints,
      lastCorrectedAt: now,
      correctionCount: (turn.correctionCount ?? 0) + 1,
    };
  });

  const nextRound = recalculateRoundScoresAndStreaks({
    ...params.round,
    turns: nextTurns,
    updatedAt: now,
  });

  const participant = nextRound.participants.find((p) => p.id === existing.answeringParticipantId);
  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'corrigir',
    targetType: 'turn',
    turnId: existing.turnId,
    coupleId: participant?.coupleId || existing.answeringParticipantId,
    coupleName: existing.answeringParticipantName,
    fieldLabel: `Resultado e pontuação (Pergunta #${existing.turnNumber})`,
    previousValue: `${getTurnOutcomeLabel(existing.outcome)} (${existing.pointsAwarded} pts)`,
    correctedValue: `${getTurnOutcomeLabel(params.newOutcome)} (${params.newOutcome === 'annulled' ? 0 : safePoints} pts)`,
    previousPoints: existing.pointsAwarded,
    newPoints: params.newOutcome === 'annulled' ? 0 : safePoints,
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * 4) Anular pergunta sorteada incorretamente (sem excluir do histórico).
 */
export function annulTurn(params: {
  round: RoletaActiveRound;
  turnId: string;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const existing = params.round.turns.find((t) => t.turnId === params.turnId);
  if (!existing) throw new Error('Pergunta da rodada não encontrada.');

  const now = new Date().toISOString();
  const nextTurns = params.round.turns.map((turn) => {
    if (turn.turnId !== params.turnId) return turn;
    return {
      ...turn,
      annulled: true,
      annulReason: check.clean,
      previousOutcomeBeforeAnnul: turn.outcome !== 'annulled' ? turn.outcome : turn.previousOutcomeBeforeAnnul,
      previousPointsBeforeAnnul: turn.outcome !== 'annulled' ? turn.pointsAwarded : turn.previousPointsBeforeAnnul,
      outcome: 'annulled' as RoletaTurnOutcome,
      pointsAwarded: 0,
      lastCorrectedAt: now,
      correctionCount: (turn.correctionCount ?? 0) + 1,
    };
  });

  const nextRound = recalculateRoundScoresAndStreaks({
    ...params.round,
    turns: nextTurns,
    updatedAt: now,
  });

  const participant = nextRound.participants.find((p) => p.id === existing.answeringParticipantId);
  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'anular',
    targetType: 'turn',
    turnId: existing.turnId,
    coupleId: participant?.coupleId || existing.answeringParticipantId,
    coupleName: existing.answeringParticipantName,
    fieldLabel: `Anulação de pergunta (#${existing.turnNumber})`,
    previousValue: `${getTurnOutcomeLabel(existing.outcome)} (${existing.pointsAwarded} pts)`,
    correctedValue: 'Pergunta anulada (0 pts)',
    previousPoints: existing.pointsAwarded,
    newPoints: 0,
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * Restaurar pergunta previamente anulada.
 */
export function restoreTurn(params: {
  round: RoletaActiveRound;
  turnId: string;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const existing = params.round.turns.find((t) => t.turnId === params.turnId);
  if (!existing) throw new Error('Pergunta da rodada não encontrada.');

  const restoredOutcome: RoletaTurnOutcome = existing.previousOutcomeBeforeAnnul ?? 'correct';
  const restoredPoints =
    params.round.scoringEnabled === false ? 0 : existing.previousPointsBeforeAnnul ?? 0;
  const now = new Date().toISOString();

  const nextTurns = params.round.turns.map((turn) => {
    if (turn.turnId !== params.turnId) return turn;
    return {
      ...turn,
      annulled: false,
      annulReason: undefined,
      outcome: restoredOutcome,
      pointsAwarded: restoredPoints,
      lastCorrectedAt: now,
      correctionCount: (turn.correctionCount ?? 0) + 1,
    };
  });

  const nextRound = recalculateRoundScoresAndStreaks({
    ...params.round,
    turns: nextTurns,
    updatedAt: now,
  });

  const participant = nextRound.participants.find((p) => p.id === existing.answeringParticipantId);
  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'restaurar',
    targetType: 'turn',
    turnId: existing.turnId,
    coupleId: participant?.coupleId || existing.answeringParticipantId,
    coupleName: existing.answeringParticipantName,
    fieldLabel: `Restauração de pergunta (#${existing.turnNumber})`,
    previousValue: 'Pergunta anulada (0 pts)',
    correctedValue: `${getTurnOutcomeLabel(restoredOutcome)} (${restoredPoints} pts)`,
    previousPoints: 0,
    newPoints: restoredPoints,
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * 5) Desconsiderar / anular uma rodada inteira (mantida no histórico auditável).
 */
export function annulRound(params: {
  round: RoletaActiveRound;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const now = new Date().toISOString();
  const prevStatus = params.round.status;
  const nextRound: RoletaActiveRound = {
    ...params.round,
    status: 'annulled',
    annulledAt: now,
    annulReason: check.clean,
    updatedAt: now,
    timerRunning: false,
  };

  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'anular',
    targetType: 'round',
    fieldLabel: 'Anulação da rodada completa',
    previousValue: `Status: ${prevStatus}`,
    correctedValue: 'Rodada anulada (desconsiderada dos indicadores)',
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * Restaurar rodada anulada para o histórico concluído.
 */
export function restoreRound(params: {
  round: RoletaActiveRound;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const now = new Date().toISOString();
  const nextRound = recalculateRoundScoresAndStreaks({
    ...params.round,
    status: params.round.finishedAt ? 'finished' : 'idle',
    annulledAt: undefined,
    annulReason: undefined,
    updatedAt: now,
  });

  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'restaurar',
    targetType: 'round',
    fieldLabel: 'Restauração da rodada',
    previousValue: 'Rodada anulada',
    correctedValue: nextRound.status === 'finished' ? 'Rodada concluída restaurada' : 'Rodada ativa restaurada',
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * 6) Reabrir rodada encerrada por engano.
 */
export function reopenClosedRound(params: {
  round: RoletaActiveRound;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const now = new Date().toISOString();
  const nextPlanned = Math.max(params.round.totalPlannedQuestions, params.round.turns.length + 1);
  const nextRound = recalculateRoundScoresAndStreaks({
    ...params.round,
    status: 'idle',
    finishedAt: undefined,
    annulledAt: undefined,
    annulReason: undefined,
    reopenedAt: now,
    totalPlannedQuestions: nextPlanned,
    currentQuestionId: undefined,
    currentSectorId: undefined,
    currentPassedToParticipantId: undefined,
    timerRunning: false,
    updatedAt: now,
  });

  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'reabrir',
    targetType: 'round',
    fieldLabel: 'Reabertura de rodada encerrada',
    previousValue: 'Rodada encerrada',
    correctedValue: `Reaberta para novas perguntas (meta ajustada para ${nextPlanned})`,
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * 7) Corrigir pergunta ou categoria registrada em um turno.
 */
export function correctTurnQuestionAndCategory(params: {
  round: RoletaActiveRound;
  turnId: string;
  newPrompt: string;
  newCategoryId: string;
  newCategoryName?: string;
  newBibleRefLabel?: string;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const cleanPrompt = params.newPrompt.trim();
  if (cleanPrompt.length < 5) {
    throw new Error('O texto da pergunta deve ter pelo menos 5 caracteres.');
  }

  const existing = params.round.turns.find((t) => t.turnId === params.turnId);
  if (!existing) throw new Error('Pergunta da rodada não encontrada.');

  const now = new Date().toISOString();
  const nextTurns = params.round.turns.map((turn) => {
    if (turn.turnId !== params.turnId) return turn;
    return {
      ...turn,
      questionPrompt: cleanPrompt,
      categoryId: params.newCategoryId || turn.categoryId,
      bibleRefLabel: params.newBibleRefLabel?.trim() || turn.bibleRefLabel,
      lastCorrectedAt: now,
      correctionCount: (turn.correctionCount ?? 0) + 1,
    };
  });

  const nextRound: RoletaActiveRound = {
    ...params.round,
    turns: nextTurns,
    updatedAt: now,
  };

  const participant = nextRound.participants.find((p) => p.id === existing.answeringParticipantId);
  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'corrigir',
    targetType: 'turn',
    turnId: existing.turnId,
    coupleId: participant?.coupleId || existing.answeringParticipantId,
    coupleName: existing.answeringParticipantName,
    fieldLabel: `Pergunta e categoria (#${existing.turnNumber})`,
    previousValue: `[${existing.categoryId}] ${existing.questionPrompt.slice(0, 60)}`,
    correctedValue: `[${params.newCategoryName || params.newCategoryId}] ${cleanPrompt.slice(0, 60)}`,
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * 8) Registrar participação esquecida de um casal em uma rodada.
 */
export function registerMissedTurn(params: {
  round: RoletaActiveRound;
  participant: RoletaParticipant;
  categoryId: string;
  questionPrompt: string;
  questionAnswer: string;
  bibleRefLabel: string;
  outcome: RoletaTurnOutcome;
  pointsAwarded: number;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const cleanPrompt = params.questionPrompt.trim();
  if (cleanPrompt.length < 4) {
    throw new Error('Informe a pergunta ou tema da participação esquecida.');
  }

  const now = new Date().toISOString();
  const turnNumber = params.round.turns.length + 1;
  const turnId = `turn-manual-${Date.now()}-${turnNumber}`;
  const safePoints =
    params.round.scoringEnabled === false || params.outcome === 'annulled'
      ? 0
      : Math.max(0, Math.round(Number.isFinite(params.pointsAwarded) ? params.pointsAwarded : 0));

  const hasParticipant = params.round.participants.some((p) => p.id === params.participant.id);
  const nextParticipants = hasParticipant
    ? params.round.participants
    : [...params.round.participants, params.participant];

  const newTurn: RoletaTurnRecord = {
    turnId,
    turnNumber,
    questionId: `manual-entry-${turnId}`,
    questionPrompt: cleanPrompt,
    questionAnswer: params.questionAnswer.trim() || 'Registrado manualmente pelo Guia.',
    bibleRefLabel: params.bibleRefLabel.trim() || 'Referência bíblica da reunião',
    bibleBookId: 'gn',
    bibleChapter: 1,
    categoryId: params.categoryId || 'conhecimento_biblico',
    modalityId: params.round.modalityId,
    difficulty: 'intermediaria',
    assignedParticipantId: params.participant.id,
    assignedParticipantName: params.participant.name,
    answeringParticipantId: params.participant.id,
    answeringParticipantName: params.participant.name,
    hintsUsed: 0,
    eliminatedOptions: [],
    outcome: params.outcome,
    pointsAwarded: safePoints,
    timestamp: now,
    ledgerIdempotencyKey: params.participant.coupleId
      ? `${params.round.id}__${turnId}__${params.participant.coupleId}`
      : undefined,
    lastCorrectedAt: now,
    correctionCount: 1,
  };

  const nextRound = recalculateRoundScoresAndStreaks({
    ...params.round,
    participants: nextParticipants,
    turns: [...params.round.turns, newTurn],
    updatedAt: now,
  });

  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'registrar_participacao',
    targetType: 'turn',
    turnId,
    coupleId: params.participant.coupleId || params.participant.id,
    coupleName: params.participant.name,
    fieldLabel: `Participação registrada posteriormente (#${turnNumber})`,
    previousValue: 'Sem registro',
    correctedValue: `${params.participant.name} · ${getTurnOutcomeLabel(params.outcome)} (${safePoints} pts)`,
    previousPoints: 0,
    newPoints: safePoints,
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * 9) Ajustar ordem de participação dos casais na rodada.
 */
export function reorderRoundParticipants(params: {
  round: RoletaActiveRound;
  orderedParticipantIds: string[];
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const byId = new Map(params.round.participants.map((p) => [p.id, p]));
  const reordered: RoletaParticipant[] = [];
  for (const id of params.orderedParticipantIds) {
    const found = byId.get(id);
    if (found) {
      reordered.push(found);
      byId.delete(id);
    }
  }
  for (const leftover of byId.values()) {
    reordered.push(leftover);
  }

  const prevOrderNames = params.round.participants.map((p) => p.name).join(' → ');
  const nextOrderNames = reordered.map((p) => p.name).join(' → ');
  const now = new Date().toISOString();

  const nextRound: RoletaActiveRound = {
    ...params.round,
    participants: reordered,
    currentParticipantIndex: Math.min(params.round.currentParticipantIndex, Math.max(0, reordered.length - 1)),
    updatedAt: now,
  };

  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'reordenar',
    targetType: 'order',
    fieldLabel: 'Ordem de participação dos casais',
    previousValue: prevOrderNames,
    correctedValue: nextOrderNames,
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

/**
 * 10) Recuperar atividade interrompida.
 */
export function recoverInterruptedRound(params: {
  round: RoletaActiveRound;
  reason: string;
  actor: string;
}): CorrectionResult {
  const check = validateJustification(params.reason);
  if (!check.ok) throw new Error(check.error);

  const now = new Date().toISOString();
  const nextRound = recalculateRoundScoresAndStreaks({
    ...params.round,
    status: params.round.currentQuestionId ? 'question_revealed' : 'idle',
    timerRunning: false,
    updatedAt: now,
  });

  const auditEntry = createAuditEntry({
    round: nextRound,
    action: 'recuperar',
    targetType: 'round',
    fieldLabel: 'Recuperação de atividade interrompida',
    previousValue: `Interrompida (${params.round.turns.length} perguntas registradas)`,
    correctedValue: 'Atividade retomada no estado salvo',
    reason: check.clean,
    actor: params.actor,
  });

  return { round: nextRound, auditEntry };
}

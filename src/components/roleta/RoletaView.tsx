import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Database,
  Disc3,
  History,
  Layers,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wand2,
} from 'lucide-react';
import { ROLETA_MODALITY_BY_ID } from '../../data/roletaSeed';
import { BibleNavigationTarget } from '../../types/bible';
import {
  AppSettings,
  AttendanceMap,
  CalendarEvent,
  GroupCouple,
  LeadershipConfig,
} from '../../types/calendar';
import {
  Reading365FilterConfig,
  RoletaActiveRound,
  RoletaCategory,
  RoletaMainMode,
  RoletaModalityId,
  RoletaParticipant,
  RoletaQuestion,
  RoletaScoreAuditEntry,
  RoletaScoreLedgerEntry,
  RoletaSectionTab,
  RoletaSettings,
  RoletaTemplate,
  RoletaTurnOutcome,
} from '../../types/roleta';
import { getNextUpcomingEvent } from '../../utils/calendarMath';
import {
  advanceOrFinishRound,
  buildIdempotentRoletaLedgerEntries,
  buildWheelSectors,
  createBattleState,
  createDeterministicId,
  createRoletaRound,
  drawQuestionForTurn,
  drawRandomSpouseName,
  drawWheelSector,
  getBattleBalancedDifficulty,
  getEligibleQuestions,
  getRecentlyUsedQuestionIds,
  resolveRoletaTurn,
} from '../../utils/roletaEngine';
import {
  createDefaultReading365Config,
  resolveReading365Scope,
} from '../../utils/roletaReading365';
import {
  loadAllRoletaState,
  saveRoletaActiveRound,
  saveRoletaAuditLog,
  saveRoletaCategories,
  saveRoletaHistory,
  saveRoletaQuestions,
  saveRoletaSettings,
  saveRoletaTemplates,
} from '../../utils/roletaStorage';
import { RoletaAiGeneratorPanel } from './RoletaAiGeneratorPanel';
import { RoletaBattlePanel } from './RoletaBattlePanel';
import { RoletaCelebrationView } from './RoletaCelebrationView';
import { RoletaHistoryPanel } from './RoletaHistoryPanel';
import { RoletaLiveStage } from './RoletaLiveStage';
import { RoletaQuestionBankPanel } from './RoletaQuestionBankPanel';
import { RoletaReading365Panel } from './RoletaReading365Panel';
import { RoletaSettingsPanel } from './RoletaSettingsPanel';
import { RoletaSpecialChallengesPanel } from './RoletaSpecialChallengesPanel';
import { RoletaWheel } from './RoletaWheel';

interface RoletaViewProps {
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  settings: AppSettings;
  isAdmin: boolean;
  leadership: LeadershipConfig;
  todayIso: string;
  onApplyRoletaLedger: (eventId: string, entries: RoletaScoreLedgerEntry[]) => void;
  onCorrectRoletaLedger: (
    eventId: string,
    idempotencyKey: string,
    newPoints: number,
    editReason: string,
    editedBy: string
  ) => void;
  onOpenBibleTarget: (target: BibleNavigationTarget) => void;
  onOpenRanking: () => void;
  onNotify: (message: string) => void;
}

const NAV_TABS: Array<{ id: RoletaSectionTab; label: string; icon: typeof Disc3 }> = [
  { id: 'inicio', label: 'Iniciar Jogo', icon: Play },
  { id: 'leitura365', label: 'Leitura Bíblica 365 Dias', icon: BookOpen },
  { id: 'conhecimento', label: 'Conhecimento Bíblico Geral', icon: Layers },
  { id: 'batalha', label: 'Batalha dos Casais', icon: Swords },
  { id: 'desafios', label: 'Desafios Especiais', icon: Sparkles },
  { id: 'banco', label: 'Banco de Perguntas', icon: Database },
  { id: 'ia', label: 'Criar Perguntas com IA', icon: Wand2 },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
  { id: 'historico', label: 'Histórico e Resultados', icon: History },
];

function formatBrDate(iso?: string): string {
  if (!iso) return '-';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

export const RoletaView: React.FC<RoletaViewProps> = ({
  couples,
  events,
  settings: appSettings,
  isAdmin,
  leadership,
  todayIso,
  onApplyRoletaLedger,
  onCorrectRoletaLedger,
  onOpenBibleTarget,
  onOpenRanking,
  onNotify,
}) => {
  const initialState = useMemo(() => loadAllRoletaState(), []);
  const [activeTab, setActiveTab] = useState<RoletaSectionTab>('inicio');
  const [questions, setQuestions] = useState<RoletaQuestion[]>(initialState.questions);
  const [categories, setCategories] = useState<RoletaCategory[]>(initialState.categories);
  const [templates, setTemplates] = useState<RoletaTemplate[]>(initialState.templates);
  const [roletaSettings, setRoletaSettings] = useState<RoletaSettings>(initialState.settings);
  const [history, setHistory] = useState<RoletaActiveRound[]>(initialState.history);
  const [activeRound, setActiveRound] = useState<RoletaActiveRound | null>(
    initialState.activeRound
  );
  const [auditLog, setAuditLog] = useState<RoletaScoreAuditEntry[]>(initialState.auditLog);
  const [inLiveStage, setInLiveStage] = useState(false);

  // Quick Launch Controls on Home
  const [selectedMainMode, setSelectedMainMode] = useState<RoletaMainMode>('conhecimento_geral');
  const [selectedModalityId, setSelectedModalityId] =
    useState<RoletaModalityId>('roleta_tradicional');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(() =>
    initialState.categories.filter((c) => c.active).map((c) => c.id)
  );
  const [questionCount, setQuestionCount] = useState(initialState.settings.defaultQuestionCount);
  const [readingConfig, setReadingConfig] = useState<Reading365FilterConfig>(() =>
    createDefaultReading365Config(appSettings.readingStartDate || '2027-01-01', todayIso)
  );
  const [aiPrefillScope, setAiPrefillScope] = useState<{
    scopeLabel: string;
    allowedChapters: string[];
  } | null>(null);

  // Next scheduled meeting from Calendar
  const meetingEvents = useMemo(
    () =>
      events
        .filter((e) => e.category !== 'aniversario')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  const nextMeeting = useMemo(() => getNextUpcomingEvent(meetingEvents, todayIso), [
    meetingEvents,
    todayIso,
  ]);

  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => nextMeeting?.id || meetingEvents[0]?.id || ''
  );

  // Active couples from existing Membros cadastro
  const activeCouples = useMemo(
    () => couples.filter((c) => c.active),
    [couples]
  );
  const [selectedCoupleIds, setSelectedCoupleIds] = useState<string[]>(() =>
    activeCouples.map((c) => c.id)
  );

  useEffect(() => {
    setSelectedCoupleIds((prev) => {
      const valid = prev.filter((id) => activeCouples.some((c) => c.id === id));
      return valid.length > 0 ? valid : activeCouples.map((c) => c.id);
    });
  }, [activeCouples]);

  // Spin Animation State
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinNonce, setSpinNonce] = useState(0);
  const [targetSectorIndex, setTargetSectorIndex] = useState<number | null>(null);
  const [pendingSectorIndex, setPendingSectorIndex] = useState<number | null>(null);

  // Persist changes
  const handleSaveQuestions = (next: RoletaQuestion[]) => {
    setQuestions(next);
    saveRoletaQuestions(next);
  };
  const handleSaveCategories = (next: RoletaCategory[]) => {
    setCategories(next);
    saveRoletaCategories(next);
  };
  const handleSaveTemplates = (next: RoletaTemplate[]) => {
    setTemplates(next);
    saveRoletaTemplates(next);
  };
  const handleSaveSettings = (next: RoletaSettings) => {
    setRoletaSettings(next);
    saveRoletaSettings(next);
    setQuestionCount(next.defaultQuestionCount);
  };
  const persistActiveRound = (next: RoletaActiveRound | null) => {
    setActiveRound(next);
    saveRoletaActiveRound(next);
  };
  const persistHistory = (next: RoletaActiveRound[]) => {
    setHistory(next);
    saveRoletaHistory(next);
  };

  // Sync round points into unified GP AttendanceRecord.roletaLedger idempotently
  const syncRoundToUnifiedRanking = (round: RoletaActiveRound) => {
    if (!round.syncToRanking) return;
    const targetEventId = round.eventId || selectedEventId || nextMeeting?.id || 'roleta-avulsa';
    const entries = buildIdempotentRoletaLedgerEntries(round, roletaSettings.scoring);
    if (entries.length > 0) {
      onApplyRoletaLedger(targetEventId, entries);
    }
  };

  // Resolved Reading 365 scope
  const activeReadingScope = useMemo(() => {
    const cfg = activeRound?.readingConfig || readingConfig;
    return resolveReading365Scope(cfg, appSettings.readingStartDate || '2027-01-01');
  }, [activeRound?.readingConfig, readingConfig, appSettings.readingStartDate]);

  // Approved questions count for Home KPI
  const approvedQuestionsCount = useMemo(
    () => questions.filter((q) => !q.archived && q.approvalStatus === 'approved').length,
    [questions]
  );

  // Build sectors for Home preview wheel
  const homeWheelSectors = useMemo(() => {
    const excluded = getRecentlyUsedQuestionIds(
      history,
      [],
      roletaSettings.repetitionPolicy,
      selectedEventId,
      todayIso
    );
    const eligible = getEligibleQuestions({
      questions,
      mainMode: selectedMainMode,
      selectedCategoryIds,
      difficultyFilter: 'all',
      excludedIds: excluded,
      allowRepetitionOverride: true,
      readingScope: selectedMainMode === 'leitura365' ? activeReadingScope : undefined,
      readingConfig: selectedMainMode === 'leitura365' ? readingConfig : undefined,
    });
    return buildWheelSectors({
      drawMode: roletaSettings.wheelDrawMode,
      categories,
      selectedCategoryIds,
      eligibleQuestions: eligible,
      maxSectors: roletaSettings.wheelSectorCount,
      mainMode: selectedMainMode,
    });
  }, [
    questions,
    categories,
    selectedMainMode,
    selectedCategoryIds,
    history,
    roletaSettings,
    selectedEventId,
    todayIso,
    activeReadingScope,
    readingConfig,
  ]);

  // Active round eligible questions & sectors
  const liveContext = useMemo(() => {
    if (!activeRound) return { eligible: [] as RoletaQuestion[], sectors: homeWheelSectors };
    const excluded = getRecentlyUsedQuestionIds(
      history,
      activeRound.usedQuestionIds,
      roletaSettings.repetitionPolicy,
      activeRound.eventId,
      activeRound.eventDate || todayIso
    );
    const balancedDiff = activeRound.battle?.enabled
      ? getBattleBalancedDifficulty(activeRound.battle)
      : undefined;
    const eligible = getEligibleQuestions({
      questions,
      mainMode: activeRound.mainMode,
      selectedCategoryIds: activeRound.selectedCategoryIds,
      difficultyFilter: balancedDiff || activeRound.difficultyFilter,
      excludedIds: excluded,
      allowRepetitionOverride: activeRound.allowRepetitionOverride,
      readingScope: activeRound.mainMode === 'leitura365' ? activeReadingScope : undefined,
      readingConfig: activeRound.mainMode === 'leitura365' ? activeRound.readingConfig : undefined,
    });
    const fallbackEligible =
      eligible.length > 0
        ? eligible
        : getEligibleQuestions({
            questions,
            mainMode: activeRound.mainMode,
            selectedCategoryIds: activeRound.selectedCategoryIds,
            difficultyFilter: 'all',
            excludedIds: new Set<string>(),
            allowRepetitionOverride: true,
            readingScope: activeRound.mainMode === 'leitura365' ? activeReadingScope : undefined,
            readingConfig:
              activeRound.mainMode === 'leitura365' ? activeRound.readingConfig : undefined,
          });
    const sectors = buildWheelSectors({
      drawMode: roletaSettings.wheelDrawMode,
      categories,
      selectedCategoryIds: activeRound.selectedCategoryIds,
      eligibleQuestions: fallbackEligible,
      maxSectors: roletaSettings.wheelSectorCount,
      mainMode: activeRound.mainMode,
    });
    return { eligible: fallbackEligible, sectors };
  }, [
    activeRound,
    history,
    roletaSettings,
    todayIso,
    questions,
    activeReadingScope,
    categories,
    homeWheelSectors,
  ]);

  const buildParticipantsFromSelection = (overrideIds?: string[]): RoletaParticipant[] => {
    const ids = overrideIds && overrideIds.length > 0 ? overrideIds : selectedCoupleIds;
    const chosen = ids
      .map((id) => activeCouples.find((c) => c.id === id))
      .filter((c): c is GroupCouple => Boolean(c));
    if (chosen.length === 0) {
      return [
        {
          id: 'grupo-geral',
          name: appSettings.groupName || 'GP Aliança com Deus',
        },
      ];
    }
    return chosen.map((c) => ({
      id: c.id,
      coupleId: c.id,
      name: c.names,
      spouse1Name: c.spouse1?.name,
      spouse2Name: c.spouse2?.name,
    }));
  };

  const launchRound = (options?: {
    title?: string;
    mainMode?: RoletaMainMode;
    modalityId?: RoletaModalityId;
    categoryIds?: string[];
    questionCount?: number;
    timerSec?: number;
    difficultyFilter?: 'all' | 'facil' | 'intermediaria' | 'dificil';
    readingCfg?: Reading365FilterConfig;
    participants?: RoletaParticipant[];
    battle?: ReturnType<typeof createBattleState>;
    cooperative?: {
      enabled: boolean;
      targetPoints: number;
      currentPoints: number;
      targetQuestions: number;
      awardIndividualOnWin: boolean;
      goalAchieved: boolean;
    };
  }) => {
    const mode = options?.mainMode ?? selectedMainMode;
    const modality = options?.modalityId ?? selectedModalityId;
    const cats =
      options?.categoryIds && options.categoryIds.length > 0
        ? options.categoryIds
        : selectedCategoryIds.length > 0
        ? selectedCategoryIds
        : categories.filter((c) => c.active).map((c) => c.id);
    const chosenEvent = meetingEvents.find((e) => e.id === selectedEventId);
    const participants = options?.participants ?? buildParticipantsFromSelection();
    const effectiveReadingCfg =
      mode === 'leitura365' ? options?.readingCfg ?? readingConfig : undefined;
    const scopeLabel = effectiveReadingCfg
      ? resolveReading365Scope(effectiveReadingCfg, appSettings.readingStartDate || '2027-01-01')
          .label
      : undefined;

    const modSpec = ROLETA_MODALITY_BY_ID[modality];
    const round = createRoletaRound({
      title:
        options?.title ||
        (mode === 'leitura365'
          ? `Leitura 365 · ${scopeLabel || 'Revisão'}`
          : modSpec?.name || 'Roleta da Verdade'),
      eventId: chosenEvent?.id,
      eventTitle: chosenEvent?.title,
      eventDate: chosenEvent?.date || todayIso,
      mainMode: mode,
      modalityId: modality,
      readingConfig: effectiveReadingCfg,
      readingScopeLabel: scopeLabel,
      selectedCategoryIds: cats,
      difficultyFilter: options?.difficultyFilter ?? 'all',
      totalPlannedQuestions: options?.questionCount ?? questionCount,
      timerSec: options?.timerSec ?? modSpec?.defaultTimerSec ?? roletaSettings.defaultTimerSec,
      participants,
      settings: roletaSettings,
      battle: options?.battle,
      cooperative: options?.cooperative,
    });

    persistActiveRound(round);
    setInLiveStage(true);
    setIsSpinning(false);
    setTargetSectorIndex(null);
    setPendingSectorIndex(null);
  };

  const handleSpin = () => {
    if (!activeRound || isSpinning || liveContext.sectors.length === 0) return;
    const drawn = drawWheelSector(liveContext.sectors, roletaSettings.usePriorityWeighting);
    if (!drawn) {
      onNotify('Nenhuma categoria com perguntas disponíveis. Ajuste os filtros ou reinicie as repetições.');
      return;
    }
    setPendingSectorIndex(drawn.index);
    setTargetSectorIndex(drawn.index);
    setSpinNonce((n) => n + 1);
    setIsSpinning(true);
    persistActiveRound({ ...activeRound, status: 'spinning' });
  };

  const handleSpinComplete = () => {
    setIsSpinning(false);
    if (!activeRound) return;
    const sectorIdx = pendingSectorIndex ?? targetSectorIndex ?? 0;
    const sector = liveContext.sectors[sectorIdx] ?? liveContext.sectors[0];
    if (!sector) return;

    const currentParticipant =
      activeRound.participants[
        activeRound.currentParticipantIndex % Math.max(1, activeRound.participants.length)
      ];
    const effectiveModality = sector.modalityId || activeRound.modalityId;
    const balancedDiff = activeRound.battle?.enabled
      ? getBattleBalancedDifficulty(activeRound.battle)
      : undefined;

    const drawn = drawQuestionForTurn({
      eligibleQuestions: liveContext.eligible,
      sector,
      roundModalityId: effectiveModality,
      requiredDifficulty: balancedDiff,
      readingScope: activeRound.mainMode === 'leitura365' ? activeReadingScope : undefined,
      readingConfig: activeRound.mainMode === 'leitura365' ? activeRound.readingConfig : undefined,
      turnsPlayedCount: activeRound.turns.length,
    });

    if (!drawn) {
      persistActiveRound({ ...activeRound, status: 'idle' });
      onNotify('Sem perguntas disponíveis para este setor. Ative "Permitir repetição" se desejar.');
      return;
    }

    const spouseName =
      drawn.effectiveModalityId === 'resposta_individual' && currentParticipant
        ? drawRandomSpouseName(currentParticipant)
        : undefined;

    persistActiveRound({
      ...activeRound,
      status: 'question_ready',
      currentSectorId: sector.id,
      currentSectorLabel: sector.label,
      currentModalityId: drawn.effectiveModalityId,
      currentQuestionId: drawn.question.id,
      currentSpouseName: spouseName,
      currentHintsRevealed: 0,
      currentEliminatedOptions: [],
      currentPassedToParticipantId: undefined,
      currentTimerRemaining: activeRound.timerSec,
      timerRunning: false,
    });
  };

  const currentQuestion = useMemo(() => {
    if (!activeRound?.currentQuestionId) return null;
    return questions.find((q) => q.id === activeRound.currentQuestionId) ?? null;
  }, [activeRound?.currentQuestionId, questions]);

  const handleJudgeTurn = (outcome: RoletaTurnOutcome, adversaryTargetId?: string) => {
    if (!activeRound || !currentQuestion) return;
    const updated = resolveRoletaTurn({
      round: activeRound,
      question: currentQuestion,
      outcome,
      scoring: roletaSettings.scoring,
      adversaryTargetId,
    });
    persistActiveRound(updated);
    syncRoundToUnifiedRanking(updated);
  };

  const finalizeRoundAndArchive = (roundToFinish: RoletaActiveRound) => {
    const finished: RoletaActiveRound = {
      ...roundToFinish,
      status: 'finished',
      finishedAt: roundToFinish.finishedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      rankingSyncedAt: roundToFinish.syncToRanking ? new Date().toISOString() : undefined,
      timerRunning: false,
    };
    syncRoundToUnifiedRanking(finished);
    persistActiveRound(finished);
    const existsInHistory = history.some((h) => h.id === finished.id);
    const nextHistory = existsInHistory
      ? history.map((h) => (h.id === finished.id ? finished : h))
      : [finished, ...history];
    persistHistory(nextHistory);
  };

  const handleNextTurn = () => {
    if (!activeRound) return;
    const advanced = advanceOrFinishRound(activeRound);
    if (advanced.status === 'finished') {
      finalizeRoundAndArchive(advanced);
    } else {
      persistActiveRound(advanced);
    }
  };

  const handleEndRoundEarly = () => {
    if (!activeRound) return;
    if (activeRound.turns.length === 0) {
      persistActiveRound(null);
      setInLiveStage(false);
      return;
    }
    finalizeRoundAndArchive(activeRound);
  };

  const handleCorrectHistoryScore = (params: {
    roundId: string;
    eventId?: string;
    turnId: string;
    coupleId: string;
    coupleName: string;
    idempotencyKey?: string;
    previousPoints: number;
    newPoints: number;
    reason: string;
  }) => {
    const actor =
      leadership.leaders.find((l) => l.role === 'guia' && l.isCurrent)?.name || 'Administrador';
    const delta = params.newPoints - params.previousPoints;
    const updatedHistory = history.map((r) => {
      if (r.id !== params.roundId) return r;
      const nextTurns = r.turns.map((t) =>
        t.turnId === params.turnId ? { ...t, pointsAwarded: params.newPoints } : t
      );
      const answeringPart = r.participants.find(
        (p) => p.coupleId === params.coupleId || p.id === params.coupleId
      );
      const nextScores = { ...r.scores };
      if (answeringPart) {
        nextScores[answeringPart.id] = Math.max(0, (nextScores[answeringPart.id] ?? 0) + delta);
      }
      return { ...r, turns: nextTurns, scores: nextScores, updatedAt: new Date().toISOString() };
    });
    persistHistory(updatedHistory);

    const auditEntry: RoletaScoreAuditEntry = {
      id: createDeterministicId('audit'),
      timestamp: new Date().toISOString(),
      roundId: params.roundId,
      eventId: params.eventId,
      coupleId: params.coupleId,
      coupleName: params.coupleName,
      previousPoints: params.previousPoints,
      newPoints: params.newPoints,
      reason: params.reason,
      actor,
    };
    const nextAudit = [auditEntry, ...auditLog];
    setAuditLog(nextAudit);
    saveRoletaAuditLog(nextAudit);

    if (params.eventId && params.idempotencyKey) {
      onCorrectRoletaLedger(
        params.eventId,
        params.idempotencyKey,
        params.newPoints,
        params.reason,
        actor
      );
    }
    onNotify('Pontuação corrigida e registrada na auditoria.');
  };

  const handleResetRepetitionHistory = () => {
    const cleaned = history.map((r) => ({ ...r, usedQuestionIds: [] }));
    persistHistory(cleaned);
    onNotify('Histórico de repetições zerado — todas as perguntas estão liberadas novamente.');
  };

  const lastRound = history[0] || null;
  const totalQuestionsPlayed = useMemo(
    () => history.reduce((acc, r) => acc + r.turns.length, 0),
    [history]
  );
  const overallAccuracy = useMemo(() => {
    let hits = 0;
    let total = 0;
    history.forEach((r) =>
      r.turns.forEach((t) => {
        total += 1;
        if (t.outcome === 'correct' || t.outcome === 'passed_correct') hits += 1;
      })
    );
    return total > 0 ? Math.round((hits / total) * 100) : 0;
  }, [history]);

  // If currently inside Live Stage or Finished Celebration
  if (inLiveStage && activeRound) {
    if (activeRound.status === 'finished') {
      return (
        <RoletaCelebrationView
          round={activeRound}
          categories={categories}
          groupName={appSettings.groupName}
          onStartNewRound={() => {
            persistActiveRound(null);
            setInLiveStage(false);
            setActiveTab('inicio');
          }}
          onOpenRanking={() => {
            setInLiveStage(false);
            onOpenRanking();
          }}
          onBackToHub={() => {
            persistActiveRound(null);
            setInLiveStage(false);
          }}
          onNotify={onNotify}
        />
      );
    }

    return (
      <RoletaLiveStage
        round={activeRound}
        sectors={liveContext.sectors}
        categories={categories}
        currentQuestion={currentQuestion}
          settings={roletaSettings}
          isSpinning={isSpinning}
          spinNonce={spinNonce}
          targetSectorIndex={targetSectorIndex}
          eligibleCount={liveContext.eligible.length}
          onSpin={handleSpin}
          onSpinComplete={handleSpinComplete}
          onRevealQuestion={() =>
            persistActiveRound({
              ...activeRound,
              status: 'question_revealed',
              timerRunning: true,
            })
          }
          onRevealAnswer={() =>
            persistActiveRound({
              ...activeRound,
              status: 'answer_revealed',
              timerRunning: false,
            })
          }
          onJudgeTurn={handleJudgeTurn}
          onNextTurn={handleNextTurn}
          onTogglePause={() =>
            persistActiveRound({
              ...activeRound,
              status: activeRound.status === 'paused' ? 'question_revealed' : 'paused',
              timerRunning: activeRound.status === 'paused',
            })
          }
          onEndRound={handleEndRoundEarly}
          onUseHint={() =>
            persistActiveRound({
              ...activeRound,
              currentHintsRevealed: activeRound.currentHintsRevealed + 1,
            })
          }
          onEliminateOption={(eliminated) =>
            persistActiveRound({
              ...activeRound,
              currentEliminatedOptions: [...activeRound.currentEliminatedOptions, eliminated],
            })
          }
          onPassTurn={(targetParticipantId) =>
            persistActiveRound({
              ...activeRound,
              currentPassedToParticipantId: targetParticipantId,
              currentTimerRemaining: Math.max(15, Math.round(activeRound.timerSec * 0.6)),
            })
          }
          onUpdateRoundFlags={(patch) => persistActiveRound({ ...activeRound, ...patch })}
          onAddGuestParticipant={(guestName) => {
            const clean = guestName.trim();
            if (!clean) return;
            const guest: RoletaParticipant = {
              id: createDeterministicId('guest'),
              name: clean,
              isGuest: true,
            };
            persistActiveRound({
              ...activeRound,
              participants: [...activeRound.participants, guest],
              scores: { ...activeRound.scores, [guest.id]: 0 },
              streaks: { ...activeRound.streaks, [guest.id]: 0 },
            });
            onNotify(`Visitante "${clean}" adicionado à rodada!`);
          }}
          onTimerTick={(nextSec) =>
            setActiveRound((prev) =>
              prev
                ? {
                    ...prev,
                    currentTimerRemaining: nextSec,
                    timerRunning: nextSec > 0 ? prev.timerRunning : false,
                  }
                : null
            )
          }
        onOpenBibleTarget={onOpenBibleTarget}
        onBackToHub={() => setInLiveStage(false)}
      />
    );
  }

  return (
    <div className="space-y-5 pb-8" data-testid="roleta-hub-view">
      {/* Compact Module Strip & Full 9-Section Navigation */}
      <div className="rounded-2xl border border-[#4a3a14] bg-gradient-to-br from-[#17130c] via-[#110e09] to-[#0a0907] p-3.5 sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#d9b24c]">
            <Disc3 className="h-4 w-4 shrink-0" />
            <span>{appSettings.groupName} · Entretenimento &amp; Palavra</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {nextMeeting && (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#19150d] px-3 py-1.5 text-[#f5dc8e]">
                <Calendar className="h-3.5 w-3.5 text-[#d9b24c]" />
                <span>
                  Próxima reunião: <strong>{formatBrDate(nextMeeting.date)}</strong>
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={onOpenRanking}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#4a3a14] bg-[#1e180d] px-3 py-1.5 font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
            >
              <Trophy className="h-3.5 w-3.5 text-[#d9b24c]" />
              <span>Ranking GP</span>
            </button>
          </div>
        </div>

        {/* 9 Section Tabs — Wrapped cleanly so all tabs remain visible without clipping */}
        <nav
          className="mt-3 flex flex-wrap gap-1.5"
          aria-label="Seções da Roleta da Verdade"
        >
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`roleta-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'border-[#d9b24c] bg-[#d9b24c] text-[#0e0c08] shadow-md shadow-[#d9b24c]/15'
                    : 'border-[#2c2416] bg-[#14110b] text-[#c8bda6] hover:border-[#4a3a14] hover:text-[#f7f2e7]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Crash-Recovery Resume Banner if unfinished round exists */}
      {activeRound && activeRound.status !== 'finished' && (
        <div
          data-testid="roleta-resume-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d9b24c] bg-[#211a0e] px-5 py-3.5"
        >
          <div className="text-sm text-[#f7f2e7]">
            <strong className="text-[#f5dc8e]">Rodada em andamento salva:</strong>{' '}
            {activeRound.title} ({activeRound.turns.length}/{activeRound.totalPlannedQuestions}{' '}
            perguntas)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInLiveStage(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#d9b24c] px-4 py-2 text-xs font-bold text-[#0e0c08]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Retomar Palco</span>
            </button>
            <button
              type="button"
              onClick={() => persistActiveRound(null)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#4a3a14] px-3 py-2 text-xs text-[#b9ae98] hover:text-[#f7f2e7]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Descartar</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: INICIAR JOGO (Clean Uncluttered Hero with Central Wheel) */}
      {activeTab === 'inicio' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" data-testid="roleta-home-screen">
          {/* Left / Center Stage: Central Highlighted Wheel + Iniciar CTA */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-[#4a3a14] bg-gradient-to-b from-[#17130b] to-[#0e0c08] p-6 lg:col-span-7">
            <div className="w-full text-center">
              <div className="text-xs font-semibold uppercase tracking-[0.22em] text-[#d9b24c]">
                {selectedMainMode === 'leitura365'
                  ? `Modo A · Leitura Bíblica 365 (${activeReadingScope.label})`
                  : 'Modo B · Conhecimento Bíblico Geral'}
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-bold text-[#f7f2e7]">
                Pronto para girar com os casais?
              </h2>
            </div>

            <div className="my-5">
              <RoletaWheel
                sectors={homeWheelSectors}
                isSpinning={false}
                spinNonce={0}
                targetSectorIndex={null}
                onSpinClick={() => launchRound()}
                silentMode={roletaSettings.silentMode}
                size="md"
                ctaLabel="INICIAR"
              />
            </div>

            <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-center">
              <button
                type="button"
                data-testid="roleta-home-start-btn"
                onClick={() => launchRound()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-7 py-3.5 text-base font-bold text-[#0e0c08] shadow-xl shadow-[#d9b24c]/20 transition hover:brightness-110"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Iniciar Rodada Agora</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('batalha')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#4a3a14] bg-[#1c170e] px-5 py-3.5 text-sm font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c]"
              >
                <Swords className="h-4 w-4" />
                <span>Batalha dos Casais</span>
              </button>
            </div>
          </div>

          {/* Right Column: Mode, Meeting, Participants & Concise KPIs */}
          <div className="space-y-4 lg:col-span-5">
            {/* Quick Setup Card */}
            <div className="space-y-4 rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                  Modo Principal de Jogo
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="roleta-mode-btn-leitura365"
                    onClick={() => setSelectedMainMode('leitura365')}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                      selectedMainMode === 'leitura365'
                        ? 'border-[#d9b24c] bg-[#211a0e] text-[#f5dc8e]'
                        : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                    }`}
                  >
                    <div className="font-bold">Leitura 365 Dias</div>
                    <div className="mt-0.5 text-[11px] opacity-75">Plano anual do GP</div>
                  </button>
                  <button
                    type="button"
                    data-testid="roleta-mode-btn-geral"
                    onClick={() => setSelectedMainMode('conhecimento_geral')}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                      selectedMainMode === 'conhecimento_geral'
                        ? 'border-[#d9b24c] bg-[#211a0e] text-[#f5dc8e]'
                        : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                    }`}
                  >
                    <div className="font-bold">Conhecimento Geral</div>
                    <div className="mt-0.5 text-[11px] opacity-75">20 categorias bíblicas</div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                    Reunião do Calendário
                  </label>
                  <select
                    value={selectedEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
                  >
                    {meetingEvents.slice(0, 18).map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {formatBrDate(ev.date)} · {ev.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                    Perguntas na Rodada
                  </label>
                  <select
                    aria-label="Perguntas na Rodada"
                    data-testid="roleta-question-count-select"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
                  >
                    {![4, 6, 8, 10, 12, 16].includes(questionCount) && (
                      <option value={questionCount}>{questionCount} perguntas (personalizado)</option>
                    )}
                    <option value={4}>4 perguntas (rápida)</option>
                    <option value={6}>6 perguntas</option>
                    <option value={8}>8 perguntas</option>
                    <option value={10}>10 perguntas (padrão)</option>
                    <option value={12}>12 perguntas</option>
                    <option value={16}>16 perguntas (noite especial)</option>
                  </select>
                </div>
              </div>

              {/* Active Couples Quick Selector */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-[#b9ae98]">
                    <Users className="h-3.5 w-3.5 text-[#d9b24c]" />
                    Casais Participantes ({selectedCoupleIds.length}/{activeCouples.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCoupleIds(
                        selectedCoupleIds.length === activeCouples.length
                          ? activeCouples.slice(0, 2).map((c) => c.id)
                          : activeCouples.map((c) => c.id)
                      )
                    }
                    className="text-[11px] font-semibold text-[#d9b24c] hover:underline"
                  >
                    {selectedCoupleIds.length === activeCouples.length ? 'Reduzir' : 'Todos'}
                  </button>
                </div>
                <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-[#261f14] bg-[#0e0c08] p-2.5">
                  {activeCouples.map((c) => {
                    const checked = selectedCoupleIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setSelectedCoupleIds((prev) =>
                            prev.includes(c.id)
                              ? prev.length > 1
                                ? prev.filter((id) => id !== c.id)
                                : prev
                              : [...prev, c.id]
                          )
                        }
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          checked
                            ? 'border-[#d9b24c] bg-[#211a0e] text-[#f5dc8e]'
                            : 'border-[#2c2416] bg-[#14110b] text-[#8c806a]'
                        }`}
                      >
                        {c.names}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Concise Activity Indicators */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#2c2416] bg-[#14110b] p-3.5 text-center">
                <div className="text-xl font-bold text-[#f5dc8e]" data-testid="roleta-kpi-questions">
                  {approvedQuestionsCount}
                </div>
                <div className="text-[11px] text-[#b9ae98]">Perguntas prontas</div>
              </div>
              <div className="rounded-xl border border-[#2c2416] bg-[#14110b] p-3.5 text-center">
                <div className="text-xl font-bold text-[#f5dc8e]">{history.length}</div>
                <div className="text-[11px] text-[#b9ae98]">Rodadas feitas</div>
              </div>
              <div className="rounded-xl border border-[#2c2416] bg-[#14110b] p-3.5 text-center">
                <div className="text-xl font-bold text-[#f5dc8e]">
                  {totalQuestionsPlayed > 0 ? `${overallAccuracy}%` : '—'}
                </div>
                <div className="text-[11px] text-[#b9ae98]">Aproveitamento</div>
              </div>
            </div>

            {/* Last Round Summary */}
            <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#d9b24c]">
                Última Rodada Realizada
              </div>
              {lastRound ? (
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#f7f2e7]">{lastRound.title}</div>
                    <div className="text-xs text-[#b9ae98]">
                      {formatBrDate(lastRound.eventDate || lastRound.createdAt)} ·{' '}
                      {lastRound.turns.length} perguntas
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('historico')}
                    className="rounded-lg border border-[#3a3020] bg-[#1c170e] px-3 py-1.5 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
                  >
                    Ver Histórico
                  </button>
                </div>
              ) : (
                <p className="mt-1 text-xs text-[#b9ae98]">
                  Nenhuma rodada concluída ainda. Clique em <strong>Iniciar Rodada Agora</strong>{' '}
                  para estrear a Roleta da Verdade!
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LEITURA BÍBLICA 365 DIAS */}
      {activeTab === 'leitura365' && (
        <RoletaReading365Panel
          config={readingConfig}
          readingStartDate={appSettings.readingStartDate || '2027-01-01'}
          questions={questions}
          onChangeConfig={setReadingConfig}
          onStartReadingRound={() =>
            launchRound({
              mainMode: 'leitura365',
              modalityId: 'especial_leitura_365',
              readingCfg: readingConfig,
            })
          }
          onGenerateAiForScope={(scopeLabel, allowedChapters) => {
            setAiPrefillScope({ scopeLabel, allowedChapters });
            setActiveTab('ia');
          }}
        />
      )}

      {/* TAB 3: CONHECIMENTO BÍBLICO GERAL */}
      {activeTab === 'conhecimento' && (
        <div className="space-y-5" data-testid="roleta-general-knowledge-panel">
          <div className="flex flex-col gap-4 rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
                Modo B · 20 Categorias Configuráveis
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-bold text-[#f7f2e7]">
                Conhecimento Bíblico Geral
              </h2>
              <p className="mt-1 text-sm text-[#c8bda6]">
                Escolha as categorias que entram na roleta desta noite ({selectedCategoryIds.length}{' '}
                selecionadas).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedCategoryIds(categories.filter((c) => c.active).map((c) => c.id))
                }
                className="rounded-xl border border-[#3a3020] bg-[#1c170e] px-3.5 py-2 text-xs font-semibold text-[#f5dc8e]"
              >
                Selecionar Todas
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('configuracoes')}
                className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3.5 py-2 text-xs font-semibold text-[#c8bda6]"
              >
                Personalizar Categorias
              </button>
              <button
                type="button"
                data-testid="roleta-start-general-btn"
                onClick={() =>
                  launchRound({
                    mainMode: 'conhecimento_geral',
                    modalityId: 'roleta_tradicional',
                    categoryIds: selectedCategoryIds,
                  })
                }
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-5 py-2.5 text-sm font-bold text-[#0e0c08]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Iniciar com Selecionadas</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories
              .filter((c) => c.active)
              .map((cat) => {
                const countInCat = questions.filter(
                  (q) => !q.archived && q.approvalStatus === 'approved' && q.categoryId === cat.id
                ).length;
                const checked = selectedCategoryIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setSelectedCategoryIds((prev) =>
                        prev.includes(cat.id)
                          ? prev.length > 1
                            ? prev.filter((id) => id !== cat.id)
                            : prev
                          : [...prev, cat.id]
                      )
                    }
                    className={`rounded-xl border p-4 text-left transition ${
                      checked
                        ? 'border-[#d9b24c] bg-[#1e180e]'
                        : 'border-[#2c2416] bg-[#14110b] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {checked && <CheckCircle2 className="h-4 w-4 text-[#d9b24c]" />}
                    </div>
                    <div className="mt-2 text-sm font-bold text-[#f7f2e7]">{cat.name}</div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#b9ae98]">{cat.description}</p>
                    <div className="mt-2.5 text-[11px] font-semibold text-[#d9b24c]">
                      {countInCat} pergunta(s) pronta(s)
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB 4: BATALHA DOS CASAIS */}
      {activeTab === 'batalha' && (
        <RoletaBattlePanel
          couples={couples}
          onStartBattle={({ participants, balancedDifficulty, questionsPerMatch, mainMode }) => {
            const battle = createBattleState(
              participants,
              questionsPerMatch,
              balancedDifficulty
            );
            launchRound({
              title: `Batalha dos Casais (${participants.length} casais)`,
              mainMode,
              modalityId: 'batalha_casais',
              participants,
              questionCount: battle.matches.length * questionsPerMatch,
              battle,
            });
          }}
        />
      )}

      {/* TAB 5: DESAFIOS ESPECIAIS */}
      {activeTab === 'desafios' && (
        <RoletaSpecialChallengesPanel
          templates={templates}
          categories={categories}
          defaultCoopGoal={roletaSettings.scoring.cooperativeDefaultGoal}
          defaultCoopAwardIndividual={roletaSettings.scoring.cooperativeAwardIndividualOnWin}
          onLaunchCooperative={(goalPoints, qCount, awardIndividual) =>
            launchRound({
              title: `Rodada Cooperativa · Meta ${goalPoints} pts`,
              mainMode: selectedMainMode,
              modalityId: 'rodada_cooperativa',
              questionCount: qCount,
              cooperative: {
                enabled: true,
                targetPoints: goalPoints,
                currentPoints: 0,
                targetQuestions: qCount,
                awardIndividualOnWin: awardIndividual,
                goalAchieved: false,
              },
            })
          }
          onLaunchModality={(modalityId) => {
            setSelectedModalityId(modalityId);
            launchRound({
              modalityId,
              mainMode: modalityId === 'especial_leitura_365' ? 'leitura365' : selectedMainMode,
            });
          }}
          onLaunchTemplate={(tpl) => {
            const mergedReading = tpl.readingConfig
              ? { ...readingConfig, ...tpl.readingConfig }
              : readingConfig;
            const participants = buildParticipantsFromSelection();
            const battle = tpl.isBattle
              ? createBattleState(
                  participants.slice(0, Math.max(2, Math.min(8, participants.length))),
                  4,
                  true
                )
              : undefined;
            launchRound({
              title: tpl.name,
              mainMode: tpl.mainMode,
              modalityId: tpl.modalityId,
              categoryIds: tpl.categoryIds.length > 0 ? tpl.categoryIds : selectedCategoryIds,
              questionCount: tpl.questionCount,
              timerSec: tpl.timerSec,
              difficultyFilter: tpl.difficultyFilter,
              readingCfg: tpl.mainMode === 'leitura365' ? mergedReading : undefined,
              battle,
              cooperative:
                tpl.modalityId === 'rodada_cooperativa'
                  ? {
                      enabled: true,
                      targetPoints: tpl.cooperativeGoal || roletaSettings.scoring.cooperativeDefaultGoal,
                      currentPoints: 0,
                      targetQuestions: tpl.questionCount,
                      awardIndividualOnWin: roletaSettings.scoring.cooperativeAwardIndividualOnWin,
                      goalAchieved: false,
                    }
                  : undefined,
            });
          }}
          onSaveTemplates={handleSaveTemplates}
          onNotify={onNotify}
        />
      )}

      {/* TAB 6: BANCO DE PERGUNTAS */}
      {activeTab === 'banco' && (
        <RoletaQuestionBankPanel
          questions={questions}
          categories={categories}
          isAdmin={isAdmin}
          defaultBibleVersion={roletaSettings.defaultBibleVersion}
          onSaveQuestions={handleSaveQuestions}
          onResetRepetitionHistory={handleResetRepetitionHistory}
          onNotify={onNotify}
        />
      )}

      {/* TAB 7: CRIAR PERGUNTAS COM IA */}
      {activeTab === 'ia' && (
        <RoletaAiGeneratorPanel
          categories={categories}
          existingQuestions={questions}
          defaultBibleVersion={roletaSettings.defaultBibleVersion}
          readingConfig={readingConfig}
          readingStartDate={appSettings.readingStartDate || '2027-01-01'}
          prefillScope={aiPrefillScope}
          onPublishQuestions={(approved) => handleSaveQuestions([...approved, ...questions])}
          onNotify={onNotify}
        />
      )}

      {/* TAB 8: CONFIGURAÇÕES */}
      {activeTab === 'configuracoes' && (
        <RoletaSettingsPanel
          settings={roletaSettings}
          categories={categories}
          isAdmin={isAdmin}
          onSaveSettings={handleSaveSettings}
          onSaveCategories={handleSaveCategories}
          onNotify={onNotify}
        />
      )}

      {/* TAB 9: HISTÓRICO E RESULTADOS */}
      {activeTab === 'historico' && (
        <RoletaHistoryPanel
          history={history}
          categories={categories}
          couples={couples}
          auditLog={auditLog}
          groupName={appSettings.groupName}
          isAdmin={isAdmin}
          onCorrectScore={handleCorrectHistoryScore}
          onOpenRanking={onOpenRanking}
        />
      )}
    </div>
  );
};

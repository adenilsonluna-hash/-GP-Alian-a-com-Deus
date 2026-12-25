import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Ban,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flag,
  Heart,
  HelpCircle,
  Lightbulb,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  SkipForward,
  Sparkles,
  Swords,
  Type,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import { ROLETA_MODALITY_BY_ID } from '../../data/roletaSeed';
import { BibleNavigationTarget } from '../../types/bible';
import {
  MenVsWomenTeamId,
  RoletaActiveRound,
  RoletaCategory,
  RoletaModalityId,
  RoletaQuestion,
  RoletaSettings,
  RoletaSoundProfileId,
  RoletaTurnOutcome,
  SpecialResourceId,
} from '../../types/roleta';
import {
  WheelSector,
  eliminateOneWrongAlternative,
  getActiveTurnParticipant,
} from '../../utils/roletaEngine';
import {
  ROLETA_SPECIAL_RESOURCES,
  SPECIAL_RESOURCE_BY_ID,
  derivePracticalApplication,
  getEffectiveSpecialResourceId,
  getEncouragingTurnMessage,
  normalizeAlternativeKey,
} from '../../utils/roletaShuffle';
import {
  DEFAULT_ROLETA_SOUND_PROFILE_ID,
  ROLETA_SOUND_PROFILES,
  playCorrectCue,
  playRevealCue,
  playTimerUrgentTick,
  playWrongCue,
  previewRoletaSoundProfile,
} from '../../utils/roletaSound';
import { CorrectionModalTab } from './RoletaCorrectionModal';
import { RoletaWheel } from './RoletaWheel';

export interface JudgeTurnOptions {
  adversaryTargetId?: string;
  selectedAnswerText?: string;
  isRebound?: boolean;
  reboundTeamId?: MenVsWomenTeamId;
}

interface RoletaLiveStageProps {
  round: RoletaActiveRound;
  sectors: WheelSector[];
  categories: RoletaCategory[];
  currentQuestion: RoletaQuestion | null;
  settings: RoletaSettings;
  isSpinning: boolean;
  spinNonce: number;
  targetSectorIndex: number | null;
  eligibleCount: number;
  isAdmin?: boolean;
  publicRankingAuthorized?: boolean;
  onSpin: () => void;
  onSpinComplete: () => void;
  onRevealQuestion: () => void;
  onRevealAnswer: () => void;
  onJudgeTurn: (outcome: RoletaTurnOutcome, options?: JudgeTurnOptions | string) => void;
  onNextTurn: () => void;
  onTogglePause: () => void;
  onEndRound: () => void;
  onRestartRound?: () => void;
  onUseHint: () => void;
  onEliminateOption: (eliminated: string) => void;
  onPassTurn: (targetParticipantId: string) => void;
  onUpdateRoundFlags: (patch: Partial<RoletaActiveRound>) => void;
  onAddGuestParticipant: (guestName: string) => void;
  onTimerTick: (nextSec: number) => void;
  onOpenBibleTarget: (target: BibleNavigationTarget) => void;
  onBackToHub?: () => void;
  onOpenCorrection?: (initialTab?: CorrectionModalTab) => void;
  onSelectParticipant?: (participantId: string) => void;
  onSelectRepresentative?: (memberId: string) => void;
  onDrawRepresentative?: () => void;
  onDrawSpecialResource?: () => void;
  onActivateSpecialResource?: (resourceId: SpecialResourceId | null) => void;
  onChooseCoringaResource?: (resourceId: SpecialResourceId) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  soundProfileId?: RoletaSoundProfileId;
  soundVolume?: number;
  onChangeSoundProfile?: (profileId: RoletaSoundProfileId) => void;
}

const DIFFICULTY_LABEL: Record<string, string> = {
  facil: 'Fácil',
  intermediaria: 'Intermediária',
  dificil: 'Difícil',
};

const OUTCOME_FEEDBACK_LABEL: Record<RoletaTurnOutcome, string> = {
  correct: 'Acerto registrado',
  needs_complement: 'Resposta registrada para complementar',
  wrong: 'Resposta não acertada',
  passed_correct: 'Acerto no direito de resposta',
  passed_wrong: 'Erro no direito de resposta',
  skipped: 'Pergunta pulada',
  annulled: 'Turno anulado',
};

const CORINGA_OPTIONS: SpecialResourceId[] = [
  'dobro_pontos',
  'segunda_chance',
  'oportunidade_resposta',
  'desafio_surpresa',
  'todos_participam',
];

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

function calcAccuracy(hits: number, answered: number): number {
  if (answered <= 0) return 0;
  return Math.round((hits / answered) * 100);
}

export const RoletaLiveStage: React.FC<RoletaLiveStageProps> = ({
  round,
  sectors,
  categories,
  currentQuestion,
  settings,
  isSpinning,
  spinNonce,
  targetSectorIndex,
  eligibleCount,
  isAdmin = false,
  publicRankingAuthorized = false,
  onSpin,
  onSpinComplete,
  onRevealQuestion,
  onRevealAnswer,
  onJudgeTurn,
  onNextTurn,
  onTogglePause,
  onEndRound,
  onRestartRound,
  onUseHint,
  onEliminateOption,
  onPassTurn,
  onUpdateRoundFlags,
  onAddGuestParticipant,
  onTimerTick,
  onOpenBibleTarget,
  onBackToHub,
  onOpenCorrection,
  onSelectParticipant,
  onSelectRepresentative,
  onDrawRepresentative,
  onDrawSpecialResource,
  onActivateSpecialResource,
  onChooseCoringaResource,
  isFullscreen,
  onToggleFullscreen,
  soundProfileId,
  soundVolume,
  onChangeSoundProfile,
}) => {
  const [localFullScreen, setLocalFullScreen] = useState(false);
  const fullScreen = isFullscreen ?? localFullScreen;
  const handleToggleFullScreen = () => {
    if (onToggleFullscreen) {
      onToggleFullscreen();
    } else {
      setLocalFullScreen((v) => !v);
    }
  };
  const activeSoundProfileId: RoletaSoundProfileId =
    soundProfileId ?? settings.soundProfileId ?? DEFAULT_ROLETA_SOUND_PROFILE_ID;
  const activeSoundVolume = soundVolume ?? settings.soundVolume ?? 1;

  const [selectedAltIndex, setSelectedAltIndex] = useState<number | null>(
    round.selectedAlternativeIndex ?? null
  );
  const [confirmedAltText, setConfirmedAltText] = useState<string | null>(null);
  const [secondChanceNotice, setSecondChanceNotice] = useState<string | null>(null);
  const [showPassPicker, setShowPassPicker] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const [guestNameInput, setGuestNameInput] = useState('');
  const [adversaryTargetId, setAdversaryTargetId] = useState<string>('');
  const [answerPreviewRevealed, setAnswerPreviewRevealed] = useState(false);

  const activeParticipant = useMemo(() => getActiveTurnParticipant(round), [round]);
  const effectiveModalityId: RoletaModalityId = round.currentModalityId ?? round.modalityId;
  const modalitySpec = ROLETA_MODALITY_BY_ID[effectiveModalityId];
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const currentCategory = currentQuestion ? categoryMap.get(currentQuestion.categoryId) : undefined;

  const isMenVsWomen = Boolean(round.menVsWomen?.enabled);
  const mvw = round.menVsWomen;
  const activeTeam: MenVsWomenTeamId | undefined = isMenVsWomen
    ? mvw?.activeTeam ?? 'homens'
    : undefined;
  const opponentTeam: MenVsWomenTeamId | undefined = activeTeam
    ? activeTeam === 'homens'
      ? 'mulheres'
      : 'homens'
    : undefined;
  const activeTeamMembers = useMemo(() => {
    if (!mvw || !activeTeam) return [];
    return activeTeam === 'homens' ? mvw.homens ?? [] : mvw.mulheres ?? [];
  }, [mvw, activeTeam]);

  const effectiveSpecialId = getEffectiveSpecialResourceId(round.specialResources);
  const activeSpecialSpec = round.specialResources?.activeResourceId
    ? SPECIAL_RESOURCE_BY_ID[round.specialResources.activeResourceId]
    : undefined;
  const effectiveSpecialSpec = effectiveSpecialId
    ? SPECIAL_RESOURCE_BY_ID[effectiveSpecialId]
    : undefined;

  const timerEnabled = round.timerEnabled !== false;
  const scoringEnabled = round.scoringEnabled !== false;

  // Use the persisted shuffled alternatives so reload never reshuffles or shifts positions
  const displayedAlternatives = useMemo(() => {
    if (round.currentShuffledAlternatives && round.currentShuffledAlternatives.length > 0) {
      return round.currentShuffledAlternatives;
    }
    return currentQuestion?.alternatives ?? [];
  }, [round.currentShuffledAlternatives, currentQuestion?.alternatives]);

  const effectiveCorrectIndex = useMemo(() => {
    if (
      typeof round.currentCorrectIndex === 'number' &&
      round.currentCorrectIndex >= 0 &&
      round.currentCorrectIndex < displayedAlternatives.length
    ) {
      return round.currentCorrectIndex;
    }
    if (!currentQuestion) return -1;
    const answerKey = normalizeAlternativeKey(currentQuestion.answer);
    return displayedAlternatives.findIndex(
      (opt) => normalizeAlternativeKey(opt) === answerKey
    );
  }, [round.currentCorrectIndex, displayedAlternatives, currentQuestion]);

  // Expose live state on document.body.dataset.state
  useEffect(() => {
    const prev = document.body.dataset.state;
    if (round.status === 'paused') document.body.dataset.state = 'paused';
    else if (round.status === 'finished') document.body.dataset.state = 'finished';
    else document.body.dataset.state = 'playing';

    return () => {
      if (prev) document.body.dataset.state = prev;
      else delete document.body.dataset.state;
    };
  }, [round.status]);

  // Reset local turn UI state when question or turn nonce changes
  useEffect(() => {
    setSelectedAltIndex(null);
    setConfirmedAltText(null);
    setSecondChanceNotice(null);
    setShowPassPicker(false);
    setAnswerPreviewRevealed(false);
  }, [round.currentQuestionId, round.currentTurnNonce, round.turns.length]);

  // Countdown timer loop
  useEffect(() => {
    if (!timerEnabled) return;
    if (!round.timerRunning || round.status !== 'question_revealed') return;
    if (round.currentTimerRemaining <= 0) return;

    const timer = window.setInterval(() => {
      const next = Math.max(0, round.currentTimerRemaining - 1);
      if (next > 0 && next <= 5) {
        playTimerUrgentTick(round.silentMode, activeSoundProfileId, activeSoundVolume);
      }
      onTimerTick(next);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    timerEnabled,
    round.timerRunning,
    round.status,
    round.currentTimerRemaining,
    round.silentMode,
    activeSoundProfileId,
    activeSoundVolume,
    onTimerTick,
  ]);

  const orderedParticipants = useMemo(() => {
    if (publicRankingAuthorized && scoringEnabled) {
      return [...round.participants].sort(
        (a, b) => (round.scores[b.id] ?? 0) - (round.scores[a.id] ?? 0)
      );
    }
    return round.participants;
  }, [round.participants, round.scores, publicRankingAuthorized, scoringEnabled]);

  const activeBattleMatch = useMemo(
    () => round.battle?.matches.find((m) => m.id === round.battle?.activeMatchId),
    [round.battle]
  );

  const timerPct =
    round.timerSec > 0
      ? Math.max(0, Math.min(100, Math.round((round.currentTimerRemaining / round.timerSec) * 100)))
      : 0;
  const isTimerUrgent =
    timerEnabled && round.currentTimerRemaining > 0 && round.currentTimerRemaining <= 5;
  const isTimerExpired =
    timerEnabled && round.status === 'question_revealed' && round.currentTimerRemaining === 0;

  const validTurnsCount = useMemo(
    () => round.turns.filter((t) => !t.annulled && t.outcome !== 'annulled').length,
    [round.turns]
  );

  const lastTurn = round.turns[round.turns.length - 1];
  const isTurnRecorded = Boolean(
    currentQuestion &&
      round.status === 'answer_revealed' &&
      lastTurn &&
      lastTurn.questionId === currentQuestion.id &&
      (lastTurn.turnNonce === undefined || lastTurn.turnNonce === round.currentTurnNonce)
  );
  const isAnswerShown = isTurnRecorded || answerPreviewRevealed || round.status === 'answer_revealed';

  const canRevealHint =
    Boolean(currentQuestion?.hints?.length) &&
    round.currentHintsRevealed < (currentQuestion?.hints?.length ?? 0) &&
    !isTurnRecorded &&
    round.status === 'question_revealed';

  const canEliminate =
    displayedAlternatives.length >= 3 &&
    round.currentEliminatedOptions.length < 2 &&
    !isTurnRecorded &&
    round.status === 'question_revealed';

  const otherParticipants = round.participants.filter((p) => p.id !== activeParticipant?.id);

  const canOfferOpponentRebound =
    !round.reboundActive &&
    ((isMenVsWomen && Boolean(mvw?.allowOpponentRebound)) ||
      effectiveSpecialId === 'oportunidade_resposta' ||
      effectiveSpecialId === 'passa_ou_repassa');

  const handleTriggerRevealQuestion = () => {
    playRevealCue(round.silentMode, activeSoundProfileId, activeSoundVolume);
    onRevealQuestion();
  };

  const handleTriggerRevealAnswer = () => {
    playRevealCue(round.silentMode, activeSoundProfileId, activeSoundVolume);
    setAnswerPreviewRevealed(true);
    if (round.timerRunning) {
      onUpdateRoundFlags({ timerRunning: false });
    }
    if (isTurnRecorded) {
      onRevealAnswer();
    }
  };

  const handleTriggerJudge = (
    outcome: RoletaTurnOutcome,
    extra?: { selectedAnswerText?: string; isRebound?: boolean; reboundTeamId?: MenVsWomenTeamId }
  ) => {
    if (outcome === 'correct' || outcome === 'passed_correct') {
      playCorrectCue(round.silentMode, activeSoundProfileId, activeSoundVolume);
    } else if (outcome === 'wrong' || outcome === 'passed_wrong') {
      playWrongCue(round.silentMode, activeSoundProfileId, activeSoundVolume);
    } else {
      playRevealCue(round.silentMode, activeSoundProfileId, activeSoundVolume);
    }
    setAnswerPreviewRevealed(true);
    onJudgeTurn(outcome, {
      adversaryTargetId: adversaryTargetId || otherParticipants[0]?.id,
      selectedAnswerText: extra?.selectedAnswerText ?? confirmedAltText ?? undefined,
      isRebound: extra?.isRebound ?? Boolean(round.reboundActive),
      reboundTeamId: extra?.reboundTeamId ?? (round.reboundActive ? opponentTeam : undefined),
    });
  };

  const handleConfirmSelectedAlternative = () => {
    if (selectedAltIndex === null || !currentQuestion || isTurnRecorded) return;
    const chosenText = displayedAlternatives[selectedAltIndex];
    if (!chosenText) return;
    setConfirmedAltText(chosenText);

    const isCorrectSelection =
      effectiveCorrectIndex >= 0
        ? selectedAltIndex === effectiveCorrectIndex
        : normalizeAlternativeKey(chosenText) === normalizeAlternativeKey(currentQuestion.answer);

    if (isCorrectSelection) {
      handleTriggerJudge(
        round.reboundActive || round.currentPassedToParticipantId ? 'passed_correct' : 'correct',
        {
          selectedAnswerText: chosenText,
          isRebound: Boolean(round.reboundActive),
          reboundTeamId: round.reboundActive ? opponentTeam : undefined,
        }
      );
      return;
    }

    // Wrong selection: check Segunda Chance first (without revealing the correct answer)
    if (Boolean(round.secondChanceRemaining) && !round.reboundActive) {
      playWrongCue(round.silentMode, activeSoundProfileId, activeSoundVolume);
      const nextEliminated = round.currentEliminatedOptions.includes(chosenText)
        ? round.currentEliminatedOptions
        : [...round.currentEliminatedOptions, chosenText];
      onUpdateRoundFlags({
        secondChanceRemaining: false,
        secondChanceEliminatedIndex: selectedAltIndex,
        currentEliminatedOptions: nextEliminated,
      });
      setSelectedAltIndex(null);
      setSecondChanceNotice(
        'Segunda Chance ativada! Essa alternativa foi descartada — escolham outra opção para tentar novamente.'
      );
      return;
    }

    // Wrong selection: offer opponent Direito de Resposta / Passa ou Repassa without revealing the correct answer
    if (canOfferOpponentRebound) {
      playWrongCue(round.silentMode, activeSoundProfileId, activeSoundVolume);
      const nextEliminated = round.currentEliminatedOptions.includes(chosenText)
        ? round.currentEliminatedOptions
        : [...round.currentEliminatedOptions, chosenText];
      onUpdateRoundFlags({
        reboundActive: true,
        secondChanceEliminatedIndex: selectedAltIndex,
        currentEliminatedOptions: nextEliminated,
        timerRunning: false,
      });
      setSelectedAltIndex(null);
      setSecondChanceNotice(null);
      return;
    }

    // Normal wrong or wrong on rebound: finalize turn and reveal answer
    handleTriggerJudge(
      round.reboundActive || round.currentPassedToParticipantId ? 'passed_wrong' : 'wrong',
      {
        selectedAnswerText: chosenText,
        isRebound: Boolean(round.reboundActive),
        reboundTeamId: round.reboundActive ? opponentTeam : undefined,
      }
    );
  };

  const handleEliminateClick = () => {
    if (!currentQuestion) return;
    const questionWithCurrentAlts: RoletaQuestion = {
      ...currentQuestion,
      alternatives: displayedAlternatives,
    };
    const removed = eliminateOneWrongAlternative(
      questionWithCurrentAlts,
      round.currentEliminatedOptions
    );
    if (removed) onEliminateOption(removed);
  };

  const handleAddGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guestNameInput.trim();
    if (!clean) return;
    onAddGuestParticipant(clean);
    setGuestNameInput('');
  };

  const a11yPromptClass =
    round.accessibilityMode || fullScreen
      ? 'text-2xl sm:text-3xl leading-snug font-semibold'
      : 'text-xl sm:text-2xl leading-snug font-semibold';
  const a11yOptionClass =
    round.accessibilityMode || fullScreen ? 'text-base sm:text-lg py-4' : 'text-sm sm:text-base py-3.5';

  const wrapperClass = fullScreen
    ? 'fixed inset-0 z-[70] flex flex-col gap-4 overflow-y-auto bg-[#0b0907] text-[#f5efe0] p-4 sm:p-6'
    : 'space-y-4';

  const cardSurface = 'border-[#3d3118] bg-[#14110b] text-[#f7f2e7]';
  const isWheelBusyOrLocked =
    isSpinning ||
    round.status === 'paused' ||
    round.status === 'question_ready' ||
    round.status === 'question_revealed' ||
    round.status === 'answer_revealed' ||
    eligibleCount === 0;

  const isLastPlannedTurn =
    validTurnsCount >= round.totalPlannedQuestions &&
    !round.battle?.enabled &&
    !(isMenVsWomen && mvw && mvw.teamStats.homens.points === mvw.teamStats.mulheres.points);

  const canSwitchParticipant =
    Boolean(onSelectParticipant) &&
    !isSpinning &&
    !round.battle?.enabled &&
    !isMenVsWomen &&
    round.participants.length > 1 &&
    !isTurnRecorded;

  const activeBannerName = isMenVsWomen
    ? round.reboundActive
      ? opponentTeam === 'homens'
        ? 'Equipe Homens (Direito de Resposta)'
        : 'Equipe Mulheres (Direito de Resposta)'
      : activeTeam === 'homens'
      ? 'Equipe Homens'
      : 'Equipe Mulheres'
    : activeParticipant?.name ?? 'Grupo';

  const practicalApplicationText = currentQuestion
    ? derivePracticalApplication(currentQuestion)
    : '';

  const encouragingMsg =
    isTurnRecorded && lastTurn
      ? getEncouragingTurnMessage(
          lastTurn.outcome === 'correct' || lastTurn.outcome === 'passed_correct',
          Boolean(lastTurn.isRebound),
          lastTurn.answeringParticipantName || activeBannerName
        )
      : '';

  return (
    <div className={wrapperClass} data-testid="roleta-live-stage">
      {/* 1. Activity & Meeting Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${cardSurface}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          {onBackToHub && !fullScreen && (
            <button
              type="button"
              onClick={onBackToHub}
              title="Voltar à tela inicial da Roleta (progresso salvo automaticamente)"
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#18140d] px-3 text-xs font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Início</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#c8bda6]">
              <span className="font-semibold uppercase tracking-[0.14em] text-[#d9b24c]">
                {isMenVsWomen
                  ? 'Homens x Mulheres'
                  : round.mainMode === 'leitura365'
                  ? 'Leitura 365 Dias'
                  : 'Roleta da Verdade'}
              </span>
              {(round.eventTitle || round.eventDate) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 truncate">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" />
                    <span className="truncate">
                      {round.eventTitle ? `${round.eventTitle}` : 'Reunião do GP'}
                      {round.eventDate ? ` (${formatShortDate(round.eventDate)})` : ''}
                    </span>
                  </span>
                </>
              )}
              {round.readingScopeLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate text-[#f5dc8e]">{round.readingScopeLabel}</span>
                </>
              )}
            </div>
            <h2 className="font-serif-display truncate text-lg sm:text-xl font-bold text-[#f7f2e7]">
              {round.title}
            </h2>
          </div>
        </div>

        {/* Turn Counter + Stage Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-xs font-semibold tabular-nums text-[#f5dc8e] px-2.5 py-1.5 rounded-lg border border-[#4a3a14] bg-[#1a150d]">
            Rodada {Math.min(validTurnsCount + (isTurnRecorded ? 0 : 1), round.totalPlannedQuestions)} /{' '}
            {round.totalPlannedQuestions}
          </div>

          <button
            type="button"
            onClick={() => onUpdateRoundFlags({ presenterMode: !round.presenterMode })}
            title="Modo Apresentação: oculta resposta e botões do apresentador na tela projetada"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              round.presenterMode
                ? 'border-[#d9b24c] bg-[#d9b24c]/20 text-[#f5dc8e]'
                : 'border-[#3a3020] bg-[#1a160f] text-[#c8bda6] hover:border-[#d9b24c]/50'
            }`}
          >
            {round.presenterMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Apresentação</span>
          </button>

          <div className="flex items-center gap-1.5 rounded-lg border border-[#3a3020] bg-[#1a160f] px-2 py-1">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" />
            <select
              data-testid="roleta-live-sound-select"
              aria-label="Som da roleta"
              value={activeSoundProfileId}
              onChange={(e) => {
                const nextId = e.target.value as RoletaSoundProfileId;
                onChangeSoundProfile?.(nextId);
                if (!round.silentMode) {
                  previewRoletaSoundProfile(nextId, activeSoundVolume);
                }
              }}
              className="max-w-[185px] bg-transparent pr-1 text-xs font-medium text-[#f5dc8e] focus:outline-none"
            >
              {ROLETA_SOUND_PROFILES.map((profile) => (
                <option key={profile.id} value={profile.id} className="bg-[#14110b] text-[#f7f2e7]">
                  {profile.number}. {profile.shortName}
                </option>
              ))}
            </select>
            <button
              type="button"
              data-testid="roleta-live-sound-test-btn"
              onClick={() => previewRoletaSoundProfile(activeSoundProfileId, activeSoundVolume)}
              title="Ouvir o som selecionado em volume alto"
              className="rounded-md border border-[#4a3a14] bg-[#241c0f] px-2 py-1 text-[11px] font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c] hover:bg-[#312512]"
            >
              Testar
            </button>
          </div>

          <button
            type="button"
            onClick={() => onUpdateRoundFlags({ silentMode: !round.silentMode })}
            title="Alternar efeitos sonoros"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              round.silentMode
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-[#3a3020] bg-[#1a160f] text-[#c8bda6] hover:border-[#d9b24c]/50'
            }`}
          >
            {round.silentMode ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{round.silentMode ? 'Silencioso' : 'Som'}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateRoundFlags({ accessibilityMode: !round.accessibilityMode })}
            title="Aumentar tamanho da fonte para projeção ou leitura"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              round.accessibilityMode
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-[#3a3020] bg-[#1a160f] text-[#c8bda6] hover:border-[#d9b24c]/50'
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            <span className="hidden md:inline">A+</span>
          </button>

          <button
            type="button"
            data-testid="roleta-fullscreen-btn"
            onClick={handleToggleFullScreen}
            title={fullScreen ? 'Sair da Tela Cheia (Esc)' : 'Projetar Roleta em Tela Cheia'}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
              fullScreen
                ? 'border-[#d9b24c] bg-[#d9b24c] text-[#0e0c08] hover:brightness-110'
                : 'border-[#d9b24c]/60 bg-[#231b0d] text-[#f5dc8e] hover:border-[#d9b24c] hover:bg-[#312512]'
            }`}
          >
            {fullScreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{fullScreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}</span>
          </button>
        </div>
      </div>

      {/* Confirmation Banners (End / Restart) */}
      {showEndConfirm && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-950/35 px-4 py-3 text-sm text-amber-100">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
            <span>Deseja encerrar a atividade agora e salvar os registros desta rodada?</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowEndConfirm(false)}
              className="rounded-lg border border-amber-300/30 px-3 py-1.5 text-xs font-medium hover:bg-white/10"
            >
              Voltar à atividade
            </button>
            <button
              type="button"
              data-testid="roleta-confirm-end-btn"
              onClick={() => {
                setShowEndConfirm(false);
                onEndRound();
              }}
              className="rounded-lg bg-[#d9b24c] px-3.5 py-1.5 text-xs font-semibold text-[#120f09] hover:brightness-110"
            >
              Confirmar encerramento
            </button>
          </div>
        </div>
      )}

      {showRestartConfirm && onRestartRound && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-950/35 px-4 py-3 text-sm text-amber-100">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 shrink-0 text-amber-300" />
            <span>Reiniciar esta rodada do zero mantendo os mesmos participantes e configurações?</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRestartConfirm(false)}
              className="rounded-lg border border-amber-300/30 px-3 py-1.5 text-xs font-medium hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                setShowRestartConfirm(false);
                onRestartRound();
              }}
              className="rounded-lg bg-[#d9b24c] px-3.5 py-1.5 text-xs font-semibold text-[#120f09] hover:brightness-110"
            >
              Reiniciar agora
            </button>
          </div>
        </div>
      )}

      {/* HOMENS X MULHERES LIVE SCOREBOARD */}
      {isMenVsWomen && mvw && (
        <div
          className={`rounded-2xl border p-4 ${cardSurface}`}
          data-testid="roleta-mvw-scoreboard"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-11 md:items-center">
            {/* Homens Card */}
            <div
              className={`md:col-span-4 rounded-xl border p-3.5 transition ${
                (round.reboundActive ? opponentTeam === 'homens' : activeTeam === 'homens')
                  ? 'border-blue-400 bg-blue-950/45 shadow-[0_0_24px_rgba(59,130,246,0.2)]'
                  : 'border-blue-900/50 bg-[#111521]'
              }`}
              data-testid="roleta-mvw-team-homens"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-300">
                    Equipe Homens
                  </p>
                  <p className="text-xs text-blue-100/80">
                    {(mvw.homens ?? []).length} participante(s)
                  </p>
                </div>
                <p className="text-3xl font-extrabold tabular-nums text-white" data-testid="roleta-mvw-homens-pts">
                  {mvw.teamStats.homens.points}
                  <span className="ml-1 text-xs font-normal text-blue-200">pts</span>
                </p>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-blue-400/20 pt-2 text-[11px] tabular-nums text-blue-100/85">
                <span>Resp: <strong>{mvw.teamStats.homens.answered}</strong></span>
                <span className="text-emerald-300">Acertos: <strong>{mvw.teamStats.homens.correct}</strong></span>
                <span className="text-rose-300">Erros: <strong>{mvw.teamStats.homens.wrong}</strong></span>
                <span>
                  Aproveit.: <strong>{calcAccuracy(mvw.teamStats.homens.correct, mvw.teamStats.homens.answered)}%</strong>
                </span>
              </div>
            </div>

            {/* Center Match Status */}
            <div className="md:col-span-3 flex flex-col items-center justify-center text-center py-1">
              <span className="font-serif-display text-lg font-extrabold tracking-widest text-[#d9b24c]">
                HOMENS × MULHERES
              </span>
              <span className="mt-1 text-xs font-semibold tabular-nums text-[#e6d7b1]">
                {mvw.tiebreakerActive
                  ? 'Rodada de Desempate!'
                  : `Rodada ${Math.min(validTurnsCount + (isTurnRecorded ? 0 : 1), round.totalPlannedQuestions)} de ${round.totalPlannedQuestions}`}
              </span>
              {mvw.activeRepresentativeName && (
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-xs text-[#f5dc8e]">
                  <span>
                    Representante: <strong className="text-white">{mvw.activeRepresentativeName}</strong>
                  </span>
                  {onDrawRepresentative && !isTurnRecorded && (
                    <button
                      type="button"
                      onClick={onDrawRepresentative}
                      title="Sortear outro representante da equipe ativa"
                      className="inline-flex items-center gap-1 rounded-md border border-[#4a3a14] bg-[#1c160d] px-2 py-0.5 text-[11px] font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
                    >
                      <Shuffle className="h-3 w-3" />
                      Sortear
                    </button>
                  )}
                </div>
              )}
              {onSelectRepresentative && activeTeamMembers.length > 1 && !isTurnRecorded && (
                <select
                  aria-label="Escolher representante da equipe"
                  value={mvw.activeRepresentativeId ?? ''}
                  onChange={(e) => onSelectRepresentative(e.target.value)}
                  className="mt-1.5 max-w-full rounded-lg border border-[#4a3a14] bg-[#0e0c08] px-2 py-1 text-[11px] text-[#f5dc8e] focus:border-[#d9b24c] focus:outline-none"
                >
                  {activeTeamMembers.map((member) => (
                    <option key={member.id} value={member.id}>
                      Representante: {member.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Mulheres Card */}
            <div
              className={`md:col-span-4 rounded-xl border p-3.5 transition ${
                (round.reboundActive ? opponentTeam === 'mulheres' : activeTeam === 'mulheres')
                  ? 'border-rose-400 bg-rose-950/45 shadow-[0_0_24px_rgba(244,63,94,0.2)]'
                  : 'border-rose-900/50 bg-[#1e1015]'
              }`}
              data-testid="roleta-mvw-team-mulheres"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-300">
                    Equipe Mulheres
                  </p>
                  <p className="text-xs text-rose-100/80">
                    {(mvw.mulheres ?? []).length} participante(s)
                  </p>
                </div>
                <p className="text-3xl font-extrabold tabular-nums text-white" data-testid="roleta-mvw-mulheres-pts">
                  {mvw.teamStats.mulheres.points}
                  <span className="ml-1 text-xs font-normal text-rose-200">pts</span>
                </p>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rose-400/20 pt-2 text-[11px] tabular-nums text-rose-100/85">
                <span>Resp: <strong>{mvw.teamStats.mulheres.answered}</strong></span>
                <span className="text-emerald-300">Acertos: <strong>{mvw.teamStats.mulheres.correct}</strong></span>
                <span className="text-rose-300">Erros: <strong>{mvw.teamStats.mulheres.wrong}</strong></span>
                <span>
                  Aproveit.: <strong>{calcAccuracy(mvw.teamStats.mulheres.correct, mvw.teamStats.mulheres.answered)}%</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RECURSOS ESPECIAIS LIVE BAR */}
      {round.specialResources?.enabled && !round.presenterMode && (
        <div
          className="rounded-2xl border border-[#4a3a14]/70 bg-[#17120a] px-4 py-3"
          data-testid="roleta-special-resources-bar"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Zap className="h-4 w-4 shrink-0 text-[#d9b24c]" />
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#d9b24c]">
                  Recursos Especiais ({round.specialResources.mode === 'aleatorio' ? 'Aleatório' : 'Manual'})
                </p>
                {activeSpecialSpec ? (
                  <p className="mt-0.5 text-xs text-[#f5efe0]" data-testid="roleta-active-special-resource">
                    <strong className="text-[#f5dc8e]">{activeSpecialSpec.title}:</strong>{' '}
                    {effectiveSpecialSpec && effectiveSpecialSpec.id !== activeSpecialSpec.id
                      ? `Coringa aplicado como ${effectiveSpecialSpec.title} — ${effectiveSpecialSpec.description}`
                      : activeSpecialSpec.description}
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-[#b5aa94]">
                    Nenhum recurso especial ativo nesta pergunta. Sorteie ou escolha manualmente para dinamizar a rodada.
                  </p>
                )}
              </div>
            </div>

            {!isTurnRecorded && (
              <div className="flex flex-wrap items-center gap-2">
                {onDrawSpecialResource && (
                  <button
                    type="button"
                    data-testid="roleta-draw-special-btn"
                    onClick={onDrawSpecialResource}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#d9b24c]/60 bg-[#271e0f] px-3 text-xs font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c] hover:bg-[#342814]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Sortear Recurso</span>
                  </button>
                )}
                {onActivateSpecialResource && (
                  <select
                    aria-label="Selecionar recurso especial manualmente"
                    data-testid="roleta-select-special-resource"
                    value={round.specialResources.activeResourceId ?? ''}
                    onChange={(e) => {
                      const val = e.target.value as SpecialResourceId | '';
                      onActivateSpecialResource(val ? val : null);
                    }}
                    className="min-h-[36px] rounded-lg border border-[#3d3118] bg-[#0e0c08] px-2.5 text-xs text-[#f5dc8e] focus:border-[#d9b24c] focus:outline-none"
                  >
                    <option value="">Sem recurso especial</option>
                    {ROLETA_SPECIAL_RESOURCES.map((res) => (
                      <option key={res.id} value={res.id}>
                        {res.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          {/* Coringa Benefit Picker */}
          {round.specialResources.activeResourceId === 'recurso_coringa' &&
            !round.specialResources.resolvedCoringaResourceId &&
            onChooseCoringaResource &&
            !isTurnRecorded && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#3a2e14] pt-2.5">
                <span className="text-xs font-semibold text-[#f5dc8e]">
                  Recurso Coringa — escolha qual benefício aplicar:
                </span>
                {CORINGA_OPTIONS.map((optId) => {
                  const spec = SPECIAL_RESOURCE_BY_ID[optId];
                  return (
                    <button
                      key={optId}
                      type="button"
                      onClick={() => onChooseCoringaResource(optId)}
                      className="rounded-lg border border-[#d9b24c]/50 bg-[#241b0e] px-2.5 py-1 text-xs font-semibold text-[#f5dc8e] hover:bg-[#332713]"
                    >
                      {spec.shortLabel}
                    </button>
                  );
                })}
              </div>
            )}
        </div>
      )}

      {/* Tiebreaker Banner */}
      {round.status === 'tiebreaker' && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#d9b24c] bg-[#29200d] px-4 py-3 text-sm text-[#f5dc8e]">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-4 w-4" />
            <span>Desempate em andamento — gire a roleta para a pergunta decisiva.</span>
          </div>
        </div>
      )}

      {/* Cooperative Goal Progress Banner */}
      {round.cooperative?.enabled && (
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <Users className="h-4 w-4" />
              <span>Modo Cooperativo · Meta Coletiva do Grupo</span>
            </div>
            <span className="tabular-nums font-bold text-[#f5dc8e]">
              {round.cooperative.currentPoints} / {round.cooperative.targetPoints} pts
            </span>
          </div>
          <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-[#241e14]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[#d9b24c] transition-all duration-500"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(
                    (round.cooperative.currentPoints / Math.max(1, round.cooperative.targetPoints)) * 100
                  )
                )}%`,
              }}
            />
          </div>
          <p className="mt-1.5 text-xs text-[#c8bda6]">
            {round.cooperative.goalAchieved
              ? 'Meta coletiva alcançada! Todo o grupo venceu junto.'
              : 'As respostas corretas somam para a meta coletiva do grupo.'}
          </p>
        </div>
      )}

      {/* Active Battle Match Banner */}
      {round.battle?.enabled && activeBattleMatch && (
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <Swords className="h-4 w-4" />
              <span>Desafio entre Equipes · {activeBattleMatch.label}</span>
              <span>
                · {round.coupleAnswerMode === 'individual' ? 'Resposta individual' : 'Resposta em conjunto do casal'}
              </span>
            </div>
            <span className="text-xs tabular-nums text-[#c8bda6]">
              Perguntas no confronto: {activeBattleMatch.questionsPlayed}/{round.battle.questionsPerMatch}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 items-center gap-3 text-center">
            <div
              className={`rounded-xl border p-2.5 ${
                activeParticipant?.id === activeBattleMatch.participantAId
                  ? 'border-[#d9b24c] bg-[#251d0e]'
                  : 'border-[#332a1b] bg-[#18140d]'
              }`}
            >
              <p className="truncate text-sm font-semibold text-[#f7f2e7]">
                {round.participants.find((p) => p.id === activeBattleMatch.participantAId)?.name ?? 'A definir'}
              </p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-[#f5dc8e]">
                {activeBattleMatch.scoreA}
              </p>
            </div>
            <div className="font-serif-display text-lg font-bold text-[#d9b24c]">VS</div>
            <div
              className={`rounded-xl border p-2.5 ${
                activeParticipant?.id === activeBattleMatch.participantBId
                  ? 'border-[#d9b24c] bg-[#251d0e]'
                  : 'border-[#332a1b] bg-[#18140d]'
              }`}
            >
              <p className="truncate text-sm font-semibold text-[#f7f2e7]">
                {round.participants.find((p) => p.id === activeBattleMatch.participantBId)?.name ?? 'A definir'}
              </p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-[#f5dc8e]">
                {activeBattleMatch.scoreB}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Paused Overlay Banner */}
      {round.status === 'paused' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d9b24c]/60 bg-[#231b0d] px-4 py-3 text-sm text-[#f5dc8e]">
          <span>Rodada pausada. O estado atual está salvo automaticamente.</span>
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#d9b24c] px-4 py-2 text-xs font-bold text-[#120f09]"
          >
            <Play className="h-3.5 w-3.5" />
            Continuar rodada
          </button>
        </div>
      )}

      {/* 2. WHEEL-DOMINANT STAGE */}
      {!currentQuestion ? (
        <div
          className={`mx-auto flex flex-col items-center rounded-2xl border p-5 sm:p-7 ${cardSurface} ${
            fullScreen ? 'w-full max-w-none flex-1 justify-center' : 'max-w-4xl'
          }`}
        >
          {/* Active Participant / Team Identification */}
          <div className="flex w-full flex-col items-center gap-2 text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d9b24c]">
              {isMenVsWomen
                ? 'Gire a roleta para sortear a equipe e a pergunta'
                : round.currentPassedToParticipantId
                ? 'Passa ou Repassa · Vez de'
                : round.playScope === 'individual'
                ? 'Participante da vez'
                : 'Casal participante da vez'}
            </span>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <h3
                className={`font-serif-display font-bold text-[#f7f2e7] ${
                  fullScreen ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'
                }`}
                data-testid="roleta-active-participant"
              >
                {activeBannerName}
              </h3>
              {canSwitchParticipant && (
                <select
                  aria-label="Selecionar participante"
                  value={activeParticipant?.id ?? ''}
                  onChange={(e) => onSelectParticipant?.(e.target.value)}
                  className="min-h-[36px] rounded-xl border border-[#4a3a14] bg-[#0e0c08] px-3 text-xs font-medium text-[#f5dc8e] focus:border-[#d9b24c] focus:outline-none"
                >
                  {round.participants.map((p) => (
                    <option key={p.id} value={p.id}>
                      Trocar: {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {round.currentSpouseName && !isMenVsWomen && (
              <p className="text-sm font-semibold text-[#f5dc8e]">
                Resposta Individual: {round.currentSpouseName}
              </p>
            )}
          </div>

          {/* Large Centered Wheel */}
          <div className={fullScreen ? 'my-3' : 'my-4'}>
            <RoletaWheel
              sectors={sectors}
              mode={isMenVsWomen ? 'teams' : 'categories'}
              isSpinning={isSpinning}
              spinNonce={spinNonce}
              targetSectorIndex={targetSectorIndex}
              selectedSectorIndex={targetSectorIndex}
              onSpinClick={onSpin}
              onSpinComplete={onSpinComplete}
              disabled={isWheelBusyOrLocked}
              silentMode={round.silentMode}
              soundProfileId={activeSoundProfileId}
              soundVolume={activeSoundVolume}
              size={fullScreen ? 'fullscreen' : 'xl'}
              ctaLabel="GIRAR"
            />
          </div>

          {/* Prominent GIRAR ROLETA CTA */}
          <button
            type="button"
            data-testid="roleta-spin-btn"
            onClick={onSpin}
            disabled={isWheelBusyOrLocked}
            className="mt-2 inline-flex min-h-[54px] w-full max-w-md items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#e2be5b] via-[#d9b24c] to-[#b88928] px-8 text-base sm:text-lg font-extrabold tracking-wide text-[#0e0c08] shadow-xl shadow-[#d9b24c]/20 transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-5 w-5 ${isSpinning ? 'animate-spin' : ''}`} />
            <span>{isSpinning ? 'GIRANDO ROLETA...' : 'GIRAR ROLETA'}</span>
          </button>

          <div className="mt-3 text-center text-xs text-[#c8bda6]">
            {eligibleCount > 0 ? (
              <span>
                <strong className="tabular-nums text-[#f5dc8e]">{eligibleCount}</strong> pergunta(s) pronta(s) no recorte atual.
              </span>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <span>Todas as perguntas deste recorte já foram utilizadas.</span>
                <button
                  type="button"
                  onClick={() => onUpdateRoundFlags({ allowRepetitionOverride: true })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9b24c]/50 bg-[#251d0f] px-3.5 py-2 text-xs font-semibold text-[#f5dc8e] hover:bg-[#332712]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Liberar repetição controlada nesta rodada
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Active Question Arena */
        <div
          className={`grid grid-cols-1 lg:grid-cols-12 ${
            fullScreen ? 'flex-1 items-stretch gap-4' : 'gap-5'
          }`}
        >
          {/* Left: Wheel & Active Participant/Team */}
          <div
            className={`flex flex-col items-center justify-between rounded-2xl border ${
              fullScreen ? 'p-4 lg:col-span-5' : 'p-5 lg:col-span-5'
            } ${cardSurface}`}
          >
            <div className="w-full text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#d9b24c]">
                {round.reboundActive
                  ? 'Direito de Resposta'
                  : isMenVsWomen
                  ? 'Equipe da vez'
                  : round.currentPassedToParticipantId
                  ? 'Passa ou Repassa · Vez de'
                  : round.playScope === 'individual'
                  ? 'Participante da vez'
                  : 'Casal participante'}
              </p>
              <p
                className={`font-serif-display mt-1 font-bold text-[#f7f2e7] ${
                  fullScreen ? 'text-2xl sm:text-3xl' : 'text-2xl'
                }`}
                data-testid="roleta-active-participant"
              >
                {activeBannerName}
              </p>
              {isMenVsWomen && mvw?.activeRepresentativeName && !round.reboundActive && (
                <p className="mt-1 text-xs font-semibold text-[#f5dc8e]">
                  Representante: {mvw.activeRepresentativeName}
                </p>
              )}
              {canSwitchParticipant && (
                <div className="mt-2 flex justify-center">
                  <select
                    aria-label="Selecionar participante"
                    value={activeParticipant?.id ?? ''}
                    onChange={(e) => onSelectParticipant?.(e.target.value)}
                    className="min-h-[34px] rounded-lg border border-[#4a3a14] bg-[#0e0c08] px-2.5 text-xs text-[#f5dc8e]"
                  >
                    {round.participants.map((p) => (
                      <option key={p.id} value={p.id}>
                        Trocar: {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {round.currentSpouseName && !isMenVsWomen && (
                <p className="mt-1.5 text-xs font-semibold text-[#f5dc8e]">
                  Resposta Individual: {round.currentSpouseName}
                </p>
              )}
            </div>

            <div className="my-3">
              <RoletaWheel
                sectors={sectors}
                mode={isMenVsWomen ? 'teams' : 'categories'}
                isSpinning={isSpinning}
                spinNonce={spinNonce}
                targetSectorIndex={targetSectorIndex}
                selectedSectorIndex={targetSectorIndex}
                onSpinClick={onSpin}
                onSpinComplete={onSpinComplete}
                disabled={isWheelBusyOrLocked}
                silentMode={round.silentMode}
                soundProfileId={activeSoundProfileId}
                soundVolume={activeSoundVolume}
                size={fullScreen ? 'fullscreen-split' : 'lg'}
                ctaLabel="GIRAR"
              />
            </div>

            {round.currentSectorLabel && (
              <div className="w-full rounded-xl border border-[#d9b24c]/40 bg-[#1a150c] px-3.5 py-2.5 text-center text-xs text-[#e6d7b1]">
                {isMenVsWomen ? 'Sorteado na roleta:' : 'Categoria sorteada:'}{' '}
                <strong className="text-sm text-[#f5dc8e]">{round.currentSectorLabel}</strong>
              </div>
            )}
          </div>

          {/* Right: Fullscreen-ready Question, Shuffled Alternatives & Biblical Feedback Panel */}
          <div
            className={`flex flex-col justify-between rounded-2xl border p-5 sm:p-6 ${
              fullScreen ? 'lg:col-span-7' : 'lg:col-span-7'
            } ${cardSurface}`}
            data-testid="roleta-question-panel"
          >
            {round.status === 'question_ready' ? (
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#d9b24c]">
                  {currentCategory?.name ?? 'Tema bíblico'} · {DIFFICULTY_LABEL[currentQuestion.difficulty]}
                </p>
                <h3 className="font-serif-display mt-2 text-2xl sm:text-3xl font-bold text-[#f7f2e7]">
                  {modalitySpec?.name ?? 'Pergunta Sorteada'}
                </h3>
                <p className="mt-2 max-w-md text-sm text-[#c8bda6]">{modalitySpec?.rulesSummary}</p>
                <button
                  type="button"
                  onClick={handleTriggerRevealQuestion}
                  className="mt-6 inline-flex min-h-[50px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b98a25] px-7 text-base font-bold text-[#0e0c08] shadow-lg transition hover:brightness-110"
                >
                  <Eye className="h-5 w-5" />
                  Exibir Pergunta
                </button>
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-between space-y-5">
                <div>
                  {/* Question Metadata Row & Timer */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2c2416] pb-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: currentCategory?.color ?? '#d9b24c' }}
                      />
                      <span className="text-[#f5dc8e]">
                        {currentCategory?.name ?? currentQuestion.categoryId}
                      </span>
                      <span className="text-[#6d6250]">·</span>
                      <span className="text-[#c8bda6]">{DIFFICULTY_LABEL[currentQuestion.difficulty]}</span>
                      <span className="text-[#6d6250]">·</span>
                      <span className="text-[#c8bda6]">{modalitySpec?.shortName}</span>
                      {effectiveSpecialSpec && (
                        <>
                          <span className="text-[#6d6250]">·</span>
                          <span className="text-amber-300">{effectiveSpecialSpec.shortLabel}</span>
                        </>
                      )}
                    </div>

                    {timerEnabled && (
                      <div className="flex items-center gap-2">
                        <div
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-bold tabular-nums ${
                            isTimerExpired
                              ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                              : isTimerUrgent
                              ? 'border-amber-400 bg-amber-950/60 text-amber-200'
                              : 'border-[#4a3a14] bg-[#1a150d] text-[#f5dc8e]'
                          }`}
                        >
                          <Clock className="h-4 w-4" />
                          <span>{round.currentTimerRemaining}s</span>
                        </div>
                        {!isTurnRecorded && (
                          <button
                            type="button"
                            onClick={() => onUpdateRoundFlags({ timerRunning: !round.timerRunning })}
                            className="rounded-lg border border-[#3d3118] bg-[#1a150d] px-2.5 py-1.5 text-xs text-[#c8bda6] hover:text-[#f5dc8e]"
                          >
                            {round.timerRunning ? 'Pausar' : 'Iniciar'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Timer Progress Bar */}
                  {timerEnabled && (
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#241e14]">
                      <div
                        className={`h-full transition-all duration-500 ${
                          isTimerExpired
                            ? 'bg-rose-500'
                            : isTimerUrgent
                            ? 'bg-amber-400'
                            : 'bg-[#d9b24c]'
                        }`}
                        style={{ width: `${timerPct}%` }}
                      />
                    </div>
                  )}

                  {/* Rebound (Direito de Resposta) Banner */}
                  {round.reboundActive && !isTurnRecorded && (
                    <div
                      className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/50 bg-sky-950/40 px-4 py-3 text-xs text-sky-100"
                      data-testid="roleta-rebound-banner"
                    >
                      <span>
                        <strong className="text-sky-300">Direito de Resposta ativado!</strong>{' '}
                        {isMenVsWomen
                          ? `${opponentTeam === 'homens' ? 'Equipe Homens' : 'Equipe Mulheres'} agora pode escolher uma alternativa para conquistar os pontos!`
                          : 'A outra equipe ou casal agora pode responder para conquistar a pontuação!'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleTriggerJudge('wrong', { isRebound: false })}
                        className="rounded-lg border border-sky-300/35 bg-sky-900/50 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-800/70"
                      >
                        Encerrar sem repasse
                      </button>
                    </div>
                  )}

                  {/* Second Chance Notice */}
                  {secondChanceNotice && !isTurnRecorded && (
                    <div
                      className="mt-3 rounded-xl border border-amber-400/50 bg-amber-950/40 px-4 py-2.5 text-xs font-medium text-amber-100"
                      data-testid="roleta-second-chance-notice"
                    >
                      {secondChanceNotice}
                    </div>
                  )}

                  {/* Highlighted Question Prompt */}
                  <div className="mt-4 rounded-2xl border border-[#4a3a14]/70 bg-[#0e0c08] p-5">
                    <p
                      className={`text-[#fbf8f1] ${a11yPromptClass}`}
                      data-testid="roleta-question-prompt"
                    >
                      {currentQuestion.prompt}
                    </p>
                  </div>

                  {/* Progressive Hints Revealed */}
                  {round.currentHintsRevealed > 0 && currentQuestion.hints && (
                    <div className="mt-3.5 space-y-1.5 rounded-xl border border-amber-500/35 bg-amber-950/25 p-3.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                        Pistas reveladas ({round.currentHintsRevealed}/{currentQuestion.hints.length})
                      </p>
                      {currentQuestion.hints.slice(0, round.currentHintsRevealed).map((hint, idx) => (
                        <p key={idx} className="text-sm text-amber-100">
                          <strong>Pista {idx + 1}:</strong> {hint}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Shuffled Alternatives (A / B / C / D) — ZERO leakage before confirmation */}
                  {displayedAlternatives.length > 0 && (
                    <div
                      className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                      data-testid="roleta-alternatives-grid"
                    >
                      {displayedAlternatives.map((opt, idx) => {
                        const isEliminated =
                          round.currentEliminatedOptions.includes(opt) ||
                          (round.secondChanceEliminatedIndex === idx && !isAnswerShown);
                        const isSelected = selectedAltIndex === idx;
                        const isCorrectOpt = idx === effectiveCorrectIndex;
                        const wasConfirmedWrong =
                          isAnswerShown &&
                          !round.presenterMode &&
                          !isCorrectOpt &&
                          ((confirmedAltText !== null &&
                            normalizeAlternativeKey(confirmedAltText) ===
                              normalizeAlternativeKey(opt)) ||
                            (isTurnRecorded &&
                              lastTurn?.selectedAnswerText !== undefined &&
                              normalizeAlternativeKey(lastTurn.selectedAnswerText) ===
                                normalizeAlternativeKey(opt)));

                        const letter = String.fromCharCode(65 + idx);

                        let optClass =
                          'border-[#3c311c] bg-[#1a150e] text-[#f5efe0] hover:border-[#d9b24c]/70';
                        let dataState = 'idle';

                        if (isAnswerShown && !round.presenterMode) {
                          if (isCorrectOpt) {
                            optClass =
                              'border-emerald-400 bg-emerald-950/60 text-emerald-100 ring-1 ring-emerald-400/60';
                            dataState = 'correct';
                          } else if (wasConfirmedWrong) {
                            optClass =
                              'border-rose-400 bg-rose-950/60 text-rose-100 ring-1 ring-rose-400/50';
                            dataState = 'wrong';
                          } else {
                            optClass = 'border-[#2b2418] bg-[#14110b] text-[#9b907c] opacity-75';
                            dataState = 'dimmed';
                          }
                        } else if (isEliminated) {
                          optClass =
                            'border-[#2b2418] bg-[#120f0a] text-[#6d6554] line-through opacity-45 cursor-not-allowed';
                          dataState = 'eliminated';
                        } else if (isSelected) {
                          optClass =
                            'border-[#d9b24c] bg-[#2a2110] text-[#f5dc8e] ring-1 ring-[#d9b24c]/60';
                          dataState = 'selected';
                        }

                        return (
                          <button
                            key={`${idx}-${opt}`}
                            type="button"
                            data-testid={`roleta-option-${idx}`}
                            data-option-state={dataState}
                            disabled={isEliminated || isTurnRecorded}
                            onClick={() => setSelectedAltIndex(idx)}
                            className={`flex items-start gap-3 rounded-xl border px-4 text-left transition ${a11yOptionClass} ${optClass}`}
                          >
                            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/35 text-xs font-extrabold">
                              {letter}
                            </span>
                            <span className="font-medium leading-snug">{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Confirm Selected Alternative CTA (only when an alternative is selected and turn not recorded) */}
                  {!isTurnRecorded && displayedAlternatives.length > 0 && !round.presenterMode && (
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        data-testid="roleta-confirm-answer-btn"
                        disabled={selectedAltIndex === null}
                        onClick={handleConfirmSelectedAlternative}
                        className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e2be5b] via-[#d9b24c] to-[#b88928] px-6 text-sm sm:text-base font-extrabold text-[#0e0c08] shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <CheckCircle2 className="h-5 w-5" />
                        <span>
                          {selectedAltIndex !== null
                            ? `Confirmar Resposta (${String.fromCharCode(65 + selectedAltIndex)})`
                            : 'Selecione uma alternativa para confirmar'}
                        </span>
                      </button>

                      {!isAnswerShown && (
                        <button
                          type="button"
                          data-testid="roleta-reveal-answer-btn"
                          onClick={handleTriggerRevealAnswer}
                          className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-[#d9b24c]/70 bg-[#231b0e] px-4 text-xs sm:text-sm font-bold text-[#f5dc8e] transition hover:bg-[#2f2412]"
                        >
                          <Eye className="h-4 w-4" />
                          <span>Revelar Resposta</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Reveal button for open-ended questions without alternatives */}
                  {!isAnswerShown && displayedAlternatives.length === 0 && !round.presenterMode && (
                    <div className="mt-4">
                      <button
                        type="button"
                        data-testid="roleta-reveal-answer-btn"
                        onClick={handleTriggerRevealAnswer}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#d9b24c] bg-[#231b0e] px-5 text-sm font-bold text-[#f5dc8e] transition hover:bg-[#2f2412]"
                      >
                        <Eye className="h-4 w-4" />
                        <span>Revelar Resposta e Fundamento Bíblico</span>
                      </button>
                    </div>
                  )}

                  {/* Revealed Answer, Biblical Foundation & Practical Application */}
                  {isAnswerShown && !round.presenterMode && (
                    <div
                      className="mt-4 space-y-3 rounded-2xl border border-emerald-500/45 bg-emerald-950/30 p-4"
                      data-testid="roleta-answer-panel"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                          Resposta Correta e Fundamento Bíblico ({currentQuestion.bibleVersion})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenBibleTarget({
                              bookId: currentQuestion.bibleRef.bookId,
                              chapter: currentQuestion.bibleRef.chapter,
                              verse: currentQuestion.bibleRef.verseStart,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9b24c]/50 bg-[#1e180d] px-3 py-1.5 text-xs font-semibold text-[#f5dc8e] hover:bg-[#2d2312]"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Ler {currentQuestion.bibleRef.label} na Bíblia (ARA)
                        </button>
                      </div>

                      <p className="text-lg font-bold text-white" data-testid="roleta-correct-answer-text">
                        {currentQuestion.answer}
                      </p>

                      <p className="text-sm leading-relaxed text-emerald-100/90">
                        {currentQuestion.explanation}
                      </p>

                      {/* Practical Christian Application */}
                      <div
                        className="rounded-xl border border-[#d9b24c]/35 bg-[#1b150c] p-3"
                        data-testid="roleta-practical-application"
                      >
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#d9b24c]">
                          Aplicação Prática para o Casal e a Família
                        </p>
                        <p className="mt-1 text-sm text-[#f5efe0]">{practicalApplicationText}</p>
                      </div>

                      {/* Couple Dialogue Prompt (when available) */}
                      {currentQuestion.coupleDialoguePrompt && (
                        <div className="flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/25 p-3">
                          <Heart className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-rose-300">
                              Momento de Diálogo do Casal
                            </p>
                            <p className="mt-0.5 text-sm text-rose-100">
                              {currentQuestion.coupleDialoguePrompt}
                            </p>
                          </div>
                        </div>
                      )}

                      {isTurnRecorded && lastTurn && (
                        <div className="space-y-1.5 border-t border-emerald-500/25 pt-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
                            <span>
                              {OUTCOME_FEEDBACK_LABEL[lastTurn.outcome]} —{' '}
                              <strong>
                                {lastTurn.teamId
                                  ? lastTurn.teamId === 'homens'
                                    ? 'Equipe Homens'
                                    : 'Equipe Mulheres'
                                  : lastTurn.answeringParticipantName}
                              </strong>
                              {lastTurn.representativeName ? ` (${lastTurn.representativeName})` : ''}
                            </span>
                            {scoringEnabled && (
                              <strong className="text-sm tabular-nums text-[#f5dc8e]">
                                {lastTurn.pointsAwarded >= 0
                                  ? `+${lastTurn.pointsAwarded} pts`
                                  : `${lastTurn.pointsAwarded} pts`}
                              </strong>
                            )}
                          </div>
                          {encouragingMsg && (
                            <p className="text-xs italic text-[#f5dc8e]/90">{encouragingMsg}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {isAnswerShown && round.presenterMode && (
                    <div className="mt-4 rounded-xl border border-[#d9b24c]/40 bg-[#20190d] p-4 text-center text-sm text-[#f5dc8e]">
                      Modo Apresentação ativo — resposta oculta na tela projetada. Desative “Apresentação” para exibir o texto completo.
                    </div>
                  )}
                </div>

                {/* Action Footer: Assist Tools + Presenter Manual Override OR Next Round */}
                <div className="space-y-3 border-t border-[#2f2616] pt-4">
                  {!isTurnRecorded ? (
                    <>
                      {/* Optional Assist Tools */}
                      {(canRevealHint || canEliminate || (!isMenVsWomen && otherParticipants.length > 0)) && (
                        <div className="flex flex-wrap items-center gap-2">
                          {canRevealHint && (
                            <button
                              type="button"
                              onClick={onUseHint}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-950/30 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-900/40"
                            >
                              <Lightbulb className="h-3.5 w-3.5" />
                              Dica
                              {scoringEnabled ? ` (-${settings.scoring.hintDeductionPoints} pts)` : ''}
                            </button>
                          )}

                          {canEliminate && (
                            <button
                              type="button"
                              onClick={handleEliminateClick}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-950/30 px-3 text-xs font-semibold text-sky-200 hover:bg-sky-900/40"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Eliminar alternativa
                            </button>
                          )}

                          {!isMenVsWomen && otherParticipants.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setShowPassPicker((v) => !v)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-950/30 px-3 text-xs font-semibold text-purple-200 hover:bg-purple-900/40"
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                              Passar ou Repassar
                            </button>
                          )}
                        </div>
                      )}

                      {/* Passa ou Repassa Target Selector */}
                      {showPassPicker && !isMenVsWomen && otherParticipants.length > 0 && (
                        <div className="rounded-xl border border-purple-400/40 bg-[#1d1524] p-3">
                          <p className="text-xs font-semibold text-purple-200">
                            Escolha qual participante recebe a pergunta:
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {otherParticipants.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  onPassTurn(p.id);
                                  setShowPassPicker(false);
                                }}
                                className="rounded-lg border border-purple-300/35 bg-purple-900/40 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-800/60"
                              >
                                {p.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Adversary target picker */}
                      {effectiveModalityId === 'desafio_adversario' &&
                        scoringEnabled &&
                        settings.scoring.enableAdversarySteal &&
                        otherParticipants.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#c8bda6]">
                            <span>Alvo do desafio:</span>
                            <select
                              value={adversaryTargetId || otherParticipants[0]?.id}
                              onChange={(e) => setAdversaryTargetId(e.target.value)}
                              className="rounded-lg border border-[#4a3a14] bg-[#1a150e] px-2.5 py-1.5 text-xs text-[#f5efe0]"
                            >
                              {otherParticipants.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                      {/* Presenter Manual Outcome Registration (oral response or override) */}
                      {!round.presenterMode && (
                        <div className="space-y-2">
                          <p className="text-xs text-[#b5aa94]">
                            Registro direto do apresentador para{' '}
                            <strong className="text-[#f5dc8e]">{activeBannerName}</strong>:
                          </p>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <button
                              type="button"
                              data-testid="roleta-judge-correct-btn"
                              onClick={() =>
                                handleTriggerJudge(
                                  round.reboundActive || round.currentPassedToParticipantId
                                    ? 'passed_correct'
                                    : 'correct'
                                )
                              }
                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs sm:text-sm font-bold text-white shadow transition hover:bg-emerald-500"
                            >
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                              <span>Acerto</span>
                            </button>
                            <button
                              type="button"
                              data-testid="roleta-judge-complement-btn"
                              onClick={() => handleTriggerJudge('needs_complement')}
                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-900/45 px-3 text-xs sm:text-sm font-bold text-amber-100 transition hover:bg-amber-800/55"
                            >
                              <HelpCircle className="h-4 w-4 shrink-0" />
                              <span>Complementar</span>
                            </button>
                            <button
                              type="button"
                              data-testid="roleta-judge-wrong-btn"
                              onClick={() =>
                                handleTriggerJudge(
                                  round.reboundActive || round.currentPassedToParticipantId
                                    ? 'passed_wrong'
                                    : 'wrong'
                                )
                              }
                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-rose-700 px-3 text-xs sm:text-sm font-bold text-white shadow transition hover:bg-rose-600"
                            >
                              <XCircle className="h-4 w-4 shrink-0" />
                              <span>Não acertou</span>
                            </button>
                            <button
                              type="button"
                              data-testid="roleta-judge-skip-btn"
                              onClick={() => handleTriggerJudge('skipped')}
                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#4a3a14] bg-[#1a150e] px-3 text-xs sm:text-sm font-semibold text-[#c8bda6] transition hover:text-[#f5dc8e]"
                            >
                              <SkipForward className="h-4 w-4 shrink-0" />
                              <span>Pular</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    /* Prominent Next Round Button */
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-[#c8bda6]">
                        {isLastPlannedTurn
                          ? 'Última pergunta da atividade concluída!'
                          : 'Participação registrada com segurança.'}
                      </span>
                      <button
                        type="button"
                        data-testid="roleta-next-turn-btn"
                        onClick={onNextTurn}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#e2be5b] to-[#b88924] px-6 text-sm sm:text-base font-bold text-[#0e0c08] shadow-lg transition hover:brightness-110"
                      >
                        <span>
                          {isLastPlannedTurn ? 'Concluir Atividade' : 'Próxima Rodada'}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Individual / Couple Scoreboard Strip (when NOT Homens x Mulheres) */}
      {scoringEnabled && !isMenVsWomen && (
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#d9b24c]">
              <Award className="h-4 w-4" />
              <span>
                {publicRankingAuthorized ? 'Placar da Rodada' : 'Participação e Pontos na Rodada'}
              </span>
            </div>

            {round.familyMode && (
              <form onSubmit={handleAddGuestSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={guestNameInput}
                  onChange={(e) => setGuestNameInput(e.target.value)}
                  placeholder="Adicionar visitante..."
                  className="min-h-[36px] w-44 rounded-lg border border-[#3d3118] bg-[#0e0c08] px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c725e]"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#d9b24c]/45 bg-[#261d0f] px-2.5 text-xs font-semibold text-[#f5dc8e] hover:bg-[#332713]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Incluir
                </button>
              </form>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {orderedParticipants.map((p, idx) => {
              const isCurrent = p.id === activeParticipant?.id;
              const streak = round.streaks[p.id] ?? 0;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border px-3 py-2.5 transition ${
                    isCurrent
                      ? 'border-[#d9b24c] bg-[#261d0e]'
                      : 'border-[#2f2617] bg-[#18140d]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] text-[#a79c84]">
                    <span>
                      {publicRankingAuthorized
                        ? `#${idx + 1}`
                        : isCurrent
                        ? 'Vez atual'
                        : round.playScope === 'individual'
                        ? 'Participante'
                        : 'Casal'}
                    </span>
                    {streak >= 2 && (
                      <span className="font-semibold text-amber-300 tabular-nums">
                        {streak} seguidas
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs font-semibold text-[#f7f2e7]">{p.name}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#f5dc8e]">
                    {round.scores[p.id] ?? 0}{' '}
                    <span className="text-[11px] font-normal text-[#b5aa94]">pts</span>
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Painel do Apresentador (Controls: Corrigir / Anular / Reiniciar / Pausar / Encerrar) */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2c2416] bg-[#100e09] px-4 py-3 text-xs text-[#b5aa94]"
        data-testid="roleta-presenter-controls"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#d9b24c] mr-1">
            Painel do Apresentador
          </span>
          {onOpenCorrection && (
            <>
              <button
                type="button"
                data-testid="roleta-open-correction-btn"
                onClick={() => onOpenCorrection('turns')}
                title={
                  isAdmin
                    ? 'Corrigir participante, resultado, pontuação ou ordem da rodada'
                    : 'Apenas o Guia ou Administrador pode realizar correções'
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#3d3118] bg-[#18140d] px-3 font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c]"
              >
                <Wrench className="h-3.5 w-3.5" />
                <span>Corrigir / Pontos</span>
              </button>

              <button
                type="button"
                data-testid="roleta-open-annul-btn"
                onClick={() => onOpenCorrection('round')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#3a2a1c] bg-[#18140d] px-3 font-medium text-[#d8c8a8] transition hover:border-amber-500/60 hover:text-amber-200"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>Anular Rodada</span>
              </button>
            </>
          )}
          {onRestartRound && (
            <button
              type="button"
              data-testid="roleta-restart-round-btn"
              onClick={() => setShowRestartConfirm(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#3a3020] bg-[#18140d] px-3 font-medium text-[#d8c8a8] transition hover:border-[#d9b24c]/60 hover:text-[#f5dc8e]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reiniciar Rodada</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#3a3020] bg-[#18140d] px-3 font-medium text-[#f5efe0] transition hover:border-[#d9b24c]/60"
          >
            {round.status === 'paused' ? (
              <Play className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Pause className="h-3.5 w-3.5 text-[#d9b24c]" />
            )}
            <span>{round.status === 'paused' ? 'Continuar' : 'Pausar'}</span>
          </button>

          <button
            type="button"
            data-testid="roleta-end-round-btn"
            onClick={() => setShowEndConfirm(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/35 px-3 font-medium text-rose-200 transition hover:bg-rose-900/50"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Encerrar Atividade</span>
          </button>
        </div>
      </div>
    </div>
  );
};

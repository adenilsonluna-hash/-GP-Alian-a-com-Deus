import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flag,
  HelpCircle,
  Lightbulb,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Swords,
  Type,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { ROLETA_MODALITY_BY_ID } from '../../data/roletaSeed';
import { BibleNavigationTarget } from '../../types/bible';
import {
  RoletaActiveRound,
  RoletaCategory,
  RoletaModalityId,
  RoletaQuestion,
  RoletaSettings,
  RoletaTurnOutcome,
} from '../../types/roleta';
import {
  WheelSector,
  eliminateOneWrongAlternative,
  getActiveTurnParticipant,
} from '../../utils/roletaEngine';
import {
  playCorrectCue,
  playRevealCue,
  playTimerUrgentTick,
  playWrongCue,
} from '../../utils/roletaSound';
import { RoletaWheel } from './RoletaWheel';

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
  onSpin: () => void;
  onSpinComplete: () => void;
  onRevealQuestion: () => void;
  onRevealAnswer: () => void;
  onJudgeTurn: (outcome: RoletaTurnOutcome, adversaryTargetId?: string) => void;
  onNextTurn: () => void;
  onTogglePause: () => void;
  onEndRound: () => void;
  onUseHint: () => void;
  onEliminateOption: (eliminated: string) => void;
  onPassTurn: (targetParticipantId: string) => void;
  onUpdateRoundFlags: (patch: Partial<RoletaActiveRound>) => void;
  onAddGuestParticipant: (guestName: string) => void;
  onTimerTick: (nextSec: number) => void;
  onOpenBibleTarget: (target: BibleNavigationTarget) => void;
  onBackToHub?: () => void;
}

const DIFFICULTY_LABEL: Record<string, string> = {
  facil: 'Fácil',
  intermediaria: 'Intermediária',
  dificil: 'Difícil',
};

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
  onSpin,
  onSpinComplete,
  onRevealQuestion,
  onRevealAnswer,
  onJudgeTurn,
  onNextTurn,
  onTogglePause,
  onEndRound,
  onUseHint,
  onEliminateOption,
  onPassTurn,
  onUpdateRoundFlags,
  onAddGuestParticipant,
  onTimerTick,
  onOpenBibleTarget,
  onBackToHub,
}) => {
  const [fullScreen, setFullScreen] = useState(false);
  const [selectedAlternative, setSelectedAlternative] = useState<string | null>(null);
  const [showPassPicker, setShowPassPicker] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [guestNameInput, setGuestNameInput] = useState('');
  const [adversaryTargetId, setAdversaryTargetId] = useState<string>('');

  const activeParticipant = useMemo(() => getActiveTurnParticipant(round), [round]);
  const effectiveModalityId: RoletaModalityId = round.currentModalityId ?? round.modalityId;
  const modalitySpec = ROLETA_MODALITY_BY_ID[effectiveModalityId];
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const currentCategory = currentQuestion ? categoryMap.get(currentQuestion.categoryId) : undefined;

  // Expose live game state on document.body.dataset.state for predictable testing & stage status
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

  // Reset local turn UI state when question changes
  useEffect(() => {
    setSelectedAlternative(null);
    setShowPassPicker(false);
  }, [round.currentQuestionId, round.turns.length]);

  // Countdown timer loop
  useEffect(() => {
    if (!round.timerRunning || round.status !== 'question_revealed') return;
    if (round.currentTimerRemaining <= 0) return;

    const timer = window.setInterval(() => {
      const next = Math.max(0, round.currentTimerRemaining - 1);
      if (next > 0 && next <= 5) {
        playTimerUrgentTick(round.silentMode);
      }
      onTimerTick(next);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [round.timerRunning, round.status, round.currentTimerRemaining, round.silentMode, onTimerTick]);

  const rankedParticipants = useMemo(
    () =>
      [...round.participants].sort(
        (a, b) => (round.scores[b.id] ?? 0) - (round.scores[a.id] ?? 0)
      ),
    [round.participants, round.scores]
  );

  const activeBattleMatch = useMemo(
    () => round.battle?.matches.find((m) => m.id === round.battle?.activeMatchId),
    [round.battle]
  );

  const timerPct =
    round.timerSec > 0
      ? Math.max(0, Math.min(100, Math.round((round.currentTimerRemaining / round.timerSec) * 100)))
      : 0;
  const isTimerUrgent = round.currentTimerRemaining > 0 && round.currentTimerRemaining <= 5;
  const isTimerExpired = round.status === 'question_revealed' && round.currentTimerRemaining === 0;

  const canRevealHint =
    Boolean(currentQuestion?.hints?.length) &&
    round.currentHintsRevealed < (currentQuestion?.hints?.length ?? 0) &&
    round.status === 'question_revealed';

  const canEliminate =
    Boolean(currentQuestion?.alternatives && currentQuestion.alternatives.length >= 3) &&
    round.currentEliminatedOptions.length < 2 &&
    round.status === 'question_revealed';

  const otherParticipants = round.participants.filter((p) => p.id !== activeParticipant?.id);

  const handleTriggerRevealQuestion = () => {
    playRevealCue(round.silentMode);
    onRevealQuestion();
  };

  const handleTriggerRevealAnswer = () => {
    playRevealCue(round.silentMode);
    onRevealAnswer();
  };

  const handleTriggerJudge = (outcome: RoletaTurnOutcome) => {
    if (outcome === 'correct' || outcome === 'passed_correct') {
      playCorrectCue(round.silentMode);
    } else if (outcome === 'wrong' || outcome === 'passed_wrong') {
      playWrongCue(round.silentMode);
    }
    onJudgeTurn(outcome, adversaryTargetId || otherParticipants[0]?.id);
  };

  const handleEliminateClick = () => {
    if (!currentQuestion) return;
    const removed = eliminateOneWrongAlternative(currentQuestion, round.currentEliminatedOptions);
    if (removed) onEliminateOption(removed);
  };

  const handleAddGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guestNameInput.trim();
    if (!clean) return;
    onAddGuestParticipant(clean);
    setGuestNameInput('');
  };

  const a11yPromptClass = round.accessibilityMode
    ? 'text-2xl sm:text-3xl leading-snug font-semibold'
    : 'text-xl sm:text-2xl leading-snug font-semibold';
  const a11yOptionClass = round.accessibilityMode ? 'text-lg py-4' : 'text-sm sm:text-base py-3';

  const wrapperClass = fullScreen
    ? 'fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#0b0907] text-[#f5efe0] p-4 sm:p-5'
    : 'space-y-3';

  const cardSurface = fullScreen
    ? 'border-[#3d3118] bg-[#14110b] text-[#f5efe0]'
    : 'border-[#4a3a14]/55 bg-[#12100b] text-[#f5efe0]';

  const isAnswerShown = round.status === 'answer_revealed';
  const lastTurn = round.turns[round.turns.length - 1];

  return (
    <div className={wrapperClass} data-testid="roleta-live-stage">
      {/* Slim Live Control Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 ${cardSurface}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          {onBackToHub && !fullScreen && (
            <button
              type="button"
              onClick={onBackToHub}
              title="Voltar ao Painel da Roleta (rodada salva automaticamente)"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#3a3020] bg-[#18140d] px-2.5 text-xs font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Painel</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#d9b24c]">
              <span>{round.mainMode === 'leitura365' ? 'Leitura 365 Dias' : 'Conhecimento Geral'}</span>
              <span>·</span>
              <span>{modalitySpec?.shortName ?? round.modalityId}</span>
              {round.readingScopeLabel && (
                <>
                  <span>·</span>
                  <span className="truncate">{round.readingScopeLabel}</span>
                </>
              )}
            </div>
            <h2 className="font-serif-display truncate text-base sm:text-lg font-semibold text-[#f8f3e6]">
              {round.title}
            </h2>
          </div>
        </div>

        {/* Progress + Mode Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-[#d9b24c]/35 bg-[#1d180e] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-[#f5dc8e]">
            Pergunta {Math.min(round.turns.length + (isAnswerShown ? 0 : 1), round.totalPlannedQuestions)} / {round.totalPlannedQuestions}
          </span>

          <button
            type="button"
            onClick={() => onUpdateRoundFlags({ presenterMode: !round.presenterMode })}
            title="Modo Apresentação: oculta resposta e controles de avaliação na tela projetada"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              round.presenterMode
                ? 'border-[#d9b24c] bg-[#d9b24c]/20 text-[#f5dc8e]'
                : 'border-[#3a3020] bg-[#1a160f] text-[#c8bfa8] hover:border-[#d9b24c]/50'
            }`}
          >
            {round.presenterMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Apresentação</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateRoundFlags({ silentMode: !round.silentMode })}
            title="Alternar efeitos sonoros"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              round.silentMode
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-[#3a3020] bg-[#1a160f] text-[#c8bfa8] hover:border-[#d9b24c]/50'
            }`}
          >
            {round.silentMode ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{round.silentMode ? 'Silencioso' : 'Som'}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateRoundFlags({ accessibilityMode: !round.accessibilityMode })}
            title="Modo Acessibilidade: aumenta tamanho de fonte e contraste"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              round.accessibilityMode
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-[#3a3020] bg-[#1a160f] text-[#c8bfa8] hover:border-[#d9b24c]/50'
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            <span className="hidden md:inline">A+</span>
          </button>

          <button
            type="button"
            onClick={() => setFullScreen((v) => !v)}
            title={fullScreen ? 'Sair da Tela Cheia' : 'Modo Projeção em Tela Cheia'}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#3a3020] bg-[#1a160f] px-2.5 text-xs font-medium text-[#c8bfa8] transition hover:border-[#d9b24c]/50 hover:text-[#f5dc8e]"
          >
            {fullScreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{fullScreen ? 'Reduzir' : 'Tela Cheia'}</span>
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#3a3020] bg-[#1a160f] px-3 text-xs font-medium text-[#f5efe0] transition hover:border-[#d9b24c]/60"
          >
            {round.status === 'paused' ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5 text-[#d9b24c]" />}
            <span>{round.status === 'paused' ? 'Continuar' : 'Pausar'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowEndConfirm(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/35 px-3 text-xs font-medium text-rose-200 transition hover:bg-rose-900/50"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Encerrar</span>
          </button>
        </div>
      </div>

      {/* End Confirmation Banner */}
      {showEndConfirm && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-950/35 px-4 py-3 text-sm text-amber-100">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0" />
            <span>Deseja encerrar a rodada agora e ir para a tela de resultados e celebração?</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowEndConfirm(false)}
              className="rounded-lg border border-amber-300/30 px-3 py-1.5 text-xs font-medium hover:bg-white/10"
            >
              Voltar ao jogo
            </button>
            <button
              type="button"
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

      {/* Tiebreaker Banner */}
      {round.status === 'tiebreaker' && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#d9b24c] bg-[#29200d] px-4 py-3 text-sm text-[#f5dc8e]">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-4 w-4" />
            <span>DESEMPATE EM ANDAMENTO! Gire a roleta para definir o casal vencedor.</span>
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
          <p className="mt-1.5 text-xs text-[#b5aa94]">
            {round.cooperative.goalAchieved
              ? 'Meta coletiva alcançada! Todo o grupo venceu junto.'
              : 'Os pontos desta rodada somam para a meta coletiva sem gerar pontuação individual.'}
          </p>
        </div>
      )}

      {/* Active Battle Match Banner */}
      {round.battle?.enabled && activeBattleMatch && (
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <Swords className="h-4 w-4" />
              <span>Batalha dos Casais · {activeBattleMatch.label}</span>
              {round.battle.balancedDifficulty && <span>· Dificuldade equilibrada</span>}
            </div>
            <span className="text-xs tabular-nums text-[#c8bfa8]">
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
              <p className="truncate text-sm font-semibold text-[#f8f3e6]">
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
              <p className="truncate text-sm font-semibold text-[#f8f3e6]">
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
          <span>Rodada pausada. O cronômetro e o estado atual estão salvos automaticamente.</span>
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

      {/* Main Two-Column Arena */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Roulette & Active Couple */}
        <div className={`flex flex-col items-center justify-between rounded-2xl border p-4 lg:col-span-5 ${cardSurface}`}>
          <div className="w-full text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#b8a57a]">
              {round.currentPassedToParticipantId ? 'Passa ou Repassa · Vez de' : 'Vez de responder'}
            </p>
            <p className="font-serif-display mt-0.5 text-xl sm:text-2xl font-semibold text-[#f5dc8e]">
              {activeParticipant?.name ?? 'Grupo'}
            </p>
            {round.currentSpouseName && (
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-[#d9b24c]/40 bg-[#261d0e] px-2.5 py-1 text-xs font-semibold text-[#f5dc8e]">
                <Sparkles className="h-3.5 w-3.5" />
                Resposta Individual: {round.currentSpouseName}
              </p>
            )}
          </div>

          <div className="my-2">
            <RoletaWheel
              sectors={sectors}
              isSpinning={isSpinning}
              spinNonce={spinNonce}
              targetSectorIndex={targetSectorIndex}
              onSpinClick={onSpin}
              onSpinComplete={onSpinComplete}
              disabled={
                round.status === 'paused' ||
                round.status === 'question_revealed' ||
                round.status === 'answer_revealed' ||
                eligibleCount === 0
              }
              silentMode={round.silentMode}
              size={fullScreen ? 'lg' : 'md'}
              ctaLabel="Girar"
            />
          </div>

          <div className="w-full space-y-2.5 text-center">
            {round.currentSectorLabel ? (
              <div className="rounded-xl border border-[#d9b24c]/35 bg-[#1c170f] px-3 py-2 text-xs text-[#e6d7b1]">
                Setor sorteado: <strong className="text-[#f5dc8e]">{round.currentSectorLabel}</strong>
              </div>
            ) : (
              <p className="text-xs text-[#a99d85]">
                {eligibleCount > 0
                  ? `${eligibleCount} pergunta(s) disponível(is) no banco para este recorte.`
                  : 'Nenhuma pergunta restante neste filtro. Ative a permissão de repetição ou encerre a rodada.'}
              </p>
            )}

            {eligibleCount === 0 && (
              <button
                type="button"
                onClick={() => onUpdateRoundFlags({ allowRepetitionOverride: true })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9b24c]/50 bg-[#251d0f] px-3 py-2 text-xs font-semibold text-[#f5dc8e] hover:bg-[#332712]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Liberar repetição controlada nesta rodada
              </button>
            )}
          </div>
        </div>

        {/* Right: Active Question Card & Host Controls */}
        <div className={`flex flex-col justify-between rounded-2xl border p-4 sm:p-5 lg:col-span-7 ${cardSurface}`}>
          {!currentQuestion ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#d9b24c]/40 bg-[#1e180e] text-[#d9b24c]">
                <HelpCircle className="h-8 w-8" />
              </div>
              <h3 className="font-serif-display mt-4 text-2xl font-semibold text-[#f8f3e6]">
                Pronto para girar a Roleta
              </h3>
              <p className="mt-2 max-w-md text-sm text-[#b9ae97]">
                Clique em <strong className="text-[#f5dc8e]">Girar</strong> no centro da roleta para sortear o tema e preparar a próxima pergunta bíblica.
              </p>
              <button
                type="button"
                onClick={onSpin}
                disabled={isSpinning || round.status === 'paused' || eligibleCount === 0}
                className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b98a25] px-6 text-sm font-bold text-[#120f09] shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${isSpinning ? 'animate-spin' : ''}`} />
                {isSpinning ? 'Sorteando pergunta...' : 'Girar Roleta da Verdade'}
              </button>
            </div>
          ) : round.status === 'question_ready' ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#d9b24c]">
                {currentCategory?.name ?? 'Categoria sorteada'} · {DIFFICULTY_LABEL[currentQuestion.difficulty]}
              </p>
              <h3 className="font-serif-display mt-2 text-2xl sm:text-3xl font-semibold text-[#f8f3e6]">
                {modalitySpec?.name ?? 'Pergunta Pronta'}
              </h3>
              <p className="mt-2 max-w-md text-sm text-[#c8bfa8]">
                {modalitySpec?.rulesSummary}
              </p>
              <button
                type="button"
                onClick={handleTriggerRevealQuestion}
                className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b98a25] px-7 text-base font-bold text-[#120f09] shadow-lg transition hover:brightness-110"
              >
                <Eye className="h-5 w-5" />
                Revelar Pergunta
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-between space-y-4">
              {/* Top Question Metadata & Countdown */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span
                      className="rounded-md px-2.5 py-1 text-white"
                      style={{ backgroundColor: currentCategory?.color ?? '#8b6516' }}
                    >
                      {currentCategory?.name ?? currentQuestion.categoryId}
                    </span>
                    <span className="rounded-md border border-[#3d3118] bg-[#1b160e] px-2.5 py-1 text-[#d9b24c]">
                      {DIFFICULTY_LABEL[currentQuestion.difficulty]}
                    </span>
                    <span className="rounded-md border border-[#3d3118] bg-[#1b160e] px-2.5 py-1 text-[#c8bfa8]">
                      {modalitySpec?.shortName}
                    </span>
                  </div>

                  {/* Live Timer */}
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
                    {!isAnswerShown && (
                      <button
                        type="button"
                        onClick={() => onUpdateRoundFlags({ timerRunning: !round.timerRunning })}
                        className="rounded-lg border border-[#3d3118] bg-[#1a150d] px-2.5 py-1.5 text-xs text-[#c8bfa8] hover:text-[#f5dc8e]"
                      >
                        {round.timerRunning ? 'Pausar tempo' : 'Retomar'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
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

                {/* Question Prompt */}
                <p className={`mt-3.5 text-[#fbf8f1] ${a11yPromptClass}`}>
                  {currentQuestion.prompt}
                </p>

                {/* Progressive Hints Revealed */}
                {round.currentHintsRevealed > 0 && currentQuestion.hints && (
                  <div className="mt-3 space-y-1.5 rounded-xl border border-amber-500/35 bg-amber-950/25 p-3">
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

                {/* Alternatives */}
                {currentQuestion.alternatives && currentQuestion.alternatives.length > 0 && (
                  <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {currentQuestion.alternatives.map((opt, idx) => {
                      const isEliminated = round.currentEliminatedOptions.includes(opt);
                      const isCorrectOpt =
                        opt.trim().toLowerCase() === currentQuestion.answer.trim().toLowerCase();
                      const isSelected = selectedAlternative === opt;
                      const letter = String.fromCharCode(65 + idx);

                      let optClass =
                        'border-[#3c311c] bg-[#1a150e] text-[#f5efe0] hover:border-[#d9b24c]/70';
                      if (isEliminated) {
                        optClass =
                          'border-[#2b2418] bg-[#120f0a] text-[#6d6554] line-through opacity-45 cursor-not-allowed';
                      } else if (isAnswerShown && !round.presenterMode && isCorrectOpt) {
                        optClass =
                          'border-emerald-400 bg-emerald-950/55 text-emerald-100 ring-1 ring-emerald-400/50';
                      } else if (isSelected) {
                        optClass = 'border-[#d9b24c] bg-[#2a2110] text-[#f5dc8e]';
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={isEliminated || isAnswerShown}
                          onClick={() => setSelectedAlternative(opt)}
                          className={`flex items-start gap-2.5 rounded-xl border px-3.5 text-left transition ${a11yOptionClass} ${optClass}`}
                        >
                          <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/30 text-xs font-bold">
                            {letter}
                          </span>
                          <span className="font-medium">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Revealed Answer & Bible Reference (hidden in Presenter Mode unless explicitly turned off) */}
                {isAnswerShown && !round.presenterMode && (
                  <div className="mt-5 rounded-2xl border border-emerald-500/45 bg-emerald-950/30 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                        Resposta Bíblica ({currentQuestion.bibleVersion})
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
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9b24c]/45 bg-[#1e180d] px-2.5 py-1 text-xs font-semibold text-[#f5dc8e] hover:bg-[#2d2312]"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Ler {currentQuestion.bibleRef.label} na Bíblia (ARA)
                      </button>
                    </div>
                    <p className="mt-2 text-lg font-bold text-white">{currentQuestion.answer}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-emerald-100/90">
                      {currentQuestion.explanation}
                    </p>
                    {lastTurn && (
                      <p className="mt-2 border-t border-emerald-500/25 pt-2 text-xs text-emerald-200">
                        Resultado registrado para <strong>{lastTurn.answeringParticipantName}</strong>:{' '}
                        <strong>
                          {lastTurn.pointsAwarded >= 0
                            ? `+${lastTurn.pointsAwarded} pts`
                            : `${lastTurn.pointsAwarded} pts`}
                        </strong>
                      </p>
                    )}
                  </div>
                )}

                {isAnswerShown && round.presenterMode && (
                  <div className="mt-5 rounded-xl border border-[#d9b24c]/40 bg-[#20190d] p-4 text-center text-sm text-[#f5dc8e]">
                    Modo Apresentação ativo — resposta oculta na tela projetada. Desative “Apresentação” para revelar o texto completo.
                  </div>
                )}
              </div>

              {/* Host Interactive Controls Footer */}
              <div className="space-y-2.5 border-t border-[#2f2616] pt-3">
                {!isAnswerShown ? (
                  <>
                    {/* Tactical Assist Tools */}
                    <div className="flex flex-wrap items-center gap-2">
                      {canRevealHint && (
                        <button
                          type="button"
                          onClick={handleUseHintSafe(onUseHint)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-950/30 px-3.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/40"
                        >
                          <Lightbulb className="h-4 w-4" />
                          Dica (-{settings.scoring.hintDeductionPoints} pts)
                        </button>
                      )}

                      {canEliminate && (
                        <button
                          type="button"
                          onClick={handleEliminateClick}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-950/30 px-3.5 text-xs font-semibold text-sky-200 hover:bg-sky-900/40"
                        >
                          <Sparkles className="h-4 w-4" />
                          Elimine uma alternativa
                        </button>
                      )}

                      {otherParticipants.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowPassPicker((v) => !v)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-950/30 px-3.5 text-xs font-semibold text-purple-200 hover:bg-purple-900/40"
                        >
                          <ArrowRight className="h-4 w-4" />
                          Passar ou Repassar
                        </button>
                      )}

                      {!round.presenterMode && (
                        <button
                          type="button"
                          onClick={handleTriggerRevealAnswer}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#4a3a14] bg-[#1e180d] px-3.5 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
                        >
                          <Eye className="h-4 w-4" />
                          Revelar Resposta
                        </button>
                      )}
                    </div>

                    {/* Passa ou Repassa Target Selector */}
                    {showPassPicker && otherParticipants.length > 0 && (
                      <div className="rounded-xl border border-purple-400/40 bg-[#1d1524] p-3">
                        <p className="text-xs font-semibold text-purple-200">
                          Escolha qual casal recebe a pergunta (Passa ou Repassa):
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

                    {/* Adversary target picker for Desafio do Adversário */}
                    {effectiveModalityId === 'desafio_adversario' &&
                      settings.scoring.enableAdversarySteal &&
                      otherParticipants.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#c8bfa8]">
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

                    {/* Primary Judgment Buttons (hidden in Presenter Mode) */}
                    {!round.presenterMode && (
                      <div className="grid grid-cols-3 gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleTriggerJudge(
                              round.currentPassedToParticipantId ? 'passed_correct' : 'correct'
                            )
                          }
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow transition hover:bg-emerald-500"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Acertou
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleTriggerJudge(
                              round.currentPassedToParticipantId ? 'passed_wrong' : 'wrong'
                            )
                          }
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 text-sm font-bold text-white shadow transition hover:bg-rose-600"
                        >
                          <XCircle className="h-4 w-4" />
                          Errou
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTriggerJudge('skipped')}
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#4a3a14] bg-[#1a150e] px-4 text-sm font-semibold text-[#c8bfa8] transition hover:text-[#f5dc8e]"
                        >
                          <SkipForward className="h-4 w-4" />
                          Pular
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#b5aa94]">
                      {round.turns.length >= round.totalPlannedQuestions && !round.battle?.enabled
                        ? 'Última pergunta concluída!'
                        : 'Pronto para o próximo casal.'}
                    </span>
                    <button
                      type="button"
                      onClick={onNextTurn}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88924] px-6 text-sm font-bold text-[#120f09] shadow-lg transition hover:brightness-110"
                    >
                      <span>
                        {round.turns.length >= round.totalPlannedQuestions && !round.battle?.enabled
                          ? 'Avançar para Resultado Final'
                          : 'Próxima Pergunta'}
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

      {/* Live Scoreboard Strip & Family Mode Quick Guest Addition */}
      <div className={`rounded-2xl border p-4 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#d9b24c]">
            <Award className="h-4 w-4" />
            <span>Placar ao Vivo da Rodada</span>
          </div>

          {round.familyMode && (
            <form onSubmit={handleAddGuestSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={guestNameInput}
                onChange={(e) => setGuestNameInput(e.target.value)}
                placeholder="Adicionar convidado..."
                className="min-h-[36px] w-44 rounded-lg border border-[#3d3118] bg-[#1a150e] px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c725e]"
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
          {rankedParticipants.map((p, idx) => {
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
                  <span>#{idx + 1}</span>
                  {streak >= 2 && (
                    <span className="font-semibold text-amber-300">🔥 {streak}</span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs font-semibold text-[#f8f3e6]">{p.name}</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#f5dc8e]">
                  {round.scores[p.id] ?? 0} <span className="text-[11px] font-normal text-[#b5aa94]">pts</span>
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

function handleUseHintSafe(fn: () => void) {
  return () => fn();
}

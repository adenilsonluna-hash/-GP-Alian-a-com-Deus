import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Database,
  Disc3,
  FileBarChart2,
  HelpCircle,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Swords,
  User,
  Users,
  Volume2,
  VolumeX,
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
  MenVsWomenState,
  Reading365FilterConfig,
  RoletaActiveRound,
  RoletaCategory,
  RoletaMainMode,
  RoletaModalityId,
  RoletaParticipant,
  RoletaPlayScope,
  RoletaQuestion,
  RoletaScoreAuditEntry,
  RoletaScoreLedgerEntry,
  RoletaSectionTab,
  RoletaSettings,
  RoletaSoundProfileId,
  RoletaTemplate,
  RoletaTurnOutcome,
  RoundSpecialResourceState,
  SpecialResourceId,
} from '../../types/roleta';
import { getNextUpcomingEvent } from '../../utils/calendarMath';
import { CorrectionResult } from '../../utils/roletaCorrections';
import {
  advanceOrFinishRound,
  applyDrawnQuestionToRound,
  buildIdempotentRoletaLedgerEntries,
  buildTeamWheelSectors,
  buildWheelSectors,
  createBattleState,
  createDeterministicId,
  createRoletaRound,
  drawQuestionForTurn,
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
  SPECIAL_RESOURCE_BY_ID,
  createInitialSpecialResourceState,
  createMenVsWomenState,
  drawFairSpecialResource,
  pickNextTeamRepresentative,
} from '../../utils/roletaShuffle';
import {
  DEFAULT_ROLETA_SOUND_PROFILE_ID,
  ROLETA_SOUND_PROFILES,
  normalizeSoundVolume,
  previewRoletaSoundProfile,
} from '../../utils/roletaSound';
import {
  ROLETA_UPDATED_EVENT,
  clearAllRoletaHistoriesStorage,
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
import { CorrectionModalTab, RoletaCorrectionModal } from './RoletaCorrectionModal';
import { JudgeTurnOptions, RoletaLiveStage } from './RoletaLiveStage';
import { RoletaMenVsWomenSetup } from './RoletaMenVsWomenSetup';
import { RoletaQuestionBankPanel } from './RoletaQuestionBankPanel';
import { RoletaReading365Panel } from './RoletaReading365Panel';
import { RoletaReportsPanel } from './RoletaReportsPanel';
import { RoletaRoundConfigurator } from './RoletaRoundConfigurator';
import { RoletaRulesPanel } from './RoletaRulesPanel';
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
  onClearAllRoletaLedgers?: () => void;
  onOpenBibleTarget: (target: BibleNavigationTarget) => void;
  onOpenRanking: () => void;
  onNotify: (message: string) => void;
}

type PrimaryTab = 'roleta' | 'banco' | 'relatorios' | 'configuracoes' | 'regras';
type SpecialOverlay =
  | 'none'
  | 'leitura365'
  | 'batalha'
  | 'desafios'
  | 'homens_vs_mulheres'
  | 'configurar_rodada';
type BankSubTab = 'perguntas' | 'ia';

const PRIMARY_TABS: Array<{ id: PrimaryTab; label: string; icon: typeof Disc3 }> = [
  { id: 'roleta', label: 'Roleta', icon: Disc3 },
  { id: 'banco', label: 'Banco & IA', icon: Database },
  { id: 'relatorios', label: 'Relatórios', icon: FileBarChart2 },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
  { id: 'regras', label: 'Regras e Guia', icon: HelpCircle },
];

function formatBrDate(iso?: string): string {
  if (!iso) return '-';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

export const RoletaView: React.FC<RoletaViewProps> = ({
  couples,
  events,
  attendance,
  settings: appSettings,
  isAdmin,
  leadership,
  todayIso,
  onApplyRoletaLedger,
  onCorrectRoletaLedger: _onCorrectRoletaLedger,
  onClearAllRoletaLedgers,
  onOpenBibleTarget,
  onOpenRanking,
  onNotify,
}) => {
  const initialState = useMemo(() => loadAllRoletaState(), []);
  const [activeTab, setActiveTab] = useState<PrimaryTab>('roleta');
  const [specialOverlay, setSpecialOverlay] = useState<SpecialOverlay>('none');
  const [bankSubTab, setBankSubTab] = useState<BankSubTab>('perguntas');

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
  const [isFullscreen, setIsFullscreen] = useState(false);

  const currentSoundProfileId: RoletaSoundProfileId =
    roletaSettings.soundProfileId ?? DEFAULT_ROLETA_SOUND_PROFILE_ID;
  const currentSoundVolume = normalizeSoundVolume(roletaSettings.soundVolume);

  const toggleFullscreen = () => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        if (next) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, [isFullscreen]);

  // Correction Modal Target (works both during live round and from reports/history)
  const [correctionTarget, setCorrectionTarget] = useState<{
    round: RoletaActiveRound;
    tab: CorrectionModalTab;
  } | null>(null);

  // Reading 365 & AI Scope state
  const [selectedMainMode, setSelectedMainMode] = useState<RoletaMainMode>('conhecimento_geral');
  const [readingConfig, setReadingConfig] = useState<Reading365FilterConfig>(() =>
    createDefaultReading365Config(appSettings.readingStartDate || '2027-01-01', todayIso)
  );
  const [aiPrefillScope, setAiPrefillScope] = useState<{
    scopeLabel: string;
    allowedChapters: string[];
  } | null>(null);

  // Meeting events from Calendar (never include birthdays)
  const meetingEvents = useMemo(
    () =>
      events
        .filter((e) => e.category !== 'birthday' && e.category !== 'aniversario')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  const nextMeeting = useMemo(
    () => getNextUpcomingEvent(meetingEvents, todayIso),
    [meetingEvents, todayIso]
  );

  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => nextMeeting?.id || meetingEvents[0]?.id || ''
  );

  // Official couples from Membros cadastro (single source of truth)
  const activeCouples = useMemo(() => couples.filter((c) => c.active), [couples]);

  const effectiveParticipantIds = useMemo(() => {
    const saved = (roletaSettings.savedParticipantIds || []).filter((id) =>
      activeCouples.some((c) => c.id === id)
    );
    return saved.length > 0 ? saved : activeCouples.map((c) => c.id);
  }, [roletaSettings.savedParticipantIds, activeCouples]);

  const effectiveCategoryIds = useMemo(() => {
    const activeCatIds = categories.filter((c) => c.active).map((c) => c.id);
    const saved = (roletaSettings.savedCategoryIds || []).filter((id) =>
      activeCatIds.includes(id)
    );
    return saved.length > 0 ? saved : activeCatIds;
  }, [roletaSettings.savedCategoryIds, categories]);

  // Keep selectedEventId synced if calendar events load asynchronously
  useEffect(() => {
    if (!selectedEventId && (nextMeeting?.id || meetingEvents[0]?.id)) {
      setSelectedEventId(nextMeeting?.id || meetingEvents[0]?.id || '');
    }
  }, [selectedEventId, nextMeeting, meetingEvents]);

  // Spin Animation State
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinNonce, setSpinNonce] = useState(0);
  const [targetSectorIndex, setTargetSectorIndex] = useState<number | null>(null);
  const [pendingSectorIndex, setPendingSectorIndex] = useState<number | null>(null);

  const actorName = useMemo(
    () =>
      leadership.leaders.find((l) => l.role === 'guia' && l.isCurrent)?.name ||
      'Guia / Administrador',
    [leadership.leaders]
  );

  // Sync Roleta settings & categories when updated centrally from Painel do Guia
  useEffect(() => {
    const handleSyncFromGuide = () => {
      const fresh = loadAllRoletaState();
      setRoletaSettings(fresh.settings);
      setCategories(fresh.categories);
      setHistory(fresh.history);
      setAuditLog(fresh.auditLog);
      setActiveRound(fresh.activeRound);
    };
    window.addEventListener(ROLETA_UPDATED_EVENT, handleSyncFromGuide);
    return () => window.removeEventListener(ROLETA_UPDATED_EVENT, handleSyncFromGuide);
  }, []);

  // Persistence helpers
  const handleSaveQuestions = (next: RoletaQuestion[]) => {
    setQuestions(next);
    saveRoletaQuestions(next);
  };
  const handleSaveCategories = (next: RoletaCategory[]) => {
    setCategories(next);
    saveRoletaCategories(next);
  };
  const handleSaveRoletaSettings = (next: RoletaSettings) => {
    setRoletaSettings(next);
    saveRoletaSettings(next);
  };
  const handleSaveTemplates = (next: RoletaTemplate[]) => {
    setTemplates(next);
    saveRoletaTemplates(next);
  };
  const handleResetAllHistories = () => {
    if (!isAdmin) return;
    clearAllRoletaHistoriesStorage();
    setHistory([]);
    setAuditLog([]);
    setActiveRound(null);
    setInLiveStage(false);
    setCorrectionTarget(null);
    onClearAllRoletaLedgers?.();
    onNotify('Todos os históricos da Roleta da Verdade foram zerados com sucesso.');
  };
  const handleChangeSoundProfile = (profileId: RoletaSoundProfileId) => {
    const next: RoletaSettings = { ...roletaSettings, soundProfileId: profileId };
    setRoletaSettings(next);
    saveRoletaSettings(next);
  };
  const handleToggleHomeSilentMode = () => {
    const nextSilent = !roletaSettings.silentMode;
    const next: RoletaSettings = { ...roletaSettings, silentMode: nextSilent };
    setRoletaSettings(next);
    saveRoletaSettings(next);
    if (activeRound && activeRound.status !== 'finished') {
      persistActiveRound({ ...activeRound, silentMode: nextSilent });
    }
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
    if (!round.syncToRanking || round.scoringEnabled === false || round.status === 'annulled') {
      return;
    }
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

  // Build sectors for idle preview wheel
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
      selectedCategoryIds: effectiveCategoryIds,
      difficultyFilter: roletaSettings.defaultDifficulty || 'all',
      excludedIds: excluded,
      allowRepetitionOverride: true,
      readingScope: selectedMainMode === 'leitura365' ? activeReadingScope : undefined,
      readingConfig: selectedMainMode === 'leitura365' ? readingConfig : undefined,
    });
    return buildWheelSectors({
      drawMode: roletaSettings.wheelDrawMode,
      categories,
      selectedCategoryIds: effectiveCategoryIds,
      eligibleQuestions: eligible,
      maxSectors: roletaSettings.wheelSectorCount,
      mainMode: selectedMainMode,
    });
  }, [
    questions,
    categories,
    selectedMainMode,
    effectiveCategoryIds,
    history,
    roletaSettings,
    selectedEventId,
    todayIso,
    activeReadingScope,
    readingConfig,
  ]);

  // Compute eligible questions & wheel sectors for any round
  const computeRoundContext = (round: RoletaActiveRound) => {
    const excluded = getRecentlyUsedQuestionIds(
      history,
      round.usedQuestionIds,
      roletaSettings.repetitionPolicy,
      round.eventId,
      round.eventDate || todayIso
    );
    const balancedDiff = round.battle?.enabled
      ? getBattleBalancedDifficulty(round.battle)
      : undefined;
    const scope =
      round.mainMode === 'leitura365'
        ? resolveReading365Scope(
            round.readingConfig || readingConfig,
            appSettings.readingStartDate || '2027-01-01'
          )
        : undefined;
    const eligible = getEligibleQuestions({
      questions,
      mainMode: round.mainMode,
      selectedCategoryIds: round.selectedCategoryIds,
      difficultyFilter: balancedDiff || round.difficultyFilter,
      excludedIds: excluded,
      allowRepetitionOverride: round.allowRepetitionOverride,
      readingScope: scope,
      readingConfig: round.mainMode === 'leitura365' ? round.readingConfig : undefined,
    });
    const fallbackEligible =
      eligible.length > 0
        ? eligible
        : getEligibleQuestions({
            questions,
            mainMode: round.mainMode,
            selectedCategoryIds: round.selectedCategoryIds,
            difficultyFilter: 'all',
            excludedIds: new Set<string>(),
            allowRepetitionOverride: true,
            readingScope: scope,
            readingConfig: round.mainMode === 'leitura365' ? round.readingConfig : undefined,
          });
    const sectors = round.menVsWomen?.enabled
      ? buildTeamWheelSectors(fallbackEligible.length)
      : buildWheelSectors({
          drawMode: roletaSettings.wheelDrawMode,
          categories,
          selectedCategoryIds: round.selectedCategoryIds,
          eligibleQuestions: fallbackEligible,
          maxSectors: roletaSettings.wheelSectorCount,
          mainMode: round.mainMode,
        });
    return { eligible: fallbackEligible, sectors };
  };

  // Active round eligible questions & sectors
  const liveContext = useMemo(() => {
    if (!activeRound) return { eligible: [] as RoletaQuestion[], sectors: homeWheelSectors };
    return computeRoundContext(activeRound);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    const ids = overrideIds && overrideIds.length > 0 ? overrideIds : effectiveParticipantIds;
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

  const buildIndividualParticipants = (): RoletaParticipant[] => {
    const chosen = effectiveParticipantIds
      .map((id) => activeCouples.find((c) => c.id === id))
      .filter((c): c is GroupCouple => Boolean(c));
    const individuals: RoletaParticipant[] = [];
    for (const c of chosen) {
      let s1 = (c.spouse1?.name || '').trim();
      let s2 = (c.spouse2?.name || '').trim();
      if ((!s1 || !s2) && c.names) {
        const parts = c.names
          .split(/\s+(?:&|e|\/)\s+/i)
          .map((p) => p.trim())
          .filter(Boolean);
        if (!s1 && parts[0]) s1 = parts[0];
        if (!s2 && parts[1]) s2 = parts[1];
      }
      if (s1) {
        individuals.push({
          id: `${c.id}-1`,
          coupleId: c.id,
          name: s1,
          spouse1Name: s1,
        });
      }
      if (s2) {
        individuals.push({
          id: `${c.id}-2`,
          coupleId: c.id,
          name: s2,
          spouse1Name: s2,
        });
      }
    }
    if (individuals.length === 0) {
      return buildParticipantsFromSelection();
    }
    return individuals;
  };

  const pickSectorForRound = (
    round: RoletaActiveRound,
    sectors: ReturnType<typeof buildWheelSectors>
  ) => {
    if (
      round.menVsWomen?.enabled &&
      round.menVsWomen.alternateTeamsPerRound &&
      round.menVsWomen.activeTeam
    ) {
      const targetTeam = round.menVsWomen.activeTeam;
      const matchingIndices = sectors
        .map((s, idx) => ({ s, idx }))
        .filter((item) => item.s.teamId === targetTeam);
      if (matchingIndices.length > 0) {
        const picked =
          matchingIndices[Math.floor(Math.random() * matchingIndices.length) % matchingIndices.length];
        return { sector: picked.s, index: picked.idx };
      }
    }
    return drawWheelSector(sectors, roletaSettings.usePriorityWeighting);
  };

  const launchRound = (options?: {
    title?: string;
    mainMode?: RoletaMainMode;
    modalityId?: RoletaModalityId;
    categoryIds?: string[];
    questionCount?: number;
    timerSec?: number;
    timerEnabled?: boolean;
    scoringEnabled?: boolean;
    playScope?: RoletaPlayScope;
    coupleAnswerMode?: 'conjunto' | 'individual';
    difficultyFilter?: 'all' | 'facil' | 'intermediaria' | 'dificil';
    readingCfg?: Reading365FilterConfig;
    participants?: RoletaParticipant[];
    battle?: ReturnType<typeof createBattleState>;
    menVsWomen?: MenVsWomenState;
    specialResources?: RoundSpecialResourceState;
    cooperative?: {
      enabled: boolean;
      targetPoints: number;
      currentPoints: number;
      targetQuestions: number;
      awardIndividualOnWin: boolean;
      goalAchieved: boolean;
    };
    autoSpinImmediately?: boolean;
  }) => {
    const mode = options?.mainMode ?? selectedMainMode;
    const effectivePlayScope = options?.playScope ?? roletaSettings.playScope;
    const modality =
      options?.modalityId ??
      (effectivePlayScope === 'individual' ? 'resposta_individual' : 'roleta_tradicional');
    const cats =
      options?.categoryIds && options.categoryIds.length > 0
        ? options.categoryIds
        : effectiveCategoryIds.length > 0
        ? effectiveCategoryIds
        : categories.filter((c) => c.active).map((c) => c.id);
    const chosenEvent = meetingEvents.find((e) => e.id === selectedEventId);
    const participants = options?.participants ?? buildParticipantsFromSelection();
    const effectiveReadingCfg =
      mode === 'leitura365' ? options?.readingCfg ?? readingConfig : undefined;
    const scopeLabel = effectiveReadingCfg
      ? resolveReading365Scope(effectiveReadingCfg, appSettings.readingStartDate || '2027-01-01')
          .label
      : undefined;

    const mergedSettings: RoletaSettings = {
      ...roletaSettings,
      playScope: effectivePlayScope,
      timerEnabled: options?.timerEnabled ?? roletaSettings.timerEnabled,
      scoringEnabled: options?.scoringEnabled ?? roletaSettings.scoringEnabled,
    };

    const specialResources =
      options?.specialResources ??
      createInitialSpecialResourceState(
        roletaSettings.specialResourcesEnabled !== false,
        roletaSettings.specialResourcesMode || 'aleatorio'
      );

    const modSpec = ROLETA_MODALITY_BY_ID[modality];
    const round = createRoletaRound({
      title:
        options?.title ||
        (mode === 'leitura365'
          ? `Leitura 365 · ${scopeLabel || 'Revisão'}`
          : chosenEvent?.title
          ? `Roleta da Verdade · ${chosenEvent.title}`
          : modSpec?.name || 'Roleta da Verdade'),
      eventId: chosenEvent?.id,
      eventTitle: chosenEvent?.title,
      eventDate: chosenEvent?.date || todayIso,
      mainMode: mode,
      modalityId: modality,
      readingConfig: effectiveReadingCfg,
      readingScopeLabel: scopeLabel,
      selectedCategoryIds: cats,
      difficultyFilter: options?.difficultyFilter ?? roletaSettings.defaultDifficulty ?? 'all',
      totalPlannedQuestions: options?.questionCount ?? roletaSettings.defaultQuestionCount,
      timerSec: options?.timerSec ?? roletaSettings.defaultTimerSec ?? modSpec?.defaultTimerSec ?? 45,
      participants,
      settings: mergedSettings,
      battle: options?.battle,
      cooperative: options?.cooperative,
      menVsWomen: options?.menVsWomen,
      specialResources,
      coupleAnswerMode: options?.coupleAnswerMode,
    });

    setSpecialOverlay('none');
    setActiveTab('roleta');
    setInLiveStage(true);

    if (options?.autoSpinImmediately) {
      const ctx = computeRoundContext(round);
      const drawn = pickSectorForRound(round, ctx.sectors);
      if (drawn) {
        persistActiveRound({ ...round, status: 'spinning' });
        setPendingSectorIndex(drawn.index);
        setTargetSectorIndex(drawn.index);
        setSpinNonce((n) => n + 1);
        setIsSpinning(true);
        return;
      }
    }

    persistActiveRound(round);
    setIsSpinning(false);
    setTargetSectorIndex(null);
    setPendingSectorIndex(null);
  };

  const handleSpin = () => {
    if (!activeRound || isSpinning || liveContext.sectors.length === 0) return;
    const drawn = pickSectorForRound(activeRound, liveContext.sectors);
    if (!drawn) {
      onNotify(
        'Nenhuma categoria com perguntas disponíveis. Ajuste os filtros em Configurações ou libere repetição.'
      );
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
      onNotify('Sem perguntas disponíveis para este setor. Ative a repetição se desejar.');
      return;
    }

    let roundForTurn = activeRound;
    // Random balanced special resource trigger when enabled in aleatorio mode
    if (
      roundForTurn.specialResources?.enabled &&
      roundForTurn.specialResources.mode === 'aleatorio' &&
      !roundForTurn.specialResources.activeResourceId &&
      Math.random() < 0.35
    ) {
      const ownerId = roundForTurn.menVsWomen?.enabled
        ? sector.teamId || roundForTurn.menVsWomen.activeTeam || 'homens'
        : roundForTurn.participants[roundForTurn.currentParticipantIndex]?.id || 'grupo';
      const allOwnerIds = roundForTurn.menVsWomen?.enabled
        ? ['homens', 'mulheres']
        : roundForTurn.participants.map((p) => p.id);
      const { resourceId } = drawFairSpecialResource(
        roundForTurn.specialResources,
        ownerId,
        allOwnerIds
      );
      if (resourceId) {
        roundForTurn = {
          ...roundForTurn,
          secondChanceRemaining:
            resourceId === 'segunda_chance' ? true : roundForTurn.secondChanceRemaining,
          specialResources: {
            ...roundForTurn.specialResources,
            activeResourceId: resourceId,
            resolvedCoringaResourceId: null,
          },
        };
      }
    }

    const updatedRound = applyDrawnQuestionToRound({
      round: roundForTurn,
      question: drawn.question,
      sector,
      effectiveModalityId: drawn.effectiveModalityId,
      drawnTeamId: sector.teamId,
    });

    persistActiveRound(updatedRound);
  };

  const currentQuestion = useMemo(() => {
    if (!activeRound?.currentQuestionId) return null;
    return questions.find((q) => q.id === activeRound.currentQuestionId) ?? null;
  }, [activeRound?.currentQuestionId, questions]);

  const handleJudgeTurn = (outcome: RoletaTurnOutcome, options?: JudgeTurnOptions | string) => {
    if (!activeRound || !currentQuestion) return;
    const opts: JudgeTurnOptions =
      typeof options === 'string' ? { adversaryTargetId: options } : options || {};
    const updated = resolveRoletaTurn({
      round: activeRound,
      question: currentQuestion,
      outcome,
      scoring: roletaSettings.scoring,
      adversaryTargetId: opts.adversaryTargetId,
      selectedAnswerText: opts.selectedAnswerText,
      isRebound: opts.isRebound,
      reboundTeamId: opts.reboundTeamId,
    });
    persistActiveRound(updated);
    syncRoundToUnifiedRanking(updated);
  };

  const finalizeRoundAndArchive = (roundToFinish: RoletaActiveRound) => {
    const finishedAt = roundToFinish.finishedAt || new Date().toISOString();
    const startRef = roundToFinish.startedAt || roundToFinish.createdAt;
    const computedDuration =
      roundToFinish.durationSeconds && roundToFinish.durationSeconds > 0
        ? roundToFinish.durationSeconds
        : startRef
        ? Math.max(
            1,
            Math.round((new Date(finishedAt).getTime() - new Date(startRef).getTime()) / 1000)
          )
        : undefined;

    const finished: RoletaActiveRound = {
      ...roundToFinish,
      status: 'finished',
      finishedAt,
      durationSeconds: computedDuration,
      updatedAt: new Date().toISOString(),
      rankingSyncedAt:
        roundToFinish.syncToRanking && roundToFinish.scoringEnabled !== false
          ? new Date().toISOString()
          : undefined,
      timerRunning: false,
    };
    syncRoundToUnifiedRanking(finished);
    const existsInHistory = history.some((h) => h.id === finished.id);
    const nextHistory = existsInHistory
      ? history.map((h) => (h.id === finished.id ? finished : h))
      : [finished, ...history];
    persistHistory(nextHistory);

    if (finished.closureModel === 'silencioso') {
      persistActiveRound(null);
      setInLiveStage(false);
      onNotify('Atividade encerrada e salva no histórico anual da Roleta da Verdade.');
    } else {
      persistActiveRound(finished);
    }
  };

  const handleNextTurn = () => {
    if (!activeRound) return;
    const advanced = advanceOrFinishRound(activeRound);
    if (advanced.status === 'finished') {
      finalizeRoundAndArchive(advanced);
    } else {
      setTargetSectorIndex(null);
      setPendingSectorIndex(null);
      persistActiveRound(advanced);
    }
  };

  const handleRestartRound = () => {
    if (!activeRound) return;
    const mvwFresh = activeRound.menVsWomen?.enabled
      ? createMenVsWomenState({
          homens: activeRound.menVsWomen.homens,
          mulheres: activeRound.menVsWomen.mulheres,
          representativeMode: activeRound.menVsWomen.representativeMode,
          alternateTeamsPerRound: activeRound.menVsWomen.alternateTeamsPerRound,
          allowOpponentRebound: activeRound.menVsWomen.allowOpponentRebound,
        })
      : undefined;
    launchRound({
      title: activeRound.title,
      mainMode: activeRound.mainMode,
      modalityId: activeRound.modalityId,
      categoryIds: activeRound.selectedCategoryIds,
      questionCount: activeRound.totalPlannedQuestions,
      timerSec: activeRound.timerSec,
      timerEnabled: activeRound.timerEnabled,
      scoringEnabled: activeRound.scoringEnabled,
      playScope: activeRound.playScope,
      coupleAnswerMode: activeRound.coupleAnswerMode,
      difficultyFilter: activeRound.difficultyFilter,
      readingCfg: activeRound.readingConfig,
      participants: activeRound.participants,
      menVsWomen: mvwFresh,
      specialResources: activeRound.specialResources
        ? createInitialSpecialResourceState(
            activeRound.specialResources.enabled,
            activeRound.specialResources.mode
          )
        : undefined,
      autoSpinImmediately: false,
    });
    onNotify('Rodada reiniciada com placar zerado.');
  };

  const handleSelectRepresentative = (memberId: string) => {
    if (!activeRound?.menVsWomen?.enabled) return;
    const mvw = activeRound.menVsWomen;
    const team = mvw.activeTeam || 'homens';
    const roster = team === 'homens' ? mvw.homens : mvw.mulheres;
    const picked = roster.find((m) => m.id === memberId);
    if (!picked) return;
    persistActiveRound({
      ...activeRound,
      menVsWomen: {
        ...mvw,
        activeRepresentativeId: picked.id,
        activeRepresentativeName: picked.name,
      },
    });
  };

  const handleDrawRepresentative = () => {
    if (!activeRound?.menVsWomen?.enabled) return;
    const mvw = activeRound.menVsWomen;
    const team = mvw.activeTeam || 'homens';
    const picked = pickNextTeamRepresentative(mvw, team);
    if (!picked.member) return;
    persistActiveRound({
      ...activeRound,
      menVsWomen: {
        ...mvw,
        activeRepresentativeId: picked.member.id,
        activeRepresentativeName: picked.member.name,
        usedRepresentativeIds: {
          ...mvw.usedRepresentativeIds,
          [team]: picked.nextUsedIds,
        },
      },
    });
    onNotify(`Representante sorteado(a): ${picked.member.name}`);
  };

  const handleDrawSpecialResource = () => {
    if (!activeRound) return;
    const base =
      activeRound.specialResources ??
      createInitialSpecialResourceState(true, roletaSettings.specialResourcesMode || 'manual');
    const ownerId = activeRound.menVsWomen?.enabled
      ? activeRound.menVsWomen.activeTeam || 'homens'
      : activeRound.participants[activeRound.currentParticipantIndex]?.id || 'grupo';
    const allOwnerIds = activeRound.menVsWomen?.enabled
      ? ['homens', 'mulheres']
      : activeRound.participants.map((p) => p.id);
    const { resourceId: drawnId, blockedByFairness } = drawFairSpecialResource(
      base,
      ownerId,
      allOwnerIds
    );
    if (!drawnId) {
      if (blockedByFairness) {
        onNotify('Recurso especial pausado nesta rodada para manter o equilíbrio justo entre as equipes.');
      }
      return;
    }
    const spec = SPECIAL_RESOURCE_BY_ID[drawnId];
    const nextTimer =
      drawnId === 'pergunta_relampago'
        ? Math.min(activeRound.currentTimerRemaining || activeRound.timerSec, 15)
        : activeRound.currentTimerRemaining;
    persistActiveRound({
      ...activeRound,
      currentTimerRemaining: nextTimer,
      secondChanceRemaining:
        drawnId === 'segunda_chance' ? true : activeRound.secondChanceRemaining,
      specialResources: {
        ...base,
        enabled: true,
        activeResourceId: drawnId,
        resolvedCoringaResourceId: null,
      },
    });
    if (spec) {
      onNotify(`Recurso Especial sorteado: ${spec.title}`);
    }
  };

  const handleActivateSpecialResource = (resourceId: SpecialResourceId | null) => {
    if (!activeRound) return;
    const base =
      activeRound.specialResources ??
      createInitialSpecialResourceState(true, roletaSettings.specialResourcesMode || 'manual');
    const nextTimer =
      resourceId === 'pergunta_relampago'
        ? Math.min(activeRound.currentTimerRemaining || activeRound.timerSec, 15)
        : activeRound.currentTimerRemaining;
    persistActiveRound({
      ...activeRound,
      currentTimerRemaining: nextTimer,
      secondChanceRemaining: resourceId === 'segunda_chance',
      specialResources: {
        ...base,
        enabled: true,
        activeResourceId: resourceId,
        resolvedCoringaResourceId: null,
      },
    });
    if (resourceId) {
      const spec = SPECIAL_RESOURCE_BY_ID[resourceId];
      if (spec) onNotify(`Recurso Especial ativado: ${spec.title}`);
    }
  };

  const handleChooseCoringaResource = (resourceId: SpecialResourceId) => {
    if (!activeRound?.specialResources) return;
    const nextTimer =
      resourceId === 'pergunta_relampago'
        ? Math.min(activeRound.currentTimerRemaining || activeRound.timerSec, 15)
        : activeRound.currentTimerRemaining;
    persistActiveRound({
      ...activeRound,
      currentTimerRemaining: nextTimer,
      secondChanceRemaining: resourceId === 'segunda_chance',
      specialResources: {
        ...activeRound.specialResources,
        resolvedCoringaResourceId: resourceId,
      },
    });
    const spec = SPECIAL_RESOURCE_BY_ID[resourceId];
    if (spec) onNotify(`Recurso Coringa definido como: ${spec.title}`);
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

  const handleSelectParticipant = (participantId: string) => {
    if (!activeRound) return;
    const idx = activeRound.participants.findIndex((p) => p.id === participantId);
    if (idx < 0) return;
    persistActiveRound({
      ...activeRound,
      currentParticipantIndex: idx,
      currentPassedToParticipantId: undefined,
    });
  };

  // Unified Correction Application Handler (Live OR Historical Round, zero duplication)
  const handleApplyCorrection = (result: CorrectionResult) => {
    const updatedRound = result.round;
    const nextAudit = [result.auditEntry, ...auditLog];
    setAuditLog(nextAudit);
    saveRoletaAuditLog(nextAudit);

    const isReopenedLive =
      Boolean(updatedRound.reopenedAt) &&
      updatedRound.status !== 'finished' &&
      updatedRound.status !== 'annulled';

    if (activeRound?.id === updatedRound.id) {
      if (updatedRound.status === 'annulled') {
        persistActiveRound(null);
        setInLiveStage(false);
      } else {
        persistActiveRound(updatedRound);
      }
    } else if (isReopenedLive) {
      persistActiveRound(updatedRound);
      setInLiveStage(true);
      setActiveTab('roleta');
    }

    const existsInHistory = history.some((h) => h.id === updatedRound.id);
    if (
      existsInHistory ||
      updatedRound.status === 'finished' ||
      updatedRound.status === 'annulled'
    ) {
      const nextHistory = existsInHistory
        ? history.map((h) => (h.id === updatedRound.id ? updatedRound : h))
        : [updatedRound, ...history];
      persistHistory(nextHistory);
    }

    if (
      updatedRound.syncToRanking &&
      updatedRound.scoringEnabled !== false &&
      updatedRound.status !== 'annulled'
    ) {
      syncRoundToUnifiedRanking(updatedRound);
    }

    // Keep modal synced with updated round so multiple edits are seamless, or close if annulled/reopened
    if (updatedRound.status === 'annulled' || isReopenedLive) {
      setCorrectionTarget(null);
    } else {
      setCorrectionTarget((prev) => (prev ? { ...prev, round: updatedRound } : null));
    }

    onNotify('Correção aplicada e registrada na auditoria com sucesso.');
  };

  const handleResetRepetitionHistory = () => {
    const cleaned = history.map((r) => ({ ...r, usedQuestionIds: [] }));
    persistHistory(cleaned);
    onNotify('Histórico de repetições zerado — todas as perguntas estão liberadas novamente.');
  };

  const openCorrectionForRound = (round: RoletaActiveRound, tab: CorrectionModalTab = 'turns') => {
    setCorrectionTarget({ round, tab });
  };

  const chosenMeeting = useMemo(
    () => meetingEvents.find((e) => e.id === selectedEventId) ?? nextMeeting ?? null,
    [meetingEvents, selectedEventId, nextMeeting]
  );

  // Allow legacy tab switches internally if triggered
  const handleSelectNavTab = (tab: RoletaSectionTab) => {
    setSpecialOverlay('none');
    if (tab === 'roleta' || tab === 'inicio' || tab === 'conhecimento') {
      setActiveTab('roleta');
    } else if (tab === 'configuracoes') {
      setActiveTab('configuracoes');
    } else if (tab === 'banco') {
      setActiveTab('banco');
      setBankSubTab('perguntas');
    } else if (tab === 'ia') {
      setActiveTab('banco');
      setBankSubTab('ia');
    } else if (tab === 'relatorios' || tab === 'historico') {
      setActiveTab('relatorios');
    } else if (tab === 'regras') {
      setActiveTab('regras');
    } else if (tab === 'leitura365' || tab === 'batalha' || tab === 'desafios') {
      setActiveTab('roleta');
      setSpecialOverlay(tab);
    }
  };

  return (
    <div className="space-y-4 pb-8" data-testid="roleta-hub-view">
      {/* Slim Top Navigation Bar (5 Focused Sections — never overshadows the wheel) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#3d3118] bg-[#14110b] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Disc3 className="h-5 w-5 shrink-0 text-[#d9b24c]" />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
              {appSettings.groupName}
            </div>
            <h1 className="font-serif-display text-base sm:text-lg font-bold leading-tight text-[#f7f2e7]">
              Roleta da Verdade
            </h1>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1.5" aria-label="Navegação da Roleta da Verdade">
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`roleta-tab-${tab.id}`}
                onClick={() => handleSelectNavTab(tab.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                  isActive
                    ? 'border-[#d9b24c] bg-[#d9b24c] text-[#0e0c08] shadow-md shadow-[#d9b24c]/15'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#c8bda6] hover:border-[#4a3a14] hover:text-[#f7f2e7]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* TAB 1: ROLETA (Primary Wheel-Dominant Screen + Live Stage + Optional Special Modes) */}
      {activeTab === 'roleta' && (
        <>
          {inLiveStage && activeRound ? (
            activeRound.status === 'finished' ? (
              <RoletaCelebrationView
                round={activeRound}
                categories={categories}
                groupName={appSettings.groupName}
                soundProfileId={currentSoundProfileId}
                soundVolume={currentSoundVolume}
                onStartNewRound={() => {
                  persistActiveRound(null);
                  setInLiveStage(false);
                  setIsFullscreen(false);
                }}
                onOpenRanking={() => {
                  setInLiveStage(false);
                  setIsFullscreen(false);
                  onOpenRanking();
                }}
                onBackToHub={() => {
                  persistActiveRound(null);
                  setInLiveStage(false);
                  setIsFullscreen(false);
                }}
                onNotify={onNotify}
              />
            ) : (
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
                isAdmin={isAdmin}
                publicRankingAuthorized={roletaSettings.publicRankingAuthorized}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
                soundProfileId={currentSoundProfileId}
                soundVolume={currentSoundVolume}
                onChangeSoundProfile={handleChangeSoundProfile}
                onSpin={handleSpin}
                onSpinComplete={handleSpinComplete}
                onRevealQuestion={() =>
                  persistActiveRound({
                    ...activeRound,
                    status: 'question_revealed',
                    timerRunning: activeRound.timerEnabled !== false,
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
                    timerRunning:
                      activeRound.status === 'paused' && activeRound.timerEnabled !== false,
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
                onOpenCorrection={(tab) => openCorrectionForRound(activeRound, tab || 'turns')}
                onSelectParticipant={handleSelectParticipant}
                onRestartRound={handleRestartRound}
                onSelectRepresentative={handleSelectRepresentative}
                onDrawRepresentative={handleDrawRepresentative}
                onDrawSpecialResource={handleDrawSpecialResource}
                onActivateSpecialResource={handleActivateSpecialResource}
                onChooseCoringaResource={handleChooseCoringaResource}
              />
            )
          ) : specialOverlay !== 'none' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSpecialOverlay('none')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#4a3a14] bg-[#14110b] px-3.5 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Voltar à Roleta Principal</span>
                </button>

                {specialOverlay === 'configurar_rodada' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="roleta-mode-btn-leitura365"
                      onClick={() => {
                        setSelectedMainMode('leitura365');
                        setSpecialOverlay('leitura365');
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#14110b] px-3 text-xs font-semibold text-[#c8bda6] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[#d9b24c]" />
                      <span>Leitura 365 Dias</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpecialOverlay('desafios')}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#14110b] px-3 text-xs font-semibold text-[#c8bda6] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#d9b24c]" />
                      <span>Modelos e Desafios Especiais</span>
                    </button>
                  </div>
                )}
              </div>

              {specialOverlay === 'homens_vs_mulheres' && (
                <RoletaMenVsWomenSetup
                  couples={couples}
                  defaultSpecialResourcesEnabled={roletaSettings.specialResourcesEnabled !== false}
                  defaultSpecialResourcesMode={roletaSettings.specialResourcesMode || 'aleatorio'}
                  defaultTimerSec={roletaSettings.defaultTimerSec || 30}
                  onLaunch={(cfg) => {
                    const mvwState = createMenVsWomenState({
                      homens: cfg.menMembers,
                      mulheres: cfg.womenMembers,
                      representativeMode: cfg.representativeMode,
                      alternateTeamsPerRound: cfg.alternateTeams,
                      allowOpponentRebound: cfg.reboundEnabled,
                    });
                    const teamParticipants: RoletaParticipant[] = [
                      { id: 'team-homens', name: 'Equipe Homens' },
                      { id: 'team-mulheres', name: 'Equipe Mulheres' },
                    ];
                    launchRound({
                      title: 'Desafio dos Casais · Homens x Mulheres',
                      mainMode: selectedMainMode,
                      modalityId: 'homens_vs_mulheres',
                      questionCount: cfg.questionCount,
                      timerSec: cfg.timerSec,
                      participants: teamParticipants,
                      menVsWomen: mvwState,
                      specialResources: createInitialSpecialResourceState(
                        cfg.specialResourcesEnabled,
                        cfg.specialResourcesMode
                      ),
                      autoSpinImmediately: false,
                    });
                  }}
                />
              )}

              {specialOverlay === 'configurar_rodada' && (
                <RoletaRoundConfigurator
                  categories={categories}
                  settings={roletaSettings}
                  defaultCategoryIds={effectiveCategoryIds}
                  onLaunch={(cfg) => {
                    setSelectedMainMode(cfg.mainMode);
                    launchRound({
                      title: cfg.title,
                      mainMode: cfg.mainMode,
                      modalityId: cfg.modalityId,
                      categoryIds: cfg.categoryIds,
                      questionCount: cfg.questionCount,
                      timerSec: cfg.timerSec,
                      timerEnabled: cfg.timerEnabled,
                      scoringEnabled: cfg.scoringEnabled,
                      difficultyFilter: cfg.difficultyFilter,
                      playScope: cfg.playScope,
                      coupleAnswerMode: cfg.coupleAnswerMode,
                      participants:
                        cfg.playScope === 'individual'
                          ? buildIndividualParticipants()
                          : buildParticipantsFromSelection(),
                      specialResources: createInitialSpecialResourceState(
                        cfg.specialResourcesEnabled,
                        cfg.specialResourcesMode
                      ),
                      autoSpinImmediately: true,
                    });
                  }}
                />
              )}

              {specialOverlay === 'leitura365' && (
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
                      autoSpinImmediately: true,
                    })
                  }
                  onGenerateAiForScope={(scopeLabel, allowedChapters) => {
                    setAiPrefillScope({ scopeLabel, allowedChapters });
                    setSpecialOverlay('none');
                    setActiveTab('banco');
                    setBankSubTab('ia');
                  }}
                />
              )}

              {specialOverlay === 'batalha' && (
                <RoletaBattlePanel
                  couples={couples}
                  onStartBattle={({
                    participants,
                    balancedDifficulty,
                    questionsPerMatch,
                    mainMode,
                    coupleAnswerMode,
                  }) => {
                    const battle = createBattleState(
                      participants,
                      questionsPerMatch,
                      balancedDifficulty
                    );
                    launchRound({
                      title: `Desafio entre Casais (${participants.length} casais)`,
                      mainMode,
                      modalityId: 'batalha_casais',
                      participants,
                      questionCount: battle.matches.length * questionsPerMatch,
                      battle,
                      coupleAnswerMode,
                      autoSpinImmediately: true,
                    });
                  }}
                />
              )}

              {specialOverlay === 'desafios' && (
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
                      autoSpinImmediately: true,
                    })
                  }
                  onLaunchModality={(modalityId) => {
                    launchRound({
                      modalityId,
                      mainMode:
                        modalityId === 'especial_leitura_365' ? 'leitura365' : selectedMainMode,
                      autoSpinImmediately: true,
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
                      categoryIds:
                        tpl.categoryIds.length > 0 ? tpl.categoryIds : effectiveCategoryIds,
                      questionCount: tpl.questionCount,
                      timerSec: tpl.timerSec,
                      difficultyFilter: tpl.difficultyFilter,
                      readingCfg: tpl.mainMode === 'leitura365' ? mergedReading : undefined,
                      battle,
                      cooperative:
                        tpl.modalityId === 'rodada_cooperativa'
                          ? {
                              enabled: true,
                              targetPoints:
                                tpl.cooperativeGoal || roletaSettings.scoring.cooperativeDefaultGoal,
                              currentPoints: 0,
                              targetQuestions: tpl.questionCount,
                              awardIndividualOnWin:
                                roletaSettings.scoring.cooperativeAwardIndividualOnWin,
                              goalAchieved: false,
                            }
                          : undefined,
                      autoSpinImmediately: true,
                    });
                  }}
                  onSaveTemplates={handleSaveTemplates}
                  onNotify={onNotify}
                />
              )}
            </div>
          ) : (
            /* IDLE PRIMARY SCREEN — WHEEL-DOMINANT HERO (1-Click Spin!) */
            <div className="space-y-4" data-testid="roleta-home-screen">
              {/* Crash-Recovery Resume Banner if unfinished round exists */}
              {activeRound && activeRound.status !== 'finished' && activeRound.status !== 'annulled' && (
                <div
                  data-testid="roleta-resume-banner"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d9b24c] bg-[#211a0e] px-5 py-3.5"
                >
                  <div className="text-sm text-[#f7f2e7]">
                    <strong className="text-[#f5dc8e]">Rodada em andamento salva:</strong>{' '}
                    {activeRound.title} ({activeRound.turns.length}/{activeRound.totalPlannedQuestions}{' '}
                    perguntas)
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="roleta-resume-btn"
                      onClick={() => setInLiveStage(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#d9b24c] px-4 text-xs font-bold text-[#0e0c08]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Retomar Rodada</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openCorrectionForRound(activeRound, 'round')}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#4a3a14] bg-[#14110b] px-3 text-xs font-semibold text-[#f5dc8e]"
                      >
                        Corrigir / Recuperar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => persistActiveRound(null)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#4a3a14] px-3 text-xs text-[#c8bda6] hover:text-[#f7f2e7]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Descartar</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Wheel-Dominant Centerpiece Card (expands to Fullscreen when active) */}
              <div
                data-testid={isFullscreen ? 'roleta-home-fullscreen' : 'roleta-home-card'}
                className={
                  isFullscreen
                    ? 'fixed inset-0 z-[70] flex flex-col justify-between overflow-y-auto bg-[#0b0907] p-4 sm:p-6'
                    : 'mx-auto flex max-w-5xl flex-col items-center rounded-2xl border border-[#4a3a14] bg-gradient-to-b from-[#17130b] to-[#0e0c08] p-4 sm:p-5'
                }
              >
                {/* Meeting, Sound & Fullscreen Header */}
                <div
                  className={`flex w-full flex-col items-center justify-between gap-2.5 border-b border-[#2c2416] pb-3 lg:flex-row ${
                    isFullscreen ? 'rounded-2xl border border-[#3d3118] bg-[#14110b] px-4 py-3' : ''
                  }`}
                >
                  <div className="min-w-0 text-center lg:text-left">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d9b24c]">
                      Atividade do Encontro
                    </p>
                    <h2 className="font-serif-display mt-0.5 truncate text-lg sm:text-xl font-bold text-[#f7f2e7]">
                      {chosenMeeting ? chosenMeeting.title : 'Roleta da Verdade'}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#c8bda6]">
                      {chosenMeeting
                        ? `Reunião em ${formatBrDate(chosenMeeting.date)}`
                        : 'Pronta para começar'}{' '}
                      · <span className="tabular-nums">{effectiveParticipantIds.length}</span> casal(is) ·{' '}
                      <span className="tabular-nums">{roletaSettings.defaultQuestionCount}</span> perguntas
                    </p>
                  </div>

                  {/* Quick Meeting, 10-Sound Picker & Fullscreen Controls */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 sm:flex-nowrap lg:justify-end">
                    {!isFullscreen && meetingEvents.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" />
                        <select
                          aria-label="Selecionar reunião vinculada"
                          value={selectedEventId}
                          onChange={(e) => setSelectedEventId(e.target.value)}
                          className="min-h-[36px] max-w-[170px] rounded-xl border border-[#3a3020] bg-[#0e0c08] px-2 text-xs text-[#f7f2e7]"
                        >
                          {meetingEvents.slice(0, 20).map((ev) => (
                            <option key={ev.id} value={ev.id}>
                              {formatBrDate(ev.date)} · {ev.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex items-center gap-1 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-2 py-1">
                      <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" />
                      <select
                        data-testid="roleta-sound-select"
                        aria-label="Selecionar som da roleta"
                        value={currentSoundProfileId}
                        onChange={(e) => {
                          const nextId = e.target.value as RoletaSoundProfileId;
                          handleChangeSoundProfile(nextId);
                          if (!roletaSettings.silentMode) {
                            previewRoletaSoundProfile(nextId, currentSoundVolume);
                          }
                        }}
                        className="max-w-[148px] bg-transparent pr-1 text-xs font-medium text-[#f5dc8e] focus:outline-none"
                      >
                        {ROLETA_SOUND_PROFILES.map((profile) => (
                          <option
                            key={profile.id}
                            value={profile.id}
                            className="bg-[#14110b] text-[#f7f2e7]"
                          >
                            {profile.number}. {profile.shortName}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        data-testid="roleta-sound-test-btn"
                        onClick={() =>
                          previewRoletaSoundProfile(currentSoundProfileId, currentSoundVolume)
                        }
                        title="Ouvir o som escolhido em volume alto"
                        className="rounded-lg border border-[#4a3a14] bg-[#241c0f] px-2 py-1 text-[11px] font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c] hover:bg-[#312512]"
                      >
                        Testar
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleToggleHomeSilentMode}
                      title="Ativar ou silenciar os efeitos sonoros"
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition ${
                        roletaSettings.silentMode
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                          : 'border-[#3a3020] bg-[#0e0c08] text-[#c8bda6] hover:border-[#d9b24c]/50 hover:text-[#f5dc8e]'
                      }`}
                    >
                      {roletaSettings.silentMode ? (
                        <VolumeX className="h-3.5 w-3.5" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden sm:inline">
                        {roletaSettings.silentMode ? 'Silencioso' : 'Som'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="roleta-fullscreen-btn"
                      onClick={toggleFullscreen}
                      title={isFullscreen ? 'Sair da Tela Cheia (Esc)' : 'Ampliar Roleta em Tela Cheia'}
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition ${
                        isFullscreen
                          ? 'border-[#d9b24c] bg-[#d9b24c] text-[#0e0c08] hover:brightness-110'
                          : 'border-[#d9b24c]/70 bg-[#231b0d] text-[#f5dc8e] hover:border-[#d9b24c] hover:bg-[#312512]'
                      }`}
                    >
                      {isFullscreen ? (
                        <Minimize2 className="h-3.5 w-3.5" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" />
                      )}
                      <span>{isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}</span>
                    </button>
                  </div>
                </div>

                {/* Large Centered Roulette Wheel */}
                <div className={`flex flex-1 flex-col items-center justify-center ${isFullscreen ? 'my-3' : 'my-2.5'}`}>
                  <RoletaWheel
                    sectors={homeWheelSectors}
                    isSpinning={false}
                    spinNonce={0}
                    targetSectorIndex={null}
                    onSpinClick={() => launchRound({ autoSpinImmediately: true })}
                    silentMode={roletaSettings.silentMode}
                    soundProfileId={currentSoundProfileId}
                    soundVolume={currentSoundVolume}
                    size={isFullscreen ? 'fullscreen' : 'lg'}
                    ctaLabel="GIRAR"
                  />
                </div>

                {/* Focused 6-Option Home Actions Grid (hidden in Fullscreen for maximum wheel focus) */}
                {isFullscreen ? (
                  <div className="flex w-full flex-col items-center">
                    <button
                      type="button"
                      data-testid="roleta-home-start-btn"
                      onClick={() => launchRound({ autoSpinImmediately: true })}
                      className="inline-flex min-h-[56px] w-full max-w-md items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#e2be5b] via-[#d9b24c] to-[#b88928] px-8 text-base sm:text-lg font-extrabold tracking-wide text-[#0e0c08] shadow-xl shadow-[#d9b24c]/20 transition hover:brightness-110 active:scale-[0.99]"
                    >
                      <RefreshCw className="h-5 w-5" />
                      <span>Iniciar Roleta</span>
                    </button>
                  </div>
                ) : (
                  <div
                    data-testid="roleta-home-primary-actions"
                    className="mt-2.5 grid w-full grid-cols-1 gap-2 border-t border-[#2c2416] pt-3.5 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <button
                      type="button"
                      data-testid="roleta-home-start-btn"
                      onClick={() => launchRound({ autoSpinImmediately: true })}
                      className="flex min-h-[54px] items-center gap-3 rounded-2xl bg-gradient-to-r from-[#e2be5b] via-[#d9b24c] to-[#b88928] px-4 py-2.5 text-left text-[#0e0c08] shadow-lg shadow-[#d9b24c]/20 transition hover:brightness-110 active:scale-[0.99]"
                    >
                      <RefreshCw className="h-5 w-5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold leading-tight">Iniciar Roleta</div>
                        <div className="text-[11px] font-medium text-[#2c210b]">
                          Girar agora com 1 clique
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="roleta-home-mvw-btn"
                      onClick={() => setSpecialOverlay('homens_vs_mulheres')}
                      className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-[#4a3a14] bg-gradient-to-r from-[#0f1927] via-[#15120c] to-[#23101a] px-4 py-3 text-left text-[#f7f2e7] transition hover:border-[#d9b24c]"
                    >
                      <Users className="h-5 w-5 shrink-0 text-[#f5dc8e]" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold leading-tight text-[#f5dc8e]">
                          Desafio Homens x Mulheres
                        </div>
                        <div className="text-[11px] text-[#c8bda6]">
                          Equipes azul e rosa com rebote
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="roleta-home-couples-btn"
                      onClick={() => setSpecialOverlay('batalha')}
                      className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-[#3a3020] bg-[#14110b] px-4 py-3 text-left text-[#f7f2e7] transition hover:border-[#d9b24c]"
                    >
                      <Swords className="h-5 w-5 shrink-0 text-[#d9b24c]" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold leading-tight">Desafio entre Casais</div>
                        <div className="text-[11px] text-[#c8bda6]">
                          Em conjunto ou individual
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="roleta-home-individual-btn"
                      onClick={() =>
                        launchRound({
                          title: 'Roleta da Verdade · Modo Individual',
                          playScope: 'individual',
                          modalityId: 'resposta_individual',
                          participants: buildIndividualParticipants(),
                          autoSpinImmediately: true,
                        })
                      }
                      className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-[#3a3020] bg-[#14110b] px-4 py-3 text-left text-[#f7f2e7] transition hover:border-[#d9b24c]"
                    >
                      <User className="h-5 w-5 shrink-0 text-[#d9b24c]" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold leading-tight">Modo Individual</div>
                        <div className="text-[11px] text-[#c8bda6]">
                          Participação individual por vez
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="roleta-home-configure-btn"
                      onClick={() => setSpecialOverlay('configurar_rodada')}
                      className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-[#3a3020] bg-[#14110b] px-4 py-3 text-left text-[#f7f2e7] transition hover:border-[#d9b24c]"
                    >
                      <SlidersHorizontal className="h-5 w-5 shrink-0 text-[#d9b24c]" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold leading-tight">Configurar Rodada</div>
                        <div className="text-[11px] text-[#c8bda6]">
                          Temas, tempo e recursos especiais
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="roleta-home-reports-btn"
                      onClick={() => setActiveTab('relatorios')}
                      className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-[#3a3020] bg-[#14110b] px-4 py-3 text-left text-[#f7f2e7] transition hover:border-[#d9b24c]"
                    >
                      <FileBarChart2 className="h-5 w-5 shrink-0 text-[#d9b24c]" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold leading-tight">Histórico e Relatórios</div>
                        <div className="text-[11px] text-[#c8bda6]">
                          Placares, auditoria e PDF
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: CONFIGURAÇÕES DA ROLETA (inclui limpeza segura de históricos) */}
      {activeTab === 'configuracoes' && (
        <RoletaSettingsPanel
          settings={roletaSettings}
          categories={categories}
          couples={couples}
          isAdmin={isAdmin}
          historyCount={history.length}
          auditLogCount={auditLog.length}
          questionsCount={questions.filter((q) => !q.archived).length}
          hasActiveRound={Boolean(activeRound && activeRound.status !== 'finished')}
          onSaveSettings={handleSaveRoletaSettings}
          onSaveCategories={handleSaveCategories}
          onResetAllHistories={handleResetAllHistories}
          onNotify={onNotify}
        />
      )}

      {/* TAB 3: BANCO DE PERGUNTAS & GERADOR IA */}
      {activeTab === 'banco' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#2c2416] bg-[#14110b] p-3">
            <button
              type="button"
              data-testid="roleta-bank-subtab-perguntas"
              onClick={() => setBankSubTab('perguntas')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition ${
                bankSubTab === 'perguntas'
                  ? 'border-[#d9b24c] bg-[#211a0e] text-[#f5dc8e]'
                  : 'border-[#2c2416] bg-[#0e0c08] text-[#c8bda6]'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span>Banco de Perguntas ({questions.filter((q) => !q.archived).length})</span>
            </button>
            <button
              type="button"
              data-testid="roleta-bank-subtab-ia"
              onClick={() => setBankSubTab('ia')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition ${
                bankSubTab === 'ia'
                  ? 'border-[#d9b24c] bg-[#211a0e] text-[#f5dc8e]'
                  : 'border-[#2c2416] bg-[#0e0c08] text-[#c8bda6]'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Criar Perguntas com IA</span>
            </button>
          </div>

          {bankSubTab === 'perguntas' ? (
            <RoletaQuestionBankPanel
              questions={questions}
              categories={categories}
              isAdmin={isAdmin}
              defaultBibleVersion={roletaSettings.defaultBibleVersion}
              onSaveQuestions={handleSaveQuestions}
              onResetRepetitionHistory={handleResetRepetitionHistory}
              onNotify={onNotify}
            />
          ) : (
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
        </div>
      )}

      {/* TAB 4: RELATÓRIOS (Individual por Casal + Registro Geral Anual + Histórico & Auditoria) */}
      {activeTab === 'relatorios' && (
        <RoletaReportsPanel
          couples={couples}
          history={history}
          categories={categories}
          events={events}
          attendance={attendance}
          auditLog={auditLog}
          settings={roletaSettings}
          groupName={appSettings.groupName}
          isAdmin={isAdmin}
          todayIso={todayIso}
          onOpenCorrection={(round, tab) => openCorrectionForRound(round, tab || 'turns')}
          onNotify={onNotify}
        />
      )}

      {/* TAB 5: REGRAS E GUIA DE UTILIZAÇÃO (11 Topics) */}
      {activeTab === 'regras' && <RoletaRulesPanel />}

      {/* CORRIGIR RODADA Modal (Live & Historical Governance) */}
      {correctionTarget && (
        <RoletaCorrectionModal
          round={correctionTarget.round}
          couples={couples}
          categories={categories}
          auditLog={auditLog}
          isAdmin={isAdmin}
          actorName={actorName}
          initialTab={correctionTarget.tab}
          onApplyCorrection={handleApplyCorrection}
          onClose={() => setCorrectionTarget(null)}
        />
      )}
    </div>
  );
};

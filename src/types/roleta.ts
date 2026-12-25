export type RoletaSectionTab =
  | 'roleta'
  | 'configuracoes'
  | 'banco'
  | 'relatorios'
  | 'regras'
  // Legacy tab ids kept for backward compatibility
  | 'inicio'
  | 'leitura365'
  | 'conhecimento'
  | 'batalha'
  | 'desafios'
  | 'ia'
  | 'historico';

export type RoletaMainMode = 'leitura365' | 'conhecimento_geral';

export type RoletaDifficulty = 'facil' | 'intermediaria' | 'dificil';

export type RoletaQuestionOrigin = 'seed' | 'manual' | 'ia' | '1001';

export type RoletaApprovalStatus = 'draft' | 'pending_review' | 'approved';

export type RoletaBibleVersion = 'ARA' | 'ARC' | 'NVI' | 'NAA' | 'NVT' | 'ACF';

export type RoletaModalityId =
  | 'roleta_tradicional'
  | 'batalha_casais'
  | 'passa_ou_repassa'
  | 'desafio_relampago'
  | 'verdadeiro_ou_falso'
  | 'complete_versiculo'
  | 'quem_sou_eu'
  | 'qual_referencia'
  | 'pergunta_surpresa'
  | 'desafio_conhecimento'
  | 'especial_leitura_365'
  | 'pergunta_com_pistas'
  | 'elimine_alternativa'
  | 'pergunta_bonus'
  | 'dupla_resposta'
  | 'resposta_individual'
  | 'desafio_adversario'
  | 'rodada_cooperativa'
  | 'sequencia_acertos'
  | 'grande_desafio_final'
  | 'homens_vs_mulheres';

export type SpecialResourceId =
  | 'dobro_pontos'
  | 'passa_ou_repassa'
  | 'segunda_chance'
  | 'desafio_surpresa'
  | 'oportunidade_resposta'
  | 'pergunta_relampago'
  | 'todos_participam'
  | 'recurso_coringa';

export interface SpecialResourceSpec {
  id: SpecialResourceId;
  title: string;
  shortLabel: string;
  description: string;
  accentColor: string;
  badgeClass: string;
}

export interface RoundSpecialResourceState {
  enabled: boolean;
  mode: 'aleatorio' | 'manual';
  activeResourceId: SpecialResourceId | null;
  resolvedCoringaResourceId?: SpecialResourceId | null;
  usageCountByOwner: Record<string, number>;
  history: Array<{
    turnNumber: number;
    resourceId: SpecialResourceId;
    ownerId: string;
    ownerName: string;
  }>;
}

export type MenVsWomenTeamId = 'homens' | 'mulheres';

export interface MenVsWomenMember {
  id: string;
  name: string;
  coupleId?: string;
  coupleName?: string;
  team: MenVsWomenTeamId;
}

export interface MenVsWomenTeamStats {
  points: number;
  answered: number;
  correct: number;
  wrong: number;
  reboundsWon: number;
}

export interface MenVsWomenState {
  enabled: boolean;
  homens: MenVsWomenMember[];
  mulheres: MenVsWomenMember[];
  startingTeam: MenVsWomenTeamId | null;
  activeTeam: MenVsWomenTeamId | null;
  activeRepresentativeId?: string;
  activeRepresentativeName?: string;
  representativeMode: 'auto' | 'manual';
  alternateTeamsPerRound: boolean;
  allowOpponentRebound: boolean;
  teamStats: Record<MenVsWomenTeamId, MenVsWomenTeamStats>;
  reboundPendingForTeam?: MenVsWomenTeamId | null;
  tiebreakerActive?: boolean;
  tiebreakerWinner?: MenVsWomenTeamId | null;
  usedRepresentativeIds: Record<MenVsWomenTeamId, string[]>;
}

export type RoletaCategoryIconId =
  | 'heart'
  | 'home'
  | 'sparkles'
  | 'users'
  | 'baby'
  | 'shield'
  | 'handshake'
  | 'flame'
  | 'book'
  | 'crown'
  | 'star'
  | 'user'
  | 'scroll'
  | 'lightbulb'
  | 'scale'
  | 'gift'
  | 'hands'
  | 'church'
  | 'help';

export interface RoletaCategory {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: RoletaCategoryIconId;
  active: boolean;
  /** Weight 1..5 influencing wheel frequency when priority weighting is enabled */
  priority: number;
  isDefault?: boolean;
}

export interface RoletaModalitySpec {
  id: RoletaModalityId;
  name: string;
  shortName: string;
  description: string;
  rulesSummary: string;
  defaultTimerSec: number;
  supportsHints: boolean;
  supportsPass: boolean;
  supportsEliminate: boolean;
  supportsIndividualSpouse: boolean;
  isCooperative: boolean;
  isBattle: boolean;
  isBonusMultiplier?: boolean;
  accentColor: string;
}

export interface RoletaBibleRef {
  /** Matches BIBLE_BOOKS[].id (e.g. 'gn', 'job', 'ex', 'mt', 'ef') */
  bookId: string;
  bookName: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  /** Formatted display label, e.g. "Gênesis 2:24" */
  label: string;
}

export interface RoletaQuestion {
  id: string;
  prompt: string;
  answer: string;
  /** Optional 4 multiple-choice options or 2 options for Verdadeiro/Falso */
  alternatives?: string[];
  /** Up to 3 progressive hints (each revealed step-by-step) */
  hints?: string[];
  bibleRef: RoletaBibleRef;
  explanation: string;
  /** Practical Christian application for daily life, marriage, and family */
  practicalApplication?: string;
  /** Optional dialogue prompt for couples to reflect together */
  coupleDialoguePrompt?: string;
  categoryId: string;
  modalityId: RoletaModalityId;
  difficulty: RoletaDifficulty;
  bibleVersion: RoletaBibleVersion;
  origin: RoletaQuestionOrigin;
  /** Optional Reading 365 day numbers associated with this chapter */
  readingPlanDays?: number[];
  approvalStatus: RoletaApprovalStatus;
  archived?: boolean;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
}

export type Reading365ScopeType =
  | 'day'
  | 'week'
  | 'month'
  | 'range'
  | 'book'
  | 'chapter'
  | 'year';

export type Reading365Strategy = 'dia' | 'semanal' | 'mensal' | 'acumulativa';

export type Reading365MixMode = 'exclusive_reading' | 'mixed' | 'cumulative';

export interface Reading365FilterConfig {
  scopeType: Reading365ScopeType;
  strategy: Reading365Strategy;
  mixMode: Reading365MixMode;
  /** Percentage of Reading 365 questions in 'mixed' mode (10..90, default 70) */
  readingPercentage: number;
  /** Target year (defaults to readingStartDate year, e.g. 2027) */
  year: number;
  /** 1..12 when scopeType === 'month' */
  month?: number;
  /** 1..52 when scopeType === 'week' */
  week?: number;
  /** 1..365 when scopeType === 'day' or cumulative end day */
  day?: number;
  /** ISO YYYY-MM-DD when scopeType === 'range' */
  startDateIso?: string;
  /** ISO YYYY-MM-DD when scopeType === 'range' */
  endDateIso?: string;
  /** BIBLE_BOOKS[].id when scopeType === 'book' or 'chapter' */
  bookId?: string;
  /** Chapter number when scopeType === 'chapter' */
  chapter?: number;
}

export interface ParsedReadingChapter {
  bookId: string;
  bookName: string;
  chapter: number;
  /** Key formatted as `${bookId}:${chapter}` */
  key: string;
}

export interface ResolvedReading365Scope {
  label: string;
  dateRangeLabel: string;
  dayNumbers: number[];
  passages: Array<{ day: number; dateIso: string; shortDate: string; passage: string }>;
  allowedChapters: ParsedReadingChapter[];
  allowedChapterKeys: Set<string>;
  allowedBookIds: Set<string>;
}

export type WheelDrawMode = 'category' | 'modality' | 'full';

export type RepetitionPolicy = 'same_round' | 'same_meeting' | 'same_month' | 'same_year';

export interface RoletaScoringSettings {
  facilPoints: number;
  intermediariaPoints: number;
  dificilPoints: number;
  bonusPoints: number;
  finalChallengePoints: number;
  streakThreshold: number;
  streakBonusPoints: number;
  speedBonusPoints: number;
  hintDeductionPoints: number;
  enableWrongPenalty: boolean;
  wrongPenaltyPoints: number;
  enableAdversarySteal: boolean;
  adversaryStealPoints: number;
  cooperativeDefaultGoal: number;
  cooperativeAwardIndividualOnWin: boolean;
  cooperativeIndividualBonus: number;
}

export type RoletaParticipationOrder = 'sorteio' | 'sequencia';

export type RoletaPlayScope = 'casal' | 'individual';

export type RoletaClosureModel = 'resumo_educativo' | 'completo_pdf' | 'silencioso';

export type RoletaCorrectionAction =
  | 'corrigir'
  | 'anular'
  | 'restaurar'
  | 'reabrir'
  | 'registrar_participacao'
  | 'reordenar'
  | 'recuperar';

export type RoletaSoundProfileId =
  | 'auditorio_classico'
  | 'roleta_madeira'
  | 'sino_igreja'
  | 'arcade_vibrante'
  | 'trombeta_real'
  | 'bateria_festa'
  | 'marimba_alegre'
  | 'cristal_brilhante'
  | 'orgao_triunfante'
  | 'show_premios';

export type SpecialResourcesMode = 'aleatorio' | 'manual';

export interface RoletaSettings {
  defaultBibleVersion: RoletaBibleVersion;
  wheelDrawMode: WheelDrawMode;
  wheelSectorCount: number;
  usePriorityWeighting: boolean;
  repetitionPolicy: RepetitionPolicy;
  defaultTimerSec: number;
  defaultQuestionCount: number;
  defaultDifficulty: 'all' | RoletaDifficulty;
  participationOrder: RoletaParticipationOrder;
  playScope: RoletaPlayScope;
  scoringEnabled: boolean;
  allowRepetition: boolean;
  timerEnabled: boolean;
  closureModel: RoletaClosureModel;
  publicRankingAuthorized: boolean;
  savedParticipantIds: string[];
  savedCategoryIds: string[];
  silentMode: boolean;
  soundProfileId?: RoletaSoundProfileId;
  soundVolume?: number;
  familyMode: boolean;
  accessibilityMode: boolean;
  autoSyncToRanking: boolean;
  specialResourcesEnabled?: boolean;
  specialResourcesMode?: SpecialResourcesMode;
  scoring: RoletaScoringSettings;
}

export interface RoletaTemplate {
  id: string;
  name: string;
  description: string;
  mainMode: RoletaMainMode;
  modalityId: RoletaModalityId;
  categoryIds: string[];
  questionCount: number;
  timerSec: number;
  difficultyFilter: 'all' | RoletaDifficulty;
  readingConfig?: Partial<Reading365FilterConfig>;
  cooperativeGoal?: number;
  isBattle?: boolean;
  isDefault?: boolean;
}

export interface RoletaParticipant {
  id: string;
  coupleId?: string;
  name: string;
  spouse1Name?: string;
  spouse2Name?: string;
  isGuest?: boolean;
}

export type RoletaRoundStatus =
  | 'idle'
  | 'spinning'
  | 'question_ready'
  | 'question_revealed'
  | 'answer_revealed'
  | 'paused'
  | 'tiebreaker'
  | 'finished'
  | 'annulled';

export type RoletaTurnOutcome =
  | 'correct'
  | 'needs_complement'
  | 'wrong'
  | 'passed_correct'
  | 'passed_wrong'
  | 'skipped'
  | 'annulled';

export interface RoletaTurnRecord {
  turnId: string;
  turnNumber: number;
  questionId: string;
  questionPrompt: string;
  questionAnswer: string;
  questionExplanation?: string;
  bibleRefLabel: string;
  bibleBookId: string;
  bibleChapter: number;
  categoryId: string;
  modalityId: RoletaModalityId;
  difficulty: RoletaDifficulty;
  assignedParticipantId: string;
  assignedParticipantName: string;
  answeringParticipantId: string;
  answeringParticipantName: string;
  selectedSpouseName?: string;
  passedFromParticipantId?: string;
  hintsUsed: number;
  eliminatedOptions: string[];
  timeRemainingSec?: number;
  outcome: RoletaTurnOutcome;
  pointsAwarded: number;
  stolenFromParticipantId?: string;
  stolenPoints?: number;
  timestamp: string;
  /** Deterministic idempotency key for unified GP scoring ledger */
  ledgerIdempotencyKey?: string;
  /** Strict turn nonce to prevent duplicate scoring on double-clicks */
  turnNonce?: number;
  selectedAnswerText?: string;
  correctAnswerText?: string;
  teamId?: MenVsWomenTeamId;
  representativeName?: string;
  specialResourceUsed?: SpecialResourceId;
  isRebound?: boolean;
  isTiebreaker?: boolean;
  /** Correction & annulment audit metadata */
  annulled?: boolean;
  annulReason?: string;
  previousOutcomeBeforeAnnul?: RoletaTurnOutcome;
  previousPointsBeforeAnnul?: number;
  lastCorrectedAt?: string;
  correctionCount?: number;
}

export interface BattleMatch {
  id: string;
  stage: 'quartas' | 'semifinal' | 'final' | 'unico';
  label: string;
  participantAId: string;
  participantBId: string;
  scoreA: number;
  scoreB: number;
  questionsPlayed: number;
  winnerId?: string;
  completed: boolean;
}

export interface BattleState {
  enabled: boolean;
  balancedDifficulty: boolean;
  questionsPerMatch: number;
  matches: BattleMatch[];
  activeMatchId: string;
  championId?: string;
}

export interface CooperativeState {
  enabled: boolean;
  targetPoints: number;
  currentPoints: number;
  targetQuestions: number;
  awardIndividualOnWin: boolean;
  goalAchieved: boolean;
}

export interface RoletaActiveRound {
  id: string;
  title: string;
  year?: number;
  createdAt: string;
  updatedAt: string;
  finishedAt?: string;
  annulledAt?: string;
  annulReason?: string;
  reopenedAt?: string;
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
  timerEnabled?: boolean;
  scoringEnabled?: boolean;
  participationOrder?: RoletaParticipationOrder;
  playScope?: RoletaPlayScope;
  closureModel?: RoletaClosureModel;
  status: RoletaRoundStatus;
  participants: RoletaParticipant[];
  currentParticipantIndex: number;
  scores: Record<string, number>;
  streaks: Record<string, number>;
  turns: RoletaTurnRecord[];
  usedQuestionIds: string[];
  /** Current turn transient state */
  currentSectorId?: string;
  currentSectorLabel?: string;
  currentModalityId?: RoletaModalityId;
  currentQuestionId?: string;
  currentSpouseName?: string;
  currentShuffledAlternatives?: string[];
  currentCorrectIndex?: number;
  recentCorrectPositions?: number[];
  currentTurnNonce?: number;
  selectedAlternativeIndex?: number | null;
  secondChanceRemaining?: boolean;
  secondChanceEliminatedIndex?: number | null;
  reboundActive?: boolean;
  currentHintsRevealed: number;
  currentEliminatedOptions: string[];
  currentPassedToParticipantId?: string;
  currentTimerRemaining: number;
  timerRunning: boolean;
  /** Options & modes */
  presenterMode: boolean;
  familyMode: boolean;
  silentMode: boolean;
  accessibilityMode: boolean;
  syncToRanking: boolean;
  allowRepetitionOverride: boolean;
  coupleAnswerMode?: 'conjunto' | 'individual';
  startedAt?: string;
  durationSeconds?: number;
  battle?: BattleState;
  cooperative?: CooperativeState;
  menVsWomen?: MenVsWomenState;
  specialResources?: RoundSpecialResourceState;
  /** Tiebreaker state */
  tiedParticipantIds?: string[];
  /** Snapshot synced flag */
  rankingSyncedAt?: string;
}

export interface RoletaScoreLedgerEntry {
  idempotencyKey: string;
  roundId: string;
  roundTitle: string;
  turnId: string;
  coupleId: string;
  points: number;
  reason: string;
  createdAt: string;
  editedAt?: string;
  editedBy?: string;
  editReason?: string;
}

export interface RoletaScoreAuditEntry {
  id: string;
  timestamp: string;
  roundId: string;
  roundTitle?: string;
  eventId?: string;
  coupleId: string;
  coupleName: string;
  previousPoints: number;
  newPoints: number;
  reason: string;
  actor: string;
  action?: RoletaCorrectionAction;
  targetType?: 'turn' | 'round' | 'order';
  turnId?: string;
  fieldLabel?: string;
  previousValue?: string;
  correctedValue?: string;
}

export interface RoletaValidationIssue {
  code:
    | 'INVALID_BOOK'
    | 'INVALID_CHAPTER'
    | 'EMPTY_FIELDS'
    | 'ALTERNATIVES_MISMATCH'
    | 'FABRICATED_QUOTE_RISK'
    | 'OUTSIDE_READING_SCOPE'
    | 'DUPLICATE_QUESTION'
    | 'AMBIGUOUS_PROMPT'
    | 'CONTROVERSIAL_TOPIC';
  severity: 'error' | 'warning';
  message: string;
}

export interface RoletaValidationReport {
  valid: boolean;
  canPublish: boolean;
  issues: RoletaValidationIssue[];
  stepResults: {
    step1BookChapter: boolean;
    step2AnswerAlignment: boolean;
    step3ReadingScope: boolean;
    step4NoDuplicates: boolean;
    step5Clarity: boolean;
    step6DoctrinalCaution: boolean;
    step7ReviewReady: boolean;
  };
}

export interface RoletaAiDraftRequest {
  prompt: string;
  count: number;
  mainMode: RoletaMainMode;
  categoryId?: string;
  modalityId?: RoletaModalityId;
  difficulty: 'mista' | RoletaDifficulty;
  bibleVersion: RoletaBibleVersion;
  readingScopeLabel?: string;
  allowedChapters?: string[];
}

export interface RoletaPersistedState {
  questions: RoletaQuestion[];
  categories: RoletaCategory[];
  templates: RoletaTemplate[];
  settings: RoletaSettings;
  history: RoletaActiveRound[];
  activeRound: RoletaActiveRound | null;
  auditLog: RoletaScoreAuditEntry[];
}

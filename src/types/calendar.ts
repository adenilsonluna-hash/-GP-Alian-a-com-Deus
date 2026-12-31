export type EventCategory = 'study' | 'fellowship' | 'birthday' | (string & {});

export type FilterCategory = 'all' | EventCategory | 'church';

export type CalendarDisplayMode = 'annual' | 'monthly' | 'weekly' | 'daily';

export type CategoryIconId =
  | 'users'
  | 'cake'
  | 'church'
  | 'heart'
  | 'book-open'
  | 'sparkles'
  | 'flame'
  | 'music'
  | 'coffee'
  | 'home'
  | 'calendar'
  | 'star'
  | 'handshake'
  | 'sun'
  | 'award'
  | 'bell';

export type CategoryIndicatorStyle = 'solid' | 'outline' | 'ring';

export interface CalendarCategoryConfig {
  id: string;
  name: string;
  subtitle?: string;
  icon: CategoryIconId;
  color: string;
  indicatorStyle: CategoryIndicatorStyle;
  active: boolean;
  /** Built-in categories (study, birthday, church) can be edited/toggled but not deleted */
  isSystem?: boolean;
  /** Automatic schedule categories (e.g. church services on Wed/Sun) */
  isVirtual?: boolean;
  order: number;
}

export type QuarterFilter = 'all' | 'monthly' | 1 | 2 | 3 | 4;

export type PeriodSelection = 'annual' | 'monthly' | 1 | 2 | 3 | 4;

export type BirthdayCadence = 1 | 2 | 3;

export type BirthdaySchedulePreset =
  | 'monthly'
  | 'bimonthly'
  | 'quarterly'
  | 'quadrimestral'
  | 'semiannual';

export interface BirthdayCelebrationRule {
  id: string;
  /** Month (1..12) when this celebration party takes place */
  celebrationMonth: number;
  /** Sorted unique months (1..12) celebrated together in this party */
  months: number[];
}

export type StudyCadence = 'biweekly' | 'weekly';

export type BirthdayKind = 'birthday' | 'anniversary';

export type ViewMode =
  | 'grid'
  | 'agenda'
  | 'guide'
  | 'members'
  | 'analytics'
  | 'whatsapp'
  | 'bible'
  | 'reading'
  | 'hymnal'
  | 'songbook'
  | 'bible-qa'
  | 'roleta'
  | 'birthdays'
  | 'church'
  | 'print'
  | 'settings';

export type PrintDocType = 'calendar' | 'reading' | 'agenda';

export type AnalyticsQuarterFilter = 'all' | 1 | 2 | 3 | 4;

export type AccessRole = 'visitor' | 'guia' | 'aprendiz';

export interface CoupleSpouseInfo {
  /** Individual numeric registration code for this spouse, e.g. "001", "002" */
  registrationCode?: string;
  name: string;
  /** Optional birthday in YYYY-MM-DD, DD/MM/AAAA, or DD/MM format */
  birthDate?: string;
  /** Optional phone / WhatsApp number */
  phone?: string;
  /** Whether to show this birthday in the group calendar & reports (default: true) */
  showBirthdayInCalendar?: boolean;
}

export interface FamilyMemberInfo {
  id: string;
  name: string;
  /** Optional birthday in DD/MM or DD/MM/AAAA format */
  birthDate?: string;
  /** Relationship to the couple (e.g. Filho(a), Neto(a), Mãe, Pai, Familiar) */
  relationship: string;
  /** Individual toggle: show this person's birthday in the calendar */
  showBirthdayInCalendar: boolean;
}

export type CoupleIntegrationLevel =
  | 'integrado'
  | 'em-aproximacao'
  | 'novo-casal'
  | 'precisa-cuidado';

export type PastoralRecordKind =
  | 'visita'
  | 'contato'
  | 'oracao'
  | 'acolhimento'
  | 'incentivo'
  | 'outro';

export type ActionStatus = 'planejada' | 'pendente' | 'realizada';

export interface PastoralFollowUpRecord {
  id: string;
  /** ISO date YYYY-MM-DD */
  date: string;
  kind: PastoralRecordKind;
  situation: string;
  plannedAction: string;
  responsible: string;
  status: ActionStatus;
  outcome?: string;
}

export interface CoupleCareProfile {
  integrationLevel: CoupleIntegrationLevel;
  participationNotes?: string;
  needsAttentionNotes?: string;
  records: PastoralFollowUpRecord[];
}

export type CoupleGroupStatus = 'ativo' | 'novo' | 'visitante' | 'afastado';

export interface GroupCouple {
  id: string;
  /** Individual numeric registration code, e.g. "001", "002" */
  registrationCode?: string;
  /** Display name of the couple, e.g. "Adenilson de Lima Luna e Nauara Sousa de Lima" */
  names: string;
  /** Individual spouse 1 details */
  spouse1?: CoupleSpouseInfo;
  /** Individual spouse 2 details */
  spouse2?: CoupleSpouseInfo;
  /** Couple residential address */
  address?: string;
  /** Primary contact phone */
  phone?: string;
  /** Optional wedding anniversary in DD/MM/AAAA or DD/MM format */
  weddingDate?: string;
  /** Individual toggle: show wedding anniversary in the calendar (default: true) */
  showWeddingInCalendar?: boolean;
  /** Date couple joined the group (DD/MM/AAAA or YYYY-MM-DD) */
  joinedDate?: string;
  /** Unlimited children and family members linked to this couple */
  familyMembers?: FamilyMemberInfo[];
  /** Important general notes for this couple */
  notes?: string;
  /** Private pastoral care & follow-up profile (restricted to Guia / authorized leadership) */
  careProfile?: CoupleCareProfile;
  /** Explicit pastoral/group classification (defaults derived from active/careProfile) */
  groupStatus?: CoupleGroupStatus;
  sinceYear?: number;
  active: boolean;
}

export type LeadershipRole = 'guia' | 'aprendiz';

export interface LeadershipPerson {
  id: string;
  role: LeadershipRole;
  name: string;
  phone: string;
  periodStart: string;
  periodEnd?: string;
  isCurrent: boolean;
  historyNotes: string;
  /** Optional linked couple ID from centralized Membros registry */
  coupleId?: string;
  /** Optional member selector key ('couple:<id>' | 'spouse1:<id>' | 'spouse2:<id>') */
  memberKey?: string;
}

export interface ApprenticePermissions {
  canPlanMeetings: boolean;
  canAccessCare: boolean;
  canPlanActions: boolean;
  canTakeAttendance: boolean;
}

export interface LeadershipConfig {
  leaders: LeadershipPerson[];
  apprenticePermissions: ApprenticePermissions;
  meetingResponsibilitiesNote?: string;
}

export type GroupActionCategory =
  | 'visita'
  | 'comunhao'
  | 'confraternizacao'
  | 'oracao'
  | 'acolhimento'
  | 'aniversario'
  | 'integracao-familias'
  | 'acompanhamento-individual';

export interface GroupAction {
  id: string;
  title: string;
  category: GroupActionCategory;
  /** ISO date YYYY-MM-DD */
  date: string;
  responsible: string;
  targetAudience: string;
  targetCoupleId?: string;
  objective: string;
  status: ActionStatus;
  outcome?: string;
}

export type MeetingFrequency = 'weekly' | 'biweekly' | 'monthly' | 'custom';

export type EventRecurrence =
  | 'once'
  | 'monthly'
  | 'bimonthly'
  | 'quarterly'
  | 'annual'
  | 'q1'
  | 'q2'
  | 'q3'
  | 'q4';

export type PresenceStatus = 'absent' | 'present' | 'partial';

export interface MeetingGuest {
  id: string;
  /** Guest full name (or visiting couple name) */
  name: string;
  /** Optional couple ID from the GP who brought this guest */
  broughtByCoupleId?: string;
  /** Group name that brought the guest (e.g. "GP Aliança com Deus", "GP Vida Nova") */
  broughtByGroup: string;
  /** Confirmed attendance flag — only counted in totals, charts, and points when true */
  attended?: boolean;
}

export interface LoyaltyBonusItem {
  id: string;
  label: string;
  points: number;
  description?: string;
  active: boolean;
}

export interface LoyaltyConfig {
  /** Whether full couple presence counts toward loyalty points (default: true) */
  countPresence?: boolean;
  /** Whether partial / justified presence counts toward loyalty points (default: true) */
  countPartial?: boolean;
  /** Whether bringing guests counts toward loyalty points (default: true) */
  countGuests?: boolean;
  /** Points per meeting when couple attends (default: 1) */
  presencePoints: number;
  /** Points per meeting when partial / justified attendance occurs (default: 1) */
  partialPresencePoints: number;
  /** Points awarded to the bringing couple per guest present (default: 1) */
  guestPoints: number;
  /** Configurable extra scoring items (e.g. Anfitrião, Leitura em dia, Lanche) */
  bonusItems: LoyaltyBonusItem[];
}

export interface IndividualSpousePresence {
  spouse1?: boolean;
  spouse2?: boolean;
}

export interface AttendanceRecord {
  eventId: string;
  /** Couple IDs who attended (includes both full 'present' and 'partial' for backward-compatible analytics) */
  presentCoupleIds: string[];
  /** Detailed per-couple presence status ('present' | 'partial' | 'absent') */
  coupleStatuses?: Record<string, PresenceStatus>;
  /** Optional individual spouse participation per couple */
  individualPresence?: Record<string, IndividualSpousePresence>;
  /** Optional reason note when a couple has partial / justified attendance */
  partialNotes?: Record<string, string>;
  /** Extra loyalty bonus item IDs awarded per couple in this meeting */
  bonusAwards?: Record<string, string[]>;
  /** Idempotent Roda da Verdade score ledger keyed by `${roundId}__${turnId}__${coupleId}` */
  roletaLedger?: Record<
    string,
    {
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
  >;
  /** Structured guests present at the meeting, with who/which group brought them */
  guests?: MeetingGuest[];
  visitorsCount: number;
  completed: boolean;
  /** When true, the meeting roll call is closed and locked against accidental edits */
  locked?: boolean;
  /** ISO timestamp of when the meeting was closed and locked */
  closedAt?: string;
  /** ISO timestamp of when an admin last unlocked a closed meeting for edits */
  lastUnlockedAt?: string;
}

export type AttendanceMetaPatch = Partial<
  Pick<
    AttendanceRecord,
    'visitorsCount' | 'completed' | 'presentCoupleIds' | 'locked' | 'closedAt' | 'lastUnlockedAt'
  >
>;

export type AttendanceMap = Record<string, AttendanceRecord>;

export interface AdminMember {
  id: string;
  name: string;
  email: string;
  role: 'principal' | 'administrador';
}

export interface AdminSecurityConfig {
  /** SHA-256 hex digest of the admin PIN/password */
  pinHash: string;
  /** True while still using the initial default PIN ("2027") */
  isDefaultPin: boolean;
  /** Registered administrators displayed in Settings */
  admins: AdminMember[];
}

export type WhatsAppTone = 'acolhedor' | 'inspirador' | 'descontraido' | 'objetivo';

export type WhatsAppCardTheme = 'obsidian-gold' | 'ivory-editorial' | 'emerald-night';

export type WhatsAppCardAspect = 'square' | 'story';

export interface GeneratedWhatsAppPack {
  cardKicker: string;
  cardHeadline: string;
  cardSubtitle: string;
  cardVerseRef: string;
  cardVerseText: string;
  whatsappMessage: string;
  reminderShort: string;
  discussionQuestion: string;
  model?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export type MeetingStatus = 'planejada' | 'realizada' | 'adiada' | 'cancelada';

export interface MeetingProgramItem {
  id: string;
  title: string;
  durationMin?: number;
  responsible?: string;
  notes?: string;
}

export interface MeetingChangeLogEntry {
  id: string;
  timestamp: string;
  summary: string;
  changedFields: string[];
}

export type MonthlyThemeStatus = 'planejamento' | 'publicado' | 'encerrado';

export interface MonthlyThemePlan {
  /** Keyed by `${year}-${String(month).padStart(2, '0')}` */
  id: string;
  year: number;
  /** 1..12 */
  month: number;
  title: string;
  description: string;
  objective: string;
  mainVerse: string;
  extraVerses: string;
  guidelines: string;
  imageUrl?: string;
  status: MonthlyThemeStatus;
  updatedAt: string;
}

export type StudyStatus = 'rascunho' | 'publicado';

export interface MeetingStudyPlan {
  id: string;
  year: number;
  /** 1..12 */
  month: number;
  /** 1-based sequence within the month */
  order: number;
  /** Optional link to an existing CalendarEvent ID (single source of truth) */
  eventId?: string;
  /** ISO date YYYY-MM-DD synced with linked meeting when associated */
  date?: string;
  title: string;
  subtheme: string;
  objective: string;
  mainBibleText: string;
  extraReferences: string;
  introduction: string;
  development: string;
  keyTopics: string[];
  discussionQuestions: string[];
  practicalApplication: string;
  conclusion: string;
  prayerSuggestion: string;
  minister: string;
  attachmentNote: string;
  status: StudyStatus;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  /** ISO date string YYYY-MM-DD */
  date: string;
  category: EventCategory;
  /** Short category label shown after date, e.g. "Estudo", "Sorvete", "Aniversariantes de jan, fev e mar" */
  label: string;
  /** Main title / description of the meeting */
  title: string;
  /** Optional extra description or context */
  description?: string;
  /** Default or customized start time (HH:mm) */
  time: string;
  /** Optional closing time (HH:mm) */
  endTime?: string;
  /** Optional host couple or meeting location */
  location: string;
  /** Optional street address for the meeting */
  address?: string;
  /** Optional host or leader couple */
  host: string;
  /** Optional link to the host GroupCouple ID in Cadastro de Membros */
  hostCoupleId?: string;
  /** Optional person responsible for organization */
  organizer?: string;
  /** Optional person responsible for leading/conducting the meeting */
  conductor?: string;
  /** Optional person/couple leading the study/ministration */
  minister?: string;
  /** Optional Guide responsible for the meeting */
  guideName?: string;
  /** Optional Apprentice responsible for assisting */
  apprenticeName?: string;
  /** Optional lifecycle status (default: 'planejada') */
  status?: MeetingStatus;
  /** Optional link to a MeetingStudyPlan ID */
  studyId?: string;
  /** Structured meeting schedule/order of service */
  program?: MeetingProgramItem[];
  /** Optional materials needed */
  materials?: string;
  /** Optional announcements for participants */
  announcements?: string;
  /** Optional activity owners notes */
  activityOwners?: string;
  /** Audit trail of date/time/study/status changes */
  changeLog?: MeetingChangeLogEntry[];
  /** Previous ISO date when rescheduled */
  rescheduledFrom?: string;
  /** Optional snack or fellowship arrangement */
  snack?: string;
  /** Optional special activity planned for the meeting */
  specialActivity?: string;
  /** Optional recurrence tag when generated from a schedule/recurrence rule */
  recurrenceTag?: string;
  /** Curated scripture reference */
  verseRef?: string;
  /** Curated scripture quote */
  verseText?: string;
  /** Optional notes for the group */
  notes: string;
  /** Preparation checklist */
  checklist: ChecklistItem[];
  /** Optional link to an AnnualMonthStudyItem when distributed from Planejamento Anual */
  annualPlanStudyId?: string;
  /** Reference planning year for an event distributed from Planejamento Anual */
  annualPlanYear?: number;
  /** Reference planning month (1..12) for an event distributed from Planejamento Anual */
  annualPlanMonth?: number;
  /** Whether the user created this event manually */
  isCustom?: boolean;
  /** Whether the original default event was modified */
  isModified?: boolean;
}

export interface MonthMeta {
  /** 1-12 */
  month: number;
  name: string;
  shortName: string;
  theme: string;
  quarter: 1 | 2 | 3 | 4;
  isQuarterlyCelebration: boolean;
  specialNote?: string;
  /** Synced primary study title from Painel do Guia -> Planejamento Anual */
  studyTitle?: string;
  /** Synced Bible reference from Painel do Guia -> Planejamento Anual */
  studyBibleRef?: string;
  /** Synced brief description from Painel do Guia -> Planejamento Anual */
  studyDescription?: string;
  /** Synced spiritual objective from Painel do Guia -> Planejamento Anual */
  studyObjective?: string;
  /** Total number of filled studies planned for this month */
  plannedStudiesCount?: number;
  /** All filled devotional/study titles planned for this month (in order) */
  plannedStudies?: Array<{
    id: string;
    title: string;
    bibleRef?: string;
    scheduledDate?: string;
  }>;
}

export interface AnnualStudySuggestion {
  id: string;
  title: string;
  bibleRef: string;
  description: string;
  objective: string;
  isCustom?: boolean;
}

export interface AnnualThemeLibraryItem {
  id: string;
  /** Sequential display number (1..50+) */
  number: number;
  title: string;
  isCustom?: boolean;
  studies: AnnualStudySuggestion[];
}

export type MonthlyStudyFrequency =
  | 'diario'
  | 'semanal'
  | 'quinzenal'
  | 'trimestral'
  | 'personalizado';

export type AnnualItemActivityType = 'study' | 'birthday' | 'fellowship' | 'other';

export type AnnualBirthdayCelebrationScope =
  | 'mensal'
  | 'bimestral'
  | 'trimestral'
  | 'personalizado';

export interface AnnualMonthStudyItem {
  id: string;
  /** Sequential 1-based position within the month (Estudo/Atividade 01, 02, ...) */
  order: number;
  /** Kind of scheduled activity on this date (defaults to 'study') */
  activityType?: AnnualItemActivityType;
  /** Celebration grouping when activityType === 'birthday' */
  birthdayScope?: AnnualBirthdayCelebrationScope;
  /** Selected month numbers (1..12) when birthdayScope === 'personalizado' */
  birthdayMonths?: number[];
  /** Optional custom calendar category ID when activityType === 'other' */
  customCategoryId?: string;
  /** Optional custom activity label when activityType === 'other' */
  customActivityLabel?: string;
  /** Optional link to a suggestion ID inside the month's theme library */
  suggestionId?: string;
  /** Study or celebration/activity title (can be left blank for partial planning) */
  title: string;
  /** Biblical reference */
  bibleRef: string;
  /** Short description */
  description: string;
  /** Spiritual objective */
  objective: string;
  /** Optional ISO date YYYY-MM-DD (calculated automatically from frequency or customized) */
  scheduledDate?: string;
}

export interface AnnualMonthAssignment {
  /** Month identifier 1..12 (Janeiro - 01 .. Dezembro - 12) */
  month: number;
  /** Selected principal theme ID */
  themeId: string;
  /** Optional month-specific theme label override (does not alter other months) */
  customThemeTitle?: string;
  /** Selected study suggestion ID inside the chosen theme (synced with primary study) */
  studyId: string;
  /** Month-specific study title (synced with primary study) */
  studyTitle: string;
  /** Month-specific Bible reference (synced with primary study) */
  bibleRef: string;
  /** Month-specific brief description (synced with primary study) */
  description: string;
  /** Month-specific spiritual objective (synced with primary study) */
  objective: string;
  /** Frequency chosen for this month's study list */
  studyFrequency?: MonthlyStudyFrequency;
  /** Manual count used when studyFrequency === 'personalizado' */
  customStudyCount?: number;
  /** Dynamic list of one or more studies planned for this month */
  studies?: AnnualMonthStudyItem[];
  /** Preserved extra study entries when switching temporarily to a smaller frequency */
  preservedStudies?: AnnualMonthStudyItem[];
  /** True once the month has been explicitly saved/locked until a new planning or "Editar mês" */
  isSaved?: boolean;
  /** ISO timestamp of the last explicit save of this month */
  savedAt?: string;
  updatedAt?: string;
}

export interface AnnualYearPlan {
  year: number;
  /** Keyed by month 1..12 */
  months: Record<number, AnnualMonthAssignment>;
  createdAt: string;
  updatedAt: string;
}

export interface AnnualPlanningState {
  version: 1 | 2 | 3;
  themes: AnnualThemeLibraryItem[];
  /** Multi-year plans keyed by year string (e.g. '2027', '2028', '2029') */
  years: Record<string, AnnualYearPlan>;
}

export interface BirthdayMember {
  id: string;
  name: string;
  /** 1-31 */
  day: number;
  /** 1-12 */
  month: number;
  /** 'birthday' (default) or 'anniversary' (wedding anniversary) */
  kind?: BirthdayKind;
  note?: string;
  /** Link to centralized GroupCouple source record (prevents duplication) */
  sourceCoupleId?: string;
  /** Unique person key within couple ('spouse1' | 'spouse2' | 'wedding' | 'family:<id>') */
  sourcePersonKey?: string;
}

export interface CalendarFilterState {
  search: string;
  category: FilterCategory;
  quarter: QuarterFilter;
  /** 1..12, used when quarter === 'monthly' */
  month?: number;
}

export interface CalendarAdminFilterConfig extends CalendarFilterState {
  /** When false (default), the public Calendário tab automatically displays all authorized events */
  enabled: boolean;
  /** Default display mode for the public Calendário tab ('annual' by default) */
  displayMode: CalendarDisplayMode;
}

export type AccessTabKey =
  | 'grid'
  | 'guide'
  | 'members'
  | 'analytics'
  | 'birthdays'
  | 'bible'
  | 'reading'
  | 'hymnal'
  | 'songbook'
  | 'bible-qa'
  | 'roleta'
  | 'whatsapp'
  | 'print'
  | 'settings';

export type DefaultMemberAccessMode = 'standard' | 'full' | 'custom';

export type MemberAccessMode = 'default' | 'full' | 'custom';

export interface MemberAccessRule {
  mode: MemberAccessMode;
  tabs: AccessTabKey[];
  updatedAt?: string;
}

export interface MemberAccessConfig {
  /** Global default access policy applied to members without an individual rule */
  defaultMode: DefaultMemberAccessMode;
  /** Explicit tab list used when defaultMode === 'custom' */
  defaultTabs: AccessTabKey[];
  /** Per-member overrides keyed by 'spouse1:<id>' | 'spouse2:<id>' | 'couple:<id>' */
  rulesByMemberKey: Record<string, MemberAccessRule>;
}

export interface AppSettings {
  /** Active calendar year (e.g., 2026, 2027, 2028) */
  calendarYear: number;
  groupName: string;
  calendarTitle: string;
  description: string;
  /** Default '/logo-gp.jpg' or base64 data URL uploaded by user */
  logoUrl: string;
  churchNotice: string;
  footerNotice: string;
  defaultStudyTime: string;
  defaultLocation: string;
  /** ISO date YYYY-MM-DD when Day 1 of the 365-day plan begins */
  readingStartDate: string;
  /** Birthday celebration cadence: 1 = monthly, 2 = bimonthly, 3 = quarterly */
  birthdayCadence: BirthdayCadence;
  /** Optional custom celebration schedule (checkbox-driven groups of months) */
  birthdaySchedule?: BirthdayCelebrationRule[];
  /** Study meeting cadence: 'biweekly' (15 em 15 dias) or 'weekly' (toda semana) */
  studyCadence: StudyCadence;
  /** Default study weekday (0 = Domingo .. 6 = Sábado; default 5 = Sexta-feira) */
  studyWeekday: number;
  /** Optional overrides for month themes keyed by month number 1..12 */
  monthThemes: Record<number, string>;
  /** Customizable calendar legend & event categories */
  calendarCategories?: CalendarCategoryConfig[];
  /** Centralized administrative display & filter configuration managed in Painel do Guia */
  calendarAdminFilter?: CalendarAdminFilterConfig;
  /** Admin-managed per-user tab autonomy permissions */
  memberAccessConfig?: MemberAccessConfig;
}

export type BiblicalEraId =
  | 'origens'
  | 'exodo'
  | 'conquista'
  | 'reino-unido'
  | 'reino-dividido'
  | 'exilio'
  | 'retorno'
  | 'evangelhos'
  | 'igreja'
  | 'eternidade';

export interface BiblicalEra {
  id: BiblicalEraId;
  order: number;
  name: string;
  shortName: string;
  dayStart: number;
  dayEnd: number;
  summary: string;
}

export interface ReadingDay {
  /** 1..365 */
  day: number;
  /** Passage reference from the chronological Bible plan */
  passage: string;
  /** Chronological biblical era */
  eraId: BiblicalEraId;
  /** Testament */
  testament: 'AT' | 'NT';
}

export interface ReadingProgressState {
  /** Sorted array of completed day numbers (1..365) */
  completedDays: number[];
  /** Optional personal devotional note per day number */
  notes: Record<number, string>;
}

export type CalendarPublishPeriodType = 'month' | 'quarter' | 'semester' | 'year' | 'custom';

export interface CalendarPublishPeriodFilter {
  periodType: CalendarPublishPeriodType;
  year: number;
  /** 1..12 */
  month?: number;
  quarter?: 1 | 2 | 3 | 4;
  semester?: 1 | 2;
  /** ISO YYYY-MM-DD */
  startDate?: string;
  /** ISO YYYY-MM-DD */
  endDate?: string;
}

export interface CalendarPublishHistoryEntry {
  id: string;
  publishedAt: string;
  publishedBy: string;
  periodLabel: string;
  periodFilter: CalendarPublishPeriodFilter;
  addedCount: number;
  modifiedCount: number;
  removedCount: number;
  unchangedCount: number;
  protectedCompletedCount: number;
  /** Snapshot of official events in the period prior to applying this publication */
  previousOfficialSnapshot: CalendarEvent[];
}



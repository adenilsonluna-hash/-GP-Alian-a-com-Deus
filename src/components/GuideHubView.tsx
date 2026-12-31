import { useEffect, useMemo, useState } from 'react';
import {
  Cake,
  CalendarDays,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import {
  ActionStatus,
  AnnualPlanningState,
  AppSettings,
  AttendanceMap,
  AttendanceMetaPatch,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarAdminFilterConfig,
  CalendarCategoryConfig,
  CalendarEvent,
  CalendarPublishHistoryEntry,
  CalendarPublishPeriodFilter,
  CoupleGroupStatus,
  GroupAction,
  GroupCouple,
  IndividualSpousePresence,
  LeadershipConfig,
  LoyaltyConfig,
  MeetingGuest,
  MeetingStudyPlan,
  MemberAccessConfig,
  MonthlyThemePlan,
  PresenceStatus,
  ReadingProgressState,
  StudyCadence,
  ViewMode,
} from '../types/calendar';
import { LinkMembersOptions } from '../utils/memberSync';
import { getCurrentLeaders } from '../utils/pastoralMath';
import { AnalyticsView, PresenceWorkspaceMode } from './AnalyticsView';
import { BirthdaysView } from './BirthdaysView';
import { FrequencyHistoryFilter } from './FrequencyHistoryPanel';
import { GuideCalendarPlannerTab } from './guide/GuideCalendarPlannerTab';
import { GuideCustomReportsTab } from './guide/GuideCustomReportsTab';
import { GuideOverviewTab } from './guide/GuideOverviewTab';
import { MemberListFilter, MembersView } from './MembersView';

/** Main tabs in Painel do Guia in exact sequence */
export type GuideHubTab =
  | 'planejamento'
  | 'visao-geral'
  | 'membros'
  | 'frequencia'
  | 'aniversariantes'
  | 'relatorios';

interface PlannerIntent {
  month?: number | null;
  openTheme?: boolean;
  meetingId?: string | null;
  studyId?: string | null;
}

interface GuideHubViewProps {
  calendarYear: number;
  groupName: string;
  settings: AppSettings;
  annualPlanning: AnnualPlanningState;
  studyCadence: StudyCadence;
  studyWeekday: number;
  couples: GroupCouple[];
  /** Published official Calendar events */
  events: CalendarEvent[];
  /** Isolated planner draft events */
  draftEvents: CalendarEvent[];
  publishHistory: CalendarPublishHistoryEntry[];
  calendarCategories?: CalendarCategoryConfig[];
  birthdays: BirthdayMember[];
  effectiveBirthdaySchedule: BirthdayCelebrationRule[];
  attendance: AttendanceMap;
  readingProgress: ReadingProgressState;
  loyaltyConfig: LoyaltyConfig;
  actions: GroupAction[];
  leadership: LeadershipConfig;
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  defaultStudyTime: string;
  defaultLocation: string;
  todayIso: string;
  isAdmin: boolean;
  initialTab?: GuideHubTab | null;
  initialMeetingIdToConfigure?: string | null;
  onClearInitialTab?: () => void;
  onClearInitialMeetingId?: () => void;
  onOpenBirthdays: () => void;
  onOpenRoleta?: () => void;
  onOpenMembersTab: (coupleId?: string, statusFilter?: MemberListFilter) => void;
  onOpenAttendanceTab: (options?: {
    eventId?: string;
    mode?: PresenceWorkspaceMode;
    coupleId?: string;
    statusFilter?: FrequencyHistoryFilter;
  }) => void;
  onNavigateView: (view: ViewMode) => void;
  onSelectEvent: (event: CalendarEvent) => void;
  // Members tab props
  memberEditTargetId?: string | null;
  onClearMemberEditTargetId?: () => void;
  memberStatusFilter?: MemberListFilter | null;
  onClearMemberStatusFilter?: () => void;
  onSaveCouple: (couple: Omit<GroupCouple, 'id'>, editingId: string | null) => void;
  onToggleCoupleActive: (coupleId: string) => void;
  onUpdateCoupleGroupStatus: (coupleId: string, nextStatus: CoupleGroupStatus) => void;
  onLinkMembersAsCouple: (
    primaryId: string,
    secondaryId: string,
    options?: LinkMembersOptions
  ) => void;
  onUnlinkCouple: (coupleId: string) => void;
  onRemoveCouple: (coupleId: string) => void;
  isRealAdmin?: boolean;
  memberAccessConfig?: MemberAccessConfig;
  onUpdateMemberAccessConfig?: (next: MemberAccessConfig) => void;
  // Attendance / Frequência tab props
  presenceTab: PresenceWorkspaceMode;
  onSwitchPresenceTab: (mode: PresenceWorkspaceMode) => void;
  attendanceTargetEventId?: string | null;
  onClearAttendanceTargetEventId?: () => void;
  attendanceTargetCoupleId?: string | null;
  onClearAttendanceTargetCoupleId?: () => void;
  attendanceTargetStatusFilter?: FrequencyHistoryFilter | null;
  onClearAttendanceTargetStatusFilter?: () => void;
  onRequestAdminLogin: () => void;
  onSetCouplePresence: (
    eventId: string,
    coupleId: string,
    status: PresenceStatus,
    partialNote?: string
  ) => void;
  onClearCouplePresence?: (eventId: string, coupleId: string) => void;
  onClearMeetingAttendance?: (eventId: string) => void;
  onSetIndividualSpousePresence?: (
    eventId: string,
    coupleId: string,
    patch: IndividualSpousePresence
  ) => void;
  onAddMeetingGuest: (eventId: string, guest: Omit<MeetingGuest, 'id'>) => void;
  onToggleMeetingGuestAttended: (eventId: string, guestId: string) => void;
  onRemoveMeetingGuest: (eventId: string, guestId: string) => void;
  onUpdateEventAttendance: (eventId: string, patch: AttendanceMetaPatch) => void;
  onOpenEventWhatsApp: (event: CalendarEvent) => void;
  // Calendar & planning (draft + safe publish)
  onUpdateAnnualPlanning: (next: AnnualPlanningState) => void;
  onDistributeAnnualStudiesToCalendar?: (year: number, month?: number) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateCalendarAdminFilter: (next: CalendarAdminFilterConfig) => void;
  onChangeCalendarYear: (year: number) => void;
  onOpenLegendConfig?: () => void;
  onOpenNewEvent?: () => void;
  onShareCalendarImage?: () => void;
  onCopyShareLink?: () => void;
  onOpenAgendaView?: () => void;
  onOpenChurchView?: () => void;
  visibleCalendarMonthCount: number;
  visibleCalendarEventCount: number;
  onChangeBirthdaySchedule: (nextSchedule: BirthdayCelebrationRule[]) => void;
  onSyncCalendarWithSchedule: (nextSchedule: BirthdayCelebrationRule[]) => void;
  onNotify?: (message: string) => void;
  onChangeStudySchedule: (cadence: StudyCadence, weekday: number) => void;
  onSaveMonthlyTheme: (plan: MonthlyThemePlan) => void;
  onSaveAllMonthThemes: (nextThemes: Record<number, string>) => void;
  onSaveStudy: (study: MeetingStudyPlan) => void;
  onDeleteStudy: (studyId: string) => void;
  onReorderStudy: (year: number, month: number, studyId: string, direction: 'up' | 'down') => void;
  onDuplicateStudy: (studyId: string) => void;
  onSaveDraftMeeting: (meeting: CalendarEvent, isNew: boolean) => void;
  onDuplicateDraftMeeting: (meeting: CalendarEvent) => void;
  onDeleteDraftMeeting: (eventId: string) => void;
  onAddGeneratedDraftEvents: (events: CalendarEvent[]) => void;
  onSaveDraftExplicitly: () => void;
  onPublishCalendarPlan: (params: {
    periodFilter: CalendarPublishPeriodFilter;
    publishedBy: string;
  }) => void;
  onSavePlanning?: (year: number) => void;
  onSendPlanningToCalendar?: (year: number) => void;
  onClearAllCalendarEvents?: (options?: { alsoClearPlanning?: boolean }) => void;
  // Leadership, pastoral actions & frequency criteria
  onSaveAction: (action: Omit<GroupAction, 'id'>, editingId: string | null) => void;
  onUpdateActionStatus: (actionId: string, status: ActionStatus) => void;
  onDeleteAction: (actionId: string) => void;
  onUpdateLeadership: (next: LeadershipConfig) => void;
  onUpdateLoyaltyConfig: (next: LoyaltyConfig) => void;
}

const GUIDE_TABS: { id: GuideHubTab; label: string; icon: typeof CalendarDays }[] = [
  { id: 'planejamento', label: 'Planejamento do Calendário', icon: CalendarDays },
  { id: 'visao-geral', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'membros', label: 'Cadastro da Família', icon: Users },
  { id: 'frequencia', label: 'Frequência', icon: ClipboardCheck },
  { id: 'aniversariantes', label: 'Aniversariantes', icon: Cake },
  { id: 'relatorios', label: 'Relatórios', icon: FileText },
];

export function GuideHubView({
  calendarYear,
  groupName,
  settings,
  annualPlanning,
  studyCadence,
  studyWeekday,
  couples,
  events,
  draftEvents,
  publishHistory,
  calendarCategories,
  birthdays,
  effectiveBirthdaySchedule,
  attendance,
  readingProgress,
  loyaltyConfig,
  actions,
  leadership,
  monthlyThemes,
  studies,
  defaultStudyTime,
  defaultLocation,
  todayIso,
  isAdmin,
  initialTab,
  initialMeetingIdToConfigure,
  onClearInitialTab,
  onClearInitialMeetingId,
  onOpenBirthdays,
  onOpenRoleta,
  onOpenMembersTab,
  onOpenAttendanceTab,
  onNavigateView,
  onSelectEvent,
  memberEditTargetId,
  onClearMemberEditTargetId,
  memberStatusFilter,
  onClearMemberStatusFilter,
  onSaveCouple,
  onToggleCoupleActive,
  onUpdateCoupleGroupStatus,
  onLinkMembersAsCouple,
  onUnlinkCouple,
  onRemoveCouple,
  isRealAdmin = false,
  memberAccessConfig,
  onUpdateMemberAccessConfig,
  presenceTab,
  onSwitchPresenceTab,
  attendanceTargetEventId,
  onClearAttendanceTargetEventId,
  attendanceTargetCoupleId,
  onClearAttendanceTargetCoupleId,
  attendanceTargetStatusFilter,
  onClearAttendanceTargetStatusFilter,
  onRequestAdminLogin,
  onSetCouplePresence,
  onClearCouplePresence,
  onClearMeetingAttendance,
  onSetIndividualSpousePresence,
  onAddMeetingGuest,
  onToggleMeetingGuestAttended,
  onRemoveMeetingGuest,
  onUpdateEventAttendance,
  onOpenEventWhatsApp,
  onUpdateAnnualPlanning,
  onDistributeAnnualStudiesToCalendar,
  onUpdateSettings,
  onUpdateCalendarAdminFilter,
  onChangeCalendarYear,
  onOpenLegendConfig,
  onOpenNewEvent,
  onShareCalendarImage,
  onCopyShareLink,
  onOpenAgendaView,
  onOpenChurchView,
  visibleCalendarMonthCount,
  visibleCalendarEventCount,
  onChangeBirthdaySchedule,
  onSyncCalendarWithSchedule,
  onNotify,
  onChangeStudySchedule,
  onSaveMonthlyTheme,
  onSaveAllMonthThemes,
  onSaveStudy,
  onDeleteStudy,
  onReorderStudy,
  onDuplicateStudy,
  onSaveDraftMeeting,
  onDuplicateDraftMeeting,
  onDeleteDraftMeeting,
  onAddGeneratedDraftEvents,
  onSaveDraftExplicitly,
  onPublishCalendarPlan,
  onSavePlanning,
  onSendPlanningToCalendar,
  onClearAllCalendarEvents,
  onSaveAction,
  onUpdateActionStatus,
  onDeleteAction,
  onUpdateLeadership,
  onUpdateLoyaltyConfig,
}: GuideHubViewProps) {
  const [activeTab, setActiveTab] = useState<GuideHubTab>(initialTab ?? 'planejamento');
  const [plannerIntent, setPlannerIntent] = useState<PlannerIntent>({});

  const currentGuideName = useMemo(() => {
    const { guia } = getCurrentLeaders(leadership);
    return guia?.name || 'Guia';
  }, [leadership]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      onClearInitialTab?.();
    }
  }, [initialTab, onClearInitialTab]);

  useEffect(() => {
    if (initialMeetingIdToConfigure) {
      setActiveTab('planejamento');
      setPlannerIntent({ meetingId: initialMeetingIdToConfigure });
      onClearInitialMeetingId?.();
    }
  }, [initialMeetingIdToConfigure, onClearInitialMeetingId]);

  const handleNavigatePlanner = (options?: {
    month?: number;
    openTheme?: boolean;
    meetingId?: string;
    studyId?: string;
  }) => {
    setPlannerIntent({
      month: options?.month ?? null,
      openTheme: Boolean(options?.openTheme),
      meetingId: options?.meetingId ?? null,
      studyId: options?.studyId ?? null,
    });
    setActiveTab('planejamento');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenMembersInternal = (coupleId?: string, statusFilter?: MemberListFilter) => {
    onOpenMembersTab(coupleId, statusFilter);
    setActiveTab('membros');
  };

  const handleOpenAttendanceInternal = (options?: {
    eventId?: string;
    mode?: PresenceWorkspaceMode;
    coupleId?: string;
    statusFilter?: FrequencyHistoryFilter;
  }) => {
    onOpenAttendanceTab(options);
    setActiveTab('frequencia');
  };

  const handleOpenBirthdaysInternal = () => {
    onOpenBirthdays();
    setActiveTab('aniversariantes');
  };

  const handleMembersNavigateTab = (view: ViewMode) => {
    if (view === 'guide') {
      setActiveTab('planejamento');
      return;
    }
    if (view === 'analytics') {
      handleOpenAttendanceInternal({ mode: 'chamada' });
      return;
    }
    if (view === 'birthdays') {
      handleOpenBirthdaysInternal();
      return;
    }
    if (view === 'members') {
      setActiveTab('membros');
      return;
    }
    onNavigateView(view);
  };

  return (
    <div
      className="mx-auto max-w-[1220px] px-3 pb-16 pt-2 sm:px-6"
      data-testid="guide-hub-view"
    >
      {/* 5 Main Tabs in exact sequence: single-row horizontal scroll on mobile, wrapped row on sm+ */}
      <nav
        aria-label="Áreas do Painel do Guia"
        className="mb-4 border-b border-[#dfd2b5] pb-3 dark:border-[#3e3115]"
      >
        <div
          role="tablist"
          data-testid="guide-main-tablist"
          className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-2 overflow-x-auto px-1 py-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        >
          {GUIDE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`guide-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] sm:px-4 sm:text-sm ${
                  isActive
                    ? 'bg-[#9a6f18] text-white shadow-sm dark:bg-[#d9b24c] dark:text-black'
                    : 'border border-[#e8dec9] bg-[#faf7f0]/70 text-[#5a5143] hover:bg-[#f2ead9] hover:text-[#1e1b14] dark:border-[#2c2310] dark:bg-[#0d0d0d] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* TAB 1: Planejamento do Calendário */}
      {activeTab === 'planejamento' && (
        <GuideCalendarPlannerTab
          calendarYear={calendarYear}
          todayIso={todayIso}
          settings={settings}
          annualPlanning={annualPlanning}
          birthdays={birthdays}
          studyCadence={studyCadence}
          studyWeekday={studyWeekday}
          defaultStudyTime={defaultStudyTime}
          defaultLocation={defaultLocation}
          couples={couples}
          events={draftEvents}
          officialEvents={events}
          publishHistory={publishHistory}
          loyaltyConfig={loyaltyConfig}
          leadership={leadership}
          currentGuideName={currentGuideName}
          calendarCategories={calendarCategories}
          attendance={attendance}
          monthlyThemes={monthlyThemes}
          studies={studies}
          initialMonth={plannerIntent.month}
          initialOpenTheme={plannerIntent.openTheme}
          initialMeetingId={plannerIntent.meetingId}
          initialStudyId={plannerIntent.studyId}
          onClearPlannerIntent={() => setPlannerIntent({})}
          onUpdateAnnualPlanning={onUpdateAnnualPlanning}
          onDistributeAnnualStudiesToCalendar={onDistributeAnnualStudiesToCalendar}
          onUpdateSettings={onUpdateSettings}
          onUpdateLoyaltyConfig={onUpdateLoyaltyConfig}
          onUpdateLeadership={onUpdateLeadership}
          onUpdateCalendarAdminFilter={onUpdateCalendarAdminFilter}
          onChangeCalendarYear={onChangeCalendarYear}
          onOpenLegendConfig={onOpenLegendConfig}
          onOpenNewEvent={onOpenNewEvent}
          onOpenBirthdays={handleOpenBirthdaysInternal}
          onOpenMembersTab={() => handleOpenMembersInternal()}
          onShareCalendarImage={onShareCalendarImage}
          onCopyShareLink={onCopyShareLink}
          onOpenAgendaView={onOpenAgendaView}
          onOpenChurchView={onOpenChurchView}
          visibleCalendarMonthCount={visibleCalendarMonthCount}
          visibleCalendarEventCount={visibleCalendarEventCount}
          onChangeBirthdaySchedule={onChangeBirthdaySchedule}
          onSyncCalendarWithSchedule={onSyncCalendarWithSchedule}
          onNotify={onNotify}
          onChangeStudySchedule={onChangeStudySchedule}
          onSaveMonthlyTheme={onSaveMonthlyTheme}
          onSaveAllMonthThemes={onSaveAllMonthThemes}
          onSaveStudy={onSaveStudy}
          onDeleteStudy={onDeleteStudy}
          onReorderStudy={onReorderStudy}
          onDuplicateStudy={onDuplicateStudy}
          onSaveMeeting={onSaveDraftMeeting}
          onDuplicateMeeting={onDuplicateDraftMeeting}
          onDeleteMeeting={onDeleteDraftMeeting}
          onAddGeneratedEvents={onAddGeneratedDraftEvents}
          onSaveDraftExplicitly={onSaveDraftExplicitly}
          onPublishCalendarPlan={onPublishCalendarPlan}
          onSavePlanning={onSavePlanning}
          onSendPlanningToCalendar={onSendPlanningToCalendar}
          onClearAllCalendarEvents={onClearAllCalendarEvents}
          onOpenAttendance={(eventId) =>
            handleOpenAttendanceInternal({ eventId, mode: 'chamada' })
          }
        />
      )}

      {/* TAB 2: Visão Geral */}
      {activeTab === 'visao-geral' && (
        <GuideOverviewTab
          calendarYear={calendarYear}
          groupName={groupName}
          todayIso={todayIso}
          couples={couples}
          events={events}
          draftEvents={draftEvents}
          attendance={attendance}
          birthdays={birthdays}
          monthlyThemes={monthlyThemes}
          studies={studies}
          actions={actions}
          leadership={leadership}
          readingProgress={readingProgress}
          onNavigatePlanner={handleNavigatePlanner}
          onOpenBirthdays={handleOpenBirthdaysInternal}
          onOpenRoleta={onOpenRoleta}
          onOpenMembersTab={handleOpenMembersInternal}
          onOpenAttendanceTab={handleOpenAttendanceInternal}
          onSaveAction={onSaveAction}
          onUpdateActionStatus={onUpdateActionStatus}
          onDeleteAction={onDeleteAction}
          onNotify={onNotify}
        />
      )}

      {/* TAB 3: Membros */}
      {activeTab === 'membros' && (
        <MembersView
          embedded
          couples={couples}
          events={events}
          attendance={attendance}
          initialEditCoupleId={memberEditTargetId}
          onClearInitialEditCoupleId={onClearMemberEditTargetId}
          initialStatusFilter={memberStatusFilter}
          onClearInitialStatusFilter={onClearMemberStatusFilter}
          onNavigateTab={handleMembersNavigateTab}
          onOpenCoupleInFrequency={(coupleId) =>
            handleOpenAttendanceInternal({ mode: 'chamada', coupleId })
          }
          onSaveCouple={onSaveCouple}
          onToggleCoupleActive={onToggleCoupleActive}
          onUpdateCoupleGroupStatus={onUpdateCoupleGroupStatus}
          onLinkMembersAsCouple={onLinkMembersAsCouple}
          onUnlinkCouple={onUnlinkCouple}
          onRemoveCouple={onRemoveCouple}
          isRealAdmin={isRealAdmin}
          memberAccessConfig={memberAccessConfig}
          onUpdateMemberAccessConfig={onUpdateMemberAccessConfig}
        />
      )}

      {/* TAB 4: Frequência */}
      {activeTab === 'frequencia' && (
        <AnalyticsView
          embedded
          mode={presenceTab}
          calendarYear={calendarYear}
          studyCadence={studyCadence}
          studyWeekday={studyWeekday}
          groupName={groupName}
          couples={couples}
          events={events}
          attendance={attendance}
          readingProgress={readingProgress}
          loyaltyConfig={loyaltyConfig}
          isAdmin={isAdmin}
          initialEventId={attendanceTargetEventId}
          onClearInitialEventId={onClearAttendanceTargetEventId}
          initialCoupleId={attendanceTargetCoupleId}
          onClearInitialCoupleId={onClearAttendanceTargetCoupleId}
          initialStatusFilter={attendanceTargetStatusFilter}
          onClearInitialStatusFilter={onClearAttendanceTargetStatusFilter}
          onOpenCoupleInMembers={(coupleId) => handleOpenMembersInternal(coupleId)}
          onSwitchMode={onSwitchPresenceTab}
          onRequestAdminLogin={onRequestAdminLogin}
          onSetCouplePresence={onSetCouplePresence}
          onClearCouplePresence={onClearCouplePresence}
          onClearMeetingAttendance={onClearMeetingAttendance}
          onSetIndividualSpousePresence={onSetIndividualSpousePresence}
          onAddMeetingGuest={onAddMeetingGuest}
          onToggleMeetingGuestAttended={onToggleMeetingGuestAttended}
          onRemoveMeetingGuest={onRemoveMeetingGuest}
          onUpdateEventAttendance={onUpdateEventAttendance}
          onOpenEventWhatsApp={onOpenEventWhatsApp}
          leadership={leadership}
          birthdays={birthdays}
          monthlyThemes={monthlyThemes}
          studies={studies}
          annualPlanning={annualPlanning}
          actions={actions}
          onNotify={onNotify}
        />
      )}

      {/* TAB 5: Aniversariantes */}
      {activeTab === 'aniversariantes' && (
        <BirthdaysView
          embedded
          calendarYear={calendarYear}
          groupName={groupName}
          birthdays={birthdays}
          events={events}
          schedule={effectiveBirthdaySchedule}
          onChangeSchedule={onChangeBirthdaySchedule}
          onSyncCalendarWithSchedule={onSyncCalendarWithSchedule}
          onSelectEvent={onSelectEvent}
          onCopySuccess={(msg) => onNotify?.(msg)}
          isAdmin={isAdmin}
          onOpenMembers={() => handleOpenMembersInternal()}
        />
      )}

      {/* TAB 6: Relatórios Personalizados */}
      {activeTab === 'relatorios' && (
        <GuideCustomReportsTab
          calendarYear={calendarYear}
          groupName={groupName}
          couples={couples}
          birthdays={birthdays}
          events={events}
          attendance={attendance}
          monthlyThemes={monthlyThemes}
          monthThemesMap={settings.monthThemes}
          leadership={leadership}
          actions={actions}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}

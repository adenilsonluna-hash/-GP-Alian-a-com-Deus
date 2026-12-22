import { useEffect, useState } from 'react';
import { BarChart3, CalendarDays, LayoutDashboard } from 'lucide-react';
import {
  ActionStatus,
  AttendanceMap,
  BirthdayMember,
  CalendarCategoryConfig,
  CalendarEvent,
  GroupAction,
  GroupCouple,
  LeadershipConfig,
  LoyaltyConfig,
  MeetingStudyPlan,
  MonthlyThemePlan,
  ReadingProgressState,
  StudyCadence,
} from '../types/calendar';
import { getStudyCadenceBadgeLabel } from '../utils/studyScheduleMath';
import { PresenceWorkspaceMode } from './AnalyticsView';
import { FrequencyHistoryFilter } from './FrequencyHistoryPanel';
import { GuideCalendarPlannerTab } from './guide/GuideCalendarPlannerTab';
import { GuideOverviewTab } from './guide/GuideOverviewTab';
import { GuideReportsTab } from './guide/GuideReportsTab';
import { MemberListFilter } from './MembersView';

export type GuideHubTab = 'visao-geral' | 'planejamento' | 'relatorios';

interface PlannerIntent {
  month?: number | null;
  openTheme?: boolean;
  meetingId?: string | null;
  studyId?: string | null;
}

interface GuideHubViewProps {
  calendarYear: number;
  groupName: string;
  studyCadence: StudyCadence;
  studyWeekday: number;
  couples: GroupCouple[];
  events: CalendarEvent[];
  calendarCategories?: CalendarCategoryConfig[];
  birthdays: BirthdayMember[];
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
  initialTab?: GuideHubTab | null;
  initialMeetingIdToConfigure?: string | null;
  onClearInitialTab?: () => void;
  onClearInitialMeetingId?: () => void;
  onOpenBirthdays: () => void;
  onOpenMembersTab: (coupleId?: string, statusFilter?: MemberListFilter) => void;
  onOpenAttendanceTab: (options?: {
    eventId?: string;
    mode?: PresenceWorkspaceMode;
    coupleId?: string;
    statusFilter?: FrequencyHistoryFilter;
  }) => void;
  // Calendar & planning (single source of truth)
  onChangeStudySchedule: (cadence: StudyCadence, weekday: number) => void;
  onSaveMonthlyTheme: (plan: MonthlyThemePlan) => void;
  onSaveAllMonthThemes: (nextThemes: Record<number, string>) => void;
  onSaveStudy: (study: MeetingStudyPlan) => void;
  onDeleteStudy: (studyId: string) => void;
  onReorderStudy: (year: number, month: number, studyId: string, direction: 'up' | 'down') => void;
  onDuplicateStudy: (studyId: string) => void;
  onSaveMeeting: (meeting: CalendarEvent, isNew: boolean) => void;
  onDeleteMeeting: (eventId: string) => void;
  onAddGeneratedEvents: (events: CalendarEvent[]) => void;
  // Leadership, pastoral actions & ranking config
  onSaveAction: (action: Omit<GroupAction, 'id'>, editingId: string | null) => void;
  onUpdateActionStatus: (actionId: string, status: ActionStatus) => void;
  onDeleteAction: (actionId: string) => void;
  onUpdateLeadership: (next: LeadershipConfig) => void;
  onUpdateLoyaltyConfig: (next: LoyaltyConfig) => void;
}

const GUIDE_TABS: { id: GuideHubTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'visao-geral', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'planejamento', label: 'Planejamento do Calendário', icon: CalendarDays },
  { id: 'relatorios', label: 'Relatórios e Evolução', icon: BarChart3 },
];

export function GuideHubView({
  calendarYear,
  groupName,
  studyCadence,
  studyWeekday,
  couples,
  events,
  calendarCategories,
  birthdays,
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
  initialTab,
  initialMeetingIdToConfigure,
  onClearInitialTab,
  onClearInitialMeetingId,
  onOpenBirthdays,
  onOpenMembersTab,
  onOpenAttendanceTab,
  onChangeStudySchedule,
  onSaveMonthlyTheme,
  onSaveAllMonthThemes,
  onSaveStudy,
  onDeleteStudy,
  onReorderStudy,
  onDuplicateStudy,
  onSaveMeeting,
  onDeleteMeeting,
  onAddGeneratedEvents,
  onSaveAction,
  onUpdateActionStatus,
  onDeleteAction,
  onUpdateLeadership,
  onUpdateLoyaltyConfig,
}: GuideHubViewProps) {
  const [activeTab, setActiveTab] = useState<GuideHubTab>(initialTab ?? 'visao-geral');
  const [plannerIntent, setPlannerIntent] = useState<PlannerIntent>({});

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

  const handleNavigateReports = () => {
    setActiveTab('relatorios');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className="mx-auto max-w-[1200px] px-4 pb-16 pt-2 sm:px-6"
      data-testid="guide-hub-view"
    >
      {/* Streamlined 3-Area Strategic Navigation Bar */}
      <nav
        aria-label="Áreas do Painel do Guia"
        className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#dfd2b5] pb-3 dark:border-[#3e3115]"
      >
        <div role="tablist" className="flex flex-wrap items-center gap-1.5">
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
                className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:min-h-[40px] sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm ${
                  isActive
                    ? 'bg-[#9a6f18] font-semibold text-white shadow-sm dark:bg-[#d9b24c] dark:text-black'
                    : 'border border-[#e8dec9] bg-[#faf7f0]/60 text-[#5a5143] hover:bg-[#f2ead9] hover:text-[#1e1b14] sm:border-transparent sm:bg-transparent dark:border-[#2c2310] dark:bg-[#0d0d0d] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e] sm:dark:border-transparent sm:dark:bg-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('planejamento')}
          className="hidden items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 py-1.5 text-xs font-medium text-[#7a540e] transition-colors hover:border-[#9a6f18] lg:inline-flex dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
          title="Abrir ritmo dos estudos e planejamento do calendário"
        >
          <CalendarDays className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
          <span className="tabular-nums">
            {calendarYear} · {getStudyCadenceBadgeLabel(studyCadence, studyWeekday)}
          </span>
        </button>
      </nav>

      {/* Active Area Content */}
      {activeTab === 'visao-geral' && (
        <GuideOverviewTab
          calendarYear={calendarYear}
          todayIso={todayIso}
          couples={couples}
          events={events}
          attendance={attendance}
          birthdays={birthdays}
          monthlyThemes={monthlyThemes}
          studies={studies}
          actions={actions}
          leadership={leadership}
          onNavigatePlanner={handleNavigatePlanner}
          onNavigateReports={handleNavigateReports}
          onOpenBirthdays={onOpenBirthdays}
          onOpenMembersTab={onOpenMembersTab}
          onOpenAttendanceTab={onOpenAttendanceTab}
          onSaveAction={onSaveAction}
          onUpdateActionStatus={onUpdateActionStatus}
          onDeleteAction={onDeleteAction}
          onUpdateLeadership={onUpdateLeadership}
        />
      )}

      {activeTab === 'planejamento' && (
        <GuideCalendarPlannerTab
          calendarYear={calendarYear}
          todayIso={todayIso}
          studyCadence={studyCadence}
          studyWeekday={studyWeekday}
          defaultStudyTime={defaultStudyTime}
          defaultLocation={defaultLocation}
          couples={couples}
          events={events}
          calendarCategories={calendarCategories}
          attendance={attendance}
          monthlyThemes={monthlyThemes}
          studies={studies}
          initialMonth={plannerIntent.month}
          initialOpenTheme={plannerIntent.openTheme}
          initialMeetingId={plannerIntent.meetingId}
          initialStudyId={plannerIntent.studyId}
          onClearPlannerIntent={() => setPlannerIntent({})}
          onChangeStudySchedule={onChangeStudySchedule}
          onSaveMonthlyTheme={onSaveMonthlyTheme}
          onSaveAllMonthThemes={onSaveAllMonthThemes}
          onSaveStudy={onSaveStudy}
          onDeleteStudy={onDeleteStudy}
          onReorderStudy={onReorderStudy}
          onDuplicateStudy={onDuplicateStudy}
          onSaveMeeting={onSaveMeeting}
          onDeleteMeeting={onDeleteMeeting}
          onAddGeneratedEvents={onAddGeneratedEvents}
          onOpenAttendance={(eventId) =>
            onOpenAttendanceTab({ eventId, mode: 'chamada' })
          }
        />
      )}

      {activeTab === 'relatorios' && (
        <GuideReportsTab
          calendarYear={calendarYear}
          groupName={groupName}
          studyCadence={studyCadence}
          studyWeekday={studyWeekday}
          couples={couples}
          events={events}
          attendance={attendance}
          birthdays={birthdays}
          readingProgress={readingProgress}
          loyaltyConfig={loyaltyConfig}
          monthlyThemes={monthlyThemes}
          studies={studies}
          onUpdateLoyaltyConfig={onUpdateLoyaltyConfig}
          onOpenMeetingInPlanner={(eventId) => handleNavigatePlanner({ meetingId: eventId })}
          onOpenAttendanceForEvent={(eventId) =>
            onOpenAttendanceTab({ eventId, mode: 'chamada' })
          }
        />
      )}
    </div>
  );
}

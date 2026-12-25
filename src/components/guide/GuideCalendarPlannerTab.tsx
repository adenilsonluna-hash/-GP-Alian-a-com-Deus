import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Save,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AnnualPlanningState,
  AppSettings,
  AttendanceMap,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarAdminFilterConfig,
  CalendarCategoryConfig,
  CalendarEvent,
  CalendarPublishHistoryEntry,
  CalendarPublishPeriodFilter,
  GroupCouple,
  LeadershipConfig,
  LoyaltyConfig,
  MeetingStudyPlan,
  MonthlyThemePlan,
  StudyCadence,
} from '../../types/calendar';
import { GuideAnnualPlanSection } from './GuideAnnualPlanSection';
import { GuideCalendarConfigSection } from './GuideCalendarConfigSection';
import { GuideMeetingConfigModal } from './GuideMeetingConfigModal';

type PlannerSection = 'anual' | 'config';

interface GuideCalendarPlannerTabProps {
  calendarYear: number;
  todayIso: string;
  settings: AppSettings;
  annualPlanning: AnnualPlanningState;
  birthdays: BirthdayMember[];
  studyCadence: StudyCadence;
  studyWeekday: number;
  defaultStudyTime: string;
  defaultLocation: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  officialEvents: CalendarEvent[];
  publishHistory: CalendarPublishHistoryEntry[];
  loyaltyConfig: LoyaltyConfig;
  leadership: LeadershipConfig;
  currentGuideName: string;
  calendarCategories?: CalendarCategoryConfig[];
  attendance: AttendanceMap;
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  initialMonth?: number | null;
  initialOpenTheme?: boolean;
  initialMeetingId?: string | null;
  initialStudyId?: string | null;
  onClearPlannerIntent?: () => void;
  onUpdateAnnualPlanning: (next: AnnualPlanningState) => void;
  onDistributeAnnualStudiesToCalendar?: (year: number, month?: number) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateLoyaltyConfig: (next: LoyaltyConfig) => void;
  onUpdateLeadership: (next: LeadershipConfig) => void;
  onUpdateCalendarAdminFilter: (next: CalendarAdminFilterConfig) => void;
  onChangeCalendarYear: (year: number) => void;
  onOpenLegendConfig?: () => void;
  onOpenNewEvent?: () => void;
  onOpenBirthdays: () => void;
  onOpenMembersTab: () => void;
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
  onSaveMeeting: (meeting: CalendarEvent, isNew: boolean) => void;
  onDuplicateMeeting: (meeting: CalendarEvent) => void;
  onDeleteMeeting: (eventId: string) => void;
  onAddGeneratedEvents: (events: CalendarEvent[]) => void;
  onSaveDraftExplicitly: () => void;
  onPublishCalendarPlan: (params: {
    periodFilter: CalendarPublishPeriodFilter;
    publishedBy: string;
  }) => void;
  onSavePlanning?: (year: number) => void;
  onSendPlanningToCalendar?: (year: number) => void;
  onClearAllCalendarEvents?: () => void;
  onOpenAttendance: (eventId: string) => void;
}

export function GuideCalendarPlannerTab({
  calendarYear,
  settings,
  annualPlanning,
  birthdays,
  studyCadence,
  studyWeekday,
  defaultStudyTime,
  defaultLocation,
  couples,
  events,
  officialEvents,
  publishHistory,
  loyaltyConfig,
  leadership,
  currentGuideName,
  calendarCategories,
  monthlyThemes,
  studies,
  initialMeetingId,
  onClearPlannerIntent,
  onUpdateAnnualPlanning,
  onUpdateSettings,
  onUpdateLoyaltyConfig,
  onUpdateLeadership,
  onUpdateCalendarAdminFilter,
  onChangeCalendarYear,
  onOpenLegendConfig,
  onOpenNewEvent,
  onOpenBirthdays,
  onOpenMembersTab,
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
  onSaveMeeting,
  onDeleteMeeting,
  onSaveDraftExplicitly,
  onSavePlanning,
  onSendPlanningToCalendar,
  onClearAllCalendarEvents,
}: GuideCalendarPlannerTabProps) {
  const [plannerSection, setPlannerSection] = useState<PlannerSection>('anual');
  const [planningYear, setPlanningYear] = useState<number>(calendarYear);
  const [justSaved, setJustSaved] = useState(false);
  const [justSent, setJustSent] = useState(false);

  // Meeting config modal (when opened directly from an event in Calendar)
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<CalendarEvent | null>(null);
  const [prefillNewMeetingDate, setPrefillNewMeetingDate] = useState<string>('');

  useEffect(() => {
    setPlanningYear(calendarYear);
  }, [calendarYear]);

  useEffect(() => {
    if (initialMeetingId) {
      const target = events.find((e) => e.id === initialMeetingId);
      if (target) {
        setEditingMeeting(target);
        setPrefillNewMeetingDate('');
        setMeetingModalOpen(true);
      }
      onClearPlannerIntent?.();
    }
  }, [initialMeetingId, events, onClearPlannerIntent]);

  const handleSave = () => {
    if (onSavePlanning) {
      onSavePlanning(planningYear);
    } else {
      onSaveDraftExplicitly();
    }
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2200);
  };

  const handleSendToCalendar = () => {
    onSendPlanningToCalendar?.(planningYear);
    setJustSent(true);
    window.setTimeout(() => setJustSent(false), 2400);
  };

  return (
    <div className="space-y-4" data-testid="guide-calendar-planner-tab">
      {/* Unified Single-Row Subtabs + Strictly 2 Action Buttons (Salvar & Enviar para o Calendário) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfd2b5] bg-[#faf7f0] p-2 dark:border-[#3e3115] dark:bg-[#080808]">
        <div
          role="tablist"
          aria-label="Seções de planejamento do calendário"
          className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={plannerSection === 'anual'}
            data-testid="planner-subtab-anual"
            onClick={() => setPlannerSection('anual')}
            className={`inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-left text-xs font-semibold leading-snug transition-colors sm:whitespace-nowrap ${
              plannerSection === 'anual'
                ? 'bg-[#9a6f18] text-white shadow-xs dark:bg-[#d9b24c] dark:text-black'
                : 'text-[#5a5143] hover:bg-[#f2ead9] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Planejamento Anual – Temas, Estudos e Comemorações</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={plannerSection === 'config'}
            data-testid="planner-subtab-config"
            onClick={() => setPlannerSection('config')}
            className={`inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-left text-xs font-semibold leading-snug transition-colors sm:whitespace-nowrap ${
              plannerSection === 'config'
                ? 'bg-[#9a6f18] text-white shadow-xs dark:bg-[#d9b24c] dark:text-black'
                : 'text-[#5a5143] hover:bg-[#f2ead9] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Configurações do Calendário</span>
          </button>
        </div>

        {plannerSection === 'anual' && (
          <div className="flex flex-wrap items-center gap-2" data-testid="planner-primary-actions">
            <button
              type="button"
              data-testid="planner-save-btn"
              onClick={handleSave}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              {justSaved ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{justSaved ? 'Salvo' : 'Salvar'}</span>
            </button>

            <button
              type="button"
              data-testid="planner-send-to-calendar-btn"
              onClick={handleSendToCalendar}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              {justSent ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{justSent ? 'Enviado ao Calendário' : 'Enviar para o Calendário'}</span>
            </button>
          </div>
        )}
      </div>

      {/* SECTION 1: PLANEJAMENTO ANUAL – TEMAS, ESTUDOS E COMEMORAÇÕES */}
      {plannerSection === 'anual' && (
        <GuideAnnualPlanSection
          annualPlanning={annualPlanning}
          planningYear={planningYear}
          activeCalendarYear={calendarYear}
          studyWeekday={studyWeekday}
          birthdays={birthdays}
          calendarCategories={calendarCategories}
          onChangePlanningYear={setPlanningYear}
          onActivateYearOnCalendar={onChangeCalendarYear}
          onUpdateAnnualPlanning={onUpdateAnnualPlanning}
          onNotify={onNotify}
        />
      )}

      {/* SECTION 2: CONFIGURAÇÕES DO CALENDÁRIO */}
      {plannerSection === 'config' && (
        <GuideCalendarConfigSection
          calendarYear={calendarYear}
          settings={settings}
          annualPlanning={annualPlanning}
          calendarCategories={calendarCategories}
          birthdays={birthdays}
          studyCadence={studyCadence}
          studyWeekday={studyWeekday}
          totalCalendarEventsCount={officialEvents.length}
          publishHistory={publishHistory}
          loyaltyConfig={loyaltyConfig}
          leadership={leadership}
          currentGuideName={currentGuideName}
          visibleCalendarMonthCount={visibleCalendarMonthCount}
          visibleCalendarEventCount={visibleCalendarEventCount}
          onUpdateSettings={onUpdateSettings}
          onChangeStudySchedule={onChangeStudySchedule}
          onUpdateLoyaltyConfig={onUpdateLoyaltyConfig}
          onUpdateLeadership={onUpdateLeadership}
          onUpdateCalendarAdminFilter={onUpdateCalendarAdminFilter}
          onChangeCalendarYear={onChangeCalendarYear}
          onClearAllCalendarEvents={onClearAllCalendarEvents}
          onOpenLegendConfig={onOpenLegendConfig}
          onOpenNewEvent={onOpenNewEvent}
          onOpenBirthdays={onOpenBirthdays}
          onOpenMembersTab={onOpenMembersTab}
          onShareCalendarImage={onShareCalendarImage}
          onCopyShareLink={onCopyShareLink}
          onOpenAgendaView={onOpenAgendaView}
          onOpenChurchView={onOpenChurchView}
          onChangeBirthdaySchedule={onChangeBirthdaySchedule}
          onSyncCalendarWithSchedule={onSyncCalendarWithSchedule}
          onNotify={onNotify}
        />
      )}

      {/* Meeting config modal (when editing a specific event directly from Calendar) */}
      <GuideMeetingConfigModal
        isOpen={meetingModalOpen}
        meeting={editingMeeting}
        prefillDate={prefillNewMeetingDate}
        defaultTime={defaultStudyTime}
        defaultLocation={defaultLocation}
        allEvents={events}
        calendarCategories={calendarCategories}
        couples={couples}
        monthlyThemes={monthlyThemes}
        studies={studies}
        onClose={() => setMeetingModalOpen(false)}
        onSaveMeeting={onSaveMeeting}
        onDeleteMeeting={onDeleteMeeting}
      />
    </div>
  );
}

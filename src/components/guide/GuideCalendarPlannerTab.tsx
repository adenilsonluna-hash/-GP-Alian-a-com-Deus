import { useEffect, useMemo, useState } from 'react';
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
import {
  countPublishedMonthThemes,
  findAllYearPlanningDuplicates,
  hasAnnualPlanPendingCalendarChanges,
  YearPlanningDuplicatesReport,
} from '../../utils/annualPlanningMath';
import { DuplicateGuardItem, DuplicateGuardModal } from './DuplicateGuardModal';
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
  onClearAllCalendarEvents?: (options?: { alsoClearPlanning?: boolean }) => void;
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
  attendance,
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
  const [focusMonthRequest, setFocusMonthRequest] = useState<{
    month: number;
    token: number;
  } | null>(null);
  const [pendingActionDuplicate, setPendingActionDuplicate] = useState<{
    action: 'save' | 'send';
    report: YearPlanningDuplicatesReport;
  } | null>(null);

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

  const pendingCalendarDiff = useMemo(
    () =>
      hasAnnualPlanPendingCalendarChanges({
        annualPlanning,
        year: planningYear,
        publishedEvents: officialEvents,
        publishedMonthThemes: settings.monthThemes,
        defaultStudyTime,
        defaultLocation,
        studyWeekday,
        calendarCategories,
        attendance,
      }),
    [
      annualPlanning,
      planningYear,
      officialEvents,
      settings.monthThemes,
      defaultStudyTime,
      defaultLocation,
      studyWeekday,
      calendarCategories,
      attendance,
    ]
  );

  const publishedMonthThemesCount = useMemo(
    () => countPublishedMonthThemes(settings.monthThemes),
    [settings.monthThemes]
  );

  const hasPendingToSend = planningYear !== calendarYear || pendingCalendarDiff.hasChanges;

  const executeSave = () => {
    if (onSavePlanning) {
      onSavePlanning(planningYear);
    } else {
      onSaveDraftExplicitly();
    }
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2400);
  };

  const executeSendToCalendar = () => {
    onSendPlanningToCalendar?.(planningYear);
    setJustSent(true);
    window.setTimeout(() => setJustSent(false), 2400);
  };

  const handleSave = () => {
    const report = findAllYearPlanningDuplicates(annualPlanning, planningYear);
    if (report.totalConflicts > 0) {
      setPendingActionDuplicate({ action: 'save', report });
      return;
    }
    executeSave();
  };

  const handleSendToCalendar = () => {
    const report = findAllYearPlanningDuplicates(annualPlanning, planningYear);
    if (report.totalConflicts > 0) {
      setPendingActionDuplicate({ action: 'send', report });
      return;
    }
    executeSendToCalendar();
  };

  const duplicateModalItems: DuplicateGuardItem[] = pendingActionDuplicate
    ? [
        ...pendingActionDuplicate.report.duplicateThemes.map((group) => ({
          badge: 'Tema do mês repetido',
          text: group.title,
          detail: `Meses: ${group.months.map((m) => m.monthName).join(', ')}`,
        })),
        ...pendingActionDuplicate.report.duplicateDevotionals.map((group) => ({
          badge: 'Devocional repetido',
          text: group.title,
          detail: `Encontros: ${group.occurrences
            .map((o) => `${o.monthName} (Encontro ${String(o.order).padStart(2, '0')})`)
            .join(', ')}`,
        })),
      ]
    : [];

  return (
    <div className="space-y-4" data-testid="guide-calendar-planner-tab">
      {/* Unified Responsive Subtabs + Strictly 2 Primary Action Buttons */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-[#dfd2b5] bg-[#faf7f0] p-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-[#3e3115] dark:bg-[#080808]">
        <div
          role="tablist"
          aria-label="Seções de planejamento do calendário"
          className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:items-center"
        >
          <button
            type="button"
            role="tab"
            aria-selected={plannerSection === 'anual'}
            data-testid="planner-subtab-anual"
            onClick={() => setPlannerSection('anual')}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:min-h-[38px] sm:justify-start sm:px-4 ${
              plannerSection === 'anual'
                ? 'bg-[#9a6f18] text-white shadow-xs dark:bg-[#d9b24c] dark:text-black'
                : 'text-[#5a5143] hover:bg-[#f2ead9] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Planejamento Anual</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={plannerSection === 'config'}
            data-testid="planner-subtab-config"
            onClick={() => setPlannerSection('config')}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:min-h-[38px] sm:justify-start sm:px-4 ${
              plannerSection === 'config'
                ? 'bg-[#9a6f18] text-white shadow-xs dark:bg-[#d9b24c] dark:text-black'
                : 'text-[#5a5143] hover:bg-[#f2ead9] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Configurações</span>
          </button>
        </div>

        {plannerSection === 'anual' && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
            <span
              data-testid="planner-sync-status"
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  hasPendingToSend ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
              />
              <span className="truncate">
                {hasPendingToSend
                  ? 'Alterações prontas para salvar e enviar'
                  : 'Calendário sincronizado'}
              </span>
            </span>

            <div
              className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center"
              data-testid="planner-primary-actions"
            >
              <button
                type="button"
                data-testid="planner-save-btn"
                onClick={handleSave}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#d6c39a] bg-white px-3.5 py-2 text-xs font-semibold text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] sm:min-h-[38px] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
              >
                {justSaved ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{justSaved ? 'Salvo' : '1. Salvar tudo'}</span>
              </button>

              <button
                type="button"
                data-testid="planner-send-to-calendar-btn"
                onClick={handleSendToCalendar}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#9a6f18] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#7a540e] sm:min-h-[38px] sm:px-4 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                {justSent ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="truncate">
                  {justSent ? 'Enviado' : '2. Enviar ao Calendário'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 1: PLANEJAMENTO ANUAL – TEMAS, ENCONTROS E COMEMORAÇÕES */}
      {plannerSection === 'anual' && (
        <GuideAnnualPlanSection
          annualPlanning={annualPlanning}
          planningYear={planningYear}
          activeCalendarYear={calendarYear}
          studyWeekday={studyWeekday}
          birthdays={birthdays}
          calendarCategories={calendarCategories}
          focusMonthRequest={focusMonthRequest}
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
          publishedMonthThemesCount={publishedMonthThemesCount}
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
      <DuplicateGuardModal
        isOpen={Boolean(pendingActionDuplicate)}
        title={
          pendingActionDuplicate?.action === 'send'
            ? 'Itens repetidos antes de enviar ao Calendário'
            : 'Itens repetidos no planejamento'
        }
        description={`Encontramos tema(s) do mês ou devocional(is) repetidos em ${planningYear}. Antes de aceitar no calendário, escolha se deseja alterar no planejamento ou manter repetido.`}
        items={duplicateModalItems}
        changeLabel="Alterar no planejamento"
        keepLabel={
          pendingActionDuplicate?.action === 'send'
            ? 'Manter e enviar ao Calendário'
            : 'Manter e salvar'
        }
        onChooseChange={() => {
          const conflictMonth = pendingActionDuplicate?.report.firstConflictMonth ?? 1;
          setPendingActionDuplicate(null);
          setPlannerSection('anual');
          setFocusMonthRequest({ month: conflictMonth, token: Date.now() });
        }}
        onChooseKeep={() => {
          const action = pendingActionDuplicate?.action;
          setPendingActionDuplicate(null);
          if (action === 'send') {
            executeSendToCalendar();
          } else if (action === 'save') {
            executeSave();
          }
        }}
      />
    </div>
  );
}

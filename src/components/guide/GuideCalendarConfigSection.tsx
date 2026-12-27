import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cake,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Link2,
  Palette,
  RotateCcw,
  Save,
  Share2,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_INSTITUTIONAL_DESCRIPTION } from '../../data/annualThemeLibrary';
import {
  AnnualPlanningState,
  AppSettings,
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarAdminFilterConfig,
  CalendarCategoryConfig,
  CalendarDisplayMode,
  CalendarPublishHistoryEntry,
  LeadershipConfig,
  LoyaltyConfig,
  StudyCadence,
} from '../../types/calendar';
import { getAvailablePlanningYears } from '../../utils/annualPlanningMath';
import {
  normalizeCalendarAdminFilter,
} from '../../utils/calendarCategories';
import {
  buildPresetBirthdaySchedule,
} from '../../utils/calendarMath';
import {
  WEEKDAY_FULL_LABELS,
  countAnnualStudiesForSchedule,
} from '../../utils/studyScheduleMath';
import { GuideCentralizedAdminSections } from './GuideCentralizedAdminSections';

interface GuideCalendarConfigSectionProps {
  calendarYear: number;
  settings: AppSettings;
  annualPlanning: AnnualPlanningState;
  calendarCategories?: CalendarCategoryConfig[];
  birthdays: BirthdayMember[];
  studyCadence?: StudyCadence;
  studyWeekday?: number;
  totalCalendarEventsCount?: number;
  publishHistory: CalendarPublishHistoryEntry[];
  loyaltyConfig: LoyaltyConfig;
  leadership: LeadershipConfig;
  currentGuideName: string;
  visibleCalendarMonthCount: number;
  visibleCalendarEventCount: number;
  onUpdateSettings: (next: AppSettings) => void;
  onChangeStudySchedule?: (cadence: StudyCadence, weekday: number) => void;
  onUpdateLoyaltyConfig: (next: LoyaltyConfig) => void;
  onUpdateLeadership: (next: LeadershipConfig) => void;
  onUpdateCalendarAdminFilter: (next: CalendarAdminFilterConfig) => void;
  onChangeCalendarYear: (year: number) => void;
  onClearAllCalendarEvents?: () => void;
  onOpenLegendConfig?: () => void;
  onOpenNewEvent?: () => void;
  onOpenBirthdays: () => void;
  onOpenMembersTab: () => void;
  onShareCalendarImage?: () => void;
  onCopyShareLink?: () => void;
  onOpenAgendaView?: () => void;
  onOpenChurchView?: () => void;
  onChangeBirthdaySchedule: (nextSchedule: BirthdayCelebrationRule[]) => void;
  onSyncCalendarWithSchedule: (nextSchedule: BirthdayCelebrationRule[]) => void;
  onNotify?: (message: string) => void;
}

const BIRTHDAY_CADENCE_OPTIONS: { cadence: BirthdayCadence; label: string }[] = [
  { cadence: 1, label: 'Mensal' },
  { cadence: 2, label: 'Bimestral' },
  { cadence: 3, label: 'Trimestral' },
];

const DISPLAY_MODE_OPTIONS: { id: CalendarDisplayMode; label: string }[] = [
  { id: 'annual', label: 'Anual' },
  { id: 'monthly', label: 'Mensal' },
  { id: 'weekly', label: 'Semanal' },
  { id: 'daily', label: 'Diária' },
];

export function GuideCalendarConfigSection({
  calendarYear,
  settings,
  annualPlanning,
  birthdays,
  studyCadence = settings.studyCadence,
  studyWeekday = settings.studyWeekday,
  totalCalendarEventsCount = 0,
  publishHistory,
  loyaltyConfig,
  leadership,
  currentGuideName,
  onUpdateSettings,
  onChangeStudySchedule,
  onUpdateLoyaltyConfig,
  onUpdateLeadership,
  onUpdateCalendarAdminFilter,
  onChangeCalendarYear,
  onClearAllCalendarEvents,
  onOpenLegendConfig,
  onOpenBirthdays,
  onOpenMembersTab,
  onShareCalendarImage,
  onCopyShareLink,
  onChangeBirthdaySchedule,
  onSyncCalendarWithSchedule,
  onNotify,
}: GuideCalendarConfigSectionProps) {
  const [groupName, setGroupName] = useState(settings.groupName);
  const [description, setDescription] = useState(settings.description);
  const [churchNotice, setChurchNotice] = useState(settings.churchNotice);
  const [defaultStudyTime, setDefaultStudyTime] = useState(settings.defaultStudyTime);
  const [defaultLocation, setDefaultLocation] = useState(settings.defaultLocation);
  const [savedQuick, setSavedQuick] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [institutionalOpen, setInstitutionalOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    setGroupName(settings.groupName);
    setDescription(settings.description);
    setChurchNotice(settings.churchNotice);
    setDefaultStudyTime(settings.defaultStudyTime);
    setDefaultLocation(settings.defaultLocation);
  }, [
    settings.groupName,
    settings.description,
    settings.churchNotice,
    settings.defaultStudyTime,
    settings.defaultLocation,
  ]);

  useEffect(() => {
    if (!confirmClearOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmClearOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmClearOpen]);

  const adminFilter = useMemo(
    () => normalizeCalendarAdminFilter(settings.calendarAdminFilter),
    [settings.calendarAdminFilter]
  );

  const selectableYears = useMemo(() => {
    const set = new Set<number>([
      ...getAvailablePlanningYears(annualPlanning),
      calendarYear,
      2027,
      2028,
      2029,
    ]);
    return Array.from(set).sort((a, b) => a - b);
  }, [annualPlanning, calendarYear]);

  const patchDisplayMode = (displayMode: CalendarDisplayMode) => {
    onUpdateCalendarAdminFilter({
      ...adminFilter,
      enabled: displayMode !== 'annual' ? true : false,
      displayMode,
      category: 'all',
      quarter: 'all',
      search: '',
    });
  };

  const handleApplyBirthdayCadence = (cadence: BirthdayCadence) => {
    const nextSchedule = buildPresetBirthdaySchedule(cadence);
    onChangeBirthdaySchedule(nextSchedule);
    onSyncCalendarWithSchedule(nextSchedule);
  };

  const handleSaveTimeLocation = () => {
    onUpdateSettings({
      ...settings,
      defaultStudyTime: defaultStudyTime.trim() || settings.defaultStudyTime,
      defaultLocation: defaultLocation.trim(),
    });
    setSavedQuick(true);
    window.setTimeout(() => setSavedQuick(false), 2000);
    onNotify?.('Horário e local padrão atualizados.');
  };

  const handleSaveInstitutional = (e: FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      ...settings,
      groupName: groupName.trim() || 'GP Aliança com Deus',
      description: description.trim() || DEFAULT_INSTITUTIONAL_DESCRIPTION,
      churchNotice: churchNotice.trim() || settings.churchNotice,
    });
    onNotify?.('Textos institucionais atualizados.');
  };

  const handleConfirmClearCalendar = () => {
    onClearAllCalendarEvents?.();
    setConfirmClearOpen(false);
  };

  return (
    <div className="space-y-4" data-testid="guide-calendar-config-section">
      {/* Row 1: Two Compact Toggle-First Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Card 1: Ano, Ritmo, Dia da Semana e Padrão das Reuniões */}
        <section
          aria-label="Dia da semana, ano e ritmo padrão das reuniões"
          data-testid="guide-config-study-rhythm"
          className="rounded-xl border border-[#dfd2b5] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ano, Ritmo e Dia das Reuniões</span>
            </h3>

            <label className="inline-flex items-center gap-1.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              <span>Ano:</span>
              <select
                id="guide-active-calendar-year"
                data-testid="guide-active-calendar-year-select"
                value={calendarYear}
                onChange={(e) => onChangeCalendarYear(Number(e.target.value))}
                className="min-h-[32px] rounded-lg border border-[#d6c39a] bg-[#faf7f0] px-2.5 text-xs font-bold tabular-nums text-[#7a540e] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
              >
                {selectableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Ritmo + Dia da Semana (1-click toggles) */}
          {onChangeStudySchedule && (
            <div className="mt-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'biweekly' as StudyCadence,
                      label: 'Quinzenal',
                      count: countAnnualStudiesForSchedule(calendarYear, 'biweekly', studyWeekday),
                    },
                    {
                      id: 'weekly' as StudyCadence,
                      label: 'Semanal',
                      count: countAnnualStudiesForSchedule(calendarYear, 'weekly', studyWeekday),
                    },
                  ] as const
                ).map((opt) => {
                  const active = studyCadence === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeStudySchedule(opt.id, studyWeekday)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition-colors ${
                        active
                          ? 'border-[#9a6f18] bg-[#faf6ee] font-semibold text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#141007] dark:text-[#f5dc8e]'
                          : 'border-[#e6dcc6] bg-white text-[#5a5143] hover:border-[#b38a35] dark:border-[#2b220f] dark:bg-black dark:text-[#c8bfa8]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="text-[11px] tabular-nums opacity-75">{opt.count}/ano</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_FULL_LABELS.map((label, dayIdx) => {
                  const active = studyWeekday === dayIdx;
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeStudySchedule(studyCadence, dayIdx)}
                      className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                          : 'border-[#e6dcc6] bg-white text-[#5a5143] hover:border-[#b38a35] dark:border-[#2b220f] dark:bg-black dark:text-[#c8bfa8]'
                      }`}
                    >
                      {label.replace('-feira', '')}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Horário e Local padrão inline */}
          <div className="mt-3.5 grid grid-cols-12 gap-2 border-t border-[#efe6d2] pt-3 dark:border-[#241c0c]">
            <input
              type="text"
              aria-label="Horário padrão das reuniões"
              value={defaultStudyTime}
              onChange={(e) => setDefaultStudyTime(e.target.value)}
              placeholder="20:00"
              className="col-span-3 min-h-[34px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
            />
            <input
              type="text"
              aria-label="Local padrão das reuniões"
              value={defaultLocation}
              onChange={(e) => setDefaultLocation(e.target.value)}
              placeholder="Local padrão das reuniões"
              className="col-span-6 min-h-[34px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
            />
            <button
              type="button"
              onClick={handleSaveTimeLocation}
              className="col-span-3 inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[#d6c39a] bg-[#faf6ee] px-2 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
            >
              {savedQuick ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Save className="h-3.5 w-3.5" />}
              <span>{savedQuick ? 'Salvo' : 'Salvar'}</span>
            </button>
          </div>
        </section>

        {/* Card 2: Exibição, Aniversariantes e Atalhos */}
        <section
          aria-label="Exibição e atalhos do calendário"
          className="rounded-xl border border-[#dfd2b5] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]"
        >
          <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#7a540e] dark:text-[#f5dc8e]">
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Exibição e Funções Rápidas</span>
          </h3>

          {/* Modo de visualização (segmented 1-click) */}
          <div className="mt-3.5 space-y-3">
            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-[#6b5f4d] dark:text-[#b5ac96]">
                Visualização do Calendário
              </p>
              <div
                role="radiogroup"
                aria-label="Modo de visualização do Calendário"
                className="grid grid-cols-4 gap-1.5"
              >
                {DISPLAY_MODE_OPTIONS.map((modeOpt) => {
                  const isSelected = adminFilter.displayMode === modeOpt.id;
                  return (
                    <button
                      key={modeOpt.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      data-testid={`guide-display-mode-${modeOpt.id}`}
                      onClick={() => patchDisplayMode(modeOpt.id)}
                      className={`min-h-[34px] rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                          : 'border-[#e6dcc6] bg-white text-[#5a5143] hover:border-[#b38a35] dark:border-[#2b220f] dark:bg-black dark:text-[#c8bfa8]'
                      }`}
                    >
                      {modeOpt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ritmo dos aniversariantes (1-click) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">
                <span className="font-semibold">Comemoração de Aniversariantes</span>
                <span className="tabular-nums">{birthdays.length} cadastrado(s)</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {BIRTHDAY_CADENCE_OPTIONS.map((opt) => {
                  const active = settings.birthdayCadence === opt.cadence;
                  return (
                    <button
                      key={opt.cadence}
                      type="button"
                      aria-pressed={active}
                      data-testid={`guide-birthday-cadence-${opt.cadence}`}
                      onClick={() => handleApplyBirthdayCadence(opt.cadence)}
                      className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#9a6f18] bg-[#faf6ee] text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#141007] dark:text-[#f5dc8e]'
                          : 'border-[#e6dcc6] bg-white text-[#5a5143] hover:border-[#b38a35] dark:border-[#2b220f] dark:bg-black dark:text-[#c8bfa8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Quick Shortcuts */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[#efe6d2] pt-3 dark:border-[#241c0c]">
              {onOpenLegendConfig && (
                <button
                  type="button"
                  data-testid="guide-open-legend-config-btn"
                  onClick={onOpenLegendConfig}
                  className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-[#faf6ee] px-2.5 py-1 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
                >
                  <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Legenda e cores</span>
                </button>
              )}
              {onShareCalendarImage && (
                <button
                  type="button"
                  data-testid="guide-share-calendar-image-btn"
                  onClick={onShareCalendarImage}
                  className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e6dcc6] bg-white px-2.5 py-1 text-xs font-medium text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#2b220f] dark:bg-black dark:text-[#c8bfa8]"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp</span>
                </button>
              )}
              {onCopyShareLink && (
                <button
                  type="button"
                  data-testid="guide-copy-share-link-btn"
                  onClick={onCopyShareLink}
                  className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e6dcc6] bg-white px-2.5 py-1 text-xs font-medium text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#2b220f] dark:bg-black dark:text-[#c8bfa8]"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Link</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenBirthdays}
                className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e6dcc6] bg-white px-2.5 py-1 text-xs font-medium text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#2b220f] dark:bg-black dark:text-[#c8bfa8]"
              >
                <Cake className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Aniversariantes</span>
              </button>
              <button
                type="button"
                onClick={onOpenMembersTab}
                className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e6dcc6] bg-white px-2.5 py-1 text-xs font-medium text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#2b220f] dark:bg-black dark:text-[#c8bfa8]"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Membros</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Zerar calendário */}
      {onClearAllCalendarEvents && (
        <section
          aria-label="Zerar calendário"
          data-testid="guide-clear-calendar-card"
          className="rounded-xl border border-red-300/60 bg-red-50/35 px-4 py-3.5 dark:border-red-900/50 dark:bg-red-950/15"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-300/70 bg-red-100/70 text-red-700 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-300">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-red-800 dark:text-red-200">
                    Zerar calendário
                  </h3>
                  <span
                    data-testid="guide-calendar-events-count"
                    className="rounded-md border border-red-300/60 bg-white/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-red-700 dark:border-red-800/50 dark:bg-black/60 dark:text-red-300"
                  >
                    {totalCalendarEventsCount === 0
                      ? 'Vazio'
                      : `${totalCalendarEventsCount} ${
                          totalCalendarEventsCount === 1 ? 'evento' : 'eventos'
                        }`}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
                  Remove os eventos publicados de {calendarYear}. O planejamento salvo permanece.
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="guide-clear-calendar-events-btn"
              disabled={totalCalendarEventsCount === 0}
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-red-500/60 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:border-red-600 hover:bg-red-600 hover:text-white focus:outline-none focus:ring-2 focus:ring-red-500/40 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto dark:border-red-700/70 dark:bg-black dark:text-red-300 dark:hover:border-red-600 dark:hover:bg-red-600 dark:hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Zerar calendário</span>
            </button>
          </div>
        </section>
      )}

      {/* Modal de confirmação para zerar calendário */}
      {confirmClearOpen && onClearAllCalendarEvents && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setConfirmClearOpen(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="clear-calendar-modal-title"
            data-testid="guide-clear-calendar-confirm-box"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-red-400/50 bg-white p-5 shadow-2xl dark:border-red-800/60 dark:bg-[#0c0a06]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-300/70 bg-red-50 text-red-600 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-300">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-red-600 uppercase dark:text-red-400">
                    Confirmação
                  </p>
                  <h4
                    id="clear-calendar-modal-title"
                    className="text-base font-bold text-[#1e1b14] dark:text-[#f5efe0]"
                  >
                    Zerar calendário de {calendarYear}?
                  </h4>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar confirmação"
                onClick={() => setConfirmClearOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6b5f4d] hover:bg-[#f4efe3] dark:text-[#c8bfa8] dark:hover:bg-[#1a150b]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
              Os{' '}
              <strong className="tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {totalCalendarEventsCount}{' '}
                {totalCalendarEventsCount === 1 ? 'evento publicado' : 'eventos publicados'}
              </strong>{' '}
              serão removidos. Seu planejamento anual continuará salvo.
            </p>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#d6c39a] bg-white px-4 text-xs font-semibold text-[#5a5143] hover:bg-[#faf7f0] dark:border-[#3e3115] dark:bg-black dark:text-[#c8bfa8] dark:hover:bg-[#161209]"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="guide-clear-calendar-confirm-btn"
                onClick={handleConfirmClearCalendar}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Sim, zerar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Row 3: Compact Collapsible Drawers (closed by default to keep page short & practical) */}
      <div className="space-y-2.5">
        {/* Drawer 1: Textos Institucionais do Cabeçalho */}
        <div className="rounded-xl border border-[#dfd2b5] bg-white dark:border-[#3e3115] dark:bg-[#080808]">
          <button
            type="button"
            aria-expanded={institutionalOpen}
            onClick={() => setInstitutionalOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-[#7a540e] hover:bg-[#faf7f0] dark:text-[#f5dc8e] dark:hover:bg-[#120f08]"
          >
            <span>Cabeçalho institucional do Calendário (nome, descrição e rodapé)</span>
            {institutionalOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {institutionalOpen && (
            <form
              onSubmit={handleSaveInstitutional}
              className="space-y-3 border-t border-[#efe6d2] p-4 dark:border-[#241c0c]"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="guide-cfg-group-name"
                    className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                  >
                    Identificação do grupo
                  </label>
                  <input
                    id="guide-cfg-group-name"
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    className="min-h-[36px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="guide-cfg-church-notice"
                    className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                  >
                    Aviso de cultos na igreja (rodapé)
                  </label>
                  <input
                    id="guide-cfg-church-notice"
                    type="text"
                    value={churchNotice}
                    onChange={(e) => setChurchNotice(e.target.value)}
                    className="min-h-[36px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="guide-cfg-description"
                    className="text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                  >
                    Descrição institucional
                  </label>
                  <button
                    type="button"
                    onClick={() => setDescription(DEFAULT_INSTITUTIONAL_DESCRIPTION)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8a6212] hover:underline dark:text-[#d9b24c]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Padrão</span>
                  </button>
                </div>
                <textarea
                  id="guide-cfg-description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#d6c39a] bg-white px-3 py-2 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  data-testid="guide-save-calendar-display-btn"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salvar textos</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Drawer 2: Configurações Avançadas (Frequência, Roleta, Leitura 365 e Liderança) */}
        <div className="rounded-xl border border-[#dfd2b5] bg-white dark:border-[#3e3115] dark:bg-[#080808]">
          <button
            type="button"
            aria-expanded={advancedOpen}
            data-testid="guide-advanced-config-toggle"
            onClick={() => setAdvancedOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-[#7a540e] hover:bg-[#faf7f0] dark:text-[#f5dc8e] dark:hover:bg-[#120f08]"
          >
            <span>Outras configurações (Frequência, Roleta da Verdade, Leitura 365 e Liderança)</span>
            {advancedOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {advancedOpen && (
            <div className="border-t border-[#efe6d2] p-4 dark:border-[#241c0c]">
              <GuideCentralizedAdminSections
                settings={settings}
                publishHistory={publishHistory}
                loyaltyConfig={loyaltyConfig}
                leadership={leadership}
                currentGuideName={currentGuideName}
                onUpdateSettings={onUpdateSettings}
                onUpdateLoyaltyConfig={onUpdateLoyaltyConfig}
                onUpdateLeadership={onUpdateLeadership}
                onNotify={onNotify}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

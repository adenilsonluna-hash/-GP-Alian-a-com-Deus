import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Edit3,
  History,
  List,
  Plus,
  Repeat,
  Save,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { MONTHS_2027 } from '../../data/calendar2027';
import {
  AttendanceMap,
  CalendarCategoryConfig,
  CalendarEvent,
  EventCategory,
  GroupCouple,
  MeetingFrequency,
  MeetingStatus,
  MeetingStudyPlan,
  MonthlyThemePlan,
  StudyCadence,
} from '../../types/calendar';
import { getSelectableEventCategories } from '../../utils/calendarCategories';
import {
  formatShortDate,
  getDaysInMonth,
  getFirstDayOfWeek,
  pad2,
  parseIsoDate,
  toIsoDate,
} from '../../utils/calendarMath';
import {
  MEETING_STATUS_LABELS,
  MONTHLY_THEME_STATUS_LABELS,
  getEffectiveMeetingStatus,
  getWeekdayPtBr,
  makeMonthThemeKey,
  previewPeriodicMeetings,
} from '../../utils/guidePlannerMath';
import {
  buildMemberDirectoryOptions,
  resolveCoupleHostDefaults,
} from '../../utils/memberSync';
import { buildGeneratedCalendarEvents, MEETING_FREQUENCY_LABELS } from '../../utils/pastoralMath';
import {
  WEEKDAY_FULL_LABELS,
  countAnnualStudiesForSchedule,
  getRecessSummaryForSchedule,
  getStudyCadenceBadgeLabel,
  getWeekdayFullLabel,
} from '../../utils/studyScheduleMath';
import { ConfirmRestoreModal } from '../ConfirmRestoreModal';
import { GuideMeetingConfigModal } from './GuideMeetingConfigModal';
import { GuideStudyEditorModal } from './GuideStudyEditorModal';
import { GuideThemeModal } from './GuideThemeModal';

type PlannerViewMode = 'mensal' | 'semanal' | 'lista' | 'proximos' | 'historico';

interface PendingConfirmAction {
  title: string;
  description: string;
  warningText?: string;
  eyebrow?: string;
  variant?: 'edit' | 'warning';
  confirmLabel: string;
  onConfirm: () => void;
}

interface GuideCalendarPlannerTabProps {
  calendarYear: number;
  todayIso: string;
  studyCadence: StudyCadence;
  studyWeekday: number;
  defaultStudyTime: string;
  defaultLocation: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  calendarCategories?: CalendarCategoryConfig[];
  attendance: AttendanceMap;
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  initialMonth?: number | null;
  initialOpenTheme?: boolean;
  initialMeetingId?: string | null;
  initialStudyId?: string | null;
  onClearPlannerIntent?: () => void;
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
  onOpenAttendance: (eventId: string) => void;
}

const STATUS_BADGE_CLASSES: Record<MeetingStatus, string> = {
  planejada:
    'border-[#d6c39a] bg-[#faf7f0] text-[#7a540e] dark:border-[#4a3a14] dark:bg-[#1a150a] dark:text-[#f5dc8e]',
  realizada:
    'border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  adiada:
    'border-amber-500/50 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  cancelada:
    'border-red-500/40 bg-red-50 text-red-700 line-through dark:bg-red-950/40 dark:text-red-300',
};

const WEEKDAY_HEADERS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function GuideCalendarPlannerTab({
  calendarYear,
  todayIso,
  studyCadence,
  studyWeekday,
  defaultStudyTime,
  defaultLocation,
  couples,
  events,
  calendarCategories,
  attendance,
  monthlyThemes,
  studies,
  initialMonth,
  initialOpenTheme,
  initialMeetingId,
  initialStudyId,
  onClearPlannerIntent,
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
  onOpenAttendance,
}: GuideCalendarPlannerTabProps) {
  const defaultMonth = useMemo(() => {
    const p = parseIsoDate(todayIso);
    return p?.year === calendarYear ? p.month : 1;
  }, [todayIso, calendarYear]);

  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth || defaultMonth);
  const [viewMode, setViewMode] = useState<PlannerViewMode>('mensal');
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [showAllThemesEditor, setShowAllThemesEditor] = useState(false);
  const [showOtherStudies, setShowOtherStudies] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingConfirmAction | null>(null);
  const [scheduleSavedBanner, setScheduleSavedBanner] = useState<string | null>(null);
  const [themesSavedBanner, setThemesSavedBanner] = useState(false);

  // Study cadence & weekday panel toggle
  const [rhythmOpen, setRhythmOpen] = useState(true);

  // Batch 12-month themes draft state (transferred from Configurações)
  const [monthThemesDraft, setMonthThemesDraft] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    for (const m of MONTHS_2027) {
      initial[m.month] = monthlyThemes[makeMonthThemeKey(calendarYear, m.month)]?.title || m.theme;
    }
    return initial;
  });

  useEffect(() => {
    const synced: Record<number, string> = {};
    for (const m of MONTHS_2027) {
      synced[m.month] = monthlyThemes[makeMonthThemeKey(calendarYear, m.month)]?.title || m.theme;
    }
    setMonthThemesDraft(synced);
  }, [calendarYear, monthlyThemes]);

  // Study editor modal
  const [studyModalOpen, setStudyModalOpen] = useState(false);
  const [editingStudy, setEditingStudy] = useState<MeetingStudyPlan | null>(null);

  // Meeting config modal
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<CalendarEvent | null>(null);
  const [prefillNewMeetingDate, setPrefillNewMeetingDate] = useState<string>('');

  // Periodicity collapsible panel (moved to the top of Planejamento)
  const [periodicityOpen, setPeriodicityOpen] = useState(false);
  const [freq, setFreq] = useState<MeetingFrequency>(studyCadence);
  const [customDays, setCustomDays] = useState(15);
  const [startDate, setStartDate] = useState(`${calendarYear}-${pad2(selectedMonth)}-05`);
  const [count, setCount] = useState(4);
  const [genTime, setGenTime] = useState(defaultStudyTime || '20:00');
  const [genCategory, setGenCategory] = useState<EventCategory>('study');
  const [genTitle, setGenTitle] = useState('');
  const [genHost, setGenHost] = useState('');
  const [genLocation, setGenLocation] = useState(defaultLocation || '');
  const [genFeedback, setGenFeedback] = useState('');

  useEffect(() => {
    setFreq(studyCadence);
  }, [studyCadence]);

  const biweeklyAnnualCount = useMemo(
    () => countAnnualStudiesForSchedule(calendarYear, 'biweekly', studyWeekday),
    [calendarYear, studyWeekday]
  );
  const weeklyAnnualCount = useMemo(
    () => countAnnualStudiesForSchedule(calendarYear, 'weekly', studyWeekday),
    [calendarYear, studyWeekday]
  );
  const activeAnnualStudiesCount =
    studyCadence === 'weekly' ? weeklyAnnualCount : biweeklyAnnualCount;
  const recessDates = useMemo(
    () => getRecessSummaryForSchedule(calendarYear, studyWeekday),
    [calendarYear, studyWeekday]
  );

  const handleRequestStudyScheduleChange = (nextCadence: StudyCadence, nextWeekday: number) => {
    if (nextCadence === studyCadence && nextWeekday === studyWeekday) return;
    const nextTotal = countAnnualStudiesForSchedule(calendarYear, nextCadence, nextWeekday);
    const cadenceLabel = nextCadence === 'weekly' ? 'Semanal (toda semana)' : 'Quinzenal (15 em 15 dias)';
    const weekdayLabel = getWeekdayFullLabel(nextWeekday);

    setPendingAction({
      eyebrow: 'Confirmação de Edição',
      variant: 'edit',
      title: 'Confirmar alteração do ritmo dos estudos?',
      description: `O calendário de ${calendarYear} será sincronizado para ${cadenceLabel} em ${weekdayLabel} (${nextTotal} estudos no ano), preservando presenças e encontros personalizados.`,
      confirmLabel: 'Confirmar novo ritmo',
      onConfirm: () => {
        onChangeStudySchedule(nextCadence, nextWeekday);
        setScheduleSavedBanner(
          `Calendário sincronizado: ${nextTotal} estudos ${
            nextCadence === 'weekly' ? 'semanais' : 'quinzenais'
          } (${weekdayLabel}) em ${calendarYear}.`
        );
        window.setTimeout(() => setScheduleSavedBanner(null), 4000);
      },
    });
  };

  const handleRequestSaveAllThemes = (e: FormEvent) => {
    e.preventDefault();
    setPendingAction({
      eyebrow: 'Confirmação de Edição',
      variant: 'edit',
      title: `Confirmar edição dos temas mensais de ${calendarYear}?`,
      description:
        'Os títulos editados dos 12 meses serão atualizados no Painel do Guia, nos cartões do calendário e nos documentos em PDF, preservando versículos e descrições já cadastrados.',
      confirmLabel: 'Confirmar e salvar temas',
      onConfirm: () => {
        onSaveAllMonthThemes(monthThemesDraft);
        setThemesSavedBanner(true);
        window.setTimeout(() => setThemesSavedBanner(false), 3200);
      },
    });
  };

  // Handle incoming navigation intents (e.g., from Overview or EventModal)
  useEffect(() => {
    if (initialMonth && initialMonth >= 1 && initialMonth <= 12) {
      setSelectedMonth(initialMonth);
    }
    if (initialOpenTheme) {
      setThemeModalOpen(true);
    }
    if (initialMeetingId) {
      const target = events.find((e) => e.id === initialMeetingId);
      if (target) {
        const p = parseIsoDate(target.date);
        if (p) setSelectedMonth(p.month);
        setEditingMeeting(target);
        setPrefillNewMeetingDate('');
        setMeetingModalOpen(true);
      }
    }
    if (initialStudyId) {
      const targetStudy = studies.find((s) => s.id === initialStudyId);
      if (targetStudy) {
        setSelectedMonth(targetStudy.month);
        setEditingStudy(targetStudy);
        setStudyModalOpen(true);
      }
    }
    if (initialMonth || initialOpenTheme || initialMeetingId || initialStudyId) {
      onClearPlannerIntent?.();
    }
  }, [initialMonth, initialOpenTheme, initialMeetingId, initialStudyId, events, studies, onClearPlannerIntent]);

  useEffect(() => {
    setStartDate(`${calendarYear}-${pad2(selectedMonth)}-05`);
  }, [calendarYear, selectedMonth]);

  const monthMeta = MONTHS_2027.find((m) => m.month === selectedMonth) ?? MONTHS_2027[0];
  const themeKey = makeMonthThemeKey(calendarYear, selectedMonth);
  const currentTheme = monthlyThemes[themeKey] ?? null;
  const memberCatalog = useMemo(() => buildMemberDirectoryOptions(couples), [couples]);

  // Meetings in selected month
  const monthMeetings = useMemo(
    () =>
      events
        .filter((e) => {
          const p = parseIsoDate(e.date);
          return p?.year === calendarYear && p.month === selectedMonth;
        })
        .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '')),
    [events, calendarYear, selectedMonth]
  );

  // Meeting counts per month for selector bar
  const countsByMonth = useMemo(() => {
    const map: Record<number, number> = {};
    for (const e of events) {
      const p = parseIsoDate(e.date);
      if (p?.year === calendarYear && e.status !== 'cancelada') {
        map[p.month] = (map[p.month] ?? 0) + 1;
      }
    }
    return map;
  }, [events, calendarYear]);

  // Studies in selected month
  const monthStudies = useMemo(
    () =>
      studies
        .filter((s) => s.year === calendarYear && s.month === selectedMonth)
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pt-BR')),
    [studies, calendarYear, selectedMonth]
  );

  const otherMonthStudies = useMemo(
    () =>
      studies
        .filter((s) => !(s.year === calendarYear && s.month === selectedMonth))
        .sort((a, b) => a.year - b.year || a.month - b.month || a.order - b.order),
    [studies, calendarYear, selectedMonth]
  );

  // Calendar grid cells for Mensal view
  const calendarCells = useMemo(() => {
    const daysCount = getDaysInMonth(calendarYear, selectedMonth);
    const firstDow = getFirstDayOfWeek(calendarYear, selectedMonth);
    const cells: { day: number | null; iso?: string; meetings: CalendarEvent[] }[] = [];
    for (let i = 0; i < firstDow; i++) {
      cells.push({ day: null, meetings: [] });
    }
    for (let d = 1; d <= daysCount; d++) {
      const iso = toIsoDate(calendarYear, selectedMonth, d);
      cells.push({
        day: d,
        iso,
        meetings: monthMeetings.filter((m) => m.date === iso),
      });
    }
    return cells;
  }, [calendarYear, selectedMonth, monthMeetings]);

  // Weekly groups for Semanal view
  const weeklyGroups = useMemo(() => {
    const groups: { weekIndex: number; label: string; meetings: CalendarEvent[] }[] = [];
    for (const evt of monthMeetings) {
      const p = parseIsoDate(evt.date);
      const weekNum = p ? Math.ceil(p.day / 7) : 1;
      let grp = groups.find((g) => g.weekIndex === weekNum);
      if (!grp) {
        grp = { weekIndex: weekNum, label: `${weekNum}ª semana de ${monthMeta.name}`, meetings: [] };
        groups.push(grp);
      }
      grp.meetings.push(evt);
    }
    return groups;
  }, [monthMeetings, monthMeta.name]);

  // Upcoming meetings across year
  const upcomingMeetings = useMemo(
    () =>
      events
        .filter((e) => e.status !== 'cancelada' && e.date >= todayIso)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 15),
    [events, todayIso]
  );

  // History of meetings (past, completed, or canceled)
  const historyMeetings = useMemo(
    () =>
      events
        .filter(
          (e) =>
            e.date < todayIso ||
            e.status === 'realizada' ||
            e.status === 'cancelada' ||
            Boolean(attendance[e.id]?.completed)
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [events, todayIso, attendance]
  );

  // Periodicity preview
  const periodicPreview = useMemo(
    () =>
      previewPeriodicMeetings({
        startDate,
        frequency: freq,
        customIntervalDays: customDays,
        count,
        targetYear: calendarYear,
        title: genTitle || currentTheme?.title || 'Estudo do Grupo de Casais',
        time: genTime,
        existingEvents: events,
      }),
    [startDate, freq, customDays, count, calendarYear, genTitle, currentTheme?.title, genTime, events]
  );

  const handleOpenNewMeeting = (isoDate?: string) => {
    setEditingMeeting(null);
    setPrefillNewMeetingDate(isoDate || toIsoDate(calendarYear, selectedMonth, 15));
    setMeetingModalOpen(true);
  };

  const handleOpenEditMeeting = (evt: CalendarEvent) => {
    setEditingMeeting(evt);
    setPrefillNewMeetingDate('');
    setMeetingModalOpen(true);
  };

  const handleGeneratePeriodic = (e: FormEvent) => {
    e.preventDefault();
    const validDates = periodicPreview.filter((p) => !p.isDuplicate).map((p) => p.date);
    if (validDates.length === 0) {
      setGenFeedback('Nenhuma data nova disponível (todas já estão cadastradas no calendário).');
      return;
    }
    const hostDefaults = resolveCoupleHostDefaults(couples, genHost);
    const selectedCat = getSelectableEventCategories(calendarCategories).find(
      (c) => c.id === genCategory
    );
    const created = buildGeneratedCalendarEvents({
      dates: validDates,
      category: genCategory,
      label: selectedCat?.name ?? 'Reunião de Casais',
      title: genTitle.trim() || currentTheme?.title || 'Encontro do Grupo de Casais',
      time: genTime || '20:00',
      location:
        genLocation.trim() ||
        hostDefaults?.suggestedLocation ||
        defaultLocation ||
        'A definir pelo grupo',
      host: genHost.trim(),
      notes: '',
      recurrenceTag: MEETING_FREQUENCY_LABELS[freq],
      existingEvents: events,
    }).map((evt) => ({
      ...evt,
      hostCoupleId: hostDefaults?.coupleId,
      address: hostDefaults?.suggestedAddress || evt.address,
    }));

    if (created.length > 0) {
      setPendingAction({
        eyebrow: 'Confirmação de Agendamento',
        variant: 'edit',
        title: `Incluir ${created.length} reunião(ões) no calendário?`,
        description: `Serão criadas ${created.length} novas datas com periodicidade ${MEETING_FREQUENCY_LABELS[freq]} diretamente no calendário principal de ${calendarYear}.`,
        confirmLabel: 'Confirmar inclusão',
        onConfirm: () => {
          onAddGeneratedEvents(created);
          setGenFeedback(`${created.length} reunião(ões) incluída(s) no calendário principal.`);
          setGenTitle('');
        },
      });
    }
  };

  const renderMeetingRow = (evt: CalendarEvent) => {
    const effectiveStatus = getEffectiveMeetingStatus(evt, attendance);
    const linkedStudy = studies.find(
      (s) => (evt.studyId && s.id === evt.studyId) || s.eventId === evt.id
    );
    const evtMonth = parseIsoDate(evt.date)?.month ?? selectedMonth;
    const evtTheme = monthlyThemes[makeMonthThemeKey(calendarYear, evtMonth)];

    return (
      <div
        key={evt.id}
        data-testid={`planner-meeting-row-${evt.id}`}
        className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center ${
          effectiveStatus === 'cancelada'
            ? 'border-red-300/60 bg-red-50/40 opacity-80 dark:border-red-900/50 dark:bg-red-950/10'
            : 'border-[#efe6d2] bg-[#faf7f0]/50 dark:border-[#2b220d] dark:bg-black/70'
        }`}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#7a540e] tabular-nums dark:text-[#ffc069]">
              {formatShortDate(evt.date)} · {getWeekdayPtBr(evt.date)}
            </span>
            <span className="text-[#6b5f4d] tabular-nums dark:text-[#c8bfa8]">
              {evt.time || '20:00'}
              {evt.endTime ? `–${evt.endTime}` : ''}
            </span>
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE_CLASSES[effectiveStatus]}`}
            >
              {MEETING_STATUS_LABELS[effectiveStatus]}
            </span>
            {evt.rescheduledFrom && (
              <span className="text-[11px] text-amber-700 dark:text-amber-300">
                (era {formatShortDate(evt.rescheduledFrom)})
              </span>
            )}
          </div>

          <h4
            className={`text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0] ${
              effectiveStatus === 'cancelada' ? 'line-through opacity-75' : ''
            }`}
          >
            {evt.title}
          </h4>

          <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
            Anfitrião: <strong>{evt.host || 'A definir'}</strong> · Local:{' '}
            {evt.location || 'A definir'}
            {evt.minister ? ` · Ministração: ${evt.minister}` : ''}
          </p>

          {(linkedStudy || evtTheme) && (
            <p className="text-[11px] text-[#7a540e] dark:text-[#d9b24c]">
              {evtTheme ? `Tema: ${evtTheme.title}` : ''}
              {linkedStudy ? ` · Estudo #${linkedStudy.order}: ${linkedStudy.title}` : ''}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid={`configure-meeting-btn-${evt.id}`}
            onClick={() => handleOpenEditMeeting(evt)}
            className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 py-1 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Configurar</span>
          </button>
          {effectiveStatus !== 'cancelada' && (
            <button
              type="button"
              onClick={() => onOpenAttendance(evt.id)}
              className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-2.5 py-1 text-xs font-medium text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Presença</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5" data-testid="guide-calendar-planner-tab">
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
            Planejamento do Calendário ({calendarYear})
          </h2>
          <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
            Gerencie periodicidade, ritmo dos estudos, temas mensais e reuniões em um único lugar.
          </p>
        </div>

        <button
          type="button"
          data-testid="planner-add-meeting-btn"
          onClick={() => handleOpenNewMeeting()}
          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
        >
          <Plus className="h-4 w-4" />
          <span>Nova reunião</span>
        </button>
      </div>

      {/* TOP SECTION A: GERADOR DE PERIODICIDADE DAS REUNIÕES (Movido para o topo) */}
      <section
        aria-label="Gerador de Periodicidade das Reuniões"
        data-testid="planner-periodicity-generator"
        className="rounded-xl border border-[#d6c39a] bg-white dark:border-[#4a3a14] dark:bg-[#080808]"
      >
        <button
          type="button"
          data-testid="planner-periodicity-toggle"
          onClick={() => setPeriodicityOpen((v) => !v)}
          aria-expanded={periodicityOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Repeat className="h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
            <div>
              <p className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                Gerador de Periodicidade das Reuniões
              </p>
              <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Gere datas semanais, quinzenais, mensais ou personalizadas com verificação de conflitos.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#7a540e] dark:text-[#f5dc8e]">
            <span>{periodicityOpen ? 'Recolher' : 'Configurar'}</span>
            {periodicityOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>

        {periodicityOpen && (
          <form
            onSubmit={handleGeneratePeriodic}
            className="space-y-4 border-t border-[#efe6d2] p-5 dark:border-[#241c0c]"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                  Periodicidade
                </label>
                <select
                  value={freq}
                  onChange={(e) => setFreq(e.target.value as MeetingFrequency)}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  <option value="weekly">Semanal</option>
                  <option value="biweekly">Quinzenal (15 dias)</option>
                  <option value="monthly">Mensal</option>
                  <option value="custom">Personalizada</option>
                </select>
              </div>
              {freq === 'custom' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                    Intervalo (dias)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={customDays}
                    onChange={(e) => setCustomDays(Math.max(1, Number(e.target.value) || 15))}
                    className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                  Data inicial
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                  Quantidade
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(24, Number(e.target.value) || 1)))}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                  Horário padrão
                </label>
                <input
                  type="time"
                  value={genTime}
                  onChange={(e) => setGenTime(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                value={genTitle}
                onChange={(e) => setGenTitle(e.target.value)}
                placeholder={`Título base (padrão: ${currentTheme?.title || 'Estudo'})`}
                className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] sm:col-span-2 dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <input
                type="text"
                list="planner-couples-datalist"
                value={genHost}
                onChange={(e) => setGenHost(e.target.value)}
                placeholder="Anfitrião inicial (opcional)"
                className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <datalist id="planner-couples-datalist">
                {memberCatalog.couples.map((opt) => (
                  <option key={opt.key} value={opt.label}>
                    {opt.code ? `#${opt.code}` : opt.label}
                  </option>
                ))}
              </datalist>
              <select
                value={genCategory}
                onChange={(e) => setGenCategory(e.target.value as EventCategory)}
                className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                {getSelectableEventCategories(calendarCategories).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Live Preview */}
            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0] p-3 dark:border-[#241c0c] dark:bg-black">
              <p className="mb-2 text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                Pré-visualização ({periodicPreview.length} datas)
              </p>
              <div className="flex flex-wrap gap-2">
                {periodicPreview.map((item) => (
                  <div
                    key={item.date}
                    className={`rounded-md border px-2.5 py-1 text-[11px] tabular-nums ${
                      item.isDuplicate
                        ? 'border-red-400/60 bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300'
                        : item.hasConflict
                          ? 'border-amber-400/60 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                          : 'border-[#d6c39a] bg-white text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#f5efe0]'
                    }`}
                  >
                    <strong>{formatShortDate(item.date)}</strong> · {item.weekday}
                    {item.isDuplicate && ' (Duplicada — ignorada)'}
                    {!item.isDuplicate && item.hasConflict && (
                      <span className="ml-1 inline-flex items-center gap-0.5">
                        <AlertTriangle className="inline h-3 w-3" /> Conflito
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {genFeedback && (
              <p className="text-xs font-medium text-[#166534] dark:text-[#72e0a1]">
                {genFeedback}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="min-h-[38px] rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                Aplicar datas no calendário existente
              </button>
            </div>
          </form>
        )}
      </section>

      {/* TOP SECTION B: RITMO E DIA DOS ESTUDOS (Transferido de Configurações) */}
      <section
        aria-label="Ritmo e Dia dos Estudos"
        data-testid="planner-study-schedule"
        className="rounded-xl border border-[#e3d7be] bg-white dark:border-[#3e3115] dark:bg-[#080808]"
      >
        <button
          type="button"
          onClick={() => setRhythmOpen((v) => !v)}
          aria-expanded={rhythmOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
            <div>
              <p className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                Ritmo e Dia dos Estudos
              </p>
              <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Ativo: <strong>{getStudyCadenceBadgeLabel(studyCadence, studyWeekday)}</strong> ·{' '}
                {activeAnnualStudiesCount} estudos em {calendarYear}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#7a540e] dark:text-[#f5dc8e]">
            <span>{rhythmOpen ? 'Recolher' : 'Editar'}</span>
            {rhythmOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {rhythmOpen && (
          <div className="border-t border-[#efe6d2] px-5 py-4 dark:border-[#241c0c]">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:col-span-8">
                <button
                  type="button"
                  data-testid="study-cadence-biweekly"
                  aria-pressed={studyCadence === 'biweekly'}
                  onClick={() => handleRequestStudyScheduleChange('biweekly', studyWeekday)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    studyCadence === 'biweekly'
                      ? 'border-[#9a6f18] bg-[#9a6f18]/10 dark:border-[#d9b24c] dark:bg-[#d9b24c]/12'
                      : 'border-[#e3d7be] bg-[#faf7f0] hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-black/75 dark:hover:border-[#8f6f22]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#7a540e] sm:text-sm dark:text-[#f5dc8e]">
                      Quinzenal (15 em 15 dias)
                    </span>
                    <span className="text-xs font-semibold text-[#9a6f18] tabular-nums dark:text-[#ffc069]">
                      {biweeklyAnnualCount}/ano
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#6b5f4d] dark:text-[#c8bfa8]">
                    2 estudos por mês com intervalo quinzenal e sábados livres para comunhão.
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="study-cadence-weekly"
                  aria-pressed={studyCadence === 'weekly'}
                  onClick={() => handleRequestStudyScheduleChange('weekly', studyWeekday)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    studyCadence === 'weekly'
                      ? 'border-[#9a6f18] bg-[#9a6f18]/10 dark:border-[#d9b24c] dark:bg-[#d9b24c]/12'
                      : 'border-[#e3d7be] bg-[#faf7f0] hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-black/75 dark:hover:border-[#8f6f22]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#7a540e] sm:text-sm dark:text-[#f5dc8e]">
                      Semanal (toda semana)
                    </span>
                    <span className="text-xs font-semibold text-[#166534] tabular-nums dark:text-[#72e0a1]">
                      {weeklyAnnualCount}/ano
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#6b5f4d] dark:text-[#c8bfa8]">
                    Estudo bíblico todas as semanas preservando presenças e encontros editados.
                  </p>
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-3 md:col-span-4 dark:border-[#3a2d10] dark:bg-black/75">
                <div>
                  <label
                    htmlFor="planner-study-weekday"
                    className="block text-xs font-medium text-[#7a540e] dark:text-[#d9b24c]"
                  >
                    Dia fixo dos estudos
                  </label>
                  <select
                    id="planner-study-weekday"
                    value={studyWeekday}
                    onChange={(e) =>
                      handleRequestStudyScheduleChange(studyCadence, Number(e.target.value))
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 py-1.5 text-xs font-semibold text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#8f6f22] dark:bg-black dark:text-[#f5dc8e] dark:focus:border-[#d9b24c]"
                  >
                    {WEEKDAY_FULL_LABELS.map((dayLabel, idx) => (
                      <option key={dayLabel} value={idx}>
                        {dayLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="mt-2 text-[11px] leading-snug text-[#6b5f4d] dark:text-[#a69d88]">
                  {recessDates.length > 0
                    ? `Recessos pulados: ${recessDates.join(', ')}.`
                    : `Sem feriados de recesso em ${getWeekdayFullLabel(studyWeekday)}.`}
                </p>
              </div>
            </div>

            {scheduleSavedBanner && (
              <p
                role="status"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#166534] dark:text-[#72e0a1]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{scheduleSavedBanner}</span>
              </p>
            )}
          </div>
        )}
      </section>

      {/* Month Selector & View Switcher */}
      <section className="rounded-xl border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#080808]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => setSelectedMonth((m) => (m > 1 ? m - 1 : 12))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d6c39a] text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="grid flex-1 grid-cols-4 gap-1 sm:grid-cols-6 lg:grid-cols-12">
            {MONTHS_2027.map((m) => {
              const active = selectedMonth === m.month;
              const cnt = countsByMonth[m.month] ?? 0;
              return (
                <button
                  key={m.month}
                  type="button"
                  data-testid={`planner-month-btn-${m.month}`}
                  aria-pressed={active}
                  onClick={() => setSelectedMonth(m.month)}
                  className={`flex min-h-[38px] flex-col items-center justify-center rounded-lg border px-1.5 py-1 text-xs font-medium transition-colors tabular-nums ${
                    active
                      ? 'border-[#9a6f18] bg-[#9a6f18] font-semibold text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                      : 'border-[#efe6d2] bg-[#faf7f0] text-[#4a4235] hover:border-[#9a6f18] dark:border-[#2b220d] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
                  }`}
                >
                  <span>{m.shortName}</span>
                  <span className="text-[10px] opacity-80">{cnt}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => setSelectedMonth((m) => (m < 12 ? m + 1 : 1))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d6c39a] text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* View Mode Switcher */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#efe6d2] pt-3 dark:border-[#241c0c]">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Modo de visualização do calendário">
            {(
              [
                ['mensal', 'Mensal', CalendarDays],
                ['semanal', 'Semanal', CalendarPlus],
                ['lista', 'Lista', List],
                ['proximos', 'Próximos', Sparkles],
                ['historico', 'Histórico', History],
              ] as [PlannerViewMode, string, typeof CalendarDays][]
            ).map(([id, lbl, Icon]) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`planner-view-${id}`}
                  aria-pressed={active}
                  onClick={() => setViewMode(id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                      : 'border-[#e3d7be] bg-white text-[#4a4235] hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-black dark:text-[#c8bfa8]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{lbl}</span>
                </button>
              );
            })}
          </div>
          <span className="text-xs text-[#6b5f4d] tabular-nums dark:text-[#a69d88]">
            {monthMeta.name}: {monthMeetings.filter((m) => m.status !== 'cancelada').length}{' '}
            reuniões · {monthStudies.length} estudos
          </span>
        </div>
      </section>

      {/* TEMA DO MÊS + TEMAS MENSAIS DO CALENDÁRIO (Transferido de Configurações) */}
      <section
        aria-label="Tema do Mês e Temas Mensais do Calendário"
        data-testid="planner-theme-spotlight"
        className="rounded-xl border border-[#d6c39a] bg-white p-5 dark:border-[#4a3a14] dark:bg-[#080808]"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-1 gap-4">
            {currentTheme?.imageUrl && (
              <img
                src={currentTheme.imageUrl}
                alt={currentTheme.title}
                className="hidden h-24 w-32 shrink-0 rounded-xl border border-[#d6c39a] object-cover sm:block dark:border-[#4a3a14]"
              />
            )}
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold uppercase tracking-wider text-[#9a6f18] dark:text-[#d9b24c]">
                  Tema do Mês · {monthMeta.name} {calendarYear}
                </span>
                <span className="text-[#6b5f4d] dark:text-[#a69d88]">
                  · {MONTHLY_THEME_STATUS_LABELS[currentTheme?.status ?? 'planejamento']}
                </span>
              </div>
              <h3
                data-testid="planner-theme-title"
                className="font-serif-display text-2xl font-bold text-[#1e1b14] dark:text-[#f5dc8e]"
              >
                {currentTheme?.title || monthMeta.theme}
              </h3>
              {currentTheme?.description && (
                <p className="text-xs leading-relaxed text-[#4a4235] dark:text-[#c8bfa8]">
                  {currentTheme.description}
                </p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                {currentTheme?.mainVerse && (
                  <span>
                    <strong className="text-[#7a540e] dark:text-[#ffc069]">Versículo:</strong>{' '}
                    {currentTheme.mainVerse}
                  </span>
                )}
                {currentTheme?.objective && (
                  <span>
                    <strong className="text-[#7a540e] dark:text-[#f5dc8e]">Objetivo:</strong>{' '}
                    {currentTheme.objective}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              data-testid="planner-edit-theme-btn"
              onClick={() => setThemeModalOpen(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Editar tema</span>
            </button>
            <button
              type="button"
              data-testid="planner-all-themes-toggle"
              aria-expanded={showAllThemesEditor}
              onClick={() => setShowAllThemesEditor((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] px-3 py-1.5 text-xs font-medium text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Temas dos 12 meses</span>
            </button>
          </div>
        </div>

        {/* All 12 Monthly Themes Inline Editor (transferred from Configurações, edit-only with confirmation) */}
        {showAllThemesEditor && (
          <form
            onSubmit={handleRequestSaveAllThemes}
            data-testid="planner-all-themes-form"
            className="mt-4 space-y-4 border-t border-[#efe6d2] pt-4 dark:border-[#241c0c]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Temas Mensais do Calendário ({calendarYear})
                </h4>
                <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                  Edite o tema espiritual exibido em cada cartão de mês e nos PDFs. Clique no nome
                  do mês para abri-lo acima.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {MONTHS_2027.map((m) => (
                <div key={m.month} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedMonth(m.month)}
                    className={`w-20 shrink-0 rounded-md px-1.5 py-1 text-left text-xs font-medium transition-colors ${
                      selectedMonth === m.month
                        ? 'bg-[#9a6f18]/15 font-semibold text-[#7a540e] dark:bg-[#d9b24c]/15 dark:text-[#f5dc8e]'
                        : 'text-[#6b5f4d] hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                    }`}
                  >
                    {m.name}
                  </button>
                  <label htmlFor={`planner-month-theme-${m.month}`} className="sr-only">
                    Tema de {m.name}
                  </label>
                  <input
                    id={`planner-month-theme-${m.month}`}
                    type="text"
                    value={monthThemesDraft[m.month] ?? m.theme}
                    onChange={(e) =>
                      setMonthThemesDraft((prev) => ({ ...prev, [m.month]: e.target.value }))
                    }
                    className="min-h-[36px] flex-1 rounded-lg border border-[#d6c39a] bg-white px-3 py-1 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                {themesSavedBanner ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#166534] dark:text-[#72e0a1]">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Temas mensais atualizados e sincronizados no calendário.</span>
                  </span>
                ) : (
                  <span>Será solicitada confirmação antes de salvar as alterações.</span>
                )}
              </div>
              <button
                type="submit"
                data-testid="planner-save-all-themes-btn"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Salvar temas mensais</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* SECTION 4.1: VISUALIZAÇÃO DO CALENDÁRIO E REUNIÕES */}
      <section className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]">
        {viewMode === 'mensal' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                Calendário de {monthMeta.name} {calendarYear}
              </h3>
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                Clique em uma reunião para configurar ou em qualquer dia vazio para criar um novo
                encontro.
              </p>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-[#6b5f4d] dark:text-[#a69d88]">
              {WEEKDAY_HEADERS.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) =>
                cell.day === null ? (
                  <div key={`empty-${idx}`} className="min-h-[76px] rounded-lg bg-transparent" />
                ) : (
                  <div
                    key={cell.iso}
                    className={`flex min-h-[76px] flex-col rounded-lg border p-1.5 transition-colors ${
                      cell.iso === todayIso
                        ? 'border-[#9a6f18] bg-[#faf7f0] dark:border-[#d9b24c] dark:bg-[#1a150a]'
                        : 'border-[#efe6d2] bg-white dark:border-[#241c0c] dark:bg-black/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold tabular-nums text-[#4a4235] dark:text-[#c8bfa8]">
                        {cell.day}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenNewMeeting(cell.iso)}
                        title={`Adicionar reunião em ${cell.day}/${selectedMonth}`}
                        className="rounded p-0.5 text-[#9a6f18] opacity-60 hover:opacity-100 dark:text-[#d9b24c]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="mt-1 space-y-1">
                      {cell.meetings.map((evt) => {
                        const st = getEffectiveMeetingStatus(evt, attendance);
                        return (
                          <button
                            key={evt.id}
                            type="button"
                            onClick={() => handleOpenEditMeeting(evt)}
                            className={`w-full truncate rounded border px-1.5 py-0.5 text-left text-[10px] font-semibold ${STATUS_BADGE_CLASSES[st]}`}
                            title={`${evt.time} · ${evt.title} (${MEETING_STATUS_LABELS[st]})`}
                          >
                            {evt.time} {evt.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Meeting cards below grid */}
            <div className="space-y-2.5 pt-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[#6b5f4d] dark:text-[#a69d88]">
                Reuniões de {monthMeta.name} ({monthMeetings.length})
              </h4>
              {monthMeetings.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#d6c39a] py-6 text-center text-xs text-[#6b5f4d] dark:border-[#3e3115] dark:text-[#a69d88]">
                  Nenhuma reunião agendada neste mês. Clique em "Nova reunião" para criar.
                </p>
              ) : (
                monthMeetings.map(renderMeetingRow)
              )}
            </div>
          </div>
        )}

        {viewMode === 'semanal' && (
          <div className="space-y-4">
            <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Programação Semanal · {monthMeta.name} {calendarYear}
            </h3>
            {weeklyGroups.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                Nenhuma reunião cadastrada neste mês.
              </p>
            ) : (
              weeklyGroups.map((grp) => (
                <div key={grp.weekIndex} className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#9a6f18] dark:text-[#d9b24c]">
                    {grp.label}
                  </h4>
                  <div className="space-y-2">{grp.meetings.map(renderMeetingRow)}</div>
                </div>
              ))
            )}
          </div>
        )}

        {viewMode === 'lista' && (
          <div className="space-y-3">
            <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Lista de Reuniões · {monthMeta.name} {calendarYear}
            </h3>
            {monthMeetings.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                Nenhuma reunião neste mês.
              </p>
            ) : (
              <div className="space-y-2.5">{monthMeetings.map(renderMeetingRow)}</div>
            )}
          </div>
        )}

        {viewMode === 'proximos' && (
          <div className="space-y-3">
            <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Próximos Encontros Programados ({upcomingMeetings.length})
            </h3>
            {upcomingMeetings.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                Nenhum encontro futuro encontrado.
              </p>
            ) : (
              <div className="space-y-2.5">{upcomingMeetings.map(renderMeetingRow)}</div>
            )}
          </div>
        )}

        {viewMode === 'historico' && (
          <div className="space-y-3">
            <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Histórico de Reuniões Realizadas e Encerradas ({historyMeetings.length})
            </h3>
            {historyMeetings.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                Nenhuma reunião no histórico ainda.
              </p>
            ) : (
              <div className="space-y-2.5">{historyMeetings.map(renderMeetingRow)}</div>
            )}
          </div>
        )}
      </section>

      {/* SECTION 4.3: ESTUDOS DE CADA REUNIÃO DENTRO DO MÊS */}
      <section
        aria-label="Estudos das reuniões do mês"
        data-testid="planner-studies-section"
        className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#efe6d2] pb-3.5 dark:border-[#241c0c]">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>
                Estudos de {monthMeta.name} · Tema: {currentTheme?.title || monthMeta.theme}
              </span>
            </div>
            <h3 className="font-serif-display mt-1 text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Sequência de Estudos do Mês
            </h3>
            <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Organize os estudos bíblicos de cada reunião em sequência, vincule às datas do mês e
              duplique modelos quando desejar.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowOtherStudies((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] px-3 py-1.5 text-xs font-medium text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
            >
              <History className="h-3.5 w-3.5" />
              <span>Consultar outros meses</span>
            </button>
            <button
              type="button"
              data-testid="planner-add-study-btn"
              onClick={() => {
                setEditingStudy(null);
                setStudyModalOpen(true);
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Novo estudo</span>
            </button>
          </div>
        </div>

        {monthStudies.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-[#d6c39a] py-6 text-center text-xs text-[#6b5f4d] dark:border-[#3e3115] dark:text-[#a69d88]">
            Nenhum estudo cadastrado para {monthMeta.name}. Clique em "Novo estudo" para montar a
            sequência ligada ao tema mensal.
          </p>
        ) : (
          <ol className="mt-4 space-y-2.5">
            {monthStudies.map((study, idx) => {
              const linkedEvent = events.find((e) => e.id === study.eventId);
              return (
                <li
                  key={study.id}
                  data-testid={`planner-study-item-${idx + 1}`}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#efe6d2] bg-[#faf7f0]/50 p-3.5 sm:flex-row sm:items-center dark:border-[#2b220d] dark:bg-black/70"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#9a6f18] tabular-nums dark:text-[#f5dc8e]">
                        {study.order}ª reunião
                      </span>
                      {linkedEvent ? (
                        <span className="text-[#4a4235] tabular-nums dark:text-[#ffc069]">
                          · {formatShortDate(linkedEvent.date)} ({getWeekdayPtBr(linkedEvent.date)})
                        </span>
                      ) : study.date ? (
                        <span className="text-[#6b5f4d] tabular-nums dark:text-[#a69d88]">
                          · {formatShortDate(study.date)}
                        </span>
                      ) : (
                        <span className="text-[#7a6f5d] dark:text-[#a69d88]">
                          · Sem reunião vinculada
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#a69d88]">
                        · {study.status === 'publicado' ? 'Publicado' : 'Rascunho'}
                      </span>
                    </div>

                    <h4 className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      {study.title}
                    </h4>

                    <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                      {study.mainBibleText ? `${study.mainBibleText} · ` : ''}
                      Ministração: {study.minister || 'A definir'}
                      {study.discussionQuestions.length > 0
                        ? ` · ${study.discussionQuestions.length} perguntas`
                        : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onReorderStudy(calendarYear, selectedMonth, study.id, 'up')}
                      title="Subir na ordem"
                      className="rounded-lg border border-[#d6c39a] p-1.5 text-[#7a540e] disabled:opacity-30 dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === monthStudies.length - 1}
                      onClick={() => onReorderStudy(calendarYear, selectedMonth, study.id, 'down')}
                      title="Descer na ordem"
                      className="rounded-lg border border-[#d6c39a] p-1.5 text-[#7a540e] disabled:opacity-30 dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStudy(study);
                        setStudyModalOpen(true);
                      }}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateStudy(study.id)}
                      title="Duplicar estudo como modelo"
                      className="rounded-lg border border-[#d6c39a] p-1.5 text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteStudy(study.id)}
                      title="Excluir estudo"
                      className="rounded-lg border border-red-300 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {showOtherStudies && (
          <div className="mt-4 border-t border-[#efe6d2] pt-3.5 dark:border-[#241c0c]">
            <p className="mb-2 text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              Estudos de outros meses ({otherMonthStudies.length})
            </p>
            {otherMonthStudies.length === 0 ? (
              <p className="text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                Nenhum estudo cadastrado em outros meses.
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {otherMonthStudies.slice(0, 10).map((s) => {
                  const mName = MONTHS_2027.find((m) => m.month === s.month)?.shortName ?? s.month;
                  return (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#efe6d2] p-2.5 text-xs dark:border-[#241c0c]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                          [{mName}/{s.year}] {s.title}
                        </p>
                        <p className="truncate text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                          {s.mainBibleText || s.subtheme}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDuplicateStudy(s.id)}
                        className="shrink-0 rounded border border-[#d6c39a] px-2 py-1 text-[11px] font-medium text-[#7a540e] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                      >
                        Usar modelo
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Modals */}
      <GuideThemeModal
        isOpen={themeModalOpen}
        year={calendarYear}
        month={selectedMonth}
        currentPlan={currentTheme}
        allPlans={monthlyThemes}
        onClose={() => setThemeModalOpen(false)}
        onSave={onSaveMonthlyTheme}
      />

      <GuideStudyEditorModal
        isOpen={studyModalOpen}
        year={calendarYear}
        month={selectedMonth}
        monthThemeTitle={currentTheme?.title || monthMeta.theme}
        monthMeetings={monthMeetings}
        couples={couples}
        studyToEdit={editingStudy}
        defaultOrder={monthStudies.length + 1}
        onClose={() => setStudyModalOpen(false)}
        onSave={onSaveStudy}
      />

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

      <ConfirmRestoreModal
        open={pendingAction !== null}
        eyebrow={pendingAction?.eyebrow}
        variant={pendingAction?.variant}
        title={pendingAction?.title ?? ''}
        description={pendingAction?.description ?? ''}
        warningText={pendingAction?.warningText}
        confirmLabel={pendingAction?.confirmLabel}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          action?.onConfirm();
        }}
      />
    </div>
  );
}

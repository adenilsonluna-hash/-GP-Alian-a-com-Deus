import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FastForward,
  HeartHandshake,
  LayoutGrid,
  Lock,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AttendanceMap,
  CalendarEvent,
  EventCategory,
  GroupCouple,
  IndividualSpousePresence,
  LoyaltyConfig,
  MeetingGuest,
  PresenceStatus,
} from '../types/calendar';
import { formatShortDate, parseIsoDate } from '../utils/calendarMath';
import {
  CoupleLoyaltySummary,
  computeMeetingPointsForCouple,
  formatCoupleBirthdaysShort,
  getCoupleFirstNames,
  getCouplePresenceStatus,
  getPunctualityRule,
} from '../utils/loyaltyMath';
import {
  buildMonthlyMeetingGroups,
  countCompletedEvents,
  findNextPendingEventId,
  formatMeetingSelectOption,
  stepMeetingEventId,
} from '../utils/meetingPickerMath';
import { getCoupleSpouseFirstNames } from '../utils/nameFormat';
import {
  PresenceStatusFilter,
  filterCouplesForAttendance,
} from '../utils/presenceMatrixMath';
import {
  MonthlyPresenceMatrix,
  PresenceFrequencyReport,
} from './PresenceMatrixAndReport';
import { PresenceScoringPanel } from './PresenceScoringPanel';

type PresenceSubView = 'meeting' | 'matrix' | 'report';

interface AttendanceQuickViewProps {
  calendarYear: number;
  groupName: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  loyaltyConfig: LoyaltyConfig;
  loyaltyLeaderboard: CoupleLoyaltySummary[];
  isAdmin: boolean;
  onRequestAdminLogin: () => void;
  onSetCouplePresence: (
    eventId: string,
    coupleId: string,
    status: PresenceStatus,
    partialNote?: string
  ) => void;
  onToggleCoupleBonus: (eventId: string, coupleId: string, bonusItemId: string) => void;
  onAddMeetingGuest: (eventId: string, guest: Omit<MeetingGuest, 'id'>) => void;
  onRemoveMeetingGuest: (eventId: string, guestId: string) => void;
  onUpdateEventAttendance: (
    eventId: string,
    patch: { visitorsCount?: number; completed?: boolean; presentCoupleIds?: string[] }
  ) => void;
  onUpdateLoyaltyConfig: (next: LoyaltyConfig) => void;
  onAddLoyaltyRule: (input: { label: string; points: number; description?: string }) => void;
  onOpenEventWhatsApp: (event: CalendarEvent) => void;
  onSetIndividualSpousePresence?: (
    eventId: string,
    coupleId: string,
    patch: IndividualSpousePresence
  ) => void;
  onOpenCoupleCare?: (coupleId: string) => void;
  onOpenCharts?: () => void;
  controlledEventId?: string | null;
  onControlledEventIdChange?: (eventId: string) => void;
}

export function AttendanceQuickView({
  calendarYear,
  groupName,
  couples,
  events,
  attendance,
  loyaltyConfig,
  loyaltyLeaderboard,
  isAdmin,
  onRequestAdminLogin,
  onSetCouplePresence,
  onToggleCoupleBonus,
  onAddMeetingGuest,
  onRemoveMeetingGuest,
  onUpdateEventAttendance,
  onUpdateLoyaltyConfig,
  onAddLoyaltyRule,
  onOpenEventWhatsApp,
  onSetIndividualSpousePresence,
  onOpenCoupleCare,
  onOpenCharts,
  controlledEventId,
  onControlledEventIdChange,
}: AttendanceQuickViewProps) {
  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  const [internalEventId, setInternalEventId] = useState<string>(
    () => sortedEvents[0]?.id ?? ''
  );
  const selectedEventId = controlledEventId ?? internalEventId;
  const setSelectedEventId = (id: string) => {
    setInternalEventId(id);
    onControlledEventIdChange?.(id);
  };

  const [subView, setSubView] = useState<PresenceSubView>('meeting');
  const [coupleQuery, setCoupleQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PresenceStatusFilter>('all');
  const [expandedExtraCoupleId, setExpandedExtraCoupleId] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [guestsDrawerOpen, setGuestsDrawerOpen] = useState(false);
  const [reportPeriod, setReportPeriod] = useState<'all' | 'month' | 1 | 2 | 3 | 4>('all');

  // Per-row quick guest state
  const [rowGuestName, setRowGuestName] = useState('');
  const [rowGuestGroup, setRowGuestGroup] = useState(groupName);
  const [rowGuestError, setRowGuestError] = useState('');

  // Inline quick guest bar state (only shown when user clicks "Convidados")
  const [guestName, setGuestName] = useState('');
  const [guestCoupleId, setGuestCoupleId] = useState('');
  const [guestGroup, setGuestGroup] = useState(groupName);
  const [guestError, setGuestError] = useState('');

  const effectiveSelectedEventId = useMemo(() => {
    if (sortedEvents.some((e) => e.id === selectedEventId)) return selectedEventId;
    return sortedEvents[0]?.id ?? '';
  }, [sortedEvents, selectedEventId]);

  const selectedEventIndex = useMemo(
    () => sortedEvents.findIndex((e) => e.id === effectiveSelectedEventId),
    [sortedEvents, effectiveSelectedEventId]
  );

  const selectedEvent = selectedEventIndex >= 0 ? sortedEvents[selectedEventIndex] : null;
  const selectedEventMonth = useMemo(() => {
    if (!selectedEvent) return 1;
    return parseIsoDate(selectedEvent.date)?.month ?? 1;
  }, [selectedEvent]);

  const [viewedMonth, setViewedMonth] = useState<number>(selectedEventMonth);

  useEffect(() => {
    setViewedMonth(selectedEventMonth);
  }, [selectedEventMonth]);

  const activeCouples = useMemo(() => couples.filter((c) => c.active), [couples]);

  const monthlyGroups = useMemo(
    () => buildMonthlyMeetingGroups(sortedEvents, attendance, activeCouples),
    [sortedEvents, attendance, activeCouples]
  );

  const activeMonthGroup = useMemo(
    () => monthlyGroups.find((g) => g.meta.month === viewedMonth) ?? monthlyGroups[0],
    [monthlyGroups, viewedMonth]
  );

  const monthEvents = useMemo(
    () => activeMonthGroup.items.map((item) => item.event),
    [activeMonthGroup]
  );

  const completedTotal = useMemo(
    () => countCompletedEvents(sortedEvents, attendance),
    [sortedEvents, attendance]
  );

  const nextPendingEventId = useMemo(
    () => findNextPendingEventId(sortedEvents, attendance, effectiveSelectedEventId),
    [sortedEvents, attendance, effectiveSelectedEventId]
  );

  const prevEventId = useMemo(
    () => (selectedEvent ? stepMeetingEventId(sortedEvents, selectedEvent.id, -1) : null),
    [sortedEvents, selectedEvent]
  );

  const nextEventId = useMemo(
    () => (selectedEvent ? stepMeetingEventId(sortedEvents, selectedEvent.id, 1) : null),
    [sortedEvents, selectedEvent]
  );

  const punctualityRule = useMemo(
    () => getPunctualityRule(loyaltyConfig),
    [loyaltyConfig]
  );

  const activeBonusItems = useMemo(
    () => loyaltyConfig.bonusItems.filter((item) => item.active),
    [loyaltyConfig.bonusItems]
  );

  const currentRecord = useMemo(() => {
    if (!selectedEvent) return null;
    return (
      attendance[selectedEvent.id] ?? {
        eventId: selectedEvent.id,
        presentCoupleIds: [],
        coupleStatuses: {},
        partialNotes: {},
        bonusAwards: {},
        guests: [],
        visitorsCount: 0,
        completed: false,
      }
    );
  }, [attendance, selectedEvent]);

  const filteredCouples = useMemo(
    () =>
      filterCouplesForAttendance(activeCouples, currentRecord, statusFilter, coupleQuery),
    [activeCouples, currentRecord, statusFilter, coupleQuery]
  );

  const coupleNameById = useMemo(
    () => new Map(couples.map((c) => [c.id, getCoupleFirstNames(c)])),
    [couples]
  );

  const bonusLabelById = useMemo(
    () => new Map(loyaltyConfig.bonusItems.map((b) => [b.id, b])),
    [loyaltyConfig.bonusItems]
  );

  const handleRowGuestSubmit = (e: FormEvent, coupleId: string) => {
    e.preventDefault();
    if (!selectedEvent) return;
    const trimmed = rowGuestName.trim();
    if (trimmed.length < 2) {
      setRowGuestError('Informe o nome do convidado.');
      return;
    }
    onAddMeetingGuest(selectedEvent.id, {
      name: trimmed,
      broughtByCoupleId: coupleId,
      broughtByGroup: rowGuestGroup.trim() || groupName,
    });
    setRowGuestName('');
    setRowGuestError('');
  };

  const handleGuestSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    const trimmedName = guestName.trim();
    if (trimmedName.length < 2) {
      setGuestError('Informe o nome do convidado.');
      return;
    }
    onAddMeetingGuest(selectedEvent.id, {
      name: trimmedName,
      broughtByCoupleId: guestCoupleId || undefined,
      broughtByGroup: guestGroup.trim() || groupName,
    });
    setGuestName('');
    setGuestError('');
  };

  if (!isAdmin) {
    return (
      <section className="gp-card rounded-2xl border px-6 py-12 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#d9b24c]/50 bg-black text-[#d9b24c]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="font-serif-display mt-3 text-2xl font-bold text-[#f5dc8e]">
          Presença restrita aos administradores
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#c8bfa8]">
          Entre com a senha administrativa para registrar presenças, gerenciar convidados e
          acompanhar a frequência dos casais.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onRequestAdminLogin}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c]"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Entrar como administrador</span>
          </button>
          {onOpenCharts && (
            <button
              type="button"
              onClick={onOpenCharts}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#4a3a14] bg-black px-4 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
            >
              <BarChart3 className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
              <span>Ver Ranking</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  if (!selectedEvent || !currentRecord) {
    return null;
  }

  let presentOnlyCount = 0;
  let partialCount = 0;
  let absentCount = 0;
  for (const couple of activeCouples) {
    const st = getCouplePresenceStatus(currentRecord, couple.id);
    if (st === 'present') presentOnlyCount++;
    else if (st === 'partial') partialCount++;
    else absentCount++;
  }
  const attendedTotal = presentOnlyCount + partialCount;
  const attendancePct =
    activeCouples.length > 0 ? Math.round((attendedTotal / activeCouples.length) * 100) : 0;
  const guestsList = currentRecord.guests ?? [];

  const handleSelectMonth = (monthNum: number) => {
    const clamped = monthNum < 1 ? 12 : monthNum > 12 ? 1 : monthNum;
    setViewedMonth(clamped);
    setExpandedExtraCoupleId(null);
    const group = monthlyGroups.find((g) => g.meta.month === clamped);
    if (!group || group.items.length === 0) return;
    if (group.items.some((item) => item.event.id === selectedEvent.id)) return;
    const firstPending = group.items.find((item) => !item.stats.completed);
    setSelectedEventId((firstPending ?? group.items[0]).event.id);
  };

  const handleSelectMeeting = (eventId: string) => {
    setSelectedEventId(eventId);
    setExpandedExtraCoupleId(null);
    const target = sortedEvents.find((e) => e.id === eventId);
    if (target) {
      const m = parseIsoDate(target.date)?.month;
      if (m) setViewedMonth(m);
    }
  };

  const renderCategoryMarker = (category: EventCategory) => {
    if (category === 'study') {
      return (
        <span
          aria-hidden="true"
          className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#ff9a1f]"
        />
      );
    }
    if (category === 'fellowship') {
      return (
        <span
          aria-hidden="true"
          className="inline-block h-2 w-2 shrink-0 rounded-full border-2 border-[#ff9a1f]"
        />
      );
    }
    return (
      <span
        aria-hidden="true"
        className="inline-block h-2 w-2 shrink-0 rounded-full border border-[#ff9a1f] bg-white"
      />
    );
  };

  const SUBVIEW_TABS: { id: PresenceSubView; label: string; icon: typeof ClipboardCheck }[] = [
    { id: 'meeting', label: 'Lista do Encontro', icon: ClipboardCheck },
    { id: 'matrix', label: 'Grade Mensal', icon: LayoutGrid },
    { id: 'report', label: 'Frequência & Cuidado', icon: HeartHandshake },
  ];

  const STATUS_FILTERS: { id: PresenceStatusFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Todos', count: activeCouples.length },
    { id: 'present', label: 'Presentes', count: presentOnlyCount },
    { id: 'partial', label: 'Just./Parc.', count: partialCount },
    { id: 'absent', label: 'Faltas', count: absentCount },
  ];

  const hasCustomLocation =
    selectedEvent.location &&
    selectedEvent.location !== 'A definir pelo grupo' &&
    !selectedEvent.location.endsWith('a combinar');

  return (
    <div className="space-y-4" data-testid="attendance-quick-workspace">
      {/* 1. Unified Command Bar: Mode Tabs + Clear Month & Meeting Date Selector */}
      <section
        aria-label="Seleção de mês, data do encontro e modos de presença"
        className="gp-card rounded-2xl border p-4 sm:p-5"
      >
        {/* Row 1: Sub-View Tabs + Quick Controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Modos do módulo de Presença"
            className="grid grid-cols-3 gap-1 rounded-xl border border-[#2f2510] bg-black p-1 sm:inline-flex sm:w-auto"
          >
            {SUBVIEW_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = subView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubView(tab.id)}
                  className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3.5 ${
                    active
                      ? 'bg-[#d9b24c] font-semibold text-black'
                      : 'text-[#c8bfa8] hover:bg-[#0d0d0d] hover:text-[#f5efe0]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden text-xs text-[#a69d88] tabular-nums md:inline">
              <strong className="text-[#72e0a1]">{completedTotal}</strong>/{sortedEvents.length}{' '}
              realizados em {calendarYear}
            </span>

            {nextPendingEventId && nextPendingEventId !== selectedEvent.id && (
              <button
                type="button"
                onClick={() => {
                  handleSelectMeeting(nextPendingEventId);
                  setSubView('meeting');
                }}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#d9b24c]/45 bg-black px-3 py-1.5 text-xs font-medium text-[#f5dc8e] transition-colors hover:bg-[#d9b24c] hover:text-black"
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Próximo pendente</span>
              </button>
            )}

            <button
              type="button"
              aria-expanded={configOpen}
              onClick={() => setConfigOpen((prev) => !prev)}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                configOpen
                  ? 'border-[#d9b24c] bg-[#d9b24c] font-semibold text-black'
                  : 'border-[#4a3a14] bg-black text-[#f5efe0] hover:border-[#d9b24c] hover:text-[#f5dc8e]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pontuação</span>
            </button>
          </div>
        </div>

        {/* Row 2: Dedicated Month + Meeting Date Picker */}
        <div
          data-testid="presence-date-selector"
          className="mt-3.5 grid grid-cols-1 gap-3 border-t border-[#241c0b] pt-3.5 md:grid-cols-12"
        >
          {/* Month Selector (4 cols) */}
          <div className={subView === 'meeting' ? 'md:col-span-4' : 'md:col-span-6'}>
            <label
              htmlFor="presence-month-select"
              className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-[#c8bfa8]"
            >
              <span>Mês ({calendarYear})</span>
              <span className="text-[#a69d88]">{activeMonthGroup.meta.theme}</span>
            </label>
            <div className="flex items-center rounded-xl border border-[#3a2d10] bg-black p-0.5 focus-within:border-[#d9b24c]">
              <button
                type="button"
                onClick={() => handleSelectMonth(viewedMonth - 1)}
                aria-label="Mês anterior"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#c8bfa8] transition-colors hover:bg-[#0d0d0d] hover:text-[#f5dc8e]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <select
                id="presence-month-select"
                value={viewedMonth}
                onChange={(e) => handleSelectMonth(Number(e.target.value))}
                className="h-9 min-w-0 flex-1 bg-black px-2 text-xs font-semibold text-[#f5dc8e] tabular-nums focus:outline-none"
              >
                {monthlyGroups.map((group) => (
                  <option
                    key={group.meta.month}
                    value={group.meta.month}
                    className="bg-black text-[#f5efe0]"
                  >
                    {group.meta.name} ({group.completedCount}/{group.totalCount})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleSelectMonth(viewedMonth + 1)}
                aria-label="Próximo mês"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#c8bfa8] transition-colors hover:bg-[#0d0d0d] hover:text-[#f5dc8e]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Meeting Date Selector (8 cols when in Lista do Encontro) */}
          {subView === 'meeting' && (
            <div className="md:col-span-8">
              <label
                htmlFor="presence-event-select"
                className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-[#c8bfa8]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                  <span>Data do encontro</span>
                </span>
                <span className="text-[#a69d88] tabular-nums">
                  {activeMonthGroup.items.length}{' '}
                  {activeMonthGroup.items.length === 1 ? 'encontro' : 'encontros'} em{' '}
                  {activeMonthGroup.meta.name}
                </span>
              </label>
              <div className="flex items-center rounded-xl border border-[#3a2d10] bg-black p-0.5 focus-within:border-[#d9b24c]">
                <button
                  type="button"
                  disabled={!prevEventId}
                  onClick={() => prevEventId && handleSelectMeeting(prevEventId)}
                  aria-label="Encontro anterior"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#c8bfa8] transition-colors hover:bg-[#0d0d0d] hover:text-[#f5dc8e] disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <select
                  id="presence-event-select"
                  data-testid="presence-event-select"
                  value={selectedEvent.id}
                  onChange={(e) => handleSelectMeeting(e.target.value)}
                  className="h-9 min-w-0 flex-1 truncate bg-black px-2 text-xs font-semibold text-[#f5efe0] tabular-nums focus:outline-none"
                >
                  {activeMonthGroup.items.map(({ event, stats }) => (
                    <option
                      key={event.id}
                      value={event.id}
                      className="bg-black text-[#f5efe0]"
                    >
                      {formatMeetingSelectOption(
                        event,
                        stats,
                        activeCouples.length,
                        formatShortDate(event.date)
                      )}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!nextEventId}
                  onClick={() => nextEventId && handleSelectMeeting(nextEventId)}
                  aria-label="Próximo encontro"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#c8bfa8] transition-colors hover:bg-[#0d0d0d] hover:text-[#f5dc8e] disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Quick 1-Tap Date Bar for Selected Month (Lista do Encontro) */}
        {subView === 'meeting' && activeMonthGroup.items.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {activeMonthGroup.items.map(({ event, stats }) => {
              const isSelected = event.id === selectedEvent.id;
              return (
                <button
                  key={event.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectMeeting(event.id)}
                  className={`inline-flex min-h-[34px] items-center gap-2 rounded-lg border px-2.5 py-1 text-xs transition-colors tabular-nums ${
                    isSelected
                      ? 'border-[#d9b24c] bg-[#0e0e0e] font-semibold text-[#f5dc8e]'
                      : 'border-[#261e0c] bg-black text-[#c8bfa8] hover:border-[#6c531b] hover:text-[#f5efe0]'
                  }`}
                >
                  {renderCategoryMarker(event.category)}
                  <span className="font-semibold text-[#ffc069]">{formatShortDate(event.date)}</span>
                  <span className="max-w-[160px] truncate">{event.label}</span>
                  <span
                    className={`inline-flex items-center gap-0.5 text-[11px] ${
                      stats.completed ? 'text-[#72e0a1]' : 'text-[#a69d88]'
                    }`}
                  >
                    {stats.completed && <Check className="h-3 w-3" aria-hidden="true" />}
                    <span>
                      {stats.attendedCount}/{activeCouples.length}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Collapsible Scoring Panel */}
        {configOpen && (
          <PresenceScoringPanel
            loyaltyConfig={loyaltyConfig}
            onUpdateLoyaltyConfig={onUpdateLoyaltyConfig}
            onAddLoyaltyRule={onAddLoyaltyRule}
            onClose={() => setConfigOpen(false)}
          />
        )}
      </section>

      {/* ================================================================= */}
      {/* VIEW 1: LISTA DO ENCONTRO (Full-Width Clean Roll Call)            */}
      {/* ================================================================= */}
      {subView === 'meeting' && (
        <section
          aria-label="Lista de presença do encontro"
          data-testid="presence-rollcall-panel"
          className="gp-card rounded-2xl border p-4 sm:p-5"
        >
          {/* Active Meeting Header + Metrics + Quick Actions */}
          <div className="flex flex-col gap-3.5 border-b border-[#261e0c] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#c8bfa8] tabular-nums">
                <span className="font-semibold text-[#ffc069]">
                  {formatShortDate(selectedEvent.date)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#f5efe0]">{selectedEvent.label}</span>
                {selectedEvent.time && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedEvent.time}</span>
                  </>
                )}
                {hasCustomLocation && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-[#d9b24c]" aria-hidden="true" />
                      <span>{selectedEvent.location}</span>
                    </span>
                  </>
                )}
              </div>

              <h2 className="font-serif-display mt-1 text-2xl font-bold leading-tight text-[#f5dc8e]">
                {selectedEvent.title}
              </h2>

              {/* Slim visual attendance bar + clean unboxed summary figures */}
              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                <div className="flex max-w-md flex-1 items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1a1a1a]">
                    <div
                      className="h-full rounded-full bg-[#72e0a1] transition-all"
                      style={{ width: `${attendancePct}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#72e0a1] tabular-nums">
                    {attendancePct}%
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#c8bfa8] tabular-nums">
                  <span>
                    <strong className="text-[#72e0a1]">{presentOnlyCount}</strong> presentes
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-[#ffc069]">{partialCount}</strong> just./parc.
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-[#f5efe0]">{absentCount}</strong> faltas
                  </span>
                  {guestsList.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="text-[#f5dc8e]">{guestsList.length}</strong>{' '}
                        {guestsList.length === 1 ? 'convidado' : 'convidados'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Meeting Actions */}
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={currentRecord.completed}
                onClick={() =>
                  onUpdateEventAttendance(selectedEvent.id, {
                    completed: !currentRecord.completed,
                  })
                }
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  currentRecord.completed
                    ? 'border-[#1e7f46] bg-black text-[#72e0a1]'
                    : 'border-[#3a2d10] bg-black text-[#c8bfa8] hover:border-[#d9b24c] hover:text-[#f5dc8e]'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{currentRecord.completed ? 'Realizado' : 'Marcar realizado'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateEventAttendance(selectedEvent.id, {
                    presentCoupleIds: activeCouples.map((c) => c.id),
                    completed: true,
                  })
                }
                className="inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-xl border border-[#4a3a14] bg-black px-3 py-1.5 text-xs font-medium text-[#f5dc8e] transition-colors hover:border-[#d9b24c] hover:bg-[#0d0d0d]"
              >
                Todos presentes
              </button>

              {attendedTotal > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEventAttendance(selectedEvent.id, {
                      presentCoupleIds: [],
                      completed: false,
                    })
                  }
                  aria-label="Limpar presenças deste encontro"
                  title="Limpar presenças deste encontro"
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[#2f2510] bg-black px-2.5 py-1.5 text-xs font-medium text-[#c8bfa8] transition-colors hover:border-[#ff9a1f]/70 hover:text-[#ffc069]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Limpar</span>
                </button>
              )}

              <button
                type="button"
                aria-expanded={guestsDrawerOpen}
                onClick={() => {
                  setGuestsDrawerOpen((prev) => !prev);
                  setGuestError('');
                }}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                  guestsDrawerOpen || guestsList.length > 0
                    ? 'border-[#1e7f46]/70 bg-black text-[#72e0a1]'
                    : 'border-[#3a2d10] bg-black text-[#c8bfa8] hover:border-[#d9b24c] hover:text-[#f5dc8e]'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {guestsList.length > 0 ? `Convidados (${guestsList.length})` : '+ Convidado'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenEventWhatsApp(selectedEvent)}
                aria-label="Gerar convite WhatsApp deste encontro"
                title="Gerar convite WhatsApp"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#3a2d10] bg-black text-[#d9b24c] transition-colors hover:border-[#d9b24c] hover:bg-[#0d0d0d]"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Optional Compact Inline Guests Drawer (ONLY shown when user clicks "+ Convidado") */}
          {guestsDrawerOpen && (
            <div
              data-testid="inline-guests-bar"
              className="mt-3.5 rounded-xl border border-[#1e7f46]/45 bg-[#070707] p-3.5"
            >
              <div className="flex items-center justify-between gap-2 pb-2.5">
                <p className="text-xs font-semibold text-[#72e0a1]">
                  Convidados deste encontro ({guestsList.length})
                </p>
                <button
                  type="button"
                  onClick={() => setGuestsDrawerOpen(false)}
                  aria-label="Fechar painel de convidados"
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-[#3a2d10] text-[#c8bfa8] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <form
                onSubmit={handleGuestSubmit}
                className="grid grid-cols-1 gap-2 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <label htmlFor="guest-name-input" className="sr-only">
                    Nome do convidado
                  </label>
                  <input
                    id="guest-name-input"
                    type="text"
                    value={guestName}
                    onChange={(e) => {
                      setGuestName(e.target.value);
                      if (guestError) setGuestError('');
                    }}
                    placeholder="Nome do convidado..."
                    className="h-9 w-full rounded-lg border border-[#3a2d10] bg-black px-3 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="guest-couple-select" className="sr-only">
                    Casal que trouxe
                  </label>
                  <select
                    id="guest-couple-select"
                    value={guestCoupleId}
                    onChange={(e) => setGuestCoupleId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                  >
                    <option value="">Sem casal vinculado</option>
                    {activeCouples.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getCoupleFirstNames(c)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="guest-group-input" className="sr-only">
                    Grupo que trouxe
                  </label>
                  <input
                    id="guest-group-input"
                    type="text"
                    value={guestGroup}
                    onChange={(e) => setGuestGroup(e.target.value)}
                    placeholder="Grupo..."
                    className="h-9 w-full rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg bg-[#d9b24c] px-3 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Incluir</span>
                  </button>
                </div>
              </form>

              {guestError && (
                <p role="alert" className="mt-1.5 text-[11px] text-[#ffc069]">
                  {guestError}
                </p>
              )}

              {guestsList.length > 0 && (
                <ul
                  className="mt-3 divide-y divide-[#1f1f1f] border-t border-[#1f1f1f] pt-1.5"
                  data-testid="meeting-guests-list"
                >
                  {guestsList.map((guest) => {
                    const coupleLabel = guest.broughtByCoupleId
                      ? coupleNameById.get(guest.broughtByCoupleId)
                      : undefined;
                    return (
                      <li
                        key={guest.id}
                        className="flex items-center justify-between gap-2 py-1.5 text-xs"
                      >
                        <span className="truncate text-[#f5efe0]">
                          <strong>{guest.name}</strong>{' '}
                          <span className="text-[#a69d88]">
                            · {guest.broughtByGroup}
                            {coupleLabel ? ` · trazido por ${coupleLabel}` : ''}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveMeetingGuest(selectedEvent.id, guest.id)}
                          aria-label={`Remover convidado ${guest.name}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#3a2d10] text-[#c8bfa8] hover:border-[#ffc069] hover:text-[#ffc069]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* Filter Strip: Status Filter Buttons + Live Couple Search */}
          <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Filtrar casais por status"
              className="flex flex-wrap items-center gap-1"
            >
              {STATUS_FILTERS.map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(opt.id)}
                    className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors tabular-nums ${
                      active
                        ? 'border-[#d9b24c]/70 bg-[#111111] text-[#f5dc8e]'
                        : 'border-transparent text-[#a69d88] hover:border-[#2c220d] hover:text-[#f5efe0]'
                    }`}
                  >
                    {opt.label} ({opt.count})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <label htmlFor="attendance-couple-filter" className="sr-only">
                Buscar casal na lista de presença
              </label>
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#a69d88]"
                aria-hidden="true"
              />
              <input
                id="attendance-couple-filter"
                type="search"
                value={coupleQuery}
                onChange={(e) => setCoupleQuery(e.target.value)}
                placeholder="Buscar casal..."
                className="h-9 w-full rounded-lg border border-[#2f2510] bg-black pl-8 pr-2.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
          </div>

          {/* Full-Width High-Density Couple Roll Call */}
          <div
            className="mt-3 divide-y divide-[#1f180b]"
            data-testid="attendance-loyalty-grid"
          >
            {filteredCouples.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#c8bfa8]">
                Nenhum casal encontrado com este filtro.
              </div>
            ) : (
              filteredCouples.map((couple) => {
                const status = getCouplePresenceStatus(currentRecord, couple.id);
                const pts = computeMeetingPointsForCouple(
                  currentRecord,
                  couple.id,
                  loyaltyConfig
                );
                const awardedIds = currentRecord.bonusAwards?.[couple.id] ?? [];
                const isPunctual = awardedIds.includes(punctualityRule.id);
                const partialNote = currentRecord.partialNotes?.[couple.id] ?? '';
                const coupleGuests = guestsList.filter(
                  (g) => g.broughtByCoupleId === couple.id
                );
                const otherAwardedCount = awardedIds.filter(
                  (id) => id !== punctualityRule.id
                ).length;
                const extraCount = coupleGuests.length + otherAwardedCount;
                const isExtraOpen = expandedExtraCoupleId === couple.id;
                const displayName = getCoupleFirstNames(couple);
                const birthdaysShort = formatCoupleBirthdaysShort(couple);
                const spousePair = getCoupleSpouseFirstNames(couple);

                return (
                  <div
                    key={couple.id}
                    data-couple-id={couple.id}
                    className="py-3 transition-colors hover:bg-[#070707]/60"
                  >
                    <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
                      {/* Left: Couple name & clean unboxed metadata */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="text-sm font-semibold text-[#f5efe0]">
                            {displayName}
                          </span>
                          <span className="text-xs font-semibold text-[#d9b24c] tabular-nums">
                            +{pts.totalPts} {pts.totalPts === 1 ? 'pt' : 'pts'}
                          </span>
                          {birthdaysShort && (
                            <span className="text-[11px] text-[#a69d88] tabular-nums">
                              {birthdaysShort}
                            </span>
                          )}
                        </div>

                        {(coupleGuests.length > 0 ||
                          awardedIds.length > 0 ||
                          (status === 'partial' && partialNote)) && (
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#c8bfa8] tabular-nums">
                            {coupleGuests.length > 0 && (
                              <span className="text-[#72e0a1]">
                                Conv.: {coupleGuests.map((g) => g.name).join(', ')}
                              </span>
                            )}
                            {awardedIds.map((id) => {
                              const b = bonusLabelById.get(id);
                              if (!b) return null;
                              return (
                                <span key={id} className="text-[#f5dc8e]">
                                  +{b.points} {b.label}
                                </span>
                              );
                            })}
                            {status === 'partial' && partialNote && (
                              <span className="text-[#ffc069]">Obs.: {partialNote}</span>
                            )}
                          </p>
                        )}
                      </div>

                      {/* Right: 3-Way Segmented Status + Quick Pontual + Extra + Pastoral Care */}
                      <div className="flex flex-wrap items-center gap-1.5 md:shrink-0">
                        <div
                          role="group"
                          aria-label={`Status de presença para ${displayName}`}
                          className="inline-flex rounded-xl border border-[#2f2510] bg-black p-0.5"
                        >
                          <button
                            type="button"
                            aria-pressed={status === 'present'}
                            aria-label={`Presente — ${displayName}`}
                            onClick={() =>
                              onSetCouplePresence(selectedEvent.id, couple.id, 'present')
                            }
                            className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                              status === 'present'
                                ? 'bg-[#1e7f46] font-semibold text-white'
                                : 'text-[#c8bfa8] hover:bg-[#0d0d0d] hover:text-[#72e0a1]'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Presente</span>
                          </button>

                          <button
                            type="button"
                            aria-pressed={status === 'partial'}
                            aria-label={`Parcial — ${displayName}`}
                            onClick={() =>
                              onSetCouplePresence(
                                selectedEvent.id,
                                couple.id,
                                'partial',
                                partialNote
                              )
                            }
                            className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                              status === 'partial'
                                ? 'bg-[#d9b24c] font-semibold text-black'
                                : 'text-[#c8bfa8] hover:bg-[#0d0d0d] hover:text-[#ffc069]'
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Just./Parc.</span>
                          </button>

                          <button
                            type="button"
                            aria-pressed={status === 'absent'}
                            aria-label={`Faltou — ${displayName}`}
                            onClick={() =>
                              onSetCouplePresence(selectedEvent.id, couple.id, 'absent')
                            }
                            className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                              status === 'absent'
                                ? 'bg-[#111111] font-semibold text-[#f5efe0]'
                                : 'text-[#a69d88] hover:bg-[#0d0d0d] hover:text-[#f5efe0]'
                            }`}
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Falta</span>
                          </button>
                        </div>

                        {punctualityRule.active && (
                          <button
                            type="button"
                            aria-pressed={isPunctual}
                            aria-label={`Pontualidade (+${punctualityRule.points}) — ${displayName}`}
                            onClick={() =>
                              onToggleCoupleBonus(
                                selectedEvent.id,
                                couple.id,
                                punctualityRule.id
                              )
                            }
                            className={`inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 text-xs font-medium transition-colors tabular-nums ${
                              isPunctual
                                ? 'border-[#d9b24c] bg-[#111111] font-semibold text-[#f5dc8e]'
                                : 'border-[#2f2510] bg-black text-[#a69d88] hover:border-[#d9b24c]/60 hover:text-[#f5efe0]'
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Pontual</span>
                          </button>
                        )}

                        <button
                          type="button"
                          aria-expanded={isExtraOpen}
                          aria-label={`Extra e convidados para ${displayName}`}
                          onClick={() => {
                            setExpandedExtraCoupleId(isExtraOpen ? null : couple.id);
                            setRowGuestName('');
                            setRowGuestGroup(groupName);
                            setRowGuestError('');
                          }}
                          className={`inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 text-xs font-medium transition-colors ${
                            isExtraOpen || extraCount > 0
                              ? 'border-[#1e7f46]/70 bg-black text-[#72e0a1]'
                              : 'border-[#3a2d10] bg-black text-[#c8bfa8] hover:border-[#d9b24c] hover:text-[#f5dc8e]'
                          }`}
                        >
                          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{extraCount > 0 ? `Extra (${extraCount})` : 'Extra'}</span>
                        </button>

                        {onOpenCoupleCare && (
                          <button
                            type="button"
                            onClick={() => onOpenCoupleCare(couple.id)}
                            aria-label={`Abrir acompanhamento pastoral de ${displayName}`}
                            title="Acompanhamento pastoral"
                            className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl border border-[#2c220d] bg-black text-[#c8bfa8] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                          >
                            <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Expansion: Individual Spouse Presence + Justification */}
                    {status === 'partial' && (
                      <div className="mt-2.5 flex flex-col gap-2 rounded-xl border border-[#d9b24c]/35 bg-[#070707] p-3 sm:flex-row sm:items-center sm:justify-between">
                        {onSetIndividualSpousePresence && spousePair && (
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[#f5efe0]">
                            <span className="text-[#c8bfa8]">Presença individual:</span>
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={Boolean(
                                  currentRecord.individualPresence?.[couple.id]?.spouse1
                                )}
                                onChange={(e) =>
                                  onSetIndividualSpousePresence(selectedEvent.id, couple.id, {
                                    spouse1: e.target.checked,
                                  })
                                }
                                className="h-4 w-4 accent-[#d9b24c]"
                              />
                              <span>{spousePair[0]}</span>
                            </label>
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={Boolean(
                                  currentRecord.individualPresence?.[couple.id]?.spouse2
                                )}
                                onChange={(e) =>
                                  onSetIndividualSpousePresence(selectedEvent.id, couple.id, {
                                    spouse2: e.target.checked,
                                  })
                                }
                                className="h-4 w-4 accent-[#d9b24c]"
                              />
                              <span>{spousePair[1]}</span>
                            </label>
                          </div>
                        )}

                        <div className="flex-1 sm:max-w-sm">
                          <label htmlFor={`partial-note-${couple.id}`} className="sr-only">
                            Justificativa de presença parcial ou falta justificada para{' '}
                            {displayName}
                          </label>
                          <input
                            id={`partial-note-${couple.id}`}
                            type="text"
                            value={partialNote}
                            onChange={(e) =>
                              onSetCouplePresence(
                                selectedEvent.id,
                                couple.id,
                                'partial',
                                e.target.value
                              )
                            }
                            placeholder="Justificativa (ex: 1 cônjuge presente, viagem)..."
                            className="h-8 w-full rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* Inline Expansion: Extra Guest + Bonus Items */}
                    {isExtraOpen && (
                      <div className="mt-2.5 space-y-2.5 rounded-xl border border-[#4a3a14] bg-[#070707] p-3">
                        <form
                          onSubmit={(e) => handleRowGuestSubmit(e, couple.id)}
                          className="space-y-1.5"
                        >
                          <p className="text-[11px] font-semibold text-[#72e0a1]">
                            Convidado trazido por {displayName}
                          </p>
                          <div className="flex flex-col gap-1.5 sm:flex-row">
                            <input
                              type="text"
                              aria-label={`Nome do convidado trazido por ${displayName}`}
                              value={rowGuestName}
                              onChange={(e) => {
                                setRowGuestName(e.target.value);
                                if (rowGuestError) setRowGuestError('');
                              }}
                              placeholder="Nome do convidado..."
                              className="h-8 flex-1 rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                            />
                            <input
                              type="text"
                              aria-label={`Grupo que trouxe convidado para ${displayName}`}
                              value={rowGuestGroup}
                              onChange={(e) => setRowGuestGroup(e.target.value)}
                              placeholder={groupName}
                              className="h-8 rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none sm:w-44"
                            />
                            <button
                              type="submit"
                              className="inline-flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#d9b24c] px-3 text-xs font-semibold text-black hover:bg-[#f2d98c]"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Incluir</span>
                            </button>
                          </div>
                          {rowGuestError && (
                            <p role="alert" className="text-[11px] text-[#ffc069]">
                              {rowGuestError}
                            </p>
                          )}
                        </form>

                        {coupleGuests.length > 0 && (
                          <ul className="divide-y divide-[#261e0c] border-t border-[#261e0c] pt-1">
                            {coupleGuests.map((guest) => (
                              <li
                                key={guest.id}
                                className="flex items-center justify-between gap-2 py-1 text-xs"
                              >
                                <span className="truncate text-[#f5efe0]">
                                  {guest.name}{' '}
                                  <span className="text-[#a69d88]">({guest.broughtByGroup})</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onRemoveMeetingGuest(selectedEvent.id, guest.id)}
                                  aria-label={`Remover convidado ${guest.name}`}
                                  className="text-[#c8bfa8] hover:text-[#ffc069]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}

                        {activeBonusItems.length > 0 && (
                          <div className="border-t border-[#261e0c] pt-2">
                            <p className="mb-1.5 text-[11px] font-medium text-[#d9b24c]">
                              Bônus e Pontualidade:
                            </p>
                            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                              {activeBonusItems.map((item) => {
                                const checked = awardedIds.includes(item.id);
                                return (
                                  <label
                                    key={item.id}
                                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#f5efe0]"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        onToggleCoupleBonus(selectedEvent.id, couple.id, item.id)
                                      }
                                      className="h-3.5 w-3.5 accent-[#d9b24c]"
                                    />
                                    <span>
                                      {item.label}{' '}
                                      <span className="text-[#ffc069] tabular-nums">
                                        (+{item.points})
                                      </span>
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: GRADE MENSAL (1-Tap Couples × Month Meetings Matrix)      */}
      {/* ================================================================= */}
      {subView === 'matrix' && (
        <MonthlyPresenceMatrix
          monthName={activeMonthGroup.meta.name}
          monthTheme={activeMonthGroup.meta.theme}
          couples={activeCouples}
          monthEvents={monthEvents}
          attendance={attendance}
          loyaltyConfig={loyaltyConfig}
          onSetCouplePresence={onSetCouplePresence}
          onSelectEventDetail={(eventId) => {
            handleSelectMeeting(eventId);
            setSubView('meeting');
          }}
        />
      )}

      {/* ================================================================= */}
      {/* VIEW 3: FREQUÊNCIA & CUIDADO (Period Report & Pastoral Outreach)  */}
      {/* ================================================================= */}
      {subView === 'report' && (
        <PresenceFrequencyReport
          calendarYear={calendarYear}
          activeMonthShort={activeMonthGroup.meta.shortName}
          viewedMonth={viewedMonth}
          reportPeriod={reportPeriod}
          onChangeReportPeriod={setReportPeriod}
          couples={couples}
          events={events}
          attendance={attendance}
          loyaltyLeaderboard={loyaltyLeaderboard}
          onOpenCoupleCare={onOpenCoupleCare}
          onOpenCharts={onOpenCharts}
        />
      )}
    </div>
  );
}

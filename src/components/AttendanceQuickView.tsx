import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FastForward,
  Lock,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AttendanceMap,
  CalendarEvent,
  EventCategory,
  GroupCouple,
  IndividualSpousePresence,
  MeetingGuest,
  PresenceStatus,
} from '../types/calendar';
import { formatShortDate, parseIsoDate } from '../utils/calendarMath';
import {
  countConfirmedGuests,
  getCoupleFirstNames,
  getExplicitCouplePresenceStatus,
  isGuestConfirmedPresent,
} from '../utils/loyaltyMath';
import {
  buildMonthlyMeetingGroups,
  countCompletedEvents,
  findNextPendingEventId,
  formatMeetingSelectOption,
  stepMeetingEventId,
} from '../utils/meetingPickerMath';
import {
  getCoupleSpouseCodes,
  getDisplayRegistrationCode,
  sortCouplesByRegistrationCode,
} from '../utils/memberCode';
import { getCoupleSpouseFirstNames } from '../utils/nameFormat';
import { PresenceStatusFilter } from '../utils/presenceMatrixMath';
import { TabDashboardSummary } from './TabDashboardSummary';

interface AttendanceQuickViewProps {
  calendarYear: number;
  groupName: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  isAdmin: boolean;
  onRequestAdminLogin: () => void;
  onSetCouplePresence: (
    eventId: string,
    coupleId: string,
    status: PresenceStatus,
    partialNote?: string
  ) => void;
  onClearCouplePresence?: (eventId: string, coupleId: string) => void;
  onClearMeetingAttendance?: (eventId: string) => void;
  onAddMeetingGuest: (eventId: string, guest: Omit<MeetingGuest, 'id'>) => void;
  onToggleMeetingGuestAttended: (eventId: string, guestId: string) => void;
  onRemoveMeetingGuest: (eventId: string, guestId: string) => void;
  onUpdateEventAttendance: (
    eventId: string,
    patch: { visitorsCount?: number; completed?: boolean; presentCoupleIds?: string[] }
  ) => void;
  onOpenEventWhatsApp: (event: CalendarEvent) => void;
  onSetIndividualSpousePresence?: (
    eventId: string,
    coupleId: string,
    patch: IndividualSpousePresence
  ) => void;
  controlledEventId?: string | null;
  onControlledEventIdChange?: (eventId: string) => void;
}

const CATEGORY_TEXT: Record<EventCategory, string> = {
  study: 'Estudo',
  fellowship: 'Confraternização',
  birthday: 'Aniversariantes',
};

export function AttendanceQuickView({
  calendarYear,
  groupName,
  couples,
  events,
  attendance,
  isAdmin,
  onRequestAdminLogin,
  onSetCouplePresence,
  onClearCouplePresence,
  onClearMeetingAttendance,
  onAddMeetingGuest,
  onToggleMeetingGuestAttended,
  onRemoveMeetingGuest,
  onUpdateEventAttendance,
  onOpenEventWhatsApp,
  onSetIndividualSpousePresence,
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

  const [coupleQuery, setCoupleQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PresenceStatusFilter>('all');
  const [guestRowCoupleId, setGuestRowCoupleId] = useState<string | null>(null);
  const [rowGuestName, setRowGuestName] = useState('');
  const [rowGuestGroup, setRowGuestGroup] = useState(groupName);
  const [rowGuestError, setRowGuestError] = useState('');

  // Optional unlinked guest form (guests who arrived without a specific host couple)
  const [showUnlinkedGuestForm, setShowUnlinkedGuestForm] = useState(false);
  const [unlinkedGuestName, setUnlinkedGuestName] = useState('');
  const [unlinkedGuestGroup, setUnlinkedGuestGroup] = useState(groupName);
  const [unlinkedGuestError, setUnlinkedGuestError] = useState('');

  const effectiveSelectedEventId = useMemo(() => {
    if (sortedEvents.some((e) => e.id === selectedEventId)) return selectedEventId;
    return sortedEvents[0]?.id ?? '';
  }, [sortedEvents, selectedEventId]);

  const selectedEvent = useMemo(
    () => sortedEvents.find((e) => e.id === effectiveSelectedEventId) ?? sortedEvents[0] ?? null,
    [sortedEvents, effectiveSelectedEventId]
  );

  const activeCouples = useMemo(
    () => sortCouplesByRegistrationCode(couples.filter((c) => c.active)),
    [couples]
  );

  const monthlyGroups = useMemo(
    () => buildMonthlyMeetingGroups(sortedEvents, attendance, activeCouples),
    [sortedEvents, attendance, activeCouples]
  );

  const activeMonthNum = useMemo(() => {
    if (selectedEvent) return parseIsoDate(selectedEvent.date)?.month ?? 1;
    return monthlyGroups[0]?.meta.month ?? 1;
  }, [selectedEvent, monthlyGroups]);

  const currentMonthGroup = useMemo(
    () => monthlyGroups.find((g) => g.meta.month === activeMonthNum) ?? monthlyGroups[0] ?? null,
    [monthlyGroups, activeMonthNum]
  );

  const handleSelectMonth = (monthNum: number) => {
    const group = monthlyGroups.find((g) => g.meta.month === monthNum);
    if (!group || group.items.length === 0) return;
    const firstPending = group.items.find((item) => !item.stats.completed);
    setSelectedEventId((firstPending ?? group.items[0]).event.id);
  };

  const selectedEventIndex = useMemo(
    () => sortedEvents.findIndex((e) => e.id === selectedEvent?.id),
    [sortedEvents, selectedEvent?.id]
  );

  const completedCount = useMemo(
    () => countCompletedEvents(sortedEvents, attendance),
    [sortedEvents, attendance]
  );

  const nextPendingEventId = useMemo(
    () => findNextPendingEventId(sortedEvents, attendance, selectedEvent?.id),
    [sortedEvents, attendance, selectedEvent?.id]
  );

  const record = selectedEvent ? attendance[selectedEvent.id] : undefined;
  const structuredGuests = useMemo(() => record?.guests ?? [], [record?.guests]);
  const confirmedGuestsCount = useMemo(() => countConfirmedGuests(record), [record]);
  const pendingGuestsCount = useMemo(
    () => structuredGuests.filter((g) => !isGuestConfirmedPresent(g)).length,
    [structuredGuests]
  );
  const isCompleted = Boolean(record?.completed);

  useEffect(() => {
    setGuestRowCoupleId(null);
    setRowGuestName('');
    setRowGuestError('');
    setShowUnlinkedGuestForm(false);
    setUnlinkedGuestName('');
    setUnlinkedGuestError('');
  }, [selectedEvent?.id]);

  // Pre-group guests by bringing couple ID for instant row lookup
  const guestsByCoupleId = useMemo(() => {
    const map = new Map<string, MeetingGuest[]>();
    for (const g of structuredGuests) {
      if (!g.broughtByCoupleId) continue;
      const list = map.get(g.broughtByCoupleId) ?? [];
      list.push(g);
      map.set(g.broughtByCoupleId, list);
    }
    return map;
  }, [structuredGuests]);

  const activeCoupleIds = useMemo(() => new Set(activeCouples.map((c) => c.id)), [activeCouples]);

  const couplesWithGuestsCount = useMemo(() => {
    let count = 0;
    for (const coupleId of guestsByCoupleId.keys()) {
      if (activeCoupleIds.has(coupleId)) count++;
    }
    return count;
  }, [guestsByCoupleId, activeCoupleIds]);

  const unlinkedGuests = useMemo(
    () => structuredGuests.filter((g) => !g.broughtByCoupleId),
    [structuredGuests]
  );
  const unlinkedConfirmedCount = useMemo(
    () => unlinkedGuests.filter(isGuestConfirmedPresent).length,
    [unlinkedGuests]
  );

  const meetingCounts = useMemo(() => {
    let present = 0;
    let partial = 0;
    let absent = 0;
    let unmarked = 0;
    for (const c of activeCouples) {
      const st = getExplicitCouplePresenceStatus(record, c.id);
      if (st === 'present') present++;
      else if (st === 'partial') partial++;
      else if (st === 'absent') absent++;
      else unmarked++;
    }
    const filled = present + partial + absent;
    const filledPct =
      activeCouples.length > 0 ? Math.round((filled / activeCouples.length) * 100) : 0;
    const presencePct =
      activeCouples.length > 0 ? Math.round((present / activeCouples.length) * 100) : 0;
    return {
      present,
      partial,
      attending: present + partial,
      absent,
      unmarked,
      filled,
      filledPct,
      presencePct,
    };
  }, [activeCouples, record]);

  const filteredCouples = useMemo(() => {
    const q = coupleQuery.trim().toLowerCase();
    return activeCouples.filter((c, idx) => {
      const st = getExplicitCouplePresenceStatus(record, c.id);
      const coupleGuests = guestsByCoupleId.get(c.id) ?? [];
      if (statusFilter === 'pending' && st !== null) return false;
      if (statusFilter === 'present' && st !== 'present') return false;
      if (statusFilter === 'absent' && st !== 'absent') return false;
      if (statusFilter === 'partial' && st !== 'partial') return false;
      if (statusFilter === 'guests' && coupleGuests.length === 0) return false;
      if (!q) return true;
      const { spouse1Code, spouse2Code } = getCoupleSpouseCodes(c);
      const code = getDisplayRegistrationCode(spouse1Code || c.registrationCode, idx * 2 + 1);
      const hay = [
        code,
        spouse2Code,
        c.names,
        c.spouse1?.name,
        c.spouse2?.name,
        ...coupleGuests.map((g) => g.name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [activeCouples, record, statusFilter, coupleQuery, guestsByCoupleId]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center">
        <div className="rounded-[14px] border border-[#4a3a14] bg-black p-8">
          <Lock className="mx-auto h-7 w-7 text-[#d9b24c]" aria-hidden="true" />
          <h2 className="font-serif-display mt-3 text-2xl font-bold text-[#f5dc8e]">
            Frequência restrita aos administradores
          </h2>
          <p className="mt-2 text-sm text-[#c8bfa8]">
            Entre com a senha administrativa para registrar presenças, faltas e convidados de cada
            encontro do grupo.
          </p>
          <button
            type="button"
            onClick={onRequestAdminLogin}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>Entrar como administrador</span>
          </button>
        </div>
      </div>
    );
  }

  if (!selectedEvent) {
    return (
      <div className="rounded-[14px] border border-[#4a3a14] bg-black p-8 text-center">
        <p className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
          Nenhum encontro programado
        </p>
        <p className="mt-2 text-sm text-[#c8bfa8]">
          Cadastre encontros no calendário para registrar a frequência dos casais.
        </p>
      </div>
    );
  }

  const handleMarkAllPresent = () => {
    onUpdateEventAttendance(selectedEvent.id, {
      presentCoupleIds: activeCouples.map((c) => c.id),
      completed: true,
    });
  };

  const handleClearMeeting = () => {
    if (onClearMeetingAttendance) {
      onClearMeetingAttendance(selectedEvent.id);
    } else {
      onUpdateEventAttendance(selectedEvent.id, {
        presentCoupleIds: [],
        visitorsCount: 0,
        completed: false,
      });
    }
  };

  const handleToggleStatus = (
    coupleId: string,
    targetStatus: PresenceStatus,
    currentStatus: PresenceStatus | null,
    partialNote?: string
  ) => {
    if (currentStatus === targetStatus && onClearCouplePresence) {
      onClearCouplePresence(selectedEvent.id, coupleId);
      return;
    }
    onSetCouplePresence(selectedEvent.id, coupleId, targetStatus, partialNote);
  };

  const handleStepMeeting = (delta: -1 | 1) => {
    const nextId = stepMeetingEventId(sortedEvents, selectedEvent.id, delta);
    if (nextId) setSelectedEventId(nextId);
  };

  const handleAddRowGuest = (e: FormEvent, coupleId: string) => {
    e.preventDefault();
    const cleaned = rowGuestName.trim();
    if (cleaned.length < 2) {
      setRowGuestError('Informe o nome do convidado.');
      return;
    }
    onAddMeetingGuest(selectedEvent.id, {
      name: cleaned,
      broughtByCoupleId: coupleId,
      broughtByGroup: rowGuestGroup.trim() || groupName,
      attended: false,
    });
    setRowGuestName('');
    setRowGuestGroup(groupName);
    setRowGuestError('');
  };

  const handleAddUnlinkedGuest = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = unlinkedGuestName.trim();
    if (cleaned.length < 2) {
      setUnlinkedGuestError('Informe o nome do convidado.');
      return;
    }
    onAddMeetingGuest(selectedEvent.id, {
      name: cleaned,
      broughtByGroup: unlinkedGuestGroup.trim() || groupName,
      attended: false,
    });
    setUnlinkedGuestName('');
    setUnlinkedGuestGroup(groupName);
    setUnlinkedGuestError('');
    setShowUnlinkedGuestForm(false);
  };

  const guestsKpiSubtext =
    confirmedGuestsCount > 0 && pendingGuestsCount > 0
      ? `${pendingGuestsCount} aguardando confirmação`
      : confirmedGuestsCount > 0
        ? confirmedGuestsCount === 1
          ? '1 convidado compareceu'
          : `${confirmedGuestsCount} convidados compareceram`
        : pendingGuestsCount > 0
          ? `${pendingGuestsCount} ${pendingGuestsCount === 1 ? 'previsto · confirme presença' : 'previstos · confirme presença'}`
          : 'Nenhum convidado confirmado';

  const quickFilters: {
    id: PresenceStatusFilter;
    label: string;
    count: number;
    activeClass: string;
  }[] = [
    {
      id: 'all',
      label: 'Todos',
      count: activeCouples.length,
      activeClass: 'bg-[#d9b24c] text-black',
    },
    {
      id: 'present',
      label: 'Presentes',
      count: meetingCounts.present,
      activeClass: 'bg-[#1e7f46] text-white',
    },
    {
      id: 'absent',
      label: 'Faltosos',
      count: meetingCounts.absent,
      activeClass: 'bg-[#b84a14] text-white',
    },
    {
      id: 'guests',
      label: 'Com convidados',
      count: couplesWithGuestsCount,
      activeClass: 'bg-[#d9b24c] text-black',
    },
    {
      id: 'partial',
      label: 'Justificados',
      count: meetingCounts.partial,
      activeClass: 'bg-[#8f6f22] text-white',
    },
    {
      id: 'pending',
      label: 'Pendentes',
      count: meetingCounts.unmarked,
      activeClass: 'bg-[#2a210d] text-[#f5dc8e]',
    },
  ];

  return (
    <div className="space-y-4" data-testid="attendance-quick-view">
      {/* Top Executive Summary Dashboard — Strictly Zeroed Until Filled */}
      <TabDashboardSummary
        ariaLabel="Resumo de frequência do encontro selecionado"
        testId="frequency-dashboard-summary"
        headerLeft={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
            <strong className="font-semibold text-[#f5dc8e]">{selectedEvent.title}</strong>
            <span aria-hidden="true">·</span>
            <span className="text-[#ffc069]">{formatShortDate(selectedEvent.date)}</span>
            {selectedEvent.time && (
              <>
                <span aria-hidden="true">·</span>
                <span>{selectedEvent.time}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{CATEGORY_TEXT[selectedEvent.category]}</span>
          </span>
        }
        headerRight={
          <span className="text-[11px] text-[#a69d88] tabular-nums">
            {completedCount}/{sortedEvents.length} encontros preenchidos no ano
          </span>
        }
        items={[
          {
            id: 'present',
            label: 'Presenças',
            value: meetingCounts.present,
            subtext:
              meetingCounts.present > 0
                ? `${meetingCounts.presencePct}% de ${activeCouples.length} casais ativos`
                : 'Aguardando marcação',
            tone: meetingCounts.present > 0 ? 'emerald' : 'neutral',
            testId: 'freq-kpi-present',
          },
          {
            id: 'absent',
            label: 'Faltas',
            value: meetingCounts.absent,
            subtext:
              meetingCounts.absent > 0
                ? meetingCounts.absent === 1
                  ? '1 falta marcada'
                  : `${meetingCounts.absent} faltas marcadas`
                : 'Nenhuma falta marcada',
            tone: meetingCounts.absent > 0 ? 'amber' : 'neutral',
            testId: 'freq-kpi-absent',
          },
          {
            id: 'partial',
            label: 'Justificados',
            value: meetingCounts.partial,
            subtext:
              meetingCounts.partial > 0
                ? 'Presença parcial ou justificada'
                : 'Nenhuma justificativa',
            tone: meetingCounts.partial > 0 ? 'gold' : 'neutral',
            testId: 'freq-kpi-partial',
          },
          {
            id: 'guests',
            label: 'Convidados',
            value: confirmedGuestsCount,
            subtext: guestsKpiSubtext,
            tone: confirmedGuestsCount > 0 ? 'gold' : 'neutral',
            testId: 'freq-kpi-guests',
          },
        ]}
        progress={{
          label:
            meetingCounts.filled === 0
              ? `Chamada zerada · ${activeCouples.length} casais aguardando preenchimento`
              : `Preenchimento da chamada · ${meetingCounts.unmarked} ${meetingCounts.unmarked === 1 ? 'casal pendente' : 'casais pendentes'}`,
          valueText: `${meetingCounts.filled}/${activeCouples.length} (${meetingCounts.filledPct}%)`,
          percent: meetingCounts.filledPct,
          total: activeCouples.length,
          segments: [
            { value: meetingCounts.present, colorClass: 'bg-[#1e7f46]', label: 'Presenças' },
            { value: meetingCounts.partial, colorClass: 'bg-[#d9b24c]', label: 'Justificados' },
            { value: meetingCounts.absent, colorClass: 'bg-[#b84a14]', label: 'Faltas' },
          ],
        }}
      />

      {/* Compact Month & Meeting Date Selector */}
      <section
        aria-label="Seleção de mês e data do encontro"
        className="rounded-[14px] border border-[#4a3a14] bg-black p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          {/* Month + Meeting Date Selectors */}
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
            {/* Month Select */}
            <div className="sm:col-span-4">
              <label
                htmlFor="freq-month-select"
                className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#d9b24c]"
              >
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mês ({calendarYear})</span>
              </label>
              <select
                id="freq-month-select"
                value={activeMonthNum}
                onChange={(e) => handleSelectMonth(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-[#4a3a14] bg-black px-3 text-sm font-medium text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
              >
                {monthlyGroups
                  .filter((group) => group.items.length > 0)
                  .map((group) => (
                    <option key={group.meta.month} value={group.meta.month}>
                      {group.meta.name} ({group.items.length})
                    </option>
                  ))}
              </select>
            </div>

            {/* Meeting Date Select + Prev/Next Arrows */}
            <div className="sm:col-span-8">
              <label
                htmlFor="freq-event-select"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#d9b24c]"
              >
                Data do encontro
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStepMeeting(-1)}
                  disabled={selectedEventIndex <= 0}
                  aria-label="Encontro anterior"
                  className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border border-[#3a2d10] bg-black text-[#cfc6b0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e] disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <select
                  id="freq-event-select"
                  value={selectedEvent.id}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-[#4a3a14] bg-black px-3 text-sm font-medium text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                >
                  {(currentMonthGroup?.items ?? []).map((item) => (
                    <option key={item.event.id} value={item.event.id}>
                      {formatMeetingSelectOption(
                        item.event,
                        item.stats,
                        activeCouples.length,
                        formatShortDate(item.event.date)
                      )}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleStepMeeting(1)}
                  disabled={selectedEventIndex >= sortedEvents.length - 1}
                  aria-label="Próximo encontro"
                  className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border border-[#3a2d10] bg-black text-[#cfc6b0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e] disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Right-side Meeting Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {nextPendingEventId && nextPendingEventId !== selectedEvent.id && (
              <button
                type="button"
                onClick={() => setSelectedEventId(nextPendingEventId)}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3a2d10] bg-black px-3 text-xs font-medium text-[#c8bfa8] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Próximo pendente</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onUpdateEventAttendance(selectedEvent.id, { completed: !isCompleted })
              }
              aria-pressed={isCompleted}
              className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                isCompleted
                  ? 'border-[#1e7f46] bg-[#081a0f] text-[#72e0a1] hover:border-[#72e0a1]'
                  : 'border-[#d9b24c] bg-[#d9b24c] text-black hover:bg-[#f2d98c]'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isCompleted ? 'Encontro realizado' : 'Marcar realizado'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenEventWhatsApp(selectedEvent)}
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3a2d10] bg-black px-3 text-xs font-medium text-[#cfc6b0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
              <span>Convite IA</span>
            </button>
          </div>
        </div>

        {/* Month Date Chips + Optional Location */}
        {((currentMonthGroup && currentMonthGroup.items.length > 1) || selectedEvent.location) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#261e0c] pt-3">
            {currentMonthGroup && currentMonthGroup.items.length > 1 ? (
              <div
                role="group"
                aria-label={`Datas de ${currentMonthGroup.meta.name}`}
                className="flex flex-wrap items-center gap-1.5"
              >
                {currentMonthGroup.items.map((item) => {
                  const evt = item.event;
                  const active = evt.id === selectedEvent.id;
                  const done = item.stats.completed;
                  const dotClass =
                    evt.category === 'study'
                      ? active
                        ? 'bg-black'
                        : 'bg-[#ff9a1f]'
                      : evt.category === 'fellowship'
                        ? active
                          ? 'border-[1.5px] border-black'
                          : 'border-[1.5px] border-[#ff9a1f]'
                        : active
                          ? 'bg-black ring-1 ring-white/70'
                          : 'bg-white ring-1 ring-[#ff9a1f]';
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedEventId(evt.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? 'border-[#d9b24c] bg-[#d9b24c] font-semibold text-black'
                          : 'border-[#2f2510] bg-black text-[#cfc6b0] hover:border-[#8f6f22] hover:text-[#f5dc8e]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-2 w-2 shrink-0 rounded-full ${dotClass}`}
                      />
                      <span>{formatShortDate(evt.date)}</span>
                      <span className={active ? 'text-black/75' : 'text-[#8a816e]'}>·</span>
                      <span className="max-w-[140px] truncate">
                        {evt.label || CATEGORY_TEXT[evt.category]}
                      </span>
                      {done && (
                        <Check
                          className={`h-3 w-3 shrink-0 ${active ? 'text-black' : 'text-[#72e0a1]'}`}
                          aria-label="Realizado"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span />
            )}

            {selectedEvent.location && (
              <span className="inline-flex items-center gap-1 text-xs text-[#a69d88]">
                <MapPin className="h-3.5 w-3.5 text-[#8f6f22]" aria-hidden="true" />
                <span>{selectedEvent.location}</span>
              </span>
            )}
          </div>
        )}
      </section>

      {/* Main Unified Attendance & Guests Table */}
      <section
        aria-label="Lista de frequência dos casais"
        className="overflow-hidden rounded-[14px] border border-[#4a3a14] bg-black"
      >
        {/* List Toolbar: Row 1 Quick Filters, Row 2 Search + Bulk Actions */}
        <div className="space-y-3 border-b border-[#382b12] px-4 py-3.5 sm:px-5">
          {/* Prominent Quick Filters Bar */}
          <div
            role="group"
            aria-label="Filtros rápidos de frequência"
            data-testid="frequency-quick-filters"
            className="flex flex-wrap items-center gap-1.5"
          >
            {quickFilters.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap tabular-nums transition-colors ${
                    active
                      ? `border-transparent ${tab.activeClass}`
                      : 'border-[#3a2d10] bg-[#080808] text-[#cfc6b0] hover:border-[#8f6f22] hover:text-[#f5dc8e]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={active ? 'opacity-90' : 'text-[#a69d88]'}>({tab.count})</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <label htmlFor="freq-couple-search" className="sr-only">
                Buscar código, casal ou convidado
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#a69d88]"
                aria-hidden="true"
              />
              <input
                id="freq-couple-search"
                type="search"
                value={coupleQuery}
                onChange={(e) => setCoupleQuery(e.target.value)}
                placeholder="Buscar código, casal ou convidado..."
                className="h-8 w-full rounded-lg border border-[#3f3112] bg-black py-1 pl-8 pr-3 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#1e7f46]/70 bg-black px-3 text-xs font-medium text-[#72e0a1] transition-colors hover:border-[#72e0a1]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Todos presentes</span>
              </button>
              <button
                type="button"
                onClick={handleClearMeeting}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3a2d10] bg-black px-3 text-xs font-medium text-[#c8bfa8] transition-colors hover:border-[#ff9a1f] hover:text-[#ffc069]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Limpar chamada</span>
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Column Headers */}
        {filteredCouples.length > 0 && (
          <div
            aria-hidden="true"
            className="hidden grid-cols-12 items-center gap-3 border-b border-[#2c220d] bg-[#050505] px-5 py-2 text-[11px] font-medium text-[#a69d88] lg:grid"
          >
            <div className="col-span-5">Cód. · Casal</div>
            <div className="col-span-4">Presença / Falta</div>
            <div className="col-span-3 text-right">Convidados</div>
          </div>
        )}

        {/* Couples Attendance List */}
        {filteredCouples.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#f5efe0]">
              Nenhum casal encontrado para o filtro atual.
            </p>
            <p className="mt-1 text-xs text-[#a69d88]">
              Limpe a busca ou alterne o filtro rápido acima para ver todos os casais ativos.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#251d0b]" data-testid="frequency-couple-list">
            {filteredCouples.map((couple, idx) => {
              const status = getExplicitCouplePresenceStatus(record, couple.id);
              const isPresent = status === 'present';
              const isPartial = status === 'partial';
              const isAbsent = status === 'absent';
              const isUnmarked = status === null;
              const coupleGuests = guestsByCoupleId.get(couple.id) ?? [];
              const confirmedCoupleGuests = coupleGuests.filter(isGuestConfirmedPresent).length;
              const pendingCoupleGuests = coupleGuests.length - confirmedCoupleGuests;
              const isGuestFormOpen = guestRowCoupleId === couple.id;
              const { spouse1Code, spouse2Code } = getCoupleSpouseCodes(couple);
              const displayCode = getDisplayRegistrationCode(
                spouse1Code || couple.registrationCode,
                idx * 2 + 1
              );
              const displayCode2 = spouse2Code || '';
              const shortNames = getCoupleFirstNames(couple);
              const spouseNames = getCoupleSpouseFirstNames(couple);
              const indPresence = record?.individualPresence?.[couple.id];
              const partialNote = record?.partialNotes?.[couple.id] ?? '';

              return (
                <li
                  key={couple.id}
                  data-testid={`freq-row-${displayCode}`}
                  className={`transition-colors ${
                    isPresent
                      ? 'bg-[#040c07]/60 hover:bg-[#06120a]'
                      : isPartial
                        ? 'bg-[#0e0a03]/60 hover:bg-[#130e04]'
                        : isAbsent
                          ? 'bg-[#120703]/60 hover:bg-[#180a04]'
                          : 'hover:bg-[#080808]'
                  }`}
                >
                  <div className="grid grid-cols-1 items-center gap-3 px-4 py-3 sm:px-5 lg:grid-cols-12">
                    {/* Col 1: Code + Couple Name */}
                    <div className="flex min-w-0 items-center gap-3 lg:col-span-5">
                      <span
                        className={`flex min-h-[38px] min-w-[48px] shrink-0 flex-col items-center justify-center rounded-lg border px-2 py-1 font-mono text-[11px] font-bold leading-tight tracking-wider tabular-nums ${
                          isPresent
                            ? 'border-[#1e7f46] bg-black text-[#72e0a1]'
                            : isPartial
                              ? 'border-[#d9b24c] bg-black text-[#f5dc8e]'
                              : isAbsent
                                ? 'border-[#b84a14] bg-black text-[#ffc069]'
                                : 'border-[#3a2d10] bg-[#0a0a0a] text-[#cfc6b0]'
                        }`}
                      >
                        <span>{displayCode}</span>
                        {displayCode2 && (
                          <span className="text-[10px] opacity-80">{displayCode2}</span>
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="font-serif-display truncate text-lg font-bold leading-tight text-[#f5dc8e]">
                          {couple.names}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#a69d88] tabular-nums">
                          {shortNames.toLowerCase() !== couple.names.trim().toLowerCase() && (
                            <span>{shortNames}</span>
                          )}
                          {isUnmarked && <span className="text-[#8a816e]">Sem marcação</span>}
                          {confirmedCoupleGuests > 0 && (
                            <span className="font-medium text-[#72e0a1]">
                              · {confirmedCoupleGuests}{' '}
                              {confirmedCoupleGuests === 1
                                ? 'convidado compareceu'
                                : 'convidados compareceram'}
                            </span>
                          )}
                          {pendingCoupleGuests > 0 && (
                            <span className="text-[#ffc069]">
                              · {pendingCoupleGuests}{' '}
                              {pendingCoupleGuests === 1
                                ? 'aguardando confirmação'
                                : 'aguardando confirmação'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Col 2: Clear Presente / Falta / Justif. Controls */}
                    <div className="flex flex-wrap items-center gap-1.5 lg:col-span-4">
                      <div
                        role="group"
                        aria-label={`Frequência de ${couple.names}`}
                        className="inline-flex items-center gap-1.5"
                      >
                        <button
                          type="button"
                          aria-pressed={isPresent}
                          title={isPresent ? 'Clique novamente para desmarcar' : 'Marcar presença'}
                          onClick={() => handleToggleStatus(couple.id, 'present', status)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                            isPresent
                              ? 'border-[#1e7f46] bg-[#1e7f46] text-white'
                              : 'border-[#3a2d10] bg-black text-[#cfc6b0] hover:border-[#72e0a1] hover:text-[#72e0a1]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Presente</span>
                        </button>

                        <button
                          type="button"
                          aria-pressed={isAbsent}
                          title={isAbsent ? 'Clique novamente para desmarcar' : 'Marcar falta'}
                          onClick={() => handleToggleStatus(couple.id, 'absent', status)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                            isAbsent
                              ? 'border-[#b84a14] bg-[#2a1106] text-[#ffc069]'
                              : 'border-[#3a2d10] bg-black text-[#cfc6b0] hover:border-[#ff9a1f] hover:text-[#ffc069]'
                          }`}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Falta</span>
                        </button>

                        <button
                          type="button"
                          aria-pressed={isPartial}
                          title={
                            isPartial
                              ? 'Clique novamente para desmarcar'
                              : 'Presença parcial ou falta justificada'
                          }
                          onClick={() =>
                            handleToggleStatus(couple.id, 'partial', status, partialNote)
                          }
                          className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                            isPartial
                              ? 'border-[#d9b24c] bg-[#1a1406] text-[#f5dc8e]'
                              : 'border-[#2f2510] bg-black text-[#a69d88] hover:border-[#8f6f22] hover:text-[#f5dc8e]'
                          }`}
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                          <span>Justif.</span>
                        </button>
                      </div>
                    </div>

                    {/* Col 3: Guests Brought by This Couple */}
                    <div className="flex flex-wrap items-center justify-start gap-2 lg:col-span-3 lg:justify-end">
                      {coupleGuests.length > 0 && (
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            confirmedCoupleGuests > 0 ? 'text-[#72e0a1]' : 'text-[#ffc069]'
                          }`}
                        >
                          {confirmedCoupleGuests}/{coupleGuests.length} conf.
                        </span>
                      )}

                      <button
                        type="button"
                        aria-expanded={isGuestFormOpen}
                        aria-label={`Convidados trazidos por ${couple.names}`}
                        onClick={() => {
                          if (isGuestFormOpen) {
                            setGuestRowCoupleId(null);
                            setRowGuestError('');
                          } else {
                            setGuestRowCoupleId(couple.id);
                            setRowGuestName('');
                            setRowGuestGroup(groupName);
                            setRowGuestError('');
                          }
                        }}
                        className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                          isGuestFormOpen || coupleGuests.length > 0
                            ? 'border-[#d9b24c]/75 bg-[#120e05] text-[#f5dc8e] hover:border-[#d9b24c]'
                            : 'border-[#3a2d10] bg-black text-[#cfc6b0] hover:border-[#d9b24c] hover:text-[#f5dc8e]'
                        }`}
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isGuestFormOpen
                            ? 'Fechar'
                            : coupleGuests.length > 0
                              ? 'Convidados'
                              : '+ Convidado'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Inline Partial / Justified Details (only when Justif. is selected) */}
                  {isPartial && (
                    <div className="border-t border-[#261e0c] bg-[#070603] px-4 py-2.5 sm:px-5 lg:pl-[74px]">
                      <div className="flex flex-wrap items-center gap-3">
                        {onSetIndividualSpousePresence && spouseNames && (
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[#cfc6b0]">
                            <span className="text-[11px] font-medium text-[#a69d88]">
                              Compareceu:
                            </span>
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={Boolean(indPresence?.spouse1)}
                                onChange={(e) =>
                                  onSetIndividualSpousePresence(selectedEvent.id, couple.id, {
                                    spouse1: e.target.checked,
                                    spouse2: Boolean(indPresence?.spouse2),
                                  })
                                }
                                className="h-3.5 w-3.5 accent-[#d9b24c]"
                              />
                              <span>{spouseNames[0]}</span>
                            </label>
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={Boolean(indPresence?.spouse2)}
                                onChange={(e) =>
                                  onSetIndividualSpousePresence(selectedEvent.id, couple.id, {
                                    spouse1: Boolean(indPresence?.spouse1),
                                    spouse2: e.target.checked,
                                  })
                                }
                                className="h-3.5 w-3.5 accent-[#d9b24c]"
                              />
                              <span>{spouseNames[1]}</span>
                            </label>
                          </div>
                        )}

                        <input
                          type="text"
                          aria-label={`Justificativa de ${couple.names}`}
                          value={partialNote}
                          onChange={(e) =>
                            onSetCouplePresence(
                              selectedEvent.id,
                              couple.id,
                              'partial',
                              e.target.value
                            )
                          }
                          placeholder="Motivo ou observação (ex.: viagem, trabalho, apenas um cônjuge)..."
                          className="h-8 min-w-[220px] flex-1 rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Inline Guest List (with explicit Compareceu confirmation) & Quick Add */}
                  {(isGuestFormOpen || coupleGuests.length > 0) && (
                    <div className="border-t border-[#241c0c] bg-[#050505] px-4 py-2.5 sm:px-5 lg:pl-[74px]">
                      {coupleGuests.length > 0 && (
                        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-[11px] font-medium text-[#d9b24c]">
                            Convidados trazidos:
                          </span>
                          {coupleGuests.map((guest) => {
                            const confirmed = isGuestConfirmedPresent(guest);
                            return (
                              <div
                                key={guest.id}
                                className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 ${
                                  confirmed
                                    ? 'border-[#1e7f46] bg-[#06140c] text-[#f5efe0]'
                                    : 'border-[#3a2d10] bg-black text-[#cfc6b0]'
                                }`}
                              >
                                <span className="font-medium">{guest.name}</span>
                                {guest.broughtByGroup && guest.broughtByGroup !== groupName && (
                                  <span className="text-[11px] text-[#a69d88]">
                                    ({guest.broughtByGroup})
                                  </span>
                                )}
                                <button
                                  type="button"
                                  aria-pressed={confirmed}
                                  aria-label={
                                    confirmed
                                      ? `Desconfirmar comparecimento do convidado ${guest.name}`
                                      : `Confirmar comparecimento do convidado ${guest.name}`
                                  }
                                  onClick={() =>
                                    onToggleMeetingGuestAttended(selectedEvent.id, guest.id)
                                  }
                                  className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
                                    confirmed
                                      ? 'border-[#1e7f46] bg-[#1e7f46] text-white'
                                      : 'border-[#d9b24c]/70 bg-[#141005] text-[#f5dc8e] hover:bg-[#d9b24c] hover:text-black'
                                  }`}
                                >
                                  <UserCheck className="h-3 w-3" aria-hidden="true" />
                                  <span>{confirmed ? 'Compareceu' : 'Confirmar'}</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Remover convidado ${guest.name}`}
                                  onClick={() => onRemoveMeetingGuest(selectedEvent.id, guest.id)}
                                  className="inline-flex h-5 w-5 items-center justify-center rounded text-[#9e9581] transition-colors hover:text-[#ffc069]"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {isGuestFormOpen && (
                        <div className="space-y-1.5">
                          <form
                            onSubmit={(e) => handleAddRowGuest(e, couple.id)}
                            className="flex flex-wrap items-center gap-2"
                          >
                            <input
                              type="text"
                              aria-label={`Nome do convidado trazido por ${couple.names}`}
                              value={rowGuestName}
                              onChange={(e) => {
                                setRowGuestName(e.target.value);
                                if (rowGuestError) setRowGuestError('');
                              }}
                              placeholder="Nome do convidado ou casal visitante..."
                              className="h-8 min-w-[200px] flex-1 rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                            />
                            <input
                              type="text"
                              aria-label="Grupo do convidado"
                              value={rowGuestGroup}
                              onChange={(e) => setRowGuestGroup(e.target.value)}
                              placeholder="Grupo / origem"
                              className="h-8 w-44 rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#d9b24c] px-3 text-xs font-semibold text-black hover:bg-[#f2d98c]"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Adicionar</span>
                            </button>
                          </form>
                          <p className="text-[11px] text-[#8a816e]">
                            O convidado só é contabilizado na presença e nos gráficos após clicar em{' '}
                            <strong className="font-medium text-[#c8bfa8]">Confirmar</strong>.
                          </p>
                          {rowGuestError && (
                            <p role="alert" className="text-xs text-[#ffc069]">
                              {rowGuestError}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Slim Footer for Unlinked Guests (visitors not tied to a specific couple) */}
        <div className="border-t border-[#2c220d] bg-[#050505] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#a69d88]">
              <span>
                Convidados avulsos:{' '}
                <strong className="font-semibold text-[#f5efe0] tabular-nums">
                  {unlinkedConfirmedCount}
                </strong>
                {unlinkedGuests.length > unlinkedConfirmedCount && (
                  <span className="text-[#8a816e] tabular-nums">
                    {' '}
                    de {unlinkedGuests.length}
                  </span>
                )}
              </span>
              {unlinkedGuests.map((guest) => {
                const confirmed = isGuestConfirmedPresent(guest);
                return (
                  <div
                    key={guest.id}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 ${
                      confirmed
                        ? 'border-[#1e7f46] bg-[#06140c] text-[#f5efe0]'
                        : 'border-[#3a2d10] bg-black text-[#cfc6b0]'
                    }`}
                  >
                    <span>{guest.name}</span>
                    <button
                      type="button"
                      aria-pressed={confirmed}
                      aria-label={
                        confirmed
                          ? `Desconfirmar comparecimento do convidado avulso ${guest.name}`
                          : `Confirmar comparecimento do convidado avulso ${guest.name}`
                      }
                      onClick={() => onToggleMeetingGuestAttended(selectedEvent.id, guest.id)}
                      className={`inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[10px] font-semibold transition-colors ${
                        confirmed
                          ? 'border-[#1e7f46] bg-[#1e7f46] text-white'
                          : 'border-[#d9b24c]/70 bg-[#141005] text-[#f5dc8e] hover:bg-[#d9b24c] hover:text-black'
                      }`}
                    >
                      <span>{confirmed ? 'Compareceu' : 'Confirmar'}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remover convidado avulso ${guest.name}`}
                      onClick={() => onRemoveMeetingGuest(selectedEvent.id, guest.id)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-[#9e9581] hover:text-[#ffc069]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowUnlinkedGuestForm((prev) => !prev);
                setUnlinkedGuestError('');
              }}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs font-medium text-[#cfc6b0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showUnlinkedGuestForm ? 'Cancelar' : 'Convidado avulso'}</span>
            </button>
          </div>

          {showUnlinkedGuestForm && (
            <form
              onSubmit={handleAddUnlinkedGuest}
              className="mt-2.5 flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                aria-label="Nome do convidado avulso"
                value={unlinkedGuestName}
                onChange={(e) => {
                  setUnlinkedGuestName(e.target.value);
                  if (unlinkedGuestError) setUnlinkedGuestError('');
                }}
                placeholder="Nome do visitante..."
                className="h-8 min-w-[200px] flex-1 rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
              />
              <input
                type="text"
                aria-label="Grupo ou origem do convidado avulso"
                value={unlinkedGuestGroup}
                onChange={(e) => setUnlinkedGuestGroup(e.target.value)}
                placeholder="Grupo / origem"
                className="h-8 w-44 rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#d9b24c] px-3 text-xs font-semibold text-black hover:bg-[#f2d98c]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Registrar</span>
              </button>
              {unlinkedGuestError && (
                <p role="alert" className="w-full text-xs text-[#ffc069]">
                  {unlinkedGuestError}
                </p>
              )}
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

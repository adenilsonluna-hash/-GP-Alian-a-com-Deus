import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  FastForward,
  FileText,
  Lock,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AttendanceMap,
  AttendanceMetaPatch,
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
import { isCoupleEffectivelyActive, isCoupleRecordLinked } from '../utils/memberSync';
import { getCoupleSpouseFirstNames } from '../utils/nameFormat';
import {
  buildCloseMeetingSummary,
  formatLockTimestamp,
  getPresenceChangeGuard,
  isMeetingAttendanceLocked,
  isMeetingPersistedClosed,
  PRESENCE_STATUS_LABELS,
} from '../utils/attendanceLockMath';
import { PresenceStatusFilter } from '../utils/presenceMatrixMath';
import {
  AttendanceConfirmModal,
  AttendanceConfirmModalProps,
} from './AttendanceConfirmModal';
import { TabDashboardSummary } from './TabDashboardSummary';

interface AttendanceQuickViewProps {
  calendarYear: number;
  groupName: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  isAdmin: boolean;
  onRequestAdminLogin?: () => void;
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
  onUpdateEventAttendance: (eventId: string, patch: AttendanceMetaPatch) => void;
  onOpenEventWhatsApp: (event: CalendarEvent) => void;
  onSetIndividualSpousePresence?: (
    eventId: string,
    coupleId: string,
    patch: IndividualSpousePresence
  ) => void;
  controlledEventId?: string | null;
  onControlledEventIdChange?: (eventId: string) => void;
  onOpenMinutes?: () => void;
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
  onOpenMinutes,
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
  const [individualRowCoupleId, setIndividualRowCoupleId] = useState<string | null>(null);
  const [rowGuestName, setRowGuestName] = useState('');
  const [rowGuestGroup, setRowGuestGroup] = useState(groupName);
  const [rowGuestError, setRowGuestError] = useState('');

  // Optional unlinked guest form (guests who arrived without a specific host couple)
  const [showUnlinkedGuestForm, setShowUnlinkedGuestForm] = useState(false);
  const [unlinkedGuestName, setUnlinkedGuestName] = useState('');
  const [unlinkedGuestGroup, setUnlinkedGuestGroup] = useState(groupName);
  const [unlinkedGuestError, setUnlinkedGuestError] = useState('');

  // Safety lock & confirmation state
  const [unlockedEventId, setUnlockedEventId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<Omit<
    AttendanceConfirmModalProps,
    'open' | 'onCancel'
  > | null>(null);

  const effectiveSelectedEventId = useMemo(() => {
    if (sortedEvents.some((e) => e.id === selectedEventId)) return selectedEventId;
    return sortedEvents[0]?.id ?? '';
  }, [sortedEvents, selectedEventId]);

  const selectedEvent = useMemo(
    () => sortedEvents.find((e) => e.id === effectiveSelectedEventId) ?? sortedEvents[0] ?? null,
    [sortedEvents, effectiveSelectedEventId]
  );

  const activeCouples = useMemo(
    () => sortCouplesByRegistrationCode(couples.filter((c) => isCoupleEffectivelyActive(c))),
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
  const isClosedPersisted = isMeetingPersistedClosed(record);
  const isMeetingLocked = isMeetingAttendanceLocked(record, unlockedEventId);
  const isTempUnlocked = isClosedPersisted && !isMeetingLocked;
  const closedAtFormatted = useMemo(
    () => formatLockTimestamp(record?.closedAt),
    [record?.closedAt]
  );

  // Auto re-lock temporary edit sessions and close open forms whenever switching meetings
  useEffect(() => {
    setUnlockedEventId(null);
    setPendingConfirm(null);
    setGuestRowCoupleId(null);
    setIndividualRowCoupleId(null);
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
          {onRequestAdminLogin && (
            <button
              type="button"
              onClick={onRequestAdminLogin}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Entrar como administrador</span>
            </button>
          )}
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

  const requestCloseAndLockMeeting = () => {
    const summary = buildCloseMeetingSummary(activeCouples, record);
    const warnings: string[] = [];
    if (summary.unmarked > 0) {
      warnings.push(
        `${summary.unmarked} ${summary.unmarked === 1 ? 'casal ainda está sem marcação' : 'casais ainda estão sem marcação'}.`
      );
    }
    if (summary.pendingGuests > 0) {
      warnings.push(
        `${summary.pendingGuests} ${summary.pendingGuests === 1 ? 'convidado ainda aguarda confirmação' : 'convidados ainda aguardam confirmação'}.`
      );
    }

    setPendingConfirm({
      title: 'Fechar e travar encontro?',
      description:
        'Ao fechar o encontro, toda a lista de frequência ficará travada contra cliques ou desmarcações acidentais. Caso precise ajustar depois, será possível desbloquear com confirmação.',
      tone: 'emerald',
      icon: 'lock',
      summaryItems: [
        { label: 'Presentes', value: summary.present, accent: 'emerald' },
        { label: 'Faltas', value: summary.absent, accent: 'amber' },
        { label: 'Justif.', value: summary.partial, accent: 'gold' },
        { label: 'Pendentes', value: summary.unmarked, accent: 'neutral' },
        { label: 'Convidados', value: summary.confirmedGuests, accent: 'gold' },
        { label: 'Preenchidos', value: `${summary.totalFilled}/${summary.totalActive}`, accent: 'neutral' },
      ],
      warningNote: warnings.length > 0 ? warnings.join(' ') : undefined,
      confirmLabel: 'Confirmar e travar encontro',
      cancelLabel: 'Continuar editando',
      onConfirm: () => {
        onUpdateEventAttendance(selectedEvent.id, {
          completed: true,
          locked: true,
          closedAt: new Date().toISOString(),
        });
        setUnlockedEventId(null);
        setGuestRowCoupleId(null);
        setShowUnlinkedGuestForm(false);
        setPendingConfirm(null);
      },
    });
  };

  const requestUnlockForEdit = () => {
    setPendingConfirm({
      title: 'Desbloquear encontro fechado?',
      description:
        'Este encontro já foi encerrado e travado. Libere a edição temporária somente se precisar corrigir alguma presença, falta, justificativa ou convidado.',
      tone: 'amber',
      icon: 'unlock',
      warningNote:
        'A edição será liberada apenas nesta tela. Ao concluir, clique em Travar novamente (trocar de encontro ou atualizar a página trava automaticamente).',
      requireCheckboxLabel: 'Confirmo que preciso editar os registros deste encontro fechado.',
      confirmLabel: 'Liberar edição',
      cancelLabel: 'Manter travado',
      onConfirm: () => {
        setUnlockedEventId(selectedEvent.id);
        onUpdateEventAttendance(selectedEvent.id, {
          lastUnlockedAt: new Date().toISOString(),
        });
        setPendingConfirm(null);
      },
    });
  };

  const handleRelockMeeting = () => {
    onUpdateEventAttendance(selectedEvent.id, {
      completed: true,
      locked: true,
      closedAt: new Date().toISOString(),
    });
    setUnlockedEventId(null);
    setGuestRowCoupleId(null);
    setShowUnlinkedGuestForm(false);
  };

  const requestReopenMeeting = () => {
    setPendingConfirm({
      title: 'Reabrir encontro permanentemente?',
      description:
        'O encontro deixará de ficar travado automaticamente até que você clique novamente em Fechar e travar encontro.',
      tone: 'amber',
      icon: 'unlock',
      requireCheckboxLabel: 'Confirmo que desejo reabrir este encontro e remover a trava.',
      confirmLabel: 'Reabrir encontro',
      cancelLabel: 'Cancelar',
      onConfirm: () => {
        onUpdateEventAttendance(selectedEvent.id, {
          locked: false,
        });
        setUnlockedEventId(null);
        setPendingConfirm(null);
      },
    });
  };

  const handleMarkAllPresent = () => {
    if (isMeetingLocked) return;
    const overwriteCount = meetingCounts.absent + meetingCounts.partial;
    setPendingConfirm({
      title: 'Marcar todos os casais como presentes?',
      description: `Todos os ${activeCouples.length} casais ativos serão marcados como Presente neste encontro.`,
      tone: 'gold',
      icon: 'shield',
      warningNote:
        overwriteCount > 0
          ? `Atenção: ${overwriteCount} ${overwriteCount === 1 ? 'casal marcado com Falta ou Justif. será substituído' : 'casais marcados com Falta ou Justif. serão substituídos'} por Presente.`
          : undefined,
      confirmLabel: 'Marcar todos presentes',
      cancelLabel: 'Cancelar',
      onConfirm: () => {
        onUpdateEventAttendance(selectedEvent.id, {
          presentCoupleIds: activeCouples.map((c) => c.id),
          completed: true,
        });
        setPendingConfirm(null);
      },
    });
  };

  const handleClearMeeting = () => {
    if (isMeetingLocked) return;
    const hasData = meetingCounts.filled > 0 || structuredGuests.length > 0;
    setPendingConfirm({
      title: 'Limpar toda a chamada deste encontro?',
      description:
        'Todas as marcações de presença, faltas, justificativas e convidados registrados neste encontro serão removidas.',
      tone: 'danger',
      icon: 'warning',
      warningNote: hasData
        ? `Serão apagados ${meetingCounts.filled} ${meetingCounts.filled === 1 ? 'registro de casal' : 'registros de casais'}${structuredGuests.length > 0 ? ` e ${structuredGuests.length} ${structuredGuests.length === 1 ? 'convidado' : 'convidados'}` : ''}. Esta ação não pode ser desfeita.`
        : 'Este encontro já está sem marcações.',
      requireCheckboxLabel: hasData
        ? 'Confirmo que desejo zerar toda a chamada deste encontro.'
        : undefined,
      confirmLabel: 'Sim, zerar chamada',
      cancelLabel: 'Manter chamada',
      onConfirm: () => {
        if (onClearMeetingAttendance) {
          onClearMeetingAttendance(selectedEvent.id);
        } else {
          onUpdateEventAttendance(selectedEvent.id, {
            presentCoupleIds: [],
            visitorsCount: 0,
            completed: false,
            locked: false,
          });
        }
        setUnlockedEventId(null);
        setPendingConfirm(null);
      },
    });
  };

  const handleToggleStatus = (
    couple: GroupCouple,
    targetStatus: PresenceStatus,
    currentStatus: PresenceStatus | null,
    partialNote?: string
  ) => {
    if (isMeetingLocked) return;

    const guard = getPresenceChangeGuard(currentStatus, targetStatus);
    if (guard === 'direct') {
      onSetCouplePresence(selectedEvent.id, couple.id, targetStatus, partialNote);
      return;
    }

    if (guard === 'confirm-unmark' && onClearCouplePresence && currentStatus) {
      setPendingConfirm({
        title: 'Confirmar desmarcação?',
        description:
          'Para evitar cliques acidentais, confirme se realmente deseja remover a marcação deste casal.',
        tone: 'amber',
        icon: 'shield',
        statusTransition: {
          coupleName: couple.names,
          fromLabel: PRESENCE_STATUS_LABELS[currentStatus],
          toLabel: 'Sem marcação (Pendente)',
        },
        confirmLabel: 'Sim, desmarcar',
        cancelLabel: 'Manter como está',
        onConfirm: () => {
          onClearCouplePresence(selectedEvent.id, couple.id);
          setPendingConfirm(null);
        },
      });
      return;
    }

    if (guard === 'confirm-change' && currentStatus) {
      setPendingConfirm({
        title: 'Confirmar alteração de status?',
        description:
          'Este casal já possui uma marcação registrada. Confirme para alterar o status com segurança.',
        tone: 'gold',
        icon: 'shield',
        statusTransition: {
          coupleName: couple.names,
          fromLabel: PRESENCE_STATUS_LABELS[currentStatus],
          toLabel: PRESENCE_STATUS_LABELS[targetStatus],
        },
        confirmLabel: 'Confirmar alteração',
        cancelLabel: 'Manter como está',
        onConfirm: () => {
          onSetCouplePresence(selectedEvent.id, couple.id, targetStatus, partialNote);
          setPendingConfirm(null);
        },
      });
      return;
    }

    onSetCouplePresence(selectedEvent.id, couple.id, targetStatus, partialNote);
  };

  const handleToggleSpouseCheckbox = (
    couple: GroupCouple,
    spouseName: string,
    nextChecked: boolean,
    patch: IndividualSpousePresence
  ) => {
    if (isMeetingLocked || !onSetIndividualSpousePresence) return;
    if (nextChecked) {
      onSetIndividualSpousePresence(selectedEvent.id, couple.id, patch);
      return;
    }
    setPendingConfirm({
      title: 'Desmarcar presença do cônjuge?',
      description: `Confirme se deseja remover a presença individual de ${spouseName} (${couple.names}).`,
      tone: 'amber',
      icon: 'shield',
      confirmLabel: 'Sim, desmarcar',
      cancelLabel: 'Manter marcado',
      onConfirm: () => {
        onSetIndividualSpousePresence(selectedEvent.id, couple.id, patch);
        setPendingConfirm(null);
      },
    });
  };

  const handleToggleGuestAttendedSafe = (guest: MeetingGuest) => {
    if (isMeetingLocked) return;
    const confirmed = isGuestConfirmedPresent(guest);
    if (!confirmed) {
      onToggleMeetingGuestAttended(selectedEvent.id, guest.id);
      return;
    }
    setPendingConfirm({
      title: 'Desconfirmar comparecimento do convidado?',
      description: `O convidado "${guest.name}" voltará para o status de previsto e deixará de contar nos totais confirmados.`,
      tone: 'amber',
      icon: 'shield',
      confirmLabel: 'Desconfirmar',
      cancelLabel: 'Manter confirmado',
      onConfirm: () => {
        onToggleMeetingGuestAttended(selectedEvent.id, guest.id);
        setPendingConfirm(null);
      },
    });
  };

  const handleRemoveGuestSafe = (guest: MeetingGuest) => {
    if (isMeetingLocked) return;
    setPendingConfirm({
      title: 'Remover convidado do encontro?',
      description: `Deseja realmente excluir "${guest.name}" da lista de convidados deste encontro?`,
      tone: 'danger',
      icon: 'warning',
      confirmLabel: 'Remover convidado',
      cancelLabel: 'Manter convidado',
      onConfirm: () => {
        onRemoveMeetingGuest(selectedEvent.id, guest.id);
        setPendingConfirm(null);
      },
    });
  };

  const handleStepMeeting = (delta: -1 | 1) => {
    const nextId = stepMeetingEventId(sortedEvents, selectedEvent.id, delta);
    if (nextId) setSelectedEventId(nextId);
  };

  const handleAddRowGuest = (e: FormEvent, coupleId: string) => {
    e.preventDefault();
    if (isMeetingLocked) return;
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
    if (isMeetingLocked) return;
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
      activeClass: 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black',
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
      activeClass: 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black',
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
      activeClass: 'bg-[#4a3a14] text-[#f5dc8e] dark:bg-[#2a210d] dark:text-[#f5dc8e]',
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
            <strong className="font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
              {selectedEvent.title}
            </strong>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#9a6f18] dark:text-[#ffc069]">
              {formatShortDate(selectedEvent.date)}
            </span>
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
          <span className="text-[11px] text-[#6f6452] tabular-nums dark:text-[#a69d88]">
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
        className="rounded-[14px] border border-[#e3d7be] bg-white p-4 shadow-xs sm:p-5 dark:border-[#4a3a14] dark:bg-[#0b0a07] dark:shadow-none"
      >
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
          {/* Month + Meeting Date Selectors */}
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
            {/* Month Select */}
            <div className="sm:col-span-4">
              <label
                htmlFor="freq-month-select"
                className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8a6012] dark:text-[#d9b24c]"
              >
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mês ({calendarYear})</span>
              </label>
              <select
                id="freq-month-select"
                value={activeMonthNum}
                onChange={(e) => handleSelectMonth(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 text-sm font-medium text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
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
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#8a6012] dark:text-[#d9b24c]"
              >
                Data do encontro
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStepMeeting(-1)}
                  disabled={selectedEventIndex <= 0}
                  aria-label="Encontro anterior"
                  className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] disabled:opacity-35 dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <select
                  id="freq-event-select"
                  value={selectedEvent.id}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 text-sm font-medium text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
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
                  className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] disabled:opacity-35 dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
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
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Próximo pendente</span>
              </button>
            )}

            {isMeetingLocked ? (
              <button
                type="button"
                data-testid="header-unlock-meeting-btn"
                onClick={requestUnlockForEdit}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#1e7f46] bg-[#ecfdf3] px-3 text-xs font-semibold text-[#166534] transition-colors hover:bg-[#d8f8e4] dark:bg-[#081a0f] dark:text-[#72e0a1] dark:hover:border-[#72e0a1]"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fechado e travado · Editar</span>
              </button>
            ) : isTempUnlocked ? (
              <button
                type="button"
                data-testid="header-relock-meeting-btn"
                onClick={handleRelockMeeting}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Travar encontro novamente</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="close-lock-meeting-btn"
                onClick={requestCloseAndLockMeeting}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fechar e travar encontro</span>
              </button>
            )}

            {onOpenMinutes && (
              <button
                type="button"
                data-testid="quick-open-minutes-btn"
                onClick={onOpenMinutes}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#c8ab66] bg-[#faf4e4] px-3 text-xs font-semibold text-[#7a540e] transition-colors hover:bg-[#f3e6c6] dark:border-[#8f6f22] dark:bg-[#191408] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gerar Ata</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenEventWhatsApp(selectedEvent)}
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <span>Convite IA</span>
            </button>
          </div>
        </div>

        {/* Month Date Chips + Optional Location */}
        {((currentMonthGroup && currentMonthGroup.items.length > 1) || selectedEvent.location) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ece3d0] pt-3 dark:border-[#261e0c]">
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
                        ? 'bg-white dark:bg-black'
                        : 'bg-[#d97706] dark:bg-[#ff9a1f]'
                      : evt.category === 'fellowship'
                        ? active
                          ? 'border-[1.5px] border-white dark:border-black'
                          : 'border-[1.5px] border-[#d97706] dark:border-[#ff9a1f]'
                        : active
                          ? 'bg-white dark:bg-black ring-1 ring-white/70'
                          : 'bg-[#9a6f18] dark:bg-white ring-1 ring-[#d97706]';
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedEventId(evt.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? 'border-[#9a6f18] bg-[#9a6f18] font-semibold text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                          : 'border-[#e5dac2] bg-[#faf7f0] text-[#4b4336] hover:border-[#b89238] hover:text-[#1c1812] dark:border-[#2f2510] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#8f6f22] dark:hover:text-[#f5dc8e]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-2 w-2 shrink-0 rounded-full ${dotClass}`}
                      />
                      <span>{formatShortDate(evt.date)}</span>
                      <span className={active ? 'opacity-75' : 'text-[#8a816e]'}>·</span>
                      <span className="max-w-[140px] truncate">
                        {evt.label || CATEGORY_TEXT[evt.category]}
                      </span>
                      {attendance[evt.id]?.locked ? (
                        <Lock
                          className={`h-3 w-3 shrink-0 ${
                            active ? 'text-white dark:text-black' : 'text-[#166534] dark:text-[#72e0a1]'
                          }`}
                          aria-label="Fechado e travado"
                        />
                      ) : (
                        done && (
                          <Check
                            className={`h-3 w-3 shrink-0 ${
                              active ? 'text-white dark:text-black' : 'text-[#166534] dark:text-[#72e0a1]'
                            }`}
                            aria-label="Realizado"
                          />
                        )
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span />
            )}

            {selectedEvent.location && (
              <span className="inline-flex items-center gap-1 text-xs text-[#6f6452] dark:text-[#a69d88]">
                <MapPin className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#8f6f22]" aria-hidden="true" />
                <span>{selectedEvent.location}</span>
              </span>
            )}
          </div>
        )}
      </section>

      {/* Canceled Meeting Alert Banner */}
      {selectedEvent.status === 'cancelada' && (
        <div
          role="alert"
          data-testid="canceled-meeting-banner"
          className="flex items-start gap-2.5 rounded-[14px] border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-700/70 dark:bg-[#1a0808] dark:text-red-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
          <p>
            <strong>Reunião marcada como cancelada.</strong> Ela não entra nas médias de frequência
            do grupo, preservando o histórico real dos encontros realizados.
          </p>
        </div>
      )}

      {/* Lock Protection Status Banner */}
      {isMeetingLocked ? (
        <section
          role="status"
          aria-live="polite"
          data-testid="attendance-locked-banner"
          className="flex flex-col gap-3 rounded-[14px] border border-[#1e7f46]/50 bg-[#ecfdf3] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-[#1e7f46]/70 dark:bg-[#06140c]"
        >
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1e7f46]/40 bg-white text-[#166534] dark:border-[#1e7f46] dark:bg-[#0a2415] dark:text-[#72e0a1]"
              aria-hidden="true"
            >
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#166534] dark:text-[#72e0a1]">
                Encontro fechado e travado
              </p>
              <p className="mt-0.5 text-xs text-[#22543d] dark:text-[#c8e6d5]">
                A chamada está protegida contra cliques e desmarcações acidentais
                {closedAtFormatted ? ` · Fechado em ${closedAtFormatted}` : ''}.
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="unlock-meeting-btn"
            onClick={requestUnlockForEdit}
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#9a6f18] bg-white px-3.5 text-xs font-semibold text-[#7a540e] transition-colors hover:bg-[#9a6f18] hover:text-white dark:border-[#d9b24c] dark:bg-[#161205] dark:text-[#f5dc8e] dark:hover:bg-[#d9b24c] dark:hover:text-black"
          >
            <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Desbloquear para editar</span>
          </button>
        </section>
      ) : isTempUnlocked ? (
        <section
          role="status"
          aria-live="polite"
          data-testid="attendance-temp-edit-banner"
          className="flex flex-col gap-3 rounded-[14px] border border-[#c8ab66] bg-[#fdf8ea] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-[#d9b24c]/80 dark:bg-[#1a1305]"
        >
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#c8ab66] bg-white text-[#8a6012] dark:border-[#d9b24c]/70 dark:bg-[#261c07] dark:text-[#f5dc8e]"
              aria-hidden="true"
            >
              <Unlock className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                Modo de edição temporária ativo
              </p>
              <p className="mt-0.5 text-xs text-[#614e2a] dark:text-[#e0d2b0]">
                Alterações liberadas com confirmação neste encontro fechado. Ao concluir, trave
                novamente (trocar de data trava automaticamente).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="reopen-meeting-btn"
              onClick={requestReopenMeeting}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#b45309] hover:text-[#b45309] dark:border-[#4a3a14] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#ffc069] dark:hover:text-[#ffc069]"
            >
              <span>Reabrir encontro</span>
            </button>
            <button
              type="button"
              data-testid="relock-meeting-btn"
              onClick={handleRelockMeeting}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Concluir e travar novamente</span>
            </button>
          </div>
        </section>
      ) : (
        <div
          data-testid="attendance-safety-hint"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#e6dbc3] bg-[#faf6ee] px-4 py-2.5 text-xs text-[#5a5143] dark:border-[#32270f] dark:bg-[#080704] dark:text-[#c8bfa8]"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
            <span>
              Trava ativa: casais já marcados exigem confirmação para alterar ou desmarcar. Ao
              finalizar, clique em{' '}
              <strong className="text-[#1c1812] dark:text-[#f5dc8e]">Fechar e travar encontro</strong>.
            </span>
          </span>
        </div>
      )}

      {/* Main Unified Attendance & Guests Table */}
      <section
        aria-label="Lista de frequência dos casais"
        data-locked={isMeetingLocked ? 'true' : 'false'}
        className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white shadow-xs dark:border-[#4a3a14] dark:bg-[#0b0a07] dark:shadow-none"
      >
        {/* List Toolbar: Row 1 Quick Filters, Row 2 Search + Bulk Actions */}
        <div className="space-y-3 border-b border-[#ece3d0] bg-[#fcfaf5] px-4 py-3.5 sm:px-5 dark:border-[#382b12] dark:bg-[#090806]">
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
                      : 'border-[#e5dac2] bg-white text-[#5a5143] hover:border-[#b89238] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#cfc6b0] dark:hover:border-[#8f6f22] dark:hover:text-[#f5dc8e]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={active ? 'opacity-90' : 'text-[#7c715e] dark:text-[#a69d88]'}>
                    ({tab.count})
                  </span>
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
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6416] dark:text-[#e6c25e]"
                aria-hidden="true"
              />
              <input
                id="freq-couple-search"
                type="search"
                value={coupleQuery}
                onChange={(e) => setCoupleQuery(e.target.value)}
                placeholder="Buscar código, casal ou convidado..."
                className="gp-search-input h-9 w-full rounded-lg border border-[#cbb78c] bg-white py-1 pl-8 pr-8 text-xs font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
              />
              {coupleQuery && (
                <button
                  type="button"
                  aria-label="Limpar busca de frequência"
                  onClick={() => setCoupleQuery('')}
                  className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[#6e614d] transition-colors hover:bg-[#f2ead9] hover:text-[#14110c] dark:text-[#c8bfa8] dark:hover:bg-[#241c0d] dark:hover:text-[#fffdf7]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isMeetingLocked}
                title={
                  isMeetingLocked
                    ? 'Encontro travado · desbloqueie para editar'
                    : 'Marcar todos os casais ativos como presentes (com confirmação)'
                }
                onClick={handleMarkAllPresent}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#1e7f46]/60 bg-[#ecfdf3] px-3 text-xs font-semibold text-[#166534] transition-colors hover:border-[#1e7f46] hover:bg-[#d8f8e4] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#1e7f46]/70 dark:bg-black dark:text-[#72e0a1] dark:hover:border-[#72e0a1]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Todos presentes</span>
              </button>
              <button
                type="button"
                disabled={isMeetingLocked}
                title={
                  isMeetingLocked
                    ? 'Encontro travado · desbloqueie para editar'
                    : 'Limpar todas as marcações deste encontro (com confirmação)'
                }
                onClick={handleClearMeeting}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#b45309] hover:text-[#b45309] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#ff9a1f] dark:hover:text-[#ffc069]"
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
            className="hidden grid-cols-12 items-center gap-3 border-b border-[#ece3d0] bg-[#f7f2e7] px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#6f6452] lg:grid dark:border-[#2c220d] dark:bg-[#050505] dark:text-[#a69d88]"
          >
            <div className="col-span-5">Cód. · Casal / Membro</div>
            <div className="col-span-4">Presença / Falta</div>
            <div className="col-span-3 text-right">Convidados</div>
          </div>
        )}

        {/* Couples Attendance List */}
        {filteredCouples.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#1c1812] dark:text-[#f5efe0]">
              Nenhum casal encontrado para o filtro atual.
            </p>
            <p className="mt-1 text-xs text-[#6f6452] dark:text-[#a69d88]">
              Limpe a busca ou alterne o filtro rápido acima para ver todos os casais ativos.
            </p>
          </div>
        ) : (
          <ul
            className="divide-y divide-[#efe6d4] dark:divide-[#251d0b]"
            data-testid="frequency-couple-list"
          >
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
              const isLinkedCouple = isCoupleRecordLinked(couple);
              const isIndividualPanelOpen =
                isPartial || individualRowCoupleId === couple.id;
              const effectiveSpouse1Present =
                indPresence?.spouse1 !== undefined ? Boolean(indPresence.spouse1) : isPresent;
              const effectiveSpouse2Present =
                indPresence?.spouse2 !== undefined ? Boolean(indPresence.spouse2) : isPresent;

              return (
                <li
                  key={couple.id}
                  data-testid={`freq-row-${displayCode}`}
                  className={`transition-colors ${
                    isPresent
                      ? 'bg-[#f1fbf5] hover:bg-[#e7f8ee] dark:bg-[#040c07]/60 dark:hover:bg-[#06120a]'
                      : isPartial
                        ? 'bg-[#fdf9ee] hover:bg-[#faf2de] dark:bg-[#0e0a03]/60 dark:hover:bg-[#130e04]'
                        : isAbsent
                          ? 'bg-[#fef4ef] hover:bg-[#fdebe2] dark:bg-[#120703]/60 dark:hover:bg-[#180a04]'
                          : 'hover:bg-[#faf7f0] dark:hover:bg-[#0f0d09]'
                  }`}
                >
                  <div className="grid grid-cols-1 items-center gap-3 px-4 py-3 sm:px-5 lg:grid-cols-12">
                    {/* Col 1: Code + Couple Name */}
                    <div className="flex min-w-0 items-center gap-3 lg:col-span-5">
                      <span
                        className={`flex min-h-[38px] min-w-[48px] shrink-0 flex-col items-center justify-center rounded-lg border px-2 py-1 font-mono text-[11px] font-bold leading-tight tracking-wider tabular-nums ${
                          isPresent
                            ? 'border-[#1e7f46] bg-[#ecfdf3] text-[#166534] dark:bg-black dark:text-[#72e0a1]'
                            : isPartial
                              ? 'border-[#c8ab66] bg-[#fdf8ea] text-[#7a540e] dark:border-[#d9b24c] dark:bg-black dark:text-[#f5dc8e]'
                              : isAbsent
                                ? 'border-[#c86a3a] bg-[#fef2ec] text-[#9a3412] dark:border-[#b84a14] dark:bg-black dark:text-[#ffc069]'
                                : 'border-[#dfd2b5] bg-[#faf7f0] text-[#5a5143] dark:border-[#3a2d10] dark:bg-[#0a0a0a] dark:text-[#cfc6b0]'
                        }`}
                      >
                        <span>{displayCode}</span>
                        {displayCode2 && (
                          <span className="text-[10px] opacity-80">{displayCode2}</span>
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-serif-display truncate text-base font-bold leading-tight text-[#1c1812] sm:text-lg dark:text-[#f5dc8e]">
                            {couple.names}
                          </p>
                          <span className="text-[11px] font-medium text-[#7c715e] dark:text-[#9c927d]">
                            · {isLinkedCouple ? 'Casal' : 'Individual'}
                          </span>
                          {couple.groupStatus === 'visitante' && (
                            <span className="text-[11px] font-semibold text-blue-700 dark:text-[#93c5fd]">
                              · Visitante
                            </span>
                          )}
                          {couple.groupStatus === 'novo' && (
                            <span className="text-[11px] font-semibold text-[#9a6f18] dark:text-[#ffc069]">
                              · Novo
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#6f6452] tabular-nums dark:text-[#a69d88]">
                          {shortNames.toLowerCase() !== couple.names.trim().toLowerCase() && (
                            <span>{shortNames}</span>
                          )}
                          {isUnmarked && (
                            <span className="text-[#8a7f6c] dark:text-[#8a816e]">Sem marcação</span>
                          )}
                          {isLinkedCouple && isPartial && spouseNames && (
                            <span className="font-medium text-[#8a6012] dark:text-[#f5dc8e]">
                              ·{' '}
                              {effectiveSpouse1Present && !effectiveSpouse2Present
                                ? `Só ${spouseNames[0]}`
                                : !effectiveSpouse1Present && effectiveSpouse2Present
                                  ? `Só ${spouseNames[1]}`
                                  : 'Justificado'}
                            </span>
                          )}
                          {confirmedCoupleGuests > 0 && (
                            <span className="font-medium text-[#166534] dark:text-[#72e0a1]">
                              · {confirmedCoupleGuests}{' '}
                              {confirmedCoupleGuests === 1
                                ? 'convidado compareceu'
                                : 'convidados compareceram'}
                            </span>
                          )}
                          {pendingCoupleGuests > 0 && (
                            <span className="text-[#b45309] dark:text-[#ffc069]">
                              · {pendingCoupleGuests} aguardando confirmação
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
                          disabled={isMeetingLocked}
                          aria-pressed={isPresent}
                          title={
                            isMeetingLocked
                              ? 'Encontro travado · desbloqueie para alterar'
                              : isPresent
                                ? 'Marcado como presente · clique para desmarcar (com confirmação)'
                                : status
                                  ? 'Alterar para presente (com confirmação)'
                                  : 'Marcar presença'
                          }
                          onClick={() => handleToggleStatus(couple, 'present', status)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                            isPresent
                              ? 'border-[#1e7f46] bg-[#1e7f46] text-white disabled:opacity-90'
                              : 'border-[#dfd2b5] bg-white text-[#4b4336] hover:border-[#1e7f46] hover:text-[#166534] disabled:opacity-35 dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#72e0a1] dark:hover:text-[#72e0a1]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Presente</span>
                        </button>

                        <button
                          type="button"
                          disabled={isMeetingLocked}
                          aria-pressed={isAbsent}
                          title={
                            isMeetingLocked
                              ? 'Encontro travado · desbloqueie para alterar'
                              : isAbsent
                                ? 'Marcado como falta · clique para desmarcar (com confirmação)'
                                : status
                                  ? 'Alterar para falta (com confirmação)'
                                  : 'Marcar falta'
                          }
                          onClick={() => handleToggleStatus(couple, 'absent', status)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                            isAbsent
                              ? 'border-[#b84a14] bg-[#b84a14] text-white disabled:opacity-90 dark:bg-[#2a1106] dark:text-[#ffc069]'
                              : 'border-[#dfd2b5] bg-white text-[#4b4336] hover:border-[#b84a14] hover:text-[#9a3412] disabled:opacity-35 dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#ff9a1f] dark:hover:text-[#ffc069]'
                          }`}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Falta</span>
                        </button>

                        <button
                          type="button"
                          disabled={isMeetingLocked}
                          aria-pressed={isPartial}
                          title={
                            isMeetingLocked
                              ? 'Encontro travado · desbloqueie para alterar'
                              : isPartial
                                ? 'Marcado como justificado · clique para desmarcar (com confirmação)'
                                : status
                                  ? 'Alterar para justificado (com confirmação)'
                                  : 'Presença parcial ou falta justificada'
                          }
                          onClick={() =>
                            handleToggleStatus(couple, 'partial', status, partialNote)
                          }
                          className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed ${
                            isPartial
                              ? 'border-[#9a6f18] bg-[#f8edd4] text-[#7a540e] disabled:opacity-90 dark:border-[#d9b24c] dark:bg-[#1a1406] dark:text-[#f5dc8e]'
                              : 'border-[#e5dac2] bg-white text-[#6f6452] hover:border-[#9a6f18] hover:text-[#7a540e] disabled:opacity-35 dark:border-[#2f2510] dark:bg-black dark:text-[#a69d88] dark:hover:border-[#8f6f22] dark:hover:text-[#f5dc8e]'
                          }`}
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                          <span>Justif.</span>
                        </button>

                        {isLinkedCouple && onSetIndividualSpousePresence && spouseNames && (
                          <button
                            type="button"
                            aria-expanded={isIndividualPanelOpen}
                            title="Registrar presença individual de cada cônjuge sem duplicar registros"
                            onClick={() =>
                              setIndividualRowCoupleId((prev) =>
                                prev === couple.id ? null : couple.id
                              )
                            }
                            className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors ${
                              isIndividualPanelOpen
                                ? 'border-[#9a6f18] bg-[#f8edd4] text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1a1406] dark:text-[#f5dc8e]'
                                : 'border-[#e5dac2] bg-white text-[#6f6452] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#2f2510] dark:bg-black dark:text-[#a69d88] dark:hover:border-[#8f6f22] dark:hover:text-[#f5dc8e]'
                            }`}
                          >
                            <Users className="h-3 w-3" aria-hidden="true" />
                            <span>Individual</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Col 3: Guests Brought by This Couple */}
                    <div className="flex flex-wrap items-center justify-start gap-2 lg:col-span-3 lg:justify-end">
                      {coupleGuests.length > 0 && (
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            confirmedCoupleGuests > 0
                              ? 'text-[#166534] dark:text-[#72e0a1]'
                              : 'text-[#b45309] dark:text-[#ffc069]'
                          }`}
                        >
                          {confirmedCoupleGuests}/{coupleGuests.length} conf.
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={isMeetingLocked}
                        aria-expanded={isGuestFormOpen}
                        aria-label={`Convidados trazidos por ${couple.names}`}
                        title={
                          isMeetingLocked
                            ? 'Encontro travado · desbloqueie para gerenciar convidados'
                            : undefined
                        }
                        onClick={() => {
                          if (isMeetingLocked) return;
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
                        className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                          isGuestFormOpen || coupleGuests.length > 0
                            ? 'border-[#c8ab66] bg-[#faf4e4] text-[#7a540e] hover:border-[#9a6f18] dark:border-[#d9b24c]/75 dark:bg-[#120e05] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]'
                            : 'border-[#dfd2b5] bg-white text-[#5a5143] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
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

                  {/* Inline Individual Spouse & Justified Details (zero duplicate records) */}
                  {isIndividualPanelOpen && (
                    <div className="border-t border-[#ece3d0] bg-[#faf7f0] px-4 py-2.5 sm:px-5 lg:pl-[74px] dark:border-[#261e0c] dark:bg-[#070603]">
                      <div className="flex flex-wrap items-center gap-3">
                        {isLinkedCouple && onSetIndividualSpousePresence && spouseNames && (
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[#4b4336] dark:text-[#cfc6b0]">
                            <span className="text-[11px] font-semibold text-[#8a6012] dark:text-[#d9b24c]">
                              Presença individual (consolidada no casal):
                            </span>
                            <label
                              className={`inline-flex items-center gap-1.5 ${
                                isMeetingLocked ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={isMeetingLocked}
                                checked={effectiveSpouse1Present}
                                onChange={(e) =>
                                  handleToggleSpouseCheckbox(
                                    couple,
                                    spouseNames[0],
                                    e.target.checked,
                                    {
                                      spouse1: e.target.checked,
                                      spouse2: effectiveSpouse2Present,
                                    }
                                  )
                                }
                                className="h-3.5 w-3.5 accent-[#9a6f18] dark:accent-[#d9b24c]"
                              />
                              <span>{spouseNames[0]}</span>
                            </label>
                            <label
                              className={`inline-flex items-center gap-1.5 ${
                                isMeetingLocked ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={isMeetingLocked}
                                checked={effectiveSpouse2Present}
                                onChange={(e) =>
                                  handleToggleSpouseCheckbox(
                                    couple,
                                    spouseNames[1],
                                    e.target.checked,
                                    {
                                      spouse1: effectiveSpouse1Present,
                                      spouse2: e.target.checked,
                                    }
                                  )
                                }
                                className="h-3.5 w-3.5 accent-[#9a6f18] dark:accent-[#d9b24c]"
                              />
                              <span>{spouseNames[1]}</span>
                            </label>
                          </div>
                        )}

                        {isPartial && (
                          <input
                            type="text"
                            disabled={isMeetingLocked}
                            aria-label={`Justificativa de ${couple.names}`}
                            value={partialNote}
                            onChange={(e) => {
                              if (isMeetingLocked) return;
                              onSetCouplePresence(
                                selectedEvent.id,
                                couple.id,
                                'partial',
                                e.target.value
                              );
                            }}
                            placeholder="Motivo ou observação (ex.: viagem, trabalho, apenas um cônjuge)..."
                            className="h-8 min-w-[220px] flex-1 rounded-lg border border-[#dfd2b5] bg-white px-2.5 text-xs text-[#1c1812] placeholder:text-[#8a7f6c] focus:border-[#9a6f18] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Inline Guest List (with explicit Compareceu confirmation) & Quick Add */}
                  {(isGuestFormOpen || coupleGuests.length > 0) && (
                    <div className="border-t border-[#ece3d0] bg-[#faf7f0] px-4 py-2.5 sm:px-5 lg:pl-[74px] dark:border-[#241c0c] dark:bg-[#050505]">
                      {coupleGuests.length > 0 && (
                        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-[11px] font-semibold text-[#8a6012] dark:text-[#d9b24c]">
                            Convidados trazidos:
                          </span>
                          {coupleGuests.map((guest) => {
                            const confirmed = isGuestConfirmedPresent(guest);
                            return (
                              <div
                                key={guest.id}
                                className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 ${
                                  confirmed
                                    ? 'border-[#1e7f46] bg-[#ecfdf3] text-[#166534] dark:bg-[#06140c] dark:text-[#f5efe0]'
                                    : 'border-[#dfd2b5] bg-white text-[#4b4336] dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0]'
                                }`}
                              >
                                <span className="font-medium">{guest.name}</span>
                                {guest.broughtByGroup && guest.broughtByGroup !== groupName && (
                                  <span className="text-[11px] text-[#6f6452] dark:text-[#a69d88]">
                                    ({guest.broughtByGroup})
                                  </span>
                                )}
                                <button
                                  type="button"
                                  disabled={isMeetingLocked}
                                  aria-pressed={confirmed}
                                  aria-label={
                                    confirmed
                                      ? `Desconfirmar comparecimento do convidado ${guest.name}`
                                      : `Confirmar comparecimento do convidado ${guest.name}`
                                  }
                                  onClick={() => handleToggleGuestAttendedSafe(guest)}
                                  className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                    confirmed
                                      ? 'border-[#1e7f46] bg-[#1e7f46] text-white'
                                      : 'border-[#c8ab66] bg-[#faf4e4] text-[#7a540e] hover:bg-[#9a6f18] hover:text-white dark:border-[#d9b24c]/70 dark:bg-[#141005] dark:text-[#f5dc8e] dark:hover:bg-[#d9b24c] dark:hover:text-black'
                                  }`}
                                >
                                  <UserCheck className="h-3 w-3" aria-hidden="true" />
                                  <span>{confirmed ? 'Compareceu' : 'Confirmar'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isMeetingLocked}
                                  aria-label={`Remover convidado ${guest.name}`}
                                  onClick={() => handleRemoveGuestSafe(guest)}
                                  className="inline-flex h-5 w-5 items-center justify-center rounded text-[#7c715e] transition-colors hover:text-[#b45309] disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#9e9581] dark:hover:text-[#ffc069]"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {isGuestFormOpen && !isMeetingLocked && (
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
                              className="h-8 min-w-[200px] flex-1 rounded-lg border border-[#dfd2b5] bg-white px-2.5 text-xs text-[#1c1812] placeholder:text-[#8a7f6c] focus:border-[#9a6f18] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                            />
                            <input
                              type="text"
                              aria-label="Grupo do convidado"
                              value={rowGuestGroup}
                              onChange={(e) => setRowGuestGroup(e.target.value)}
                              placeholder="Grupo / origem"
                              className="h-8 w-44 rounded-lg border border-[#dfd2b5] bg-white px-2.5 text-xs text-[#1c1812] placeholder:text-[#8a7f6c] focus:border-[#9a6f18] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                            />
                            <button
                              type="submit"
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#9a6f18] px-3 text-xs font-semibold text-white hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Adicionar</span>
                            </button>
                          </form>
                          <p className="text-[11px] text-[#6f6452] dark:text-[#8a816e]">
                            O convidado só é contabilizado na presença e na Ata após clicar em{' '}
                            <strong className="font-medium text-[#1c1812] dark:text-[#c8bfa8]">
                              Confirmar
                            </strong>
                            .
                          </p>
                          {rowGuestError && (
                            <p role="alert" className="text-xs text-[#b45309] dark:text-[#ffc069]">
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
        <div className="border-t border-[#ece3d0] bg-[#faf6ee] px-4 py-3 sm:px-5 dark:border-[#2c220d] dark:bg-[#050505]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6f6452] dark:text-[#a69d88]">
              <span>
                Convidados avulsos:{' '}
                <strong className="font-semibold text-[#1c1812] tabular-nums dark:text-[#f5efe0]">
                  {unlinkedConfirmedCount}
                </strong>
                {unlinkedGuests.length > unlinkedConfirmedCount && (
                  <span className="text-[#8a7f6c] tabular-nums dark:text-[#8a816e]">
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
                        ? 'border-[#1e7f46] bg-[#ecfdf3] text-[#166534] dark:bg-[#06140c] dark:text-[#f5efe0]'
                        : 'border-[#dfd2b5] bg-white text-[#4b4336] dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0]'
                    }`}
                  >
                    <span>{guest.name}</span>
                    <button
                      type="button"
                      disabled={isMeetingLocked}
                      aria-pressed={confirmed}
                      aria-label={
                        confirmed
                          ? `Desconfirmar comparecimento do convidado avulso ${guest.name}`
                          : `Confirmar comparecimento do convidado avulso ${guest.name}`
                      }
                      onClick={() => handleToggleGuestAttendedSafe(guest)}
                      className={`inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[10px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        confirmed
                          ? 'border-[#1e7f46] bg-[#1e7f46] text-white'
                          : 'border-[#c8ab66] bg-[#faf4e4] text-[#7a540e] hover:bg-[#9a6f18] hover:text-white dark:border-[#d9b24c]/70 dark:bg-[#141005] dark:text-[#f5dc8e] dark:hover:bg-[#d9b24c] dark:hover:text-black'
                      }`}
                    >
                      <span>{confirmed ? 'Compareceu' : 'Confirmar'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isMeetingLocked}
                      aria-label={`Remover convidado avulso ${guest.name}`}
                      onClick={() => handleRemoveGuestSafe(guest)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-[#7c715e] hover:text-[#b45309] disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#9e9581] dark:hover:text-[#ffc069]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={isMeetingLocked}
              title={
                isMeetingLocked
                  ? 'Encontro travado · desbloqueie para registrar convidados'
                  : undefined
              }
              onClick={() => {
                if (isMeetingLocked) return;
                setShowUnlinkedGuestForm((prev) => !prev);
                setUnlinkedGuestError('');
              }}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-2.5 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showUnlinkedGuestForm ? 'Cancelar' : 'Convidado avulso'}</span>
            </button>
          </div>

          {showUnlinkedGuestForm && !isMeetingLocked && (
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
                className="h-8 min-w-[200px] flex-1 rounded-lg border border-[#dfd2b5] bg-white px-2.5 text-xs text-[#1c1812] placeholder:text-[#8a7f6c] focus:border-[#9a6f18] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
              />
              <input
                type="text"
                aria-label="Grupo ou origem do convidado avulso"
                value={unlinkedGuestGroup}
                onChange={(e) => setUnlinkedGuestGroup(e.target.value)}
                placeholder="Grupo / origem"
                className="h-8 w-44 rounded-lg border border-[#dfd2b5] bg-white px-2.5 text-xs text-[#1c1812] placeholder:text-[#8a7f6c] focus:border-[#9a6f18] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#9a6f18] px-3 text-xs font-semibold text-white hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Registrar</span>
              </button>
              {unlinkedGuestError && (
                <p role="alert" className="w-full text-xs text-[#b45309] dark:text-[#ffc069]">
                  {unlinkedGuestError}
                </p>
              )}
            </form>
          )}
        </div>
      </section>

      <AttendanceConfirmModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        tone={pendingConfirm?.tone}
        icon={pendingConfirm?.icon}
        statusTransition={pendingConfirm?.statusTransition}
        summaryItems={pendingConfirm?.summaryItems}
        warningNote={pendingConfirm?.warningNote}
        requireCheckboxLabel={pendingConfirm?.requireCheckboxLabel}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirmar'}
        cancelLabel={pendingConfirm?.cancelLabel}
        onConfirm={() => pendingConfirm?.onConfirm()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

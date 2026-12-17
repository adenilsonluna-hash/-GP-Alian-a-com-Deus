import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Cake,
  CalendarDays,
  CalendarPlus,
  Check,
  Clock,
  Compass,
  Edit3,
  HeartHandshake,
  MapPin,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  ActionStatus,
  ApprenticePermissions,
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  EventCategory,
  GroupAction,
  GroupActionCategory,
  GroupCouple,
  LeadershipConfig,
  LeadershipPerson,
  LeadershipRole,
  LoyaltyConfig,
  MeetingFrequency,
  ReadingProgressState,
  StudyCadence,
} from '../types/calendar';
import { RankingDashboardPanel } from './AnalyticsView';
import { ConfirmRestoreModal } from './ConfirmRestoreModal';
import { formatShortDate, pad2 } from '../utils/calendarMath';
import { DEFAULT_LOYALTY_CONFIG } from '../utils/loyaltyMath';
import { formatFirstNamesDisplay, getCoupleFirstNames } from '../utils/nameFormat';
import {
  ACTION_CATEGORY_LABELS,
  MEETING_FREQUENCY_LABELS,
  buildGeneratedCalendarEvents,
  buildLeadershipMemberOptions,
  computeGuideDashboardSummary,
  generateMeetingDates,
  getCurrentLeaders,
} from '../utils/pastoralMath';
import { getStudyCadenceBadgeLabel } from '../utils/studyScheduleMath';

export type GuideHubTab = 'painel' | 'ranking' | 'reunioes' | 'acoes' | 'lideranca';

interface GuideHubViewProps {
  calendarYear: number;
  studyCadence?: StudyCadence;
  studyWeekday?: number;
  couples: GroupCouple[];
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  attendance: AttendanceMap;
  readingProgress: ReadingProgressState;
  loyaltyConfig: LoyaltyConfig;
  actions: GroupAction[];
  leadership: LeadershipConfig;
  defaultStudyTime: string;
  defaultLocation: string;
  todayIso: string;
  initialTab?: GuideHubTab | null;
  onClearInitialTab?: () => void;
  onSelectEvent: (event: CalendarEvent) => void;
  onAddGeneratedEvents: (events: CalendarEvent[]) => void;
  onOpenMembers: () => void;
  onOpenBirthdays: () => void;
  onOpenAttendance: (eventId?: string) => void;
  onSaveAction: (action: Omit<GroupAction, 'id'>, editingId: string | null) => void;
  onUpdateActionStatus: (actionId: string, status: ActionStatus) => void;
  onDeleteAction: (actionId: string) => void;
  onUpdateLeadership: (next: LeadershipConfig) => void;
  onUpdateLoyaltyConfig: (next: LoyaltyConfig) => void;
}

const ACTION_STATUS_LABELS: Record<ActionStatus, string> = {
  planejada: 'Planejada',
  pendente: 'Pendente',
  realizada: 'Realizada',
};

const ACTION_STATUS_CLASSES: Record<ActionStatus, string> = {
  planejada: 'border-[#8f6f22]/60 bg-black text-[#f5dc8e]',
  pendente: 'border-[#ff9a1f]/60 bg-black text-[#ffc069]',
  realizada: 'border-[#1e7f46]/60 bg-black text-[#72e0a1]',
};

export function GuideHubView({
  calendarYear,
  studyCadence = 'biweekly',
  studyWeekday = 5,
  couples,
  events,
  birthdays,
  attendance,
  readingProgress,
  loyaltyConfig,
  actions,
  leadership,
  defaultStudyTime,
  defaultLocation,
  todayIso,
  initialTab,
  onClearInitialTab,
  onSelectEvent,
  onAddGeneratedEvents,
  onOpenMembers,
  onOpenBirthdays,
  onOpenAttendance,
  onSaveAction,
  onUpdateActionStatus,
  onDeleteAction,
  onUpdateLeadership,
  onUpdateLoyaltyConfig,
}: GuideHubViewProps) {
  const [activeTab, setActiveTab] = useState<GuideHubTab>(initialTab ?? 'painel');
  const [confirmRestoreWeights, setConfirmRestoreWeights] = useState(false);

  const countPresence = loyaltyConfig.countPresence !== false;
  const countPartial = loyaltyConfig.countPartial !== false;
  const countGuests = loyaltyConfig.countGuests !== false;

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      onClearInitialTab?.();
    }
  }, [initialTab, onClearInitialTab]);

  const summary = useMemo(
    () =>
      computeGuideDashboardSummary({
        couples,
        events,
        birthdays,
        attendance,
        actions,
        leadership,
        todayIso,
      }),
    [couples, events, birthdays, attendance, actions, leadership, todayIso]
  );

  const currentLeaders = useMemo(() => getCurrentLeaders(leadership), [leadership]);

  // --- Meeting Planner state (Section 4) ---
  const [frequency, setFrequency] = useState<MeetingFrequency>(studyCadence);
  const [customIntervalDays, setCustomIntervalDays] = useState(15);
  const [startDate, setStartDate] = useState(`${calendarYear}-02-05`);
  const [meetingCount, setMeetingCount] = useState(4);
  const [meetingTime, setMeetingTime] = useState(defaultStudyTime || '20:00');
  const [meetingCategory, setMeetingCategory] = useState<EventCategory>('study');
  const [meetingLabel, setMeetingLabel] = useState('Estudo');
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingVerseRef, setMeetingVerseRef] = useState('');
  const [meetingLocation, setMeetingLocation] = useState(defaultLocation || '');
  const [meetingHost, setMeetingHost] = useState('');
  const [meetingMinister, setMeetingMinister] = useState(currentLeaders.guia?.name ?? '');
  const [meetingGuideName, setMeetingGuideName] = useState(currentLeaders.guia?.name ?? '');
  const [meetingApprenticeName, setMeetingApprenticeName] = useState(
    currentLeaders.aprendiz?.name ?? ''
  );
  const [meetingSnack, setMeetingSnack] = useState('');
  const [meetingSpecialActivity, setMeetingSpecialActivity] = useState('');
  const [meetingNotes, setMeetingNotes] = useState('');
  const [meetingError, setMeetingError] = useState('');
  const [meetingFeedback, setMeetingFeedback] = useState('');

  useEffect(() => {
    setStartDate(`${calendarYear}-02-05`);
    setActionDate(`${calendarYear}-02-15`);
  }, [calendarYear]);

  useEffect(() => {
    setFrequency(studyCadence);
  }, [studyCadence]);

  const previewDates = useMemo(
    () =>
      generateMeetingDates({
        startDate,
        frequency,
        customIntervalDays,
        count: meetingCount,
        targetYear: calendarYear,
      }),
    [startDate, frequency, customIntervalDays, meetingCount, calendarYear]
  );

  const upcomingOrganizedMeetings = useMemo(() => {
    const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
    const future = sorted.filter((e) => e.date >= todayIso);
    return (future.length > 0 ? future : sorted).slice(0, 8);
  }, [events, todayIso]);

  const handleGenerateMeetings = (e: FormEvent) => {
    e.preventDefault();
    if (meetingTitle.trim().length < 2) {
      setMeetingError('Informe o tema ou título da reunião.');
      return;
    }
    if (previewDates.length === 0) {
      setMeetingError(`Escolha uma data inicial válida em ${calendarYear}.`);
      return;
    }

    const freqTag =
      frequency === 'custom'
        ? `Personalizada (a cada ${customIntervalDays} dias)`
        : MEETING_FREQUENCY_LABELS[frequency];

    const created = buildGeneratedCalendarEvents({
      dates: previewDates,
      category: meetingCategory,
      label: meetingLabel.trim() || 'Estudo',
      title: meetingTitle.trim(),
      time: meetingTime.trim() || '20:00',
      location: meetingLocation.trim() || defaultLocation || 'A definir pelo grupo',
      host: meetingHost.trim(),
      minister: meetingMinister.trim() || undefined,
      guideName: meetingGuideName.trim() || undefined,
      apprenticeName: meetingApprenticeName.trim() || undefined,
      verseRef: meetingVerseRef.trim() || undefined,
      snack: meetingSnack.trim() || undefined,
      specialActivity: meetingSpecialActivity.trim() || undefined,
      notes: meetingNotes.trim(),
      recurrenceTag: previewDates.length > 1 ? freqTag : undefined,
      existingEvents: events,
    });

    if (created.length === 0) {
      setMeetingError('Todas as datas previstas já existem com o mesmo título no calendário.');
      return;
    }

    onAddGeneratedEvents(created);
    setMeetingError('');
    setMeetingFeedback(
      `${created.length} ${created.length === 1 ? 'reunião adicionada' : 'reuniões adicionadas'} ao calendário.`
    );
    setMeetingTitle('');
    setMeetingVerseRef('');
    setMeetingSnack('');
    setMeetingSpecialActivity('');
    setMeetingNotes('');
  };

  // --- Group Actions state (Section 7) ---
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [actionTitle, setActionTitle] = useState('');
  const [actionCategory, setActionCategory] = useState<GroupActionCategory>('visita');
  const [actionDate, setActionDate] = useState(`${calendarYear}-02-15`);
  const [actionResponsible, setActionResponsible] = useState(
    currentLeaders.guia?.name || 'Guia do Grupo'
  );
  const [actionCoupleId, setActionCoupleId] = useState('');
  const [actionAudience, setActionAudience] = useState('');
  const [actionObjective, setActionObjective] = useState('');
  const [actionStatus, setActionStatus] = useState<ActionStatus>('planejada');
  const [actionOutcome, setActionOutcome] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | ActionStatus>('all');

  const filteredActions = useMemo(() => {
    const sorted = [...actions].sort((a, b) => a.date.localeCompare(b.date));
    if (actionFilter === 'all') return sorted;
    return sorted.filter((a) => a.status === actionFilter);
  }, [actions, actionFilter]);

  const resetActionForm = () => {
    setEditingActionId(null);
    setActionTitle('');
    setActionCategory('visita');
    setActionDate(`${calendarYear}-02-15`);
    setActionResponsible(currentLeaders.guia?.name || 'Guia do Grupo');
    setActionCoupleId('');
    setActionAudience('');
    setActionObjective('');
    setActionStatus('planejada');
    setActionOutcome('');
    setActionError('');
  };

  const handleActionSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (actionTitle.trim().length < 2) {
      setActionError('Informe o título da ação.');
      return;
    }
    if (actionObjective.trim().length < 2) {
      setActionError('Descreva o objetivo desta ação.');
      return;
    }

    const selectedCouple = couples.find((c) => c.id === actionCoupleId);
    const audienceText =
      actionAudience.trim() ||
      (selectedCouple ? getCoupleFirstNames(selectedCouple) : 'Todos os casais');

    onSaveAction(
      {
        title: actionTitle.trim(),
        category: actionCategory,
        date: actionDate || `${calendarYear}-02-15`,
        responsible: actionResponsible.trim() || 'Guia do Grupo',
        targetCoupleId: actionCoupleId || undefined,
        targetAudience: audienceText,
        objective: actionObjective.trim(),
        status: actionStatus,
        outcome: actionOutcome.trim() || undefined,
      },
      editingActionId
    );
    resetActionForm();
  };

  const handleStartEditAction = (act: GroupAction) => {
    setEditingActionId(act.id);
    setActionTitle(act.title);
    setActionCategory(act.category);
    setActionDate(act.date);
    setActionResponsible(act.responsible);
    setActionCoupleId(act.targetCoupleId ?? '');
    setActionAudience(act.targetAudience);
    setActionObjective(act.objective);
    setActionStatus(act.status);
    setActionOutcome(act.outcome ?? '');
    setActionError('');
  };

  // --- Leadership state (Section 3) ---
  const leadershipMemberOptions = useMemo(
    () => buildLeadershipMemberOptions(couples),
    [couples]
  );
  const coupleMemberOptions = useMemo(
    () => leadershipMemberOptions.filter((opt) => opt.group === 'couple'),
    [leadershipMemberOptions]
  );
  const individualMemberOptions = useMemo(
    () => leadershipMemberOptions.filter((opt) => opt.group === 'individual'),
    [leadershipMemberOptions]
  );

  const [editingLeaderId, setEditingLeaderId] = useState<string | null>(null);
  const [substitutingRole, setSubstitutingRole] = useState<LeadershipRole | null>(null);
  const [leaderMemberKey, setLeaderMemberKey] = useState('');
  const [leaderCoupleId, setLeaderCoupleId] = useState<string | undefined>(undefined);
  const [leaderName, setLeaderName] = useState('');
  const [leaderPhone, setLeaderPhone] = useState('');
  const [leaderPeriodStart, setLeaderPeriodStart] = useState('');
  const [leaderPeriodEnd, setLeaderPeriodEnd] = useState('');
  const [leaderNotes, setLeaderNotes] = useState('');
  const [leaderError, setLeaderError] = useState('');

  const openEditLeader = (person: LeadershipPerson) => {
    setSubstitutingRole(null);
    setEditingLeaderId(person.id);
    setLeaderMemberKey(person.memberKey ?? '');
    setLeaderCoupleId(person.coupleId);
    setLeaderName(person.name);
    setLeaderPhone(person.phone);
    setLeaderPeriodStart(person.periodStart);
    setLeaderPeriodEnd(person.periodEnd ?? '');
    setLeaderNotes(person.historyNotes);
    setLeaderError('');
  };

  const openSubstituteLeader = (role: LeadershipRole) => {
    setEditingLeaderId(null);
    setSubstitutingRole(role);
    setLeaderMemberKey('');
    setLeaderCoupleId(undefined);
    setLeaderName('');
    setLeaderPhone('');
    setLeaderPeriodStart(String(calendarYear));
    setLeaderPeriodEnd('');
    setLeaderNotes('');
    setLeaderError('');
  };

  const closeLeaderEditor = () => {
    setEditingLeaderId(null);
    setSubstitutingRole(null);
    setLeaderMemberKey('');
    setLeaderCoupleId(undefined);
    setLeaderError('');
  };

  const handleSelectMemberInForm = (selectedKey: string) => {
    setLeaderMemberKey(selectedKey);
    if (!selectedKey) {
      setLeaderCoupleId(undefined);
      return;
    }
    const found = leadershipMemberOptions.find((opt) => opt.key === selectedKey);
    if (found) {
      setLeaderCoupleId(found.coupleId);
      setLeaderName(found.name);
      if (found.phone) setLeaderPhone(found.phone);
      if (leaderError) setLeaderError('');
    }
  };

  const handleQuickAssignGroupMember = (role: LeadershipRole, selectedKey: string) => {
    if (!selectedKey) return;
    const found = leadershipMemberOptions.find((opt) => opt.key === selectedKey);
    if (!found) return;

    const currentForRole = leadership.leaders.find((l) => l.role === role && l.isCurrent);
    if (currentForRole) {
      const updated = leadership.leaders.map((l) =>
        l.id === currentForRole.id
          ? {
              ...l,
              name: found.name,
              phone: found.phone || l.phone,
              coupleId: found.coupleId,
              memberKey: found.key,
            }
          : l
      );
      onUpdateLeadership({ ...leadership, leaders: updated });
    } else {
      const created: LeadershipPerson = {
        id: `ldr-${role}-${Date.now()}`,
        role,
        name: found.name,
        phone: found.phone,
        periodStart: String(calendarYear),
        isCurrent: true,
        historyNotes: '',
        coupleId: found.coupleId,
        memberKey: found.key,
      };
      onUpdateLeadership({ ...leadership, leaders: [created, ...leadership.leaders] });
    }
  };

  const handleSaveLeader = (e: FormEvent) => {
    e.preventDefault();
    if (leaderName.trim().length < 2) {
      setLeaderError('Informe o nome completo ou selecione um membro do grupo.');
      return;
    }

    if (editingLeaderId) {
      const updated = leadership.leaders.map((l) =>
        l.id === editingLeaderId
          ? {
              ...l,
              name: leaderName.trim(),
              phone: leaderPhone.trim(),
              periodStart: leaderPeriodStart.trim() || String(calendarYear),
              periodEnd: leaderPeriodEnd.trim() || undefined,
              historyNotes: leaderNotes.trim(),
              coupleId: leaderCoupleId,
              memberKey: leaderMemberKey || undefined,
            }
          : l
      );
      onUpdateLeadership({ ...leadership, leaders: updated });
      closeLeaderEditor();
      return;
    }

    if (substitutingRole) {
      const archived = leadership.leaders.map((l) =>
        l.role === substitutingRole && l.isCurrent
          ? {
              ...l,
              isCurrent: false,
              periodEnd: l.periodEnd || leaderPeriodStart.trim() || String(calendarYear),
            }
          : l
      );
      const created: LeadershipPerson = {
        id: `ldr-${substitutingRole}-${Date.now()}`,
        role: substitutingRole,
        name: leaderName.trim(),
        phone: leaderPhone.trim(),
        periodStart: leaderPeriodStart.trim() || String(calendarYear),
        periodEnd: leaderPeriodEnd.trim() || undefined,
        isCurrent: true,
        historyNotes: leaderNotes.trim(),
        coupleId: leaderCoupleId,
        memberKey: leaderMemberKey || undefined,
      };
      onUpdateLeadership({ ...leadership, leaders: [created, ...archived] });
      closeLeaderEditor();
    }
  };

  const handleTogglePermission = (key: keyof ApprenticePermissions) => {
    onUpdateLeadership({
      ...leadership,
      apprenticePermissions: {
        ...leadership.apprenticePermissions,
        [key]: !leadership.apprenticePermissions[key],
      },
    });
  };

  const TABS: { id: GuideHubTab; label: string; icon: typeof Compass }[] = [
    { id: 'painel', label: 'Painel Geral', icon: Compass },
    { id: 'ranking', label: 'Pontuação e Ranking', icon: Trophy },
    { id: 'reunioes', label: 'Planejar Reuniões', icon: CalendarPlus },
    { id: 'acoes', label: 'Ações do Grupo', icon: HeartHandshake },
    { id: 'lideranca', label: 'Liderança', icon: ShieldCheck },
  ];

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 px-4 pb-14 pt-2 sm:px-6">
      {/* Sub-navigation bar */}
      <nav
        aria-label="Seções do Painel do Guia"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#4a3a14] bg-black p-1.5"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:flex-none sm:px-4 sm:text-sm ${
                active
                  ? 'bg-[#d9b24c] font-semibold text-black'
                  : 'text-[#c8bfa8] hover:bg-[#0d0d0d] hover:text-[#f5dc8e]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ================================================================ */}
      {/* TAB: PONTUAÇÃO E RANKING (Critérios, Gráficos e Ranking)          */}
      {/* ================================================================ */}
      {activeTab === 'ranking' && (
        <div className="space-y-6" data-testid="guide-ranking-panel">
          <section
            aria-labelledby="guide-scoring-weights-title"
            data-testid="guide-scoring-weights"
            className="gp-card rounded-2xl border p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#261e0c] pb-4">
              <div>
                <div className="flex items-center gap-2 text-[#d9b24c]">
                  <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-medium tracking-wide">Regras de Pontuação</span>
                </div>
                <h2
                  id="guide-scoring-weights-title"
                  className="font-serif-display mt-1 text-2xl font-bold text-[#f5dc8e]"
                >
                  Critérios de Pontuação
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">
                  Defina quantos pontos cada critério vale no ranking e nos gráficos abaixo.
                  Convidados pontuam apenas quando confirmados como comparecidos na aba Frequência.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setConfirmRestoreWeights(true)}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3a2d10] bg-black px-3 py-1.5 text-xs font-medium text-[#c8bfa8] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restaurar padrão</span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {/* Presença do casal */}
              <div className="rounded-xl border border-[#2f2510] bg-black/80 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="guide-weight-presence-toggle"
                    className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#f5efe0]"
                  >
                    <input
                      id="guide-weight-presence-toggle"
                      type="checkbox"
                      checked={countPresence}
                      onChange={(e) =>
                        onUpdateLoyaltyConfig({
                          ...loyaltyConfig,
                          countPresence: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#d9b24c]"
                    />
                    <span>Presença do casal</span>
                  </label>
                  <span className="text-[11px] text-[#a69d88]">Encontro completo</span>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <label htmlFor="guide-weight-presence" className="sr-only">
                    Pontos por presença do casal
                  </label>
                  <input
                    id="guide-weight-presence"
                    type="number"
                    min={0}
                    max={100}
                    disabled={!countPresence}
                    value={loyaltyConfig.presencePoints}
                    onChange={(e) =>
                      onUpdateLoyaltyConfig({
                        ...loyaltyConfig,
                        presencePoints: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      })
                    }
                    className="min-h-[38px] w-full rounded-lg border border-[#3a2d10] bg-black px-3 text-sm font-semibold text-[#f5dc8e] tabular-nums focus:border-[#d9b24c] focus:outline-none disabled:opacity-40"
                  />
                  <span className="shrink-0 text-xs text-[#c8bfa8]">pts</span>
                </div>
              </div>

              {/* Presença parcial */}
              <div className="rounded-xl border border-[#2f2510] bg-black/80 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="guide-weight-partial-toggle"
                    className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#f5efe0]"
                  >
                    <input
                      id="guide-weight-partial-toggle"
                      type="checkbox"
                      checked={countPartial}
                      onChange={(e) =>
                        onUpdateLoyaltyConfig({
                          ...loyaltyConfig,
                          countPartial: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#d9b24c]"
                    />
                    <span>Presença parcial</span>
                  </label>
                  <span className="text-[11px] text-[#a69d88]">Falta justificada</span>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <label htmlFor="guide-weight-partial" className="sr-only">
                    Pontos por presença parcial
                  </label>
                  <input
                    id="guide-weight-partial"
                    type="number"
                    min={0}
                    max={100}
                    disabled={!countPartial}
                    value={loyaltyConfig.partialPresencePoints}
                    onChange={(e) =>
                      onUpdateLoyaltyConfig({
                        ...loyaltyConfig,
                        partialPresencePoints: Math.max(
                          0,
                          Math.min(100, Number(e.target.value) || 0)
                        ),
                      })
                    }
                    className="min-h-[38px] w-full rounded-lg border border-[#3a2d10] bg-black px-3 text-sm font-semibold text-[#f5dc8e] tabular-nums focus:border-[#d9b24c] focus:outline-none disabled:opacity-40"
                  />
                  <span className="shrink-0 text-xs text-[#c8bfa8]">pts</span>
                </div>
              </div>

              {/* Convidado confirmado */}
              <div className="rounded-xl border border-[#2f2510] bg-black/80 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="guide-weight-guests-toggle"
                    className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#f5efe0]"
                  >
                    <input
                      id="guide-weight-guests-toggle"
                      type="checkbox"
                      checked={countGuests}
                      onChange={(e) =>
                        onUpdateLoyaltyConfig({
                          ...loyaltyConfig,
                          countGuests: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#d9b24c]"
                    />
                    <span>Convidado confirmado</span>
                  </label>
                  <span className="text-[11px] text-[#a69d88]">Por comparecido</span>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <label htmlFor="guide-weight-guests" className="sr-only">
                    Pontos por convidado confirmado
                  </label>
                  <input
                    id="guide-weight-guests"
                    type="number"
                    min={0}
                    max={100}
                    disabled={!countGuests}
                    value={loyaltyConfig.guestPoints}
                    onChange={(e) =>
                      onUpdateLoyaltyConfig({
                        ...loyaltyConfig,
                        guestPoints: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      })
                    }
                    className="min-h-[38px] w-full rounded-lg border border-[#3a2d10] bg-black px-3 text-sm font-semibold text-[#f5dc8e] tabular-nums focus:border-[#d9b24c] focus:outline-none disabled:opacity-40"
                  />
                  <span className="shrink-0 text-xs text-[#c8bfa8]">pts</span>
                </div>
              </div>
            </div>
          </section>

          <RankingDashboardPanel
            calendarYear={calendarYear}
            studyCadence={studyCadence}
            studyWeekday={studyWeekday}
            couples={couples}
            events={events}
            attendance={attendance}
            readingProgress={readingProgress}
            loyaltyConfig={loyaltyConfig}
            isAdmin={true}
            onOpenAttendanceForEvent={(eventId) => onOpenAttendance(eventId)}
            embedded={true}
          />
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 1: PAINEL GERAL DO GUIA (Section 8)                           */}
      {/* ================================================================ */}
      {activeTab === 'painel' && (
        <div className="space-y-5" data-testid="guide-dashboard-panel">
          {/* 5-metric Overview Strip */}
          <section
            aria-label="Indicadores do Painel do Guia"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          >
            <button
              type="button"
              onClick={onOpenMembers}
              className="gp-card rounded-xl border p-3.5 text-left transition-colors hover:border-[#d9b24c]"
            >
              <p className="text-[11px] font-medium text-[#c8bfa8]">Casais cadastrados</p>
              <p className="font-sans mt-1 text-2xl font-semibold tracking-tight text-[#f5dc8e] tabular-nums">
                {summary.couplesCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#a69d88] tabular-nums">
                {summary.activeCouplesCount} ativos
              </p>
            </button>

            <button
              type="button"
              onClick={onOpenMembers}
              className="gp-card rounded-xl border p-3.5 text-left transition-colors hover:border-[#d9b24c]"
            >
              <p className="text-[11px] font-medium text-[#c8bfa8]">Membros e familiares</p>
              <p className="font-sans mt-1 text-2xl font-semibold tracking-tight text-[#f5efe0] tabular-nums">
                {summary.totalPeopleCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#a69d88] tabular-nums">
                +{summary.familyMembersCount} filhos/família
              </p>
            </button>

            <button
              type="button"
              onClick={() => onOpenAttendance()}
              className="gp-card rounded-xl border p-3.5 text-left transition-colors hover:border-[#d9b24c]"
            >
              <p className="text-[11px] font-medium text-[#c8bfa8]">Presenças e faltas</p>
              <p className="font-sans mt-1 text-2xl font-semibold tracking-tight text-[#72e0a1] tabular-nums">
                {summary.totalPresences}
                <span className="text-base font-normal text-[#a69d88]">
                  {' '}
                  / {summary.totalAbsences}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#a69d88] tabular-nums">
                {summary.attendanceRatePct}% frequência
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('reunioes')}
              className="gp-card rounded-xl border p-3.5 text-left transition-colors hover:border-[#d9b24c]"
            >
              <p className="text-[11px] font-medium text-[#c8bfa8]">Eventos programados</p>
              <p className="font-sans mt-1 text-2xl font-semibold tracking-tight text-[#f5dc8e] tabular-nums">
                {summary.scheduledEventsCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#a69d88]">
                {getStudyCadenceBadgeLabel(studyCadence, studyWeekday)} · {calendarYear}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('acoes')}
              className="gp-card rounded-xl border p-3.5 text-left transition-colors hover:border-[#d9b24c]"
            >
              <p className="text-[11px] font-medium text-[#c8bfa8]">Ações do grupo</p>
              <p className="font-sans mt-1 text-2xl font-semibold tracking-tight text-[#f5efe0] tabular-nums">
                {summary.actionsPlannedCount + summary.actionsPendingCount}
                <span className="text-base font-normal text-[#72e0a1]">
                  {' '}
                  · {summary.actionsCompletedCount} ok
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#a69d88]">Planejadas · realizadas</p>
            </button>
          </section>

          {/* Current Leadership Strip */}
          <section
            aria-label="Responsáveis atuais pela liderança"
            className="gp-card flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="grid flex-1 gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#8f6f22] bg-black text-[#d9b24c]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#d9b24c]">
                    Guia do Grupo
                  </p>
                  <p className="truncate text-sm font-semibold text-[#f5efe0]">
                    {summary.currentGuia?.name || 'Não definido'}
                  </p>
                  <p className="text-xs text-[#c8bfa8]">
                    {summary.currentGuia?.periodStart
                      ? `Desde ${summary.currentGuia.periodStart}`
                      : ''}
                    {summary.currentGuia?.phone ? ` · ${summary.currentGuia.phone}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#4a3a14] bg-black text-[#ffc069]">
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#ffc069]">
                    Aprendiz do Guia
                  </p>
                  <p className="truncate text-sm font-semibold text-[#f5efe0]">
                    {summary.currentAprendiz?.name || 'A definir'}
                  </p>
                  <p className="text-xs text-[#c8bfa8]">
                    {summary.currentAprendiz?.periodStart
                      ? `Desde ${summary.currentAprendiz.periodStart}`
                      : ''}
                    {summary.currentAprendiz?.phone ? ` · ${summary.currentAprendiz.phone}` : ''}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('lideranca')}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-[#4a3a14] bg-black px-3.5 py-1.5 text-xs font-medium text-[#f5dc8e] transition-colors hover:border-[#d9b24c]"
            >
              Gerenciar liderança
            </button>
          </section>

          {/* 2-Column Operational Dashboard */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left 6 cols: Upcoming Meetings */}
            <section
              aria-label="Próximas reuniões do grupo"
              className="gp-card rounded-xl border p-5 lg:col-span-6"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#2b220d] pb-3">
                <h2 className="font-serif-display flex items-center gap-2 text-xl font-bold text-[#f5dc8e]">
                  <CalendarDays className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
                  <span>Próximas Reuniões</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('reunioes')}
                  className="text-xs font-medium text-[#d9b24c] hover:text-[#f5dc8e]"
                >
                  Planejar
                </button>
              </div>

              <ul className="mt-3 divide-y divide-[#241c0c]">
                {summary.upcomingMeetings.map((evt) => (
                  <li
                    key={evt.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#f5efe0]">{evt.title}</p>
                      <p className="mt-0.5 text-xs text-[#c8bfa8] tabular-nums">
                        <span className="font-semibold text-[#ffc069]">
                          {formatShortDate(evt.date)}
                        </span>{' '}
                        · {evt.time || '20:00'}
                        {evt.host ? ` · Anfitrião: ${evt.host}` : ''}
                        {evt.minister ? ` · Min.: ${evt.minister}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectEvent(evt)}
                      className="shrink-0 rounded-lg border border-[#4a3a14] bg-black px-2.5 py-1 text-xs font-medium text-[#f5dc8e] hover:border-[#d9b24c]"
                    >
                      Detalhes
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {/* Right 6 cols: Upcoming Birthdays */}
            <section
              aria-label="Próximos aniversariantes selecionados"
              className="gp-card rounded-xl border p-5 lg:col-span-6"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#2b220d] pb-3">
                <h2 className="font-serif-display flex items-center gap-2 text-xl font-bold text-[#f5dc8e]">
                  <Cake className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
                  <span>Próximos Aniversariantes</span>
                </h2>
                <button
                  type="button"
                  onClick={onOpenBirthdays}
                  className="text-xs font-medium text-[#d9b24c] hover:text-[#f5dc8e]"
                >
                  Ver todos
                </button>
              </div>

              {summary.upcomingBirthdays.length === 0 ? (
                <p className="py-5 text-center text-xs text-[#c8bfa8]">
                  Nenhum aniversariante selecionado para exibição no calendário.
                </p>
              ) : (
                <ul className="mt-2.5 divide-y divide-[#241c0c]">
                  {summary.upcomingBirthdays.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 py-2 text-xs tabular-nums"
                    >
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span className="font-semibold text-[#ffc069]">
                          {pad2(item.day)}/{pad2(item.month)}
                        </span>
                        <span className="truncate text-sm font-medium text-[#f5efe0]">
                          {formatFirstNamesDisplay(item.name)}
                        </span>
                      </div>
                      <span className="shrink-0 text-[#c8bfa8]">
                        {item.daysUntil === 0
                          ? 'Hoje'
                          : item.daysUntil === 1
                            ? 'Amanhã'
                            : `em ${item.daysUntil}d`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 2: PLANEJAMENTO E ORGANIZAÇÃO DAS REUNIÕES (Section 4)       */}
      {/* ================================================================ */}
      {activeTab === 'reunioes' && (
        <div className="space-y-5" data-testid="guide-meetings-planner">
          <section className="gp-card rounded-xl border p-5 sm:p-6">
            <div className="border-b border-[#2b220d] pb-3">
              <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
                Planejar e Gerar Próximas Reuniões
              </h2>
              <p className="mt-1 text-xs text-[#c8bfa8] sm:text-sm">
                Configure a frequência (semanal, quinzenal, mensal ou personalizada) e defina tema,
                texto bíblico, ministração, anfitrião, lanche e atividades especiais.
              </p>
            </div>

            <form onSubmit={handleGenerateMeetings} className="mt-4 space-y-4">
              {/* Row 1: Frequency, Start Date, Count, Time, Category */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label htmlFor="plan-freq" className="mb-1 block text-xs text-[#f5efe0]">
                    Frequência
                  </label>
                  <select
                    id="plan-freq"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as MeetingFrequency)}
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none sm:text-sm"
                  >
                    <option value="weekly">Semanal</option>
                    <option value="biweekly">Quinzenal (15 dias)</option>
                    <option value="monthly">Mensal (30 dias)</option>
                    <option value="custom">Personalizada</option>
                  </select>
                </div>

                {frequency === 'custom' && (
                  <div>
                    <label htmlFor="plan-custom-days" className="mb-1 block text-xs text-[#f5efe0]">
                      A cada (dias)
                    </label>
                    <input
                      id="plan-custom-days"
                      type="number"
                      min={1}
                      max={90}
                      value={customIntervalDays}
                      onChange={(e) =>
                        setCustomIntervalDays(Math.max(1, Number(e.target.value) || 15))
                      }
                      className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="plan-start-date" className="mb-1 block text-xs text-[#f5efe0]">
                    Data inicial ({calendarYear})
                  </label>
                  <input
                    id="plan-start-date"
                    type="date"
                    min={`${calendarYear}-01-01`}
                    max={`${calendarYear}-12-31`}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="plan-count" className="mb-1 block text-xs text-[#f5efe0]">
                    Quantidade (até 52)
                  </label>
                  <input
                    id="plan-count"
                    type="number"
                    min={1}
                    max={52}
                    value={meetingCount}
                    onChange={(e) =>
                      setMeetingCount(Math.max(1, Math.min(52, Number(e.target.value) || 1)))
                    }
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="plan-time" className="mb-1 block text-xs text-[#f5efe0]">
                    Horário
                  </label>
                  <input
                    id="plan-time"
                    type="time"
                    value={meetingTime}
                    onChange={(e) => setMeetingTime(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                {frequency !== 'custom' && (
                  <div>
                    <label htmlFor="plan-category" className="mb-1 block text-xs text-[#f5efe0]">
                      Tipo de encontro
                    </label>
                    <select
                      id="plan-category"
                      value={meetingCategory}
                      onChange={(e) => {
                        const next = e.target.value as EventCategory;
                        setMeetingCategory(next);
                        if (next === 'study') setMeetingLabel('Estudo');
                        if (next === 'fellowship') setMeetingLabel('Confraternização');
                        if (next === 'birthday') setMeetingLabel('Aniversariantes');
                      }}
                      className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                    >
                      <option value="study">Estudo de casais</option>
                      <option value="fellowship">Confraternização</option>
                      <option value="birthday">Aniversariantes</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Row 2: Theme, Bible text, Ministration */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="plan-title" className="mb-1 block text-xs text-[#f5efe0]">
                    Tema da reunião *
                  </label>
                  <input
                    id="plan-title"
                    type="text"
                    value={meetingTitle}
                    onChange={(e) => {
                      setMeetingTitle(e.target.value);
                      if (meetingError) setMeetingError('');
                    }}
                    placeholder="Ex: Unidade e Oração no Lar"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="plan-verse" className="mb-1 block text-xs text-[#f5efe0]">
                    Texto bíblico
                  </label>
                  <input
                    id="plan-verse"
                    type="text"
                    value={meetingVerseRef}
                    onChange={(e) => setMeetingVerseRef(e.target.value)}
                    placeholder="Ex: Eclesiastes 4:9-12"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="plan-minister" className="mb-1 block text-xs text-[#f5efe0]">
                    Responsável pela ministração
                  </label>
                  <input
                    id="plan-minister"
                    type="text"
                    list="gp-couples-datalist"
                    value={meetingMinister}
                    onChange={(e) => setMeetingMinister(e.target.value)}
                    placeholder="Nome ou casal ministrante"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 3: Host, Address, Guide & Apprentice */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="plan-host" className="mb-1 block text-xs text-[#f5efe0]">
                    Casal anfitrião
                  </label>
                  <input
                    id="plan-host"
                    type="text"
                    list="gp-couples-datalist"
                    value={meetingHost}
                    onChange={(e) => setMeetingHost(e.target.value)}
                    placeholder="Ex: Adenilson e Nauara"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="plan-location" className="mb-1 block text-xs text-[#f5efe0]">
                    Endereço / Local
                  </label>
                  <input
                    id="plan-location"
                    type="text"
                    value={meetingLocation}
                    onChange={(e) => setMeetingLocation(e.target.value)}
                    placeholder="Casa anfitriã ou salão"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="plan-guide" className="mb-1 block text-xs text-[#f5efe0]">
                    Guia
                  </label>
                  <input
                    id="plan-guide"
                    type="text"
                    value={meetingGuideName}
                    onChange={(e) => setMeetingGuideName(e.target.value)}
                    placeholder="Nome do Guia"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="plan-apprentice" className="mb-1 block text-xs text-[#f5efe0]">
                    Aprendiz
                  </label>
                  <input
                    id="plan-apprentice"
                    type="text"
                    value={meetingApprenticeName}
                    onChange={(e) => setMeetingApprenticeName(e.target.value)}
                    placeholder="Nome do Aprendiz"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 4: Snack, Special Activity, Notes */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="plan-snack" className="mb-1 block text-xs text-[#f5efe0]">
                    Lanche ou confraternização
                  </label>
                  <input
                    id="plan-snack"
                    type="text"
                    value={meetingSnack}
                    onChange={(e) => setMeetingSnack(e.target.value)}
                    placeholder="Ex: Café partilhado / bolo"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="plan-activity" className="mb-1 block text-xs text-[#f5efe0]">
                    Atividades especiais
                  </label>
                  <input
                    id="plan-activity"
                    type="text"
                    value={meetingSpecialActivity}
                    onChange={(e) => setMeetingSpecialActivity(e.target.value)}
                    placeholder="Ex: Dinâmica de casais / oração"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="plan-notes" className="mb-1 block text-xs text-[#f5efe0]">
                    Observações
                  </label>
                  <input
                    id="plan-notes"
                    type="text"
                    value={meetingNotes}
                    onChange={(e) => setMeetingNotes(e.target.value)}
                    placeholder="Avisos importantes"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
              </div>

              <datalist id="gp-couples-datalist">
                {couples.map((c) => (
                  <option key={c.id} value={getCoupleFirstNames(c)} />
                ))}
              </datalist>

              {/* Preview of generated dates */}
              <div className="rounded-xl border border-[#3a2d10] bg-black/75 p-3.5">
                <p className="text-xs font-medium text-[#d9b24c]">
                  Datas previstas para geração ({previewDates.length}):
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {previewDates.map((d) => (
                    <span
                      key={d}
                      className="rounded-md border border-[#4a3a14] bg-black px-2.5 py-1 text-xs text-[#f5dc8e] tabular-nums"
                    >
                      {formatShortDate(d)}
                    </span>
                  ))}
                </div>
              </div>

              {meetingError && (
                <p role="alert" className="text-xs text-[#ffc069]">
                  {meetingError}
                </p>
              )}
              {meetingFeedback && (
                <p role="status" className="text-xs text-[#72e0a1]">
                  {meetingFeedback}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black transition-colors hover:bg-[#f2d98c]"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Gerar reuniões no calendário</span>
                </button>
              </div>
            </form>
          </section>

          {/* Upcoming Meetings Schedule */}
          <section className="gp-card rounded-xl border p-5 sm:p-6">
            <h3 className="font-serif-display text-xl font-bold text-[#f5dc8e]">
              Programação das Próximas Reuniões
            </h3>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {upcomingOrganizedMeetings.map((evt) => (
                <article
                  key={evt.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[#3a2d10] bg-black/75 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="font-semibold text-[#ffc069]">
                        {formatShortDate(evt.date)} · {evt.time || '20:00'}
                      </span>
                      <span className="text-[#c8bfa8]">{evt.label}</span>
                    </div>
                    <h4 className="mt-1 text-sm font-semibold text-[#f5efe0]">{evt.title}</h4>
                    <div className="mt-2 space-y-1 text-xs text-[#c8bfa8]">
                      {evt.location && (
                        <p className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                          <span>{evt.location}</span>
                        </p>
                      )}
                      {evt.host && (
                        <p className="inline-flex items-center gap-1.5 pl-0">
                          <Users className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                          <span>Anfitrião: {evt.host}</span>
                        </p>
                      )}
                      {evt.minister && (
                        <p className="inline-flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                          <span>Ministração: {evt.minister}</span>
                        </p>
                      )}
                      {evt.snack && (
                        <p className="inline-flex items-center gap-1.5">
                          <Utensils className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                          <span>Lanche: {evt.snack}</span>
                        </p>
                      )}
                      {evt.specialActivity && (
                        <p className="inline-flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-[#ffc069]" aria-hidden="true" />
                          <span>Atividade: {evt.specialActivity}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end border-t border-[#241c0c] pt-2">
                    <button
                      type="button"
                      onClick={() => onSelectEvent(evt)}
                      className="rounded-lg border border-[#4a3a14] px-3 py-1 text-xs font-medium text-[#f5dc8e] hover:border-[#d9b24c]"
                    >
                      Editar detalhes
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 3: PLANEJAMENTO DE AÇÕES PARA FORTALECER O GRUPO (Section 7) */}
      {/* ================================================================ */}
      {activeTab === 'acoes' && (
        <div className="space-y-5" data-testid="guide-actions-panel">
          <section className="gp-card rounded-xl border p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#2b220d] pb-3">
              <div>
                <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
                  {editingActionId
                    ? 'Editar ação de fortalecimento'
                    : 'Planejar Ação para Fortalecer o Grupo'}
                </h2>
                <p className="mt-1 text-xs text-[#c8bfa8] sm:text-sm">
                  Organize visitas, encontros de comunhão, momentos de oração, acolhimento e
                  integração das famílias.
                </p>
              </div>
              {editingActionId && (
                <button
                  type="button"
                  onClick={resetActionForm}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#4a3a14] px-3 py-1.5 text-xs text-[#c8bfa8] hover:text-[#f5dc8e]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cancelar edição</span>
                </button>
              )}
            </div>

            <form onSubmit={handleActionSubmit} className="mt-4 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label htmlFor="action-title" className="mb-1 block text-xs text-[#f5efe0]">
                    Título da ação *
                  </label>
                  <input
                    id="action-title"
                    type="text"
                    value={actionTitle}
                    onChange={(e) => {
                      setActionTitle(e.target.value);
                      if (actionError) setActionError('');
                    }}
                    placeholder="Ex: Visita de acolhimento ao casal"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="action-category" className="mb-1 block text-xs text-[#f5efe0]">
                    Categoria
                  </label>
                  <select
                    id="action-category"
                    value={actionCategory}
                    onChange={(e) => setActionCategory(e.target.value as GroupActionCategory)}
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                  >
                    {(Object.keys(ACTION_CATEGORY_LABELS) as GroupActionCategory[]).map((key) => (
                      <option key={key} value={key}>
                        {ACTION_CATEGORY_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="action-date" className="mb-1 block text-xs text-[#f5efe0]">
                    Data
                  </label>
                  <input
                    id="action-date"
                    type="date"
                    value={actionDate}
                    onChange={(e) => setActionDate(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="action-responsible" className="mb-1 block text-xs text-[#f5efe0]">
                    Responsável
                  </label>
                  <input
                    id="action-responsible"
                    type="text"
                    value={actionResponsible}
                    onChange={(e) => setActionResponsible(e.target.value)}
                    placeholder="Ex: Guia e Aprendiz"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="action-couple" className="mb-1 block text-xs text-[#f5efe0]">
                    Casal envolvido (opcional)
                  </label>
                  <select
                    id="action-couple"
                    value={actionCoupleId}
                    onChange={(e) => {
                      setActionCoupleId(e.target.value);
                      const found = couples.find((c) => c.id === e.target.value);
                      if (found) setActionAudience(getCoupleFirstNames(found));
                    }}
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                  >
                    <option value="">Público geral / vários casais</option>
                    {couples.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getCoupleFirstNames(c)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="action-audience" className="mb-1 block text-xs text-[#f5efe0]">
                    Casal ou público envolvido
                  </label>
                  <input
                    id="action-audience"
                    type="text"
                    value={actionAudience}
                    onChange={(e) => setActionAudience(e.target.value)}
                    placeholder="Ex: Todos os casais / Novos membros"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="action-objective" className="mb-1 block text-xs text-[#f5efe0]">
                    Objetivo da ação *
                  </label>
                  <input
                    id="action-objective"
                    type="text"
                    value={actionObjective}
                    onChange={(e) => {
                      setActionObjective(e.target.value);
                      if (actionError) setActionError('');
                    }}
                    placeholder="Ex: Fortalecer amizade, orar pela família e incentivar presença"
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="action-status" className="mb-1 block text-xs text-[#f5efe0]">
                    Situação
                  </label>
                  <select
                    id="action-status"
                    value={actionStatus}
                    onChange={(e) => setActionStatus(e.target.value as ActionStatus)}
                    className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                  >
                    <option value="planejada">Planejada</option>
                    <option value="pendente">Pendente</option>
                    <option value="realizada">Realizada</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="action-outcome" className="mb-1 block text-xs text-[#c8bfa8]">
                  Resultado / Observações (opcional)
                </label>
                <input
                  id="action-outcome"
                  type="text"
                  value={actionOutcome}
                  onChange={(e) => setActionOutcome(e.target.value)}
                  placeholder="Anote como foi a ação ou próximos passos"
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14]/80 bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              {actionError && (
                <p role="alert" className="text-xs text-[#ffc069]">
                  {actionError}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
                >
                  {editingActionId ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Salvar ação</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Cadastrar ação</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* Actions List & History */}
          <section className="gp-card rounded-xl border p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2b220d] pb-3">
              <div>
                <h3 className="font-serif-display text-xl font-bold text-[#f5dc8e]">
                  Histórico e Próximas Ações ({filteredActions.length})
                </h3>
              </div>
              <div
                role="group"
                aria-label="Filtrar ações por situação"
                className="flex flex-wrap items-center gap-1 rounded-lg border border-[#4a3a14] bg-black p-1"
              >
                {(
                  [
                    { value: 'all', label: 'Todas' },
                    { value: 'planejada', label: 'Planejadas' },
                    { value: 'pendente', label: 'Pendentes' },
                    { value: 'realizada', label: 'Realizadas' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={actionFilter === opt.value}
                    onClick={() => setActionFilter(opt.value)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      actionFilter === opt.value
                        ? 'bg-[#d9b24c] text-black'
                        : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredActions.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#c8bfa8]">
                Nenhuma ação encontrada para o filtro selecionado.
              </p>
            ) : (
              <ul className="mt-4 space-y-3" data-testid="group-actions-list">
                {filteredActions.map((act) => (
                  <li
                    key={act.id}
                    className="rounded-xl border border-[#3a2d10] bg-black/75 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${ACTION_STATUS_CLASSES[act.status]}`}
                          >
                            {ACTION_STATUS_LABELS[act.status]}
                          </span>
                          <span className="font-medium text-[#d9b24c]">
                            {ACTION_CATEGORY_LABELS[act.category]}
                          </span>
                          <span className="text-[#a69d88] tabular-nums">
                            · {formatShortDate(act.date)}
                          </span>
                        </div>
                        <h4 className="text-base font-semibold text-[#f5efe0]">{act.title}</h4>
                        <p className="text-xs text-[#f5efe0]/90">{act.objective}</p>
                        <p className="text-xs text-[#c8bfa8]">
                          Público: <strong className="text-[#f5efe0]">{act.targetAudience}</strong>{' '}
                          · Responsável:{' '}
                          <strong className="text-[#f5efe0]">{act.responsible}</strong>
                        </p>
                        {act.outcome && (
                          <p className="text-xs text-[#72e0a1]">Resultado: {act.outcome}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`Alterar situação de ${act.title}`}
                          value={act.status}
                          onChange={(e) =>
                            onUpdateActionStatus(act.id, e.target.value as ActionStatus)
                          }
                          className="h-8 rounded-lg border border-[#4a3a14] bg-black px-2 text-xs text-[#f5dc8e] focus:border-[#d9b24c] focus:outline-none"
                        >
                          <option value="planejada">Planejada</option>
                          <option value="pendente">Pendente</option>
                          <option value="realizada">Realizada</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleStartEditAction(act)}
                          aria-label={`Editar ação ${act.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAction(act.id)}
                          aria-label={`Excluir ação ${act.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] hover:border-[#ffc069] hover:text-[#ffc069]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 4: RESPONSÁVEIS PELA LIDERANÇA (Section 3)                   */}
      {/* ================================================================ */}
      {activeTab === 'lideranca' && (
        <div className="space-y-5" data-testid="guide-leadership-panel">
          {/* Current Guia & Aprendiz Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                {
                  role: 'guia' as LeadershipRole,
                  title: 'Guia do Grupo',
                  subtitle: 'Responsável principal pela condução e organização do grupo',
                  person: currentLeaders.guia,
                },
                {
                  role: 'aprendiz' as LeadershipRole,
                  title: 'Aprendiz do Guia',
                  subtitle: 'Em preparação e apoio no planejamento e condução das reuniões',
                  person: currentLeaders.aprendiz,
                },
              ] as const
            ).map(({ role, title, subtitle, person }) => (
              <article key={role} className="gp-card rounded-xl border p-5">
                <div className="flex items-start justify-between gap-2 border-b border-[#2b220d] pb-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#d9b24c]">
                      {title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#c8bfa8]">{subtitle}</p>
                  </div>
                </div>

                {person ? (
                  <div className="mt-3 space-y-2.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
                        {person.name}
                      </p>
                      {person.coupleId && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#1e7f46]/60 bg-black px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#72e0a1]">
                          <UserCheck className="h-3 w-3" aria-hidden="true" />
                          Membro do grupo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#f5efe0]">
                      Telefone:{' '}
                      <span className="text-[#c8bfa8]">{person.phone || 'Não informado'}</span>
                    </p>
                    <p className="text-xs text-[#f5efe0]">
                      Período:{' '}
                      <span className="text-[#ffc069]">
                        {person.periodStart}
                        {person.periodEnd ? ` até ${person.periodEnd}` : ' — atual'}
                      </span>
                    </p>
                    {person.historyNotes && (
                      <p className="rounded-lg border border-[#2c220d] bg-black p-2.5 text-xs leading-relaxed text-[#c8bfa8]">
                        {person.historyNotes}
                      </p>
                    )}

                    {/* Direct Group Member Selector */}
                    {leadershipMemberOptions.length > 0 && (
                      <div className="rounded-lg border border-[#3a2d10] bg-black p-2.5">
                        <label
                          htmlFor={`quick-select-${role}`}
                          className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#d9b24c]"
                        >
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            Escolher membro do grupo para {role === 'guia' ? 'Líder (Guia)' : 'Aprendiz'}
                          </span>
                        </label>
                        <select
                          id={`quick-select-${role}`}
                          data-testid={`leadership-member-select-${role}`}
                          value={person.memberKey ?? ''}
                          onChange={(e) => handleQuickAssignGroupMember(role, e.target.value)}
                          className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-2.5 py-1.5 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                        >
                          <option value="">Selecionar casal ou membro cadastrado...</option>
                          {coupleMemberOptions.length > 0 && (
                            <optgroup label="Casais do grupo">
                              {coupleMemberOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {individualMemberOptions.length > 0 && (
                            <optgroup label="Membros individuais">
                              {individualMemberOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditLeader(person)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs font-medium text-[#f5dc8e] hover:border-[#d9b24c]"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Editar dados</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openSubstituteLeader(role)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#8f6f22]/70 bg-black px-3 py-1.5 text-xs font-medium text-[#ffc069] hover:border-[#d9b24c]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Registrar substituição</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {leadershipMemberOptions.length > 0 && (
                      <div className="rounded-lg border border-[#3a2d10] bg-black p-2.5">
                        <label
                          htmlFor={`quick-select-${role}`}
                          className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#d9b24c]"
                        >
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            Escolher membro do grupo para {role === 'guia' ? 'Líder (Guia)' : 'Aprendiz'}
                          </span>
                        </label>
                        <select
                          id={`quick-select-${role}`}
                          data-testid={`leadership-member-select-${role}`}
                          value=""
                          onChange={(e) => handleQuickAssignGroupMember(role, e.target.value)}
                          className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-2.5 py-1.5 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                        >
                          <option value="">Selecionar casal ou membro cadastrado...</option>
                          {coupleMemberOptions.length > 0 && (
                            <optgroup label="Casais do grupo">
                              {coupleMemberOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {individualMemberOptions.length > 0 && (
                            <optgroup label="Membros individuais">
                              {individualMemberOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>
                    )}
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => openSubstituteLeader(role)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Definir {title} manualmente</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>

          {/* Inline Leader Edit / Substitution Form */}
          {(editingLeaderId || substitutingRole) && (
            <section className="gp-card rounded-xl border border-[#d9b24c]/70 p-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#2b220d] pb-3">
                <h3 className="font-serif-display text-xl font-bold text-[#f5dc8e]">
                  {editingLeaderId
                    ? 'Atualizar dados do responsável'
                    : `Registrar novo ${substitutingRole === 'guia' ? 'Guia do Grupo' : 'Aprendiz do Guia'}`}
                </h3>
                <button
                  type="button"
                  onClick={closeLeaderEditor}
                  aria-label="Fechar edição de liderança"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] hover:text-[#f5dc8e]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSaveLeader} className="mt-4 space-y-3">
                {leadershipMemberOptions.length > 0 && (
                  <div>
                    <label
                      htmlFor="leader-member-picker"
                      className="mb-1 block text-xs font-medium text-[#d9b24c]"
                    >
                      Escolher membro cadastrado no grupo (preenche nome e telefone)
                    </label>
                    <select
                      id="leader-member-picker"
                      value={leaderMemberKey}
                      onChange={(e) => handleSelectMemberInForm(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                    >
                      <option value="">Outro / digitar manualmente abaixo</option>
                      {coupleMemberOptions.length > 0 && (
                        <optgroup label="Casais do grupo">
                          {coupleMemberOptions.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {individualMemberOptions.length > 0 && (
                        <optgroup label="Membros individuais">
                          {individualMemberOptions.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="leader-name" className="mb-1 block text-xs text-[#f5efe0]">
                      Nome completo *
                    </label>
                    <input
                      id="leader-name"
                      type="text"
                      value={leaderName}
                      onChange={(e) => {
                        setLeaderName(e.target.value);
                        if (leaderError) setLeaderError('');
                      }}
                      className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="leader-phone" className="mb-1 block text-xs text-[#f5efe0]">
                      Telefone / WhatsApp
                    </label>
                    <input
                      id="leader-phone"
                      type="tel"
                      value={leaderPhone}
                      onChange={(e) => setLeaderPhone(e.target.value)}
                      placeholder="(00) 99999-9999"
                      className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="leader-period" className="mb-1 block text-xs text-[#f5efe0]">
                      Início do período
                    </label>
                    <input
                      id="leader-period"
                      type="text"
                      value={leaderPeriodStart}
                      onChange={(e) => setLeaderPeriodStart(e.target.value)}
                      placeholder={`Ex: Jan/${calendarYear}`}
                      className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="leader-notes" className="mb-1 block text-xs text-[#f5efe0]">
                    Histórico de atuação e preparação
                  </label>
                  <textarea
                    id="leader-notes"
                    rows={2}
                    value={leaderNotes}
                    onChange={(e) => setLeaderNotes(e.target.value)}
                    placeholder="Atividades conduzidas, preparo para liderança, substituições..."
                    className="w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                {leaderError && (
                  <p role="alert" className="text-xs text-[#ffc069]">
                    {leaderError}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeLeaderEditor}
                    className="rounded-lg border border-[#4a3a14] px-4 py-2 text-xs text-[#c8bfa8] hover:text-[#f5efe0]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#d9b24c] px-5 py-2 text-xs font-semibold text-black hover:bg-[#f2d98c]"
                  >
                    Salvar liderança
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Apprentice Permissions & Meeting Responsibilities */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="gp-card rounded-xl border p-5">
              <h3 className="font-serif-display text-xl font-bold text-[#f5dc8e]">
                Permissões do Aprendiz
              </h3>
              <p className="mt-1 text-xs text-[#c8bfa8]">
                Defina em quais áreas o Aprendiz participa junto ao Guia.
              </p>

              <div className="mt-3 space-y-2.5">
                {(
                  [
                    {
                      key: 'canPlanMeetings' as const,
                      label: 'Planejar e organizar reuniões',
                      desc: 'Ajudar na agenda, temas, anfitriões e escala de ministração.',
                    },
                    {
                      key: 'canPlanActions' as const,
                      label: 'Planejar ações de fortalecimento do grupo',
                      desc: 'Organizar comunhões, orações e atividades com as famílias.',
                    },
                    {
                      key: 'canTakeAttendance' as const,
                      label: 'Registrar frequência e convidados',
                      desc: 'Registrar presenças, faltas e convidados nas reuniões.',
                    },
                  ] as const
                ).map((perm) => (
                  <label
                    key={perm.key}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#2c220d] bg-black/70 p-3 hover:border-[#8f6f22]"
                  >
                    <input
                      type="checkbox"
                      checked={leadership.apprenticePermissions[perm.key]}
                      onChange={() => handleTogglePermission(perm.key)}
                      className="mt-0.5 h-4 w-4 accent-[#d9b24c]"
                    />
                    <div>
                      <p className="text-xs font-semibold text-[#f5efe0]">{perm.label}</p>
                      <p className="text-[11px] text-[#c8bfa8]">{perm.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </section>

            <section className="gp-card flex flex-col justify-between gap-4 rounded-xl border p-5">
              <div>
                <h3 className="font-serif-display text-xl font-bold text-[#f5dc8e]">
                  Responsabilidades nas Reuniões
                </h3>
                <p className="mt-1 text-xs text-[#c8bfa8]">
                  Alinhamento entre Guia e Aprendiz para condução e organização das reuniões.
                </p>
                <label htmlFor="leadership-resp-note" className="sr-only">
                  Responsabilidades nas reuniões
                </label>
                <textarea
                  id="leadership-resp-note"
                  rows={4}
                  value={leadership.meetingResponsibilitiesNote ?? ''}
                  onChange={(e) =>
                    onUpdateLeadership({
                      ...leadership,
                      meetingResponsibilitiesNote: e.target.value,
                    })
                  }
                  className="mt-3 w-full rounded-lg border border-[#4a3a14] bg-black p-3 text-xs leading-relaxed text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              {/* Historical log of leaders & substitutions */}
              <div className="border-t border-[#2b220d] pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#d9b24c]">
                  Histórico de Atuação e Substituições
                </h4>
                <ul className="mt-2 divide-y divide-[#20190a] text-xs">
                  {leadership.leaders.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-2 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#f5efe0]">
                          {item.name}{' '}
                          <span className="text-[#d9b24c]">
                            ({item.role === 'guia' ? 'Guia' : 'Aprendiz'})
                          </span>
                          {item.isCurrent && (
                            <span className="ml-1.5 text-[10px] font-semibold text-[#72e0a1]">
                              · Atual
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#a69d88]">
                          <Clock className="mr-1 inline h-3 w-3" aria-hidden="true" />
                          {item.periodStart}
                          {item.periodEnd ? ` — ${item.periodEnd}` : ' — atual'}
                        </p>
                      </div>
                      {!item.isCurrent && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLeadership({
                              ...leadership,
                              leaders: leadership.leaders.filter((l) => l.id !== item.id),
                            })
                          }
                          aria-label={`Remover registro histórico de ${item.name}`}
                          className="text-[#a69d88] hover:text-[#ffc069]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        </div>
      )}

      <ConfirmRestoreModal
        open={confirmRestoreWeights}
        title="Deseja restaurar a pontuação padrão?"
        description="Os critérios de pontuação (Presença do casal, Presença parcial e Convidado confirmado) voltarão aos valores originais do sistema."
        warningText="As alterações personalizadas de pontos serão substituídas pelos padrões."
        confirmLabel="Sim, restaurar padrão"
        onConfirm={() => {
          onUpdateLoyaltyConfig({
            ...DEFAULT_LOYALTY_CONFIG,
            bonusItems: DEFAULT_LOYALTY_CONFIG.bonusItems.map((b) => ({ ...b })),
          });
          setConfirmRestoreWeights(false);
        }}
        onCancel={() => setConfirmRestoreWeights(false)}
      />
    </div>
  );
}

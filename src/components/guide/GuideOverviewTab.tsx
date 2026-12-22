import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BellRing,
  BookOpen,
  Cake,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Edit3,
  ExternalLink,
  HeartHandshake,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ActionStatus,
  ApprenticePermissions,
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  GroupAction,
  GroupActionCategory,
  GroupCouple,
  LeadershipConfig,
  LeadershipPerson,
  LeadershipRole,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../../types/calendar';
import { formatShortDate, pad2 } from '../../utils/calendarMath';
import {
  computeGuideOverviewMetrics,
  computeMonthlyGroupEvolution,
  getWeekdayPtBr,
} from '../../utils/guidePlannerMath';
import { formatFirstNamesDisplay, getCoupleFirstNames } from '../../utils/nameFormat';
import {
  ACTION_CATEGORY_LABELS,
  buildLeadershipMemberOptions,
  getCurrentLeaders,
} from '../../utils/pastoralMath';
import { PresenceWorkspaceMode } from '../AnalyticsView';
import { FrequencyHistoryFilter } from '../FrequencyHistoryPanel';
import { MemberListFilter } from '../MembersView';

interface GuideOverviewTabProps {
  calendarYear: number;
  todayIso: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  birthdays: BirthdayMember[];
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  actions: GroupAction[];
  leadership: LeadershipConfig;
  onNavigatePlanner: (options?: {
    month?: number;
    openTheme?: boolean;
    meetingId?: string;
    studyId?: string;
  }) => void;
  onNavigateReports: () => void;
  onOpenBirthdays: () => void;
  onOpenMembersTab: (coupleId?: string, statusFilter?: MemberListFilter) => void;
  onOpenAttendanceTab: (options?: {
    eventId?: string;
    mode?: PresenceWorkspaceMode;
    coupleId?: string;
    statusFilter?: FrequencyHistoryFilter;
  }) => void;
  onSaveAction: (action: Omit<GroupAction, 'id'>, editingId: string | null) => void;
  onUpdateActionStatus: (actionId: string, status: ActionStatus) => void;
  onDeleteAction: (actionId: string) => void;
  onUpdateLeadership: (next: LeadershipConfig) => void;
}

const ACTION_STATUS_LABELS: Record<ActionStatus, string> = {
  planejada: 'Planejada',
  pendente: 'Pendente',
  realizada: 'Realizada',
};

export function GuideOverviewTab({
  calendarYear,
  todayIso,
  couples,
  events,
  attendance,
  birthdays,
  monthlyThemes,
  studies,
  actions,
  leadership,
  onNavigatePlanner,
  onNavigateReports,
  onOpenBirthdays,
  onOpenMembersTab,
  onOpenAttendanceTab,
  onSaveAction,
  onUpdateActionStatus,
  onDeleteAction,
  onUpdateLeadership,
}: GuideOverviewTabProps) {
  const metrics = useMemo(
    () =>
      computeGuideOverviewMetrics({
        year: calendarYear,
        todayIso,
        couples,
        events,
        attendance,
        birthdays,
        monthlyThemes,
        studies,
      }),
    [calendarYear, todayIso, couples, events, attendance, birthdays, monthlyThemes, studies]
  );

  const evolution = useMemo(
    () =>
      computeMonthlyGroupEvolution({
        year: calendarYear,
        couples,
        events,
        attendance,
        monthlyThemes,
      }),
    [calendarYear, couples, events, attendance, monthlyThemes]
  );

  const currentLeaders = useMemo(() => getCurrentLeaders(leadership), [leadership]);
  const leadershipMemberOptions = useMemo(
    () => buildLeadershipMemberOptions(couples),
    [couples]
  );

  const pendingActions = useMemo(
    () => actions.filter((a) => a.status !== 'realizada'),
    [actions]
  );

  // Expandable Liderança & Ações Pastorais drawer
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);

  // Action CRUD state
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [actionTitle, setActionTitle] = useState('');
  const [actionCategory, setActionCategory] = useState<GroupActionCategory>('visita');
  const [actionDate, setActionDate] = useState(todayIso);
  const [actionResponsible, setActionResponsible] = useState(
    currentLeaders.guia?.name || 'Guia do Grupo'
  );
  const [actionCoupleId, setActionCoupleId] = useState('');
  const [actionObjective, setActionObjective] = useState('');
  const [actionStatus, setActionStatus] = useState<ActionStatus>('planejada');
  const [actionError, setActionError] = useState('');

  // Leadership editing state
  const [editingLeaderId, setEditingLeaderId] = useState<string | null>(null);
  const [substitutingRole, setSubstitutingRole] = useState<LeadershipRole | null>(null);
  const [leaderMemberKey, setLeaderMemberKey] = useState('');
  const [leaderCoupleId, setLeaderCoupleId] = useState<string | undefined>(undefined);
  const [leaderName, setLeaderName] = useState('');
  const [leaderPhone, setLeaderPhone] = useState('');
  const [leaderPeriodStart, setLeaderPeriodStart] = useState(String(calendarYear));
  const [leaderNotes, setLeaderNotes] = useState('');

  const resetActionForm = () => {
    setEditingActionId(null);
    setActionTitle('');
    setActionCategory('visita');
    setActionDate(todayIso);
    setActionResponsible(currentLeaders.guia?.name || 'Guia do Grupo');
    setActionCoupleId('');
    setActionObjective('');
    setActionStatus('planejada');
    setActionError('');
  };

  const handleActionSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (actionTitle.trim().length < 2) {
      setActionError('Informe o título da ação pastoral.');
      return;
    }
    const targetCouple = couples.find((c) => c.id === actionCoupleId);
    onSaveAction(
      {
        title: actionTitle.trim(),
        category: actionCategory,
        date: actionDate || todayIso,
        responsible: actionResponsible.trim() || 'Guia do Grupo',
        targetCoupleId: actionCoupleId || undefined,
        targetAudience: targetCouple ? getCoupleFirstNames(targetCouple) : 'Todos os casais',
        objective: actionObjective.trim() || 'Acompanhamento pastoral do grupo',
        status: actionStatus,
      },
      editingActionId
    );
    resetActionForm();
  };

  const handleEditAction = (act: GroupAction) => {
    setEditingActionId(act.id);
    setActionTitle(act.title);
    setActionCategory(act.category);
    setActionDate(act.date);
    setActionResponsible(act.responsible);
    setActionCoupleId(act.targetCoupleId ?? '');
    setActionObjective(act.objective);
    setActionStatus(act.status);
    setActionError('');
    setAdminDrawerOpen(true);
  };

  const openEditLeader = (person: LeadershipPerson) => {
    setSubstitutingRole(null);
    setEditingLeaderId(person.id);
    setLeaderMemberKey(person.memberKey ?? '');
    setLeaderCoupleId(person.coupleId);
    setLeaderName(person.name);
    setLeaderPhone(person.phone);
    setLeaderPeriodStart(person.periodStart);
    setLeaderNotes(person.historyNotes);
  };

  const openSubstituteLeader = (role: LeadershipRole) => {
    setEditingLeaderId(null);
    setSubstitutingRole(role);
    setLeaderMemberKey('');
    setLeaderCoupleId(undefined);
    setLeaderName('');
    setLeaderPhone('');
    setLeaderPeriodStart(String(calendarYear));
    setLeaderNotes('');
  };

  const handleSelectMemberForLeader = (selectedKey: string) => {
    setLeaderMemberKey(selectedKey);
    const found = leadershipMemberOptions.find((opt) => opt.key === selectedKey);
    if (found) {
      setLeaderCoupleId(found.coupleId);
      setLeaderName(found.name);
      if (found.phone) setLeaderPhone(found.phone);
    }
  };

  const handleSaveLeader = (e: FormEvent) => {
    e.preventDefault();
    if (leaderName.trim().length < 2) return;

    if (editingLeaderId) {
      onUpdateLeadership({
        ...leadership,
        leaders: leadership.leaders.map((l) =>
          l.id === editingLeaderId
            ? {
                ...l,
                name: leaderName.trim(),
                phone: leaderPhone.trim(),
                periodStart: leaderPeriodStart.trim() || String(calendarYear),
                historyNotes: leaderNotes.trim(),
                coupleId: leaderCoupleId,
                memberKey: leaderMemberKey || undefined,
              }
            : l
        ),
      });
    } else if (substitutingRole) {
      const archived = leadership.leaders.map((l) =>
        l.role === substitutingRole && l.isCurrent
          ? { ...l, isCurrent: false, periodEnd: l.periodEnd || String(calendarYear) }
          : l
      );
      const created: LeadershipPerson = {
        id: `ldr-${substitutingRole}-${Date.now()}`,
        role: substitutingRole,
        name: leaderName.trim(),
        phone: leaderPhone.trim(),
        periodStart: leaderPeriodStart.trim() || String(calendarYear),
        isCurrent: true,
        historyNotes: leaderNotes.trim(),
        coupleId: leaderCoupleId,
        memberKey: leaderMemberKey || undefined,
      };
      onUpdateLeadership({ ...leadership, leaders: [created, ...archived] });
    }
    setEditingLeaderId(null);
    setSubstitutingRole(null);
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

  const strategicKpis = [
    {
      id: 'kpi-active-couples',
      label: 'Casais ativos',
      value: String(metrics.activeLinkedCouplesCount),
      sub:
        metrics.individualMembersCount > 0
          ? `+ ${metrics.individualMembersCount} individual(is) · inativos fora`
          : `${metrics.inactiveCouplesCount} afastado(s) excluído(s)`,
      tone: 'text-[#166534] dark:text-[#72e0a1]',
      onClick: () => onOpenMembersTab(undefined, 'ativo'),
    },
    {
      id: 'kpi-total-members',
      label: 'Membros cadastrados',
      value: String(metrics.totalMembersCount),
      sub: `${metrics.activeMembersCount} ativos · ${metrics.inactiveMembersCount} inativos`,
      tone: 'text-[#7a540e] dark:text-[#f5dc8e]',
      onClick: () => onOpenMembersTab(undefined, 'all'),
    },
    {
      id: 'kpi-new-members',
      label: 'Novos e visitantes',
      value: `${metrics.newCouplesCount + metrics.visitorCouplesCount}`,
      sub: `${metrics.newCouplesCount} novo(s) (${metrics.newMembersCount} pess.) · ${metrics.visitorCouplesCount} visit.`,
      tone: 'text-[#9a6f18] dark:text-[#ffc069]',
      onClick: () =>
        onOpenMembersTab(
          undefined,
          metrics.newCouplesCount > 0 ? 'novo' : 'visitante'
        ),
    },
    {
      id: 'kpi-avg-attendance',
      label: 'Frequência média',
      value: `${metrics.averageAttendancePct}%`,
      sub: `${metrics.regularCouplesCount} regulares · ${metrics.driftingCouplesCount} em atenção`,
      tone:
        metrics.averageAttendancePct >= 75
          ? 'text-[#166534] dark:text-[#72e0a1]'
          : 'text-[#9a6f18] dark:text-[#f5dc8e]',
      onClick: () => onOpenAttendanceTab({ mode: 'historico' }),
    },
    {
      id: 'kpi-month-schedule',
      label: `Reuniões · ${metrics.currentMonthName}`,
      value: `${metrics.meetingsThisMonthCompleted}/${metrics.meetingsThisMonthPlanned}`,
      sub: metrics.currentMonthTheme?.title || 'Definir tema do mês',
      tone: 'text-[#1e1b14] dark:text-[#f5efe0]',
      onClick: () => onNavigatePlanner({ month: metrics.currentMonth }),
    },
  ];

  const totalPendingFollowUps = pendingActions.length + metrics.attentionCouples.length;

  return (
    <div className="space-y-5" data-testid="guide-overview-tab">
      {/* Header & Strategic Quick Actions */}
      <section aria-label="Indicadores estratégicos do Painel do Guia" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-display text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Painel Estratégico do Grupo
            </h2>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Indicadores automáticos integrados ao Cadastro de Membros, Frequência e Calendário (
              {calendarYear}). Membros inativos não entram nos ativos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenMembersTab()}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-3 py-1.5 text-xs font-medium text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Membros e Casais</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAttendanceTab({ mode: 'chamada' })}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-3 py-1.5 text-xs font-medium text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Frequência</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigatePlanner({ month: metrics.currentMonth })}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Planejar calendário</span>
            </button>
          </div>
        </div>

        {/* 5 Strategic KPIs */}
        <div
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
          data-testid="guide-strategic-kpis"
        >
          {strategicKpis.map((kpi) => (
            <button
              key={kpi.id}
              type="button"
              data-testid={kpi.id}
              onClick={kpi.onClick}
              className="rounded-xl border border-[#e3d7be] bg-white p-3.5 text-left transition-colors hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-[#080808] dark:hover:border-[#d9b24c]"
            >
              <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]">
                {kpi.label}
              </p>
              <p className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${kpi.tone}`}>
                {kpi.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#7a6f5d] dark:text-[#a69d88]">
                {kpi.sub}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Strategic Decision Grid: Upcoming Meetings, Notices, Follow-up Pendencies */}
      <section
        aria-label="Agenda, avisos e pendências de acompanhamento"
        className="grid gap-4 lg:grid-cols-3"
      >
        {/* 1. Próximas reuniões e eventos */}
        <article className="flex flex-col justify-between rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Próximas Reuniões</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigatePlanner({ month: metrics.currentMonth })}
                className="text-xs font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
              >
                Planejamento
              </button>
            </div>

            {metrics.upcomingMeetings.length === 0 ? (
              <p className="mt-3 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Nenhuma reunião pendente encontrada neste ano.
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-[#efe6d2] dark:divide-[#241c0c]">
                {metrics.upcomingMeetings.slice(0, 3).map((evt, idx) => (
                  <li key={evt.id} className="py-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                          {evt.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6b5f4d] tabular-nums dark:text-[#c8bfa8]">
                          {formatShortDate(evt.date)} · {getWeekdayPtBr(evt.date)} ·{' '}
                          {evt.time || '20:00'}
                        </p>
                        {evt.host && (
                          <p className="truncate text-[11px] text-[#7a6f5d] dark:text-[#a69d88]">
                            Anfitrião: {evt.host}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigatePlanner({
                              month: Number(evt.date.slice(5, 7)) || metrics.currentMonth,
                              meetingId: evt.id,
                            })
                          }
                          title="Configurar no Planejamento"
                          className="rounded-md border border-[#d6c39a] p-1 text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {idx === 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenAttendanceTab({ eventId: evt.id, mode: 'chamada' })
                            }
                            title="Abrir chamada na aba Frequência"
                            className="rounded-md bg-[#9a6f18] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black"
                          >
                            Chamada
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {metrics.nextMeetingStudy && (
              <div className="mt-2.5 rounded-lg border border-[#efe6d2] bg-[#faf7f0] px-3 py-2 text-[11px] dark:border-[#2c220d] dark:bg-black">
                <p className="flex items-center gap-1 font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Estudo: {metrics.nextMeetingStudy.title}</span>
                </p>
                {metrics.nextMeetingStudy.mainBibleText && (
                  <p className="mt-0.5 text-[#6b5f4d] dark:text-[#c8bfa8]">
                    {metrics.nextMeetingStudy.mainBibleText}
                    {metrics.nextMeetingStudy.minister
                      ? ` · Min.: ${metrics.nextMeetingStudy.minister}`
                      : ''}
                  </p>
                )}
              </div>
            )}
          </div>
        </article>

        {/* 2. Avisos e compromissos importantes */}
        <article className="flex flex-col justify-between rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
                <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Avisos e Compromissos</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigatePlanner({ month: metrics.currentMonth, openTheme: true })}
                className="text-xs font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
              >
                Tema do mês
              </button>
            </div>

            {metrics.importantNotices.length === 0 ? (
              <p className="mt-3 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Nenhum aviso pendente para o período. Configure temas ou observações das reuniões no
                Planejamento.
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-[#efe6d2] dark:divide-[#241c0c]">
                {metrics.importantNotices.map((notice) => (
                  <li key={notice.id} className="py-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                          {notice.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[#6b5f4d] dark:text-[#c8bfa8]">
                          {notice.detail}
                        </p>
                      </div>
                      {notice.kind === 'aniversario' ? (
                        <button
                          type="button"
                          onClick={onOpenBirthdays}
                          className="shrink-0 text-[11px] font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
                        >
                          Ver
                        </button>
                      ) : notice.eventId ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigatePlanner({
                              month: Number(notice.date.slice(5, 7)) || metrics.currentMonth,
                              meetingId: notice.eventId,
                            })
                          }
                          className="shrink-0 text-[11px] font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
                        >
                          Editar
                        </button>
                      ) : (
                        <Sparkles
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#efe6d2] pt-2.5 text-[11px] dark:border-[#241c0c]">
            <span className="inline-flex items-center gap-1 text-[#6b5f4d] dark:text-[#c8bfa8]">
              <Cake className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <span>
                {metrics.birthdaysThisMonth.length} aniversariante(s) em {metrics.currentMonthName}
              </span>
            </span>
            <button
              type="button"
              onClick={onOpenBirthdays}
              className="font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
            >
              Abrir lista
            </button>
          </div>
        </article>

        {/* 3. Pendências de acompanhamento */}
        <article className="flex flex-col justify-between rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#991b1b] dark:text-[#fca5a5]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Acompanhamento ({totalPendingFollowUps})</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenAttendanceTab({ mode: 'historico', statusFilter: 'afastando' })}
                className="text-xs font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
              >
                Frequência
              </button>
            </div>

            {metrics.attentionCouples.length === 0 && pendingActions.length === 0 ? (
              <p className="mt-3 text-xs text-[#166534] dark:text-[#72e0a1]">
                Nenhuma pendência pastoral aberta. Todos os membros ativos estão acompanhando bem.
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-[#efe6d2] dark:divide-[#241c0c]">
                {metrics.attentionCouples.slice(0, 3).map((item) => (
                  <li
                    key={item.coupleId}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                        {item.shortName}
                      </p>
                      <p className="truncate text-[11px] text-[#991b1b] dark:text-[#fca5a5]">
                        {item.attentionReason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenAttendanceTab({ mode: 'historico', coupleId: item.coupleId })
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#d6c39a] px-2 py-1 text-[11px] font-medium text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                    >
                      <span>Ver</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}

                {pendingActions.slice(0, 2).map((act) => (
                  <li
                    key={act.id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                        {act.title}
                      </p>
                      <p className="truncate text-[11px] text-[#6b5f4d] tabular-nums dark:text-[#c8bfa8]">
                        {formatShortDate(act.date)} · {act.targetAudience}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleEditAction(act)}
                      className="shrink-0 text-[11px] font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
                    >
                      Ação
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#efe6d2] pt-2.5 text-[11px] dark:border-[#241c0c]">
            <button
              type="button"
              onClick={() => onOpenMembersTab(undefined, 'atencao')}
              className="font-medium text-[#7a540e] hover:underline dark:text-[#f5dc8e]"
            >
              Filtrar em Membros
            </button>
            <button
              type="button"
              onClick={() => setAdminDrawerOpen(true)}
              className="font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
            >
              + Nova ação pastoral
            </button>
          </div>
        </article>
      </section>

      {/* General Group Health Summary Strip */}
      <section
        aria-label="Resumo geral da situação do grupo"
        className="grid gap-4 md:grid-cols-2"
      >
        <article className="rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Situação Geral do Grupo
            </h3>
            <button
              type="button"
              onClick={onNavigateReports}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Relatórios</span>
            </button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center tabular-nums">
            <button
              type="button"
              onClick={() => onOpenAttendanceTab({ mode: 'historico', statusFilter: 'regular' })}
              className="rounded-lg border border-[#e8dec9] bg-[#faf7f0] p-2.5 transition-colors hover:border-[#166534] dark:border-[#2b220d] dark:bg-black"
            >
              <p className="text-xl font-bold text-[#166534] dark:text-[#72e0a1]">
                {metrics.regularCouplesCount}
              </p>
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#c8bfa8]">Regulares</p>
            </button>
            <button
              type="button"
              onClick={() => onOpenAttendanceTab({ mode: 'historico', statusFilter: 'afastando' })}
              className="rounded-lg border border-[#e8dec9] bg-[#faf7f0] p-2.5 transition-colors hover:border-[#b84a14] dark:border-[#2b220d] dark:bg-black"
            >
              <p className="text-xl font-bold text-[#b84a14] dark:text-[#ffc069]">
                {metrics.driftingCouplesCount}
              </p>
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#c8bfa8]">Em atenção</p>
            </button>
            <button
              type="button"
              onClick={() => onOpenMembersTab(undefined, 'afastado')}
              className="rounded-lg border border-[#e8dec9] bg-[#faf7f0] p-2.5 transition-colors hover:border-[#991b1b] dark:border-[#2b220d] dark:bg-black"
            >
              <p className="text-xl font-bold text-[#991b1b] dark:text-[#fca5a5]">
                {metrics.inactiveCouplesCount}
              </p>
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#c8bfa8]">Inativos</p>
            </button>
          </div>
        </article>

        <article className="rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Recém-chegados e Visitantes
            </h3>
            <button
              type="button"
              onClick={() => onOpenMembersTab(undefined, 'novo')}
              className="text-xs font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
            >
              Abrir em Membros
            </button>
          </div>
          {metrics.recentCouples.length === 0 ? (
            <p className="mt-3 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Nenhum novo casal ou visitante em integração no momento. Atualize a situação direto no
              Cadastro de Membros.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[#efe6d2] dark:divide-[#241c0c]">
              {metrics.recentCouples.slice(0, 4).map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onOpenMembersTab(c.id)}
                    className="truncate font-medium text-[#1e1b14] hover:text-[#9a6f18] dark:text-[#f5efe0] dark:hover:text-[#f5dc8e]"
                  >
                    {getCoupleFirstNames(c)}
                  </button>
                  <span className="shrink-0 text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                    {c.groupStatus === 'visitante' ? 'Visitante' : 'Novo casal'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      {/* Evolution Charts */}
      <section aria-label="Gráficos de evolução do grupo" className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#e3d7be] bg-white p-5 lg:col-span-7 dark:border-[#3e3115] dark:bg-[#080808]">
          <div className="mb-3">
            <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Evolução do Grupo e Frequência Mensal ({calendarYear})
            </h3>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Reuniões realizadas por mês e taxa média de presença dos membros ativos (%) —
              reuniões canceladas são excluídas da média.
            </p>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={evolution} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#8f6f22" strokeOpacity={0.2} />
                <XAxis dataKey="monthShort" tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <YAxis
                  yAxisId="left"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#9a8f7a' }}
                  unit="%"
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#9a8f7a' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111111',
                    borderColor: '#4a3a14',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f5efe0',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  yAxisId="right"
                  dataKey="completedMeetings"
                  name="Reuniões realizadas"
                  fill="#d9b24c"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="avgAttendancePct"
                  name="Frequência média (%)"
                  stroke="#22c55e"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#e3d7be] bg-white p-5 lg:col-span-5 dark:border-[#3e3115] dark:bg-[#080808]">
          <div className="mb-3">
            <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Crescimento e Visitantes por Mês
            </h3>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Comparativo mensal de novos casais/membros integrados e convidados confirmados.
            </p>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={evolution} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#8f6f22" strokeOpacity={0.2} />
                <XAxis dataKey="monthShort" tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111111',
                    borderColor: '#4a3a14',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f5efe0',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="newCouplesCount"
                  name="Novos no mês"
                  fill="#9a6f18"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={18}
                />
                <Bar
                  dataKey="visitorsCount"
                  name="Convidados"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Collapsible Leadership & Pastoral Actions Drawer */}
      <section className="rounded-xl border border-[#e3d7be] bg-white dark:border-[#3e3115] dark:bg-[#080808]">
        <button
          type="button"
          onClick={() => setAdminDrawerOpen((prev) => !prev)}
          aria-expanded={adminDrawerOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
        >
          <div className="flex flex-wrap items-center gap-3">
            <ShieldCheck className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                Liderança do Grupo e Ações Pastorais
              </p>
              <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Guia: {currentLeaders.guia?.name || 'Não definido'} · Aprendiz:{' '}
                {currentLeaders.aprendiz?.name || 'A definir'} · {pendingActions.length} ação(ões)
                em andamento
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#7a540e] dark:text-[#f5dc8e]">
            <span>{adminDrawerOpen ? 'Recolher' : 'Gerenciar'}</span>
            {adminDrawerOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {adminDrawerOpen && (
          <div className="grid gap-6 border-t border-[#efe6d2] p-5 lg:grid-cols-12 dark:border-[#241c0c]">
            {/* Left: Leadership */}
            <div className="space-y-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Liderança Atual
                </h3>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openSubstituteLeader('guia')}
                    className="rounded-lg border border-[#d6c39a] px-2.5 py-1 text-[11px] font-medium text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                  >
                    Substituir Guia
                  </button>
                  <button
                    type="button"
                    onClick={() => openSubstituteLeader('aprendiz')}
                    className="rounded-lg border border-[#d6c39a] px-2.5 py-1 text-[11px] font-medium text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                  >
                    Substituir Aprendiz
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {(['guia', 'aprendiz'] as LeadershipRole[]).map((role) => {
                  const person = role === 'guia' ? currentLeaders.guia : currentLeaders.aprendiz;
                  return (
                    <div
                      key={role}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#efe6d2] p-3 dark:border-[#2b220d]"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9a6f18] dark:text-[#d9b24c]">
                          {role === 'guia' ? 'Guia do Grupo' : 'Aprendiz do Guia'}
                        </p>
                        <p className="truncate text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                          {person?.name || 'Não definido'}
                        </p>
                        <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                          {person?.periodStart ? `Desde ${person.periodStart}` : 'Sem período'}
                          {person?.phone ? ` · ${person.phone}` : ''}
                        </p>
                      </div>
                      {person && (
                        <button
                          type="button"
                          onClick={() => openEditLeader(person)}
                          className="shrink-0 rounded-lg border border-[#d6c39a] px-2.5 py-1 text-xs font-medium text-[#7a540e] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                        >
                          Editar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {(editingLeaderId || substitutingRole) && (
                <form
                  onSubmit={handleSaveLeader}
                  className="space-y-2.5 rounded-lg border border-[#d6c39a] bg-[#faf7f0] p-3.5 dark:border-[#4a3a14] dark:bg-black"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                      {substitutingRole
                        ? `Novo ${substitutingRole === 'guia' ? 'Guia' : 'Aprendiz'}`
                        : 'Editar liderança'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLeaderId(null);
                        setSubstitutingRole(null);
                      }}
                      className="text-[#6b5f4d] hover:text-[#1e1b14] dark:text-[#c8bfa8]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <select
                    value={leaderMemberKey}
                    onChange={(e) => handleSelectMemberForLeader(e.target.value)}
                    className="min-h-[36px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                  >
                    <option value="">Selecionar membro cadastrado...</option>
                    {leadershipMemberOptions.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={leaderName}
                    onChange={(e) => setLeaderName(e.target.value)}
                    placeholder="Nome completo"
                    className="min-h-[36px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={leaderPhone}
                      onChange={(e) => setLeaderPhone(e.target.value)}
                      placeholder="Telefone"
                      className="min-h-[36px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                    />
                    <input
                      type="text"
                      value={leaderPeriodStart}
                      onChange={(e) => setLeaderPeriodStart(e.target.value)}
                      placeholder="Desde (ex: 2027)"
                      className="min-h-[36px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3 py-1 text-xs font-semibold text-white dark:bg-[#d9b24c] dark:text-black"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Salvar liderança</span>
                  </button>
                </form>
              )}

              {/* Apprentice permissions */}
              <div className="rounded-lg border border-[#efe6d2] p-3 dark:border-[#2b220d]">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                  <UserCheck className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" />
                  <span>Permissões do Aprendiz</span>
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['canPlanMeetings', 'Planejar reuniões'],
                      ['canTakeAttendance', 'Registrar presenças'],
                      ['canAccessCare', 'Acompanhamento pastoral'],
                      ['canPlanActions', 'Gerenciar ações'],
                    ] as [keyof ApprenticePermissions, string][]
                  ).map(([permKey, label]) => (
                    <label
                      key={permKey}
                      className="flex cursor-pointer items-center gap-2 text-[#4a4235] dark:text-[#c8bfa8]"
                    >
                      <input
                        type="checkbox"
                        checked={leadership.apprenticePermissions[permKey]}
                        onChange={() => handleTogglePermission(permKey)}
                        className="h-3.5 w-3.5 accent-[#9a6f18] dark:accent-[#d9b24c]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Pastoral Group Actions */}
            <div className="space-y-4 lg:col-span-7">
              <h3 className="font-serif-display flex items-center gap-2 text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                <HeartHandshake className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" />
                <span>Ações Pastorais do Grupo</span>
              </h3>

              <form onSubmit={handleActionSubmit} className="grid gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  value={actionTitle}
                  onChange={(e) => setActionTitle(e.target.value)}
                  placeholder="Nova ação (ex: Visita ao casal...)"
                  className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] sm:col-span-5 dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
                <select
                  value={actionCategory}
                  onChange={(e) => setActionCategory(e.target.value as GroupActionCategory)}
                  className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] sm:col-span-3 dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  {Object.entries(ACTION_CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={actionDate}
                  onChange={(e) => setActionDate(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] tabular-nums sm:col-span-4 dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
                <input
                  type="text"
                  value={actionObjective}
                  onChange={(e) => setActionObjective(e.target.value)}
                  placeholder="Objetivo ou observação"
                  className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] sm:col-span-6 dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
                <select
                  value={actionCoupleId}
                  onChange={(e) => setActionCoupleId(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] sm:col-span-3 dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  <option value="">Todos os casais</option>
                  {couples.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCoupleFirstNames(c)}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#9a6f18] px-3 text-xs font-semibold text-white hover:bg-[#7a540e] sm:col-span-3 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{editingActionId ? 'Atualizar' : 'Adicionar'}</span>
                </button>
                {actionError && (
                  <p className="text-xs text-red-600 sm:col-span-12 dark:text-red-400">
                    {actionError}
                  </p>
                )}
              </form>

              {actions.length === 0 ? (
                <p className="py-3 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                  Nenhuma ação pastoral registrada ainda.
                </p>
              ) : (
                <ul className="divide-y divide-[#efe6d2] dark:divide-[#241c0c]">
                  {actions.slice(0, 8).map((act) => (
                    <li
                      key={act.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                          {act.title}
                        </p>
                        <p className="text-[11px] text-[#6b5f4d] dark:text-[#c8bfa8]">
                          {formatShortDate(act.date)} · {ACTION_CATEGORY_LABELS[act.category]} ·{' '}
                          {act.targetAudience}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Situação da ação ${act.title}`}
                          value={act.status}
                          onChange={(e) =>
                            onUpdateActionStatus(act.id, e.target.value as ActionStatus)
                          }
                          className="min-h-[30px] rounded-md border border-[#d6c39a] bg-white px-2 text-[11px] font-medium text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                        >
                          {Object.entries(ACTION_STATUS_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleEditAction(act)}
                          title="Editar ação"
                          className="rounded-md border border-[#d6c39a] p-1.5 text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAction(act.id)}
                          title="Excluir ação"
                          className="rounded-md border border-red-300 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

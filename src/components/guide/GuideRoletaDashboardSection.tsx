import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Disc3,
  HeartHandshake,
  Minus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AttendanceMap,
  CalendarEvent,
  GroupAction,
  GroupCouple,
} from '../../types/calendar';
import { RoletaActiveRound, RoletaCategory } from '../../types/roleta';
import {
  buildGuideIntegratedDashboardMetrics,
  getIsoMonth,
  getIsoYear,
  getQuarterForMonth,
  getRoundCalendarYear,
  RoletaPeriodFilter,
  RoletaReportPeriodType,
} from '../../utils/roletaReportsMath';
import {
  loadRoletaActiveRound,
  loadRoletaCategories,
  loadRoletaHistory,
  ROLETA_UPDATED_EVENT,
} from '../../utils/roletaStorage';
import { PresenceWorkspaceMode } from '../AnalyticsView';
import { FrequencyHistoryFilter } from '../FrequencyHistoryPanel';
import { MemberListFilter } from '../MembersView';

interface GuideRoletaDashboardSectionProps {
  calendarYear: number;
  todayIso: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  actions: GroupAction[];
  onOpenRoleta?: () => void;
  onOpenMembersTab: (coupleId?: string, statusFilter?: MemberListFilter) => void;
  onOpenAttendanceTab: (options?: {
    eventId?: string;
    mode?: PresenceWorkspaceMode;
    coupleId?: string;
    statusFilter?: FrequencyHistoryFilter;
  }) => void;
  onNavigatePlanner: (options?: { month?: number }) => void;
}

type TrackingFilter = 'all' | 'recent' | 'followup';

const MONTH_OPTIONS = [
  { value: 1, label: 'Janeiro' },
  { value: 2, label: 'Fevereiro' },
  { value: 3, label: 'Março' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Maio' },
  { value: 6, label: 'Junho' },
  { value: 7, label: 'Julho' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Setembro' },
  { value: 10, label: 'Outubro' },
  { value: 11, label: 'Novembro' },
  { value: 12, label: 'Dezembro' },
];

const QUARTER_OPTIONS = [
  { value: 1, label: '1º Trimestre (Jan–Mar)' },
  { value: 2, label: '2º Trimestre (Abr–Jun)' },
  { value: 3, label: '3º Trimestre (Jul–Set)' },
  { value: 4, label: '4º Trimestre (Out–Dez)' },
];

const STATUS_LABELS: Record<string, string> = {
  ativo: 'Ativo',
  novo: 'Novo casal',
  visitante: 'Visitante',
  afastado: 'Inativo',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#111111',
  borderColor: '#4a3a14',
  borderRadius: '8px',
  fontSize: '12px',
  color: '#f5efe0',
};

function readMergedRoletaRounds(): RoletaActiveRound[] {
  const history = loadRoletaHistory();
  const active = loadRoletaActiveRound();
  if (!active || active.turns.length === 0) return history;
  if (history.some((r) => r.id === active.id)) return history;
  return [active, ...history];
}

export function GuideRoletaDashboardSection({
  calendarYear,
  todayIso,
  couples,
  events,
  attendance,
  actions,
  onOpenRoleta,
  onOpenMembersTab,
  onOpenAttendanceTab,
  onNavigatePlanner,
}: GuideRoletaDashboardSectionProps) {
  const [roletaHistory, setRoletaHistory] = useState<RoletaActiveRound[]>(() =>
    readMergedRoletaRounds()
  );
  const [roletaCategories, setRoletaCategories] = useState<RoletaCategory[]>(() =>
    loadRoletaCategories()
  );

  // Sync automatically whenever Roleta updates in this tab or another tab
  useEffect(() => {
    const sync = () => {
      setRoletaHistory(readMergedRoletaRounds());
      setRoletaCategories(loadRoletaCategories());
    };
    window.addEventListener(ROLETA_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ROLETA_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const [periodType, setPeriodType] = useState<RoletaReportPeriodType>('year');
  const [selectedYear, setSelectedYear] = useState<number>(calendarYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(() => getIsoMonth(todayIso));
  const [selectedQuarter, setSelectedQuarter] = useState<number>(() =>
    getQuarterForMonth(getIsoMonth(todayIso))
  );
  const [trackingFilter, setTrackingFilter] = useState<TrackingFilter>('all');
  const [trackingSearch, setTrackingSearch] = useState('');

  // Keep selectedYear synced when user switches global calendarYear
  useEffect(() => {
    setSelectedYear(calendarYear);
  }, [calendarYear]);

  const availableYears = useMemo(() => {
    const set = new Set<number>([calendarYear, getIsoYear(todayIso)]);
    for (const evt of events) {
      const y = getIsoYear(evt.date);
      if (y >= 2000) set.add(y);
    }
    for (const round of roletaHistory) {
      set.add(getRoundCalendarYear(round));
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [calendarYear, todayIso, events, roletaHistory]);

  const periodFilter = useMemo<RoletaPeriodFilter>(
    () => ({
      periodType,
      year: selectedYear,
      month: periodType === 'month' ? selectedMonth : undefined,
      quarter: periodType === 'quarter' ? selectedQuarter : undefined,
    }),
    [periodType, selectedYear, selectedMonth, selectedQuarter]
  );

  const dashboard = useMemo(
    () =>
      buildGuideIntegratedDashboardMetrics({
        couples,
        events,
        attendance,
        roletaHistory,
        roletaCategories,
        actions,
        period: periodFilter,
        todayIso,
      }),
    [couples, events, attendance, roletaHistory, roletaCategories, actions, periodFilter, todayIso]
  );

  const filteredCouples = useMemo(() => {
    const q = trackingSearch.trim().toLowerCase();
    return dashboard.coupleTracking.filter((item) => {
      if (trackingFilter === 'recent' && !item.isRecentParticipant) return false;
      if (trackingFilter === 'followup' && !item.needsPastoralFollowUp) return false;
      if (q) {
        const hay = `${item.coupleName} ${item.coupleShortName} ${item.followUpNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dashboard.coupleTracking, trackingFilter, trackingSearch]);

  const kpiCards = [
    {
      id: 'dash-kpi-registered',
      label: 'Casais cadastrados',
      value: String(dashboard.kpis.totalCouplesRegistered),
      sub: 'Cadastro oficial de membros',
      tone: 'text-[#7a540e] dark:text-[#f5dc8e]',
      onClick: () => onOpenMembersTab(undefined, 'all'),
    },
    {
      id: 'dash-kpi-active',
      label: 'Casais ativos',
      value: String(dashboard.kpis.totalCouplesActive),
      sub: 'Em caminhada no grupo',
      tone: 'text-[#166534] dark:text-[#72e0a1]',
      onClick: () => onOpenMembersTab(undefined, 'ativo'),
    },
    {
      id: 'dash-kpi-meetings',
      label: 'Reuniões realizadas',
      value: String(dashboard.kpis.totalMeetingsHeld),
      sub: dashboard.periodLabel,
      tone: 'text-[#1e1b14] dark:text-[#f5efe0]',
      onClick: () => onOpenAttendanceTab({ mode: 'chamada' }),
    },
    {
      id: 'dash-kpi-roleta',
      label: 'Atividades da Roleta',
      value: String(dashboard.kpis.totalRoletaActivities),
      sub: 'Rodadas válidas no período',
      tone: 'text-[#9a6f18] dark:text-[#d9b24c]',
      onClick: () => onOpenRoleta?.(),
    },
    {
      id: 'dash-kpi-participation',
      label: 'Participação geral',
      value: `${dashboard.kpis.groupParticipationRatePct}%`,
      sub: 'Assiduidade média do grupo',
      tone:
        dashboard.kpis.groupParticipationRatePct >= 70
          ? 'text-[#166534] dark:text-[#72e0a1]'
          : 'text-[#9a6f18] dark:text-[#ffc069]',
      onClick: () => onOpenAttendanceTab({ mode: 'chamada' }),
    },
    {
      id: 'dash-kpi-questions',
      label: 'Perguntas respondidas',
      value: String(dashboard.kpis.totalQuestionsAnswered),
      sub: 'Na Roleta da Verdade',
      tone: 'text-[#7a540e] dark:text-[#f5dc8e]',
      onClick: () => onOpenRoleta?.(),
    },
    {
      id: 'dash-kpi-completed',
      label: 'Atividades concluídas',
      value: String(dashboard.kpis.totalActivitiesCompleted),
      sub: 'Reuniões, Roleta e ações',
      tone: 'text-[#166534] dark:text-[#72e0a1]',
      onClick: () => onNavigatePlanner(),
    },
    {
      id: 'dash-kpi-upcoming',
      label: 'Próximas programadas',
      value: String(dashboard.kpis.upcomingActivitiesCount),
      sub: 'Reuniões e ações pendentes',
      tone: 'text-[#1e1b14] dark:text-[#f5efe0]',
      onClick: () => onNavigatePlanner(),
    },
  ];

  const coupleChartData = useMemo(
    () => dashboard.charts.participationByCouple.slice(0, 10),
    [dashboard.charts.participationByCouple]
  );

  const hasBiblicalCategoryData = dashboard.charts.topBiblicalCategories.length > 0;

  return (
    <section
      aria-label="Dashboard integrado de atividades e Roleta da Verdade"
      className="space-y-5"
      data-testid="guide-roleta-dashboard"
    >
      {/* Header + Period Filter Bar */}
      <div className="rounded-xl border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#080808]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Dashboard Integrado · Grupo e Roleta da Verdade</span>
            </div>
            <h3 className="font-serif-display mt-1 text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Indicadores, Acompanhamento de Casais e Evolução ({dashboard.periodLabel})
            </h3>
            <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Dados sincronizados automaticamente do Cadastro de Membros, Frequência, Calendário e
              Roleta da Verdade.
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            data-testid="guide-dashboard-period-bar"
          >
            <div
              role="group"
              aria-label="Período do dashboard"
              className="inline-flex rounded-lg border border-[#d6c39a] bg-[#faf7f0] p-0.5 dark:border-[#4a3a14] dark:bg-black"
            >
              {(
                [
                  { id: 'month', label: 'Mês' },
                  { id: 'quarter', label: 'Trimestre' },
                  { id: 'year', label: 'Ano' },
                ] as { id: RoletaReportPeriodType; label: string }[]
              ).map((opt) => {
                const active = periodType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`guide-period-${opt.id}`}
                    onClick={() => setPeriodType(opt.id)}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#9a6f18] font-semibold text-white dark:bg-[#d9b24c] dark:text-black'
                        : 'text-[#5a5143] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {periodType === 'month' && (
              <select
                aria-label="Selecionar mês"
                data-testid="guide-period-month-select"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            )}

            {periodType === 'quarter' && (
              <select
                aria-label="Selecionar trimestre"
                data-testid="guide-period-quarter-select"
                value={selectedQuarter}
                onChange={(e) => setSelectedQuarter(Number(e.target.value))}
                className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                {QUARTER_OPTIONS.map((q) => (
                  <option key={q.value} value={q.value}>
                    {q.label}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Selecionar ano"
              data-testid="guide-period-year-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#1e1b14] tabular-nums dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            {onOpenRoleta && (
              <button
                type="button"
                onClick={onOpenRoleta}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <Disc3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Abrir Roleta</span>
              </button>
            )}
          </div>
        </div>

        {/* 8 Main KPI Cards */}
        <div
          className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
          data-testid="guide-kpi-grid"
        >
          {kpiCards.map((card) => (
            <button
              key={card.id}
              type="button"
              data-testid={card.id}
              onClick={card.onClick}
              className="rounded-xl border border-[#e8dec9] bg-[#faf7f0]/70 p-3 text-left transition-colors hover:border-[#9a6f18] dark:border-[#2e2410] dark:bg-black dark:hover:border-[#d9b24c]"
            >
              <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]">
                {card.label}
              </p>
              <p className={`mt-1 text-2xl font-bold tracking-tight tabular-nums ${card.tone}`}>
                {card.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#7a6f5d] dark:text-[#a69d88]">
                {card.sub}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Acompanhamento de Casais (Presença nas Reuniões vs. Roleta da Verdade) */}
      <div
        className="rounded-xl border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#080808]"
        data-testid="guide-couple-tracking"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              <HeartHandshake className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Acompanhamento de Casais</span>
            </div>
            <h4 className="font-serif-display mt-0.5 text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Presença nas Reuniões e Participação na Roleta (Separados)
            </h4>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Presença nas reuniões do grupo e participação na Roleta da Verdade são registradas de
              forma independente, com acompanhamento pastoral discreto e respeitoso.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1 sm:flex-none">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6416] dark:text-[#e6c25e]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={trackingSearch}
                onChange={(e) => setTrackingSearch(e.target.value)}
                placeholder="Buscar casal..."
                aria-label="Buscar casal no acompanhamento"
                className="gp-search-input min-h-[34px] w-full rounded-lg border border-[#cbb78c] bg-white pl-8 pr-8 text-xs font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
              />
              {trackingSearch && (
                <button
                  type="button"
                  aria-label="Limpar busca de casal"
                  onClick={() => setTrackingSearch('')}
                  className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[#6e614d] transition-colors hover:bg-[#f2ead9] hover:text-[#14110c] dark:text-[#c8bfa8] dark:hover:bg-[#241c0d] dark:hover:text-[#fffdf7]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filtrar acompanhamento de casais"
              className="inline-flex rounded-lg border border-[#d6c39a] bg-[#faf7f0] p-0.5 dark:border-[#4a3a14] dark:bg-black"
            >
              {(
                [
                  {
                    id: 'all',
                    label: `Todos (${dashboard.coupleTracking.length})`,
                  },
                  {
                    id: 'recent',
                    label: `Recentes (${dashboard.recentParticipantsCount})`,
                  },
                  {
                    id: 'followup',
                    label: `Cuidado pastoral (${dashboard.followUpNeededCount})`,
                  },
                ] as { id: TrackingFilter; label: string }[]
              ).map((tab) => {
                const active = trackingFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTrackingFilter(tab.id)}
                    className={`min-h-[30px] whitespace-nowrap rounded-md px-2.5 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-[#9a6f18] font-semibold text-white dark:bg-[#d9b24c] dark:text-black'
                        : 'text-[#5a5143] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {filteredCouples.length === 0 ? (
          <p className="mt-4 rounded-lg border border-[#efe6d2] bg-[#faf7f0] p-4 text-center text-xs text-[#6b5f4d] dark:border-[#241c0c] dark:bg-black dark:text-[#c8bfa8]">
            Nenhum casal encontrado para o filtro selecionado neste período.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[660px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e8dec9] text-[11px] font-semibold uppercase tracking-wide text-[#6b5f4d] dark:border-[#2e2410] dark:text-[#a69d88]">
                  <th className="py-2.5 pr-3">Casal</th>
                  <th className="px-3 py-2.5">Presença nas Reuniões</th>
                  <th className="px-3 py-2.5">Participação na Roleta</th>
                  <th className="px-3 py-2.5">Evolução</th>
                  <th className="px-3 py-2.5">Acompanhamento</th>
                  <th className="py-2.5 pl-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efe6d2] dark:divide-[#241c0c]">
                {filteredCouples.map((item) => (
                  <tr
                    key={item.coupleId}
                    className="transition-colors hover:bg-[#faf7f0]/80 dark:hover:bg-[#120f07]"
                  >
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                        {item.coupleShortName}
                      </p>
                      <p className="text-[11px] text-[#7a6f5d] dark:text-[#a69d88]">
                        {STATUS_LABELS[item.groupStatus] || item.groupStatus}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      <p className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                        {item.meetingsAttended}/{item.meetingsHeld} reuniões ({item.presenceRatePct}
                        %)
                      </p>
                      <p className="text-[11px] text-[#7a6f5d] dark:text-[#a69d88]">
                        {item.lastMeetingDate
                          ? `Última: ${item.lastMeetingDate.split('-').reverse().join('/')}`
                          : 'Sem presença registrada'}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      <p className="font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                        {item.roletaRounds} {item.roletaRounds === 1 ? 'atividade' : 'atividades'} ·{' '}
                        {item.roletaQuestions}{' '}
                        {item.roletaQuestions === 1 ? 'pergunta' : 'perguntas'}
                      </p>
                      <p className="text-[11px] text-[#7a6f5d] dark:text-[#a69d88]">
                        {item.lastRoletaDate
                          ? `Última: ${item.lastRoletaDate.split('-').reverse().join('/')}`
                          : 'Sem registro na Roleta'}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      {item.trend === 'crescente' && (
                        <span className="inline-flex items-center gap-1 font-medium text-[#166534] dark:text-[#72e0a1]">
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Crescente</span>
                        </span>
                      )}
                      {item.trend === 'estavel' && (
                        <span className="inline-flex items-center gap-1 font-medium text-[#6b5f4d] dark:text-[#c8bfa8]">
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Estável</span>
                        </span>
                      )}
                      {item.trend === 'atencao' && (
                        <span className="inline-flex items-center gap-1 font-medium text-[#9a540e] dark:text-[#ffc069]">
                          <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Atenção pastoral</span>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[#5a5143] dark:text-[#c8bfa8]">
                      {item.followUpNote}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAttendanceTab({ mode: 'chamada', coupleId: item.coupleId })
                          }
                          className="font-medium text-[#9a6f18] hover:underline dark:text-[#d9b24c]"
                        >
                          Frequência
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenMembersTab(item.coupleId)}
                          className="font-medium text-[#6b5f4d] hover:underline dark:text-[#c8bfa8]"
                        >
                          Cadastro
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6 Interactive Charts Grid */}
      <div
        className="grid gap-4 lg:grid-cols-2"
        data-testid="guide-charts-grid"
      >
        {/* Chart 1: Participação mensal */}
        <article
          className="rounded-xl border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#080808]"
          data-testid="guide-chart-monthly"
        >
          <div className="mb-3">
            <h4 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              1. Participação Mensal ({selectedYear})
            </h4>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Presença média nas reuniões (%) e casais participantes na Roleta por mês.
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={dashboard.charts.monthlyParticipation}
                margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#8f6f22" strokeOpacity={0.2} />
                <XAxis dataKey="monthShort" tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <YAxis
                  yAxisId="left"
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 11, fill: '#9a8f7a' }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#9a8f7a' }}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  yAxisId="right"
                  dataKey="roletaCouples"
                  name="Casais na Roleta"
                  fill="#d9b24c"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={20}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="presencePct"
                  name="Presença em reuniões (%)"
                  stroke="#22c55e"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Chart 2: Evolução anual */}
        <article
          className="rounded-xl border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#080808]"
          data-testid="guide-chart-annual"
        >
          <div className="mb-3">
            <h4 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              2. Evolução Anual ({selectedYear})
            </h4>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Caminhada trimestral de reuniões realizadas, atividades da Roleta e perguntas.
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={dashboard.charts.annualEvolution}
                margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#8f6f22" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area
                  type="monotone"
                  dataKey="meetingsHeld"
                  name="Reuniões realizadas"
                  stroke="#22c55e"
                  fill="#22c55e"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="roletaActivities"
                  name="Atividades da Roleta"
                  stroke="#d9b24c"
                  fill="#d9b24c"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="questionsAnswered"
                  name="Perguntas respondidas"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Chart 3: Reuniões realizadas por período */}
        <article
          className="rounded-xl border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#080808]"
          data-testid="guide-chart-meetings"
        >
          <div className="mb-3">
            <h4 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              3. Reuniões Realizadas por Período
            </h4>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Comparativo entre reuniões programadas, realizadas e encontros com Roleta.
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dashboard.charts.meetingsByPeriod}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#8f6f22" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="programadas"
                  name="Programadas"
                  fill="#8b7d65"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={16}
                />
                <Bar
                  dataKey="realizadas"
                  name="Realizadas"
                  fill="#22c55e"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={16}
                />
                <Bar
                  dataKey="comRoleta"
                  name="Com Roleta"
                  fill="#d9b24c"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={16}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Chart 4: Participação por casal */}
        <article
          className="rounded-xl border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#080808]"
          data-testid="guide-chart-couples"
        >
          <div className="mb-3">
            <h4 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              4. Participação por Casal
            </h4>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Presenças em reuniões e rodadas na Roleta exibidas separadamente por casal.
            </p>
          </div>
          {coupleChartData.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-lg border border-dashed border-[#dfd2b5] text-xs text-[#6b5f4d] dark:border-[#3e3115] dark:text-[#a69d88]">
              Nenhum casal cadastrado para exibir neste período.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={coupleChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#8f6f22" strokeOpacity={0.2} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fontSize: 10, fill: '#9a8f7a' }}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar
                    dataKey="reunioes"
                    name="Presenças em reuniões"
                    fill="#22c55e"
                    radius={[0, 4, 4, 0]}
                    barSize={10}
                  />
                  <Bar
                    dataKey="roleta"
                    name="Rodadas na Roleta"
                    fill="#d9b24c"
                    radius={[0, 4, 4, 0]}
                    barSize={10}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        {/* Chart 5: Categorias bíblicas mais trabalhadas */}
        <article
          className="rounded-xl border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#080808]"
          data-testid="guide-chart-categories"
        >
          <div className="mb-3">
            <h4 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              5. Categorias Bíblicas Mais Trabalhadas
            </h4>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Distribuição das perguntas válidas respondidas na Roleta por tema bíblico.
            </p>
          </div>
          {!hasBiblicalCategoryData ? (
            <div className="flex h-60 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#dfd2b5] p-4 text-center text-xs text-[#6b5f4d] dark:border-[#3e3115] dark:text-[#a69d88]">
              <CalendarDays className="h-5 w-5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <p>Ainda não há perguntas respondidas na Roleta em {dashboard.periodLabel}.</p>
              {onOpenRoleta && (
                <button
                  type="button"
                  onClick={onOpenRoleta}
                  className="rounded-lg border border-[#d6c39a] px-3 py-1 text-xs font-medium text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                >
                  Iniciar rodada na Roleta
                </button>
              )}
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dashboard.charts.topBiblicalCategories.slice(0, 8)}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#8f6f22" strokeOpacity={0.2} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={125}
                    tick={{ fontSize: 10, fill: '#9a8f7a' }}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="count" name="Perguntas trabalhadas" radius={[0, 4, 4, 0]} barSize={14}>
                    {dashboard.charts.topBiblicalCategories.slice(0, 8).map((entry) => (
                      <Cell key={entry.categoryId} fill={entry.color || '#d9b24c'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        {/* Chart 6: Atividades realizadas e pendentes */}
        <article
          className="rounded-xl border border-[#e3d7be] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#080808]"
          data-testid="guide-chart-activities"
        >
          <div className="mb-3">
            <h4 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              6. Atividades Realizadas e Pendentes
            </h4>
            <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Balanço geral entre atividades concluídas e pendentes no período selecionado.
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dashboard.charts.activitiesCompletedVsPending}
                margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#8f6f22" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#9a8f7a' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="realizadas"
                  name="Realizadas"
                  fill="#22c55e"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="pendentes"
                  name="Pendentes"
                  fill="#d9b24c"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </div>
    </section>
  );
}

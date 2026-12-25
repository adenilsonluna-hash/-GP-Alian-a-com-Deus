import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Cake,
  Calendar,
  CalendarCheck2,
  ChevronRight,
  Dices,
  FileDown,
  FileSpreadsheet,
  Filter,
  Heart,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserCheck,
  UserPlus,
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
import { MONTHS_2027 } from '../../data/calendar2027';
import {
  ActionStatus,
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  GroupAction,
  GroupCouple,
  LeadershipConfig,
  MeetingStudyPlan,
  MonthlyThemePlan,
  ReadingProgressState,
} from '../../types/calendar';
import { formatShortDate } from '../../utils/calendarMath';
import {
  exportUnifiedOverviewExcel,
  exportUnifiedOverviewPdf,
} from '../../utils/guideExport';
import {
  GuideOverviewActivityFilter,
  GuideOverviewFilterState,
  GuideOverviewPeriodType,
  buildCoupleDetailProfile,
  computeGuideUnifiedIntelligence,
} from '../../utils/guideIntelligenceMath';
import { getCoupleFirstNames } from '../../utils/nameFormat';
import {
  ROLETA_UPDATED_EVENT,
  loadRoletaAuditLog,
  loadRoletaCategories,
  loadRoletaHistory,
} from '../../utils/roletaStorage';
import { PresenceWorkspaceMode } from '../AnalyticsView';
import { FrequencyHistoryFilter } from '../FrequencyHistoryPanel';
import { MemberListFilter } from '../MembersView';
import { GuideCoupleDetailModal } from './GuideCoupleDetailModal';

interface GuideOverviewTabProps {
  calendarYear: number;
  groupName: string;
  todayIso: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  draftEvents: CalendarEvent[];
  attendance: AttendanceMap;
  birthdays: BirthdayMember[];
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  actions: GroupAction[];
  leadership: LeadershipConfig;
  readingProgress: ReadingProgressState;
  onNavigatePlanner: (options?: {
    month?: number;
    openTheme?: boolean;
    meetingId?: string;
    studyId?: string;
  }) => void;
  onOpenBirthdays: () => void;
  onOpenRoleta?: () => void;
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
  onNotify?: (message: string) => void;
}

const PERIOD_LABELS: Record<GuideOverviewPeriodType, string> = {
  year: 'Anual',
  semester: 'Semestral',
  quarter: 'Trimestral',
  month: 'Mensal',
  all: 'Histórico completo',
  custom: 'Personalizado',
};

const ACTIVITY_LABELS: Record<GuideOverviewActivityFilter, string> = {
  all: 'Todas as atividades',
  reunioes: 'Reuniões de casais',
  aniversariantes: 'Aniversariantes',
  especiais: 'Eventos especiais',
  roleta: 'Roleta da Verdade',
  projetos: 'Projetos bíblicos',
};

export function GuideOverviewTab({
  calendarYear,
  groupName,
  todayIso,
  couples,
  events,
  draftEvents,
  attendance,
  birthdays,
  monthlyThemes,
  studies,
  actions,
  readingProgress,
  onNavigatePlanner,
  onOpenRoleta,
  onOpenMembersTab,
  onOpenAttendanceTab,
  onUpdateActionStatus,
  onNotify,
}: GuideOverviewTabProps) {
  // Strictly 3 unified smart filters at the top
  const [filter, setFilter] = useState<GuideOverviewFilterState>({
    periodType: 'year',
    year: calendarYear,
    month: 1,
    quarter: 1,
    semester: 1,
    startDate: `${calendarYear}-01-01`,
    endDate: `${calendarYear}-12-31`,
    coupleOrMemberKey: 'all',
    activityType: 'all',
  });

  useEffect(() => {
    setFilter((prev) => ({
      ...prev,
      year: calendarYear,
      startDate: `${calendarYear}-01-01`,
      endDate: `${calendarYear}-12-31`,
    }));
  }, [calendarYear]);

  // Hero comparative chart toggle: Por Casal vs Por Integrante
  const [heroViewMode, setHeroViewMode] = useState<'casal' | 'integrante'>('casal');
  const [selectedCoupleId, setSelectedCoupleId] = useState<string | null>(null);

  // Live Roleta data synchronized via custom event
  const [roletaVersion, setRoletaVersion] = useState(0);
  useEffect(() => {
    const sync = () => setRoletaVersion((v) => v + 1);
    window.addEventListener(ROLETA_UPDATED_EVENT, sync);
    return () => window.removeEventListener(ROLETA_UPDATED_EVENT, sync);
  }, []);

  const roletaHistory = useMemo(() => {
    void roletaVersion;
    return loadRoletaHistory();
  }, [roletaVersion]);
  const roletaCategories = useMemo(() => {
    void roletaVersion;
    return loadRoletaCategories();
  }, [roletaVersion]);
  const roletaAuditLog = useMemo(() => {
    void roletaVersion;
    return loadRoletaAuditLog();
  }, [roletaVersion]);

  const intel = useMemo(
    () =>
      computeGuideUnifiedIntelligence({
        filter,
        todayIso,
        couples,
        events,
        draftEvents,
        attendance,
        birthdays,
        monthlyThemes,
        studies,
        actions,
        readingProgress,
        roletaHistory,
        roletaCategories,
        roletaAuditLog,
      }),
    [
      filter,
      todayIso,
      couples,
      events,
      draftEvents,
      attendance,
      birthdays,
      monthlyThemes,
      studies,
      actions,
      readingProgress,
      roletaHistory,
      roletaCategories,
      roletaAuditLog,
    ]
  );

  const selectedCoupleProfile = useMemo(() => {
    if (!selectedCoupleId) return null;
    const target = couples.find((c) => c.id === selectedCoupleId);
    if (!target) return null;
    return buildCoupleDetailProfile({
      couple: target,
      intelligence: intel,
      events,
      attendance,
      roletaHistory,
      roletaCategories,
      actions,
      readingProgress,
    });
  }, [
    selectedCoupleId,
    couples,
    intel,
    events,
    attendance,
    roletaHistory,
    roletaCategories,
    actions,
    readingProgress,
  ]);

  const heroChartData = useMemo(() => {
    if (heroViewMode === 'casal') {
      return intel.coupleEvolutionSeries.map((c) => ({
        id: c.coupleId,
        coupleId: c.coupleId,
        name: c.shortName,
        fullName: c.fullName,
        frequencia: c.chartFrequencia,
        roleta: c.chartRoletaScore,
        projetos: c.chartProjetos,
        rawFrequencia: c.frequenciaPct,
        rawPresenca: `${c.presencaCount}/${c.meetingsEvaluated}`,
        rawRoletaPts: c.roletaPoints,
        rawProjetos: c.projetosCount,
        rawEvolucao: c.evolucaoDeltaPct,
      }));
    }
    return intel.memberEvolutionSeries.map((m) => ({
      id: m.memberKey,
      coupleId: m.coupleId,
      name: m.memberName,
      fullName: `${m.memberName} (${m.coupleShortName})`,
      frequencia: m.chartFrequencia,
      roleta: m.chartRoletaScore,
      projetos: m.chartProjetos,
      rawFrequencia: m.frequenciaPct,
      rawPresenca: `${m.presencaCount}/${m.meetingsEvaluated}`,
      rawRoletaPts: m.roletaPoints,
      rawProjetos: m.projetosCount,
      rawEvolucao: m.evolucaoDeltaPct,
    }));
  }, [heroViewMode, intel.coupleEvolutionSeries, intel.memberEvolutionSeries]);

  const heroChartHeight = Math.max(340, heroChartData.length * 44);

  const handleExportPdf = () => {
    const filename = exportUnifiedOverviewPdf(groupName, intel);
    onNotify?.(`Relatório consolidado PDF gerado: ${filename}`);
  };

  const handleExportExcel = () => {
    const filename = exportUnifiedOverviewExcel(groupName, intel);
    onNotify?.(`Planilha consolidada exportada: ${filename}`);
  };

  const fmtPct = (v: number | null) => (v === null ? 'Sem registro' : `${v}%`);
  const fmtPts = (v: number | null) => (v === null ? 'Sem registro' : `${v} pts`);

  return (
    <div className="space-y-6" data-testid="guide-overview-tab">
      {/* Compact Single-Row Filter + Export Bar (clean, zero verbose header text) */}
      <section
        aria-label="Filtros da Visão Geral"
        data-testid="guide-overview-filter-bar"
        className="rounded-xl border border-[#dfd2b5] bg-[#faf7f0]/80 p-3 dark:border-[#3e3115] dark:bg-[#080808]"
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2.5"
          data-testid="overview-three-smart-filters"
        >
          <div className="flex flex-wrap items-center gap-2">
            {/* Filter 1: Período */}
            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <label htmlFor="overview-filter-period" className="sr-only">
                Período
              </label>
              <select
                id="overview-filter-period"
                data-testid="overview-filter-period-select"
                value={filter.periodType}
                onChange={(e) =>
                  setFilter((prev) => ({
                    ...prev,
                    periodType: e.target.value as GuideOverviewPeriodType,
                  }))
                }
                className="min-h-[38px] flex-1 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                {(Object.keys(PERIOD_LABELS) as GuideOverviewPeriodType[]).map((key) => (
                  <option key={key} value={key}>
                    {PERIOD_LABELS[key]}
                  </option>
                ))}
              </select>

              {filter.periodType === 'month' && (
                <select
                  aria-label="Mês"
                  value={filter.month ?? 1}
                  onChange={(e) =>
                    setFilter((prev) => ({ ...prev, month: Number(e.target.value) }))
                  }
                  className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-2 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  {MONTHS_2027.map((m) => (
                    <option key={m.month} value={m.month}>
                      {m.shortName}
                    </option>
                  ))}
                </select>
              )}

              {filter.periodType === 'quarter' && (
                <select
                  aria-label="Trimestre"
                  value={filter.quarter ?? 1}
                  onChange={(e) =>
                    setFilter((prev) => ({
                      ...prev,
                      quarter: Number(e.target.value) as 1 | 2 | 3 | 4,
                    }))
                  }
                  className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-2 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  <option value={1}>1º Trim</option>
                  <option value={2}>2º Trim</option>
                  <option value={3}>3º Trim</option>
                  <option value={4}>4º Trim</option>
                </select>
              )}

              {filter.periodType === 'semester' && (
                <select
                  aria-label="Semestre"
                  value={filter.semester ?? 1}
                  onChange={(e) =>
                    setFilter((prev) => ({
                      ...prev,
                      semester: Number(e.target.value) as 1 | 2,
                    }))
                  }
                  className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-2 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  <option value={1}>1º Sem</option>
                  <option value={2}>2º Sem</option>
                </select>
              )}
              {filter.periodType === 'custom' && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    aria-label="Data inicial"
                    value={filter.startDate ?? `${calendarYear}-01-01`}
                    onChange={(e) => setFilter((prev) => ({ ...prev, startDate: e.target.value }))}
                    className="min-h-[34px] rounded-lg border border-[#d6c39a] bg-white px-2 text-[11px] tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                  />
                  <input
                    type="date"
                    aria-label="Data final"
                    value={filter.endDate ?? `${calendarYear}-12-31`}
                    onChange={(e) => setFilter((prev) => ({ ...prev, endDate: e.target.value }))}
                    className="min-h-[34px] rounded-lg border border-[#d6c39a] bg-white px-2 text-[11px] tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                  />
                </div>
              )}
            </div>

            {/* Filter 2: Casal ou integrante */}
            <label htmlFor="overview-filter-couple" className="sr-only">
              Casal ou integrante
            </label>
            <select
              id="overview-filter-couple"
              data-testid="overview-filter-couple-select"
              value={filter.coupleOrMemberKey}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, coupleOrMemberKey: e.target.value }))
              }
              className="min-h-[36px] max-w-[220px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
            >
              <option value="all">Todos os casais ({couples.length})</option>
              {couples.map((c) => (
                <optgroup key={c.id} label={getCoupleFirstNames(c)}>
                  <option value={`couple:${c.id}`}>Casal: {c.names}</option>
                  {c.spouse1?.name && (
                    <option value={`spouse1:${c.id}`}>{c.spouse1.name}</option>
                  )}
                  {c.spouse2?.name && (
                    <option value={`spouse2:${c.id}`}>{c.spouse2.name}</option>
                  )}
                </optgroup>
              ))}
            </select>

            {/* Filter 3: Tipo de atividade */}
            <label htmlFor="overview-filter-activity" className="sr-only">
              Tipo de atividade
            </label>
            <select
              id="overview-filter-activity"
              data-testid="overview-filter-activity-select"
              value={filter.activityType}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  activityType: e.target.value as GuideOverviewActivityFilter,
                }))
              }
              className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
            >
              {(Object.keys(ACTIVITY_LABELS) as GuideOverviewActivityFilter[]).map((key) => (
                <option key={key} value={key}>
                  {ACTIVITY_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="overview-export-pdf-btn"
              onClick={handleExportPdf}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 py-1 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              data-testid="overview-export-excel-btn"
              onClick={handleExportExcel}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-3 py-1 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Excel</span>
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 5.1 — 11 REAL CALCULATED GENERAL KPIs */}
      <section aria-label="Indicadores gerais do grupo" data-testid="overview-kpis-grid">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Casais cadastrados
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
              {intel.kpis.totalCouplesRegistered}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              {intel.kpis.activeCouplesRegistered} ativo(s)
            </p>
          </div>

          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Total de integrantes
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
              {intel.kpis.totalMembersRegistered}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              membros reais (sem convidados)
            </p>
          </div>

          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Filhos e familiares
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
              {intel.kpis.totalFamilyMembers}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              vinculados às famílias
            </p>
          </div>

          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Reuniões realizadas
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {intel.kpis.meetingsHeldCount}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              no período selecionado
            </p>
          </div>

          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Atividades planejadas
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
              {intel.kpis.plannedActivitiesCount}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              {intel.activityLifecycle.publicadas} publicada(s)
            </p>
          </div>

          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Média geral de presença
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
              {fmtPct(intel.kpis.averagePresencePct)}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              chamadas concluídas
            </p>
          </div>

          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Participação do grupo
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
              {fmtPct(intel.kpis.participationRatePct)}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              encontros e atividades
            </p>
          </div>

          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Roleta da Verdade
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
              {fmtPts(intel.kpis.roletaAccumulatedPoints)}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              {intel.roletaSummary.roundsCount} rodada(s)
            </p>
          </div>

          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Projetos bíblicos
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
              {fmtPct(intel.kpis.biblicalProjectsParticipationPct)}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              Leitura 365 · Estudos · Ações
            </p>
          </div>

          <div className="rounded-xl border border-[#e3d7be] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#080808]">
            <p className="text-[11px] font-medium text-[#6b5f4d] dark:text-[#b5ac96]">
              Convidados recebidos
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
              {intel.kpis.guestsReceivedCount}
            </p>
            <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
              visitantes confirmados
            </p>
          </div>

          <div className="col-span-2 rounded-xl border border-[#d6c39a] bg-[#faf7f0] p-3.5 sm:col-span-2 dark:border-[#4a3a14] dark:bg-[#120e06]">
            <p className="text-[11px] font-semibold text-[#7a540e] dark:text-[#d9b24c]">
              Evolução geral do grupo (vs período anterior)
            </p>
            <div className="mt-1 flex items-center gap-2">
              {intel.kpis.groupEvolutionTrend === 'crescimento' ? (
                <TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              ) : intel.kpis.groupEvolutionTrend === 'reducao' ? (
                <TrendingDown className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              ) : (
                <Sparkles className="h-5 w-5 text-[#9a6f18] dark:text-[#d9b24c]" />
              )}
              <p className="text-xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {intel.kpis.groupEvolutionDeltaPct !== null
                  ? `${intel.kpis.groupEvolutionDeltaPct > 0 ? '+' : ''}${intel.kpis.groupEvolutionDeltaPct}%`
                  : 'Sem base anterior'}
              </p>
            </div>
            <p className="text-[11px] text-[#5a5143] dark:text-[#b5ac96]">
              {intel.previousRange
                ? `Comparativo com ${intel.previousRange.label}`
                : 'Visão histórica acumulada'}
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 5.2 — HERO VISUAL HIGHLIGHT: EVOLUÇÃO DOS CASAIS E INTEGRANTES */}
      <section
        aria-label="Evolução dos Casais e Integrantes"
        data-testid="overview-hero-evolution-chart"
        className="rounded-2xl border-2 border-[#d6c39a] bg-white p-4 shadow-sm sm:p-5 dark:border-[#6e5519] dark:bg-[#080808]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif-display text-lg font-bold text-[#1e1b14] sm:text-xl dark:text-[#f5dc8e]">
            Evolução dos Casais e Integrantes ({heroChartData.length})
          </h3>

          <div
            role="group"
            aria-label="Alternar visualização do gráfico"
            className="inline-flex rounded-xl border border-[#d6c39a] bg-[#faf7f0] p-1 dark:border-[#4a3a14] dark:bg-black"
          >
            <button
              type="button"
              data-testid="hero-toggle-casal"
              aria-pressed={heroViewMode === 'casal'}
              onClick={() => setHeroViewMode('casal')}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                heroViewMode === 'casal'
                  ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                  : 'text-[#5a5143] hover:text-[#1e1b14] dark:text-[#c8bfa8]'
              }`}
            >
              Por Casal ({intel.coupleEvolutionSeries.length})
            </button>
            <button
              type="button"
              data-testid="hero-toggle-integrante"
              aria-pressed={heroViewMode === 'integrante'}
              onClick={() => setHeroViewMode('integrante')}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                heroViewMode === 'integrante'
                  ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                  : 'text-[#5a5143] hover:text-[#1e1b14] dark:text-[#c8bfa8]'
              }`}
            >
              Por Integrante ({intel.memberEvolutionSeries.length})
            </button>
          </div>
        </div>

        {/* Scrollable Comparative Bar Chart sized so EVERY couple/member name is readable */}
        <div className="mt-4 max-h-[540px] overflow-y-auto rounded-xl border border-[#efe6d2] bg-[#faf7f0]/40 p-2 sm:p-3 dark:border-[#241c0c] dark:bg-black/50">
          <div style={{ width: '100%', height: heroChartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={heroChartData}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 8, bottom: 8 }}
                barGap={3}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#d6c39a" opacity={0.3} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#8a7a5a' }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={150}
                  tick={{ fontSize: 11, fill: '#9a7a38', fontWeight: 600 }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const item = payload[0]?.payload as (typeof heroChartData)[number];
                    return (
                      <div className="rounded-xl border border-[#d6c39a] bg-white/95 p-3 text-xs shadow-lg dark:border-[#4a3a14] dark:bg-[#0d0d0d]/95">
                        <p className="font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                          {item.fullName}
                        </p>
                        <div className="mt-1.5 space-y-1 text-[#3b3428] dark:text-[#dcd3be]">
                          <p>
                            Presença: <strong>{item.rawPresenca}</strong> · Frequência:{' '}
                            <strong>
                              {item.rawFrequencia !== null ? `${item.rawFrequencia}%` : 'Sem registro'}
                            </strong>
                          </p>
                          <p>
                            Roleta da Verdade: <strong>{item.rawRoletaPts} pts</strong>
                          </p>
                          <p>
                            Projetos / Atividades: <strong>{item.rawProjetos}</strong>
                          </p>
                          <p>
                            Evolução vs período anterior:{' '}
                            <strong>
                              {item.rawEvolucao !== null
                                ? `${item.rawEvolucao > 0 ? '+' : ''}${item.rawEvolucao}%`
                                : 'Sem base'}
                            </strong>
                          </p>
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="frequencia"
                  name="Frequência (%)"
                  fill="#9a6f18"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
                <Bar
                  dataKey="roleta"
                  name="Roleta (índice rel.)"
                  fill="#2d8a61"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
                <Bar
                  dataKey="projetos"
                  name="Projetos Bíblicos (%)"
                  fill="#3b6ea5"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Interactive Clickable Couple Directory Cards */}
        <div className="mt-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {intel.coupleEvolutionSeries.map((row) => (
              <button
                key={row.coupleId}
                type="button"
                data-testid={`overview-couple-card-${row.coupleId}`}
                onClick={() => setSelectedCoupleId(row.coupleId)}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#efe6d2] bg-[#faf7f0]/60 px-3 py-2.5 text-left transition-colors hover:border-[#9a6f18] hover:bg-[#faf2df] dark:border-[#2b220f] dark:bg-black/70 dark:hover:border-[#d9b24c]"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#1e1b14] dark:text-[#f5efe0]">
                    {row.shortName}
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-[#6b5f4d] dark:text-[#b5ac96]">
                    Freq.: <strong>{fmtPct(row.frequenciaPct)}</strong> · Roleta:{' '}
                    <strong>{row.roletaPoints} pts</strong> · Proj.: {row.projetosCount}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5.3 & 5.4 — EVOLUÇÃO POR PERÍODO + FREQUÊNCIA E PRESENÇA */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section
          aria-label="Evolução por período"
          className="rounded-xl border border-[#e3d7be] bg-white p-5 lg:col-span-7 dark:border-[#3e3115] dark:bg-[#080808]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Evolução por Período · {intel.range.label}
            </h3>
          </div>

          <div className="mt-4 h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={intel.periodTimeline} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d6c39a" opacity={0.25} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8a7a5a' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#8a7a5a' }} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#2d8a61' }}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  yAxisId="left"
                  dataKey="reunioesRealizadas"
                  name="Reuniões realizadas"
                  fill="#9a6f18"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="left"
                  dataKey="roletaRodadas"
                  name="Rodadas Roleta"
                  fill="#3b6ea5"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="frequenciaPct"
                  name="Frequência (%)"
                  stroke="#2d8a61"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section
          aria-label="Frequência e presença"
          className="rounded-xl border border-[#e3d7be] bg-white p-5 lg:col-span-5 dark:border-[#3e3115] dark:bg-[#080808]"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif-display inline-flex items-center gap-1.5 text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              <UserCheck className="h-4 w-4" />
              <span>Frequência e Presença</span>
            </h3>
            <button
              type="button"
              onClick={() => onOpenAttendanceTab({ mode: 'chamada' })}
              className="text-xs font-semibold text-[#8a6212] hover:underline dark:text-[#f5dc8e]"
            >
              Abrir chamada
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 dark:border-[#2b220f] dark:bg-black/60">
              <p className="text-[#6b5f4d] dark:text-[#b5ac96]">Média por reunião</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {intel.attendanceSummary.avgCouplesPerMeeting !== null
                  ? `${intel.attendanceSummary.avgCouplesPerMeeting} casais`
                  : 'Sem registro'}
              </p>
            </div>
            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 dark:border-[#2b220f] dark:bg-black/60">
              <p className="text-[#6b5f4d] dark:text-[#b5ac96]">Casais regulares</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {intel.attendanceSummary.regularCouplesCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 dark:border-[#2b220f] dark:bg-black/60">
              <p className="text-[#6b5f4d] dark:text-[#b5ac96]">Presenças parciais</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {intel.attendanceSummary.totalPartialPresences}
              </p>
            </div>
            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 dark:border-[#2b220f] dark:bg-black/60">
              <p className="text-[#6b5f4d] dark:text-[#b5ac96]">Cuidado pastoral</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {intel.attendanceSummary.attentionCouplesCount}
              </p>
            </div>
          </div>

          <div className="mt-3.5 border-t border-[#efe6d2] pt-3 dark:border-[#241c0c]">
            <p className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              <Heart className="h-3.5 w-3.5" />
              <span>Casais para acompanhamento carinhoso</span>
            </p>
            {intel.attendanceSummary.driftingCouples.length === 0 ? (
              <p className="text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                Nenhum casal sinalizado para atenção especial no momento.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {intel.attendanceSummary.driftingCouples.slice(0, 4).map((c) => (
                  <li key={c.coupleId}>
                    <button
                      type="button"
                      onClick={() => setSelectedCoupleId(c.coupleId)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-50/50 px-2.5 py-1.5 text-left text-xs hover:border-amber-500 dark:bg-amber-950/20"
                    >
                      <span className="truncate font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                        {c.shortName}
                      </span>
                      <span className="shrink-0 text-[11px] text-amber-800 dark:text-amber-300">
                        {c.attentionReason || 'Acompanhar'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* SECTION 5.5 & 5.6 — ROLETA DA VERDADE + PROJETOS BÍBLICOS */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section
          aria-label="Roleta da Verdade integrada"
          data-testid="overview-roleta-section"
          className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif-display inline-flex items-center gap-1.5 text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              <Dices className="h-4 w-4" />
              <span>Roleta da Verdade</span>
            </h3>
            {onOpenRoleta && (
              <button
                type="button"
                onClick={onOpenRoleta}
                className="text-xs font-semibold text-[#8a6212] hover:underline dark:text-[#f5dc8e]"
              >
                Abrir Roleta
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 dark:border-[#2b220f] dark:bg-black/60">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Rodadas</p>
              <p className="text-lg font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {intel.roletaSummary.roundsCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 dark:border-[#2b220f] dark:bg-black/60">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Perguntas</p>
              <p className="text-lg font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                {intel.roletaSummary.questionsAnswered}
              </p>
            </div>
            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 dark:border-[#2b220f] dark:bg-black/60">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Aproveitamento</p>
              <p className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {fmtPct(intel.roletaSummary.accuracyPct)}
              </p>
            </div>
            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 dark:border-[#2b220f] dark:bg-black/60">
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Pontos</p>
              <p className="text-lg font-bold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
                {intel.roletaSummary.hasScoringData ? intel.roletaSummary.totalPoints : '—'}
              </p>
            </div>
          </div>

          {intel.roletaSummary.topCategories.length > 0 ? (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                Categorias bíblicas mais trabalhadas
              </p>
              {intel.roletaSummary.topCategories.slice(0, 5).map((cat) => (
                <div key={cat.id} className="space-y-0.5 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                      {cat.name}
                    </span>
                    <span className="tabular-nums text-[#6b5f4d] dark:text-[#b5ac96]">
                      {cat.count} ({cat.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#efe6d2] dark:bg-[#1f190c]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-lg border border-dashed border-[#d6c39a] py-4 text-center text-xs text-[#6b5f4d] dark:border-[#3e3115] dark:text-[#a69d88]">
              Sem rodadas da Roleta da Verdade registradas neste período.
            </p>
          )}

          {intel.roletaSummary.recentCorrections.length > 0 && (
            <div className="mt-4 border-t border-[#efe6d2] pt-3 dark:border-[#241c0c]">
              <p className="text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                Correções administrativas registradas ({intel.roletaSummary.recentCorrections.length})
              </p>
              <ul className="mt-1.5 space-y-1 text-[11px] text-[#5a5143] dark:text-[#c8bfa8]">
                {intel.roletaSummary.recentCorrections.slice(0, 3).map((entry) => (
                  <li key={entry.id} className="truncate">
                    • {entry.coupleName}: {entry.previousPoints} → {entry.newPoints} pts (
                    {entry.reason})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section
          aria-label="Projetos e atividades bíblicas"
          data-testid="overview-biblical-projects-section"
          className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]"
        >
          <h3 className="font-serif-display inline-flex items-center gap-1.5 text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
            <BookOpen className="h-4 w-4" />
            <span>Projetos e Atividades Bíblicas</span>
          </h3>

          <div className="mt-3 space-y-3">
            {/* Leitura Bíblica 365 Dias */}
            <div className="rounded-xl border border-[#efe6d2] bg-[#faf7f0]/60 p-3.5 dark:border-[#2b220f] dark:bg-black/60">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                  Leitura Bíblica 365 Dias
                </span>
                <span className="font-bold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
                  {intel.biblicalProjectsSummary.readingCompletedDays}/365 (
                  {intel.biblicalProjectsSummary.readingPct}%)
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#e6dcc6] dark:bg-[#241c0c]">
                <div
                  className="h-full rounded-full bg-[#9a6f18] dark:bg-[#d9b24c]"
                  style={{ width: `${intel.biblicalProjectsSummary.readingPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">
                {intel.biblicalProjectsSummary.readingCompletedDays > 0
                  ? `${intel.biblicalProjectsSummary.readingNotesCount} anotação(ões) devocional(is) registrada(s).`
                  : 'Nenhum dia concluído registrado ainda — os dados serão exibidos conforme o grupo avançar.'}
              </p>
            </div>

            {/* Estudos & Ações */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#efe6d2] bg-[#faf7f0]/60 p-3 dark:border-[#2b220f] dark:bg-black/60">
                <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">Estudos Bíblicos</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                  {intel.biblicalProjectsSummary.studiesPublished}{' '}
                  <span className="text-xs font-normal text-[#6b5f4d]">publicado(s)</span>
                </p>
                <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                  {intel.biblicalProjectsSummary.studiesDraft} em rascunho
                </p>
              </div>

              <div className="rounded-xl border border-[#efe6d2] bg-[#faf7f0]/60 p-3 dark:border-[#2b220f] dark:bg-black/60">
                <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">
                  Ações e Devocionais
                </p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {intel.biblicalProjectsSummary.actionsCompleted}{' '}
                  <span className="text-xs font-normal text-[#6b5f4d]">realizada(s)</span>
                </p>
                <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                  {intel.biblicalProjectsSummary.actionsPlanned} planejada(s) ·{' '}
                  {intel.biblicalProjectsSummary.actionsPending} pendente(s)
                </p>
              </div>
            </div>

            {/* Quick Pastoral Actions List */}
            {actions.length > 0 && (
              <div className="border-t border-[#efe6d2] pt-3 dark:border-[#241c0c]">
                <p className="mb-2 text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Ações pastorais recentes
                </p>
                <ul className="space-y-1.5">
                  {actions.slice(0, 3).map((act) => (
                    <li
                      key={act.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#efe6d2] px-2.5 py-1.5 text-xs dark:border-[#2b220f]"
                    >
                      <span className="truncate text-[#1e1b14] dark:text-[#f5efe0]">
                        {formatShortDate(act.date)} · {act.title}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateActionStatus(
                            act.id,
                            act.status === 'realizada' ? 'planejada' : 'realizada'
                          )
                        }
                        className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold ${
                          act.status === 'realizada'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                        }`}
                      >
                        {act.status === 'realizada' ? 'Realizada' : 'Marcar realizada'}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* SECTION 5.7 — ACOMPANHAMENTO DAS ATIVIDADES E LINHA DO TEMPO COMPACTA */}
      <section
        aria-label="Acompanhamento das atividades e linha do tempo"
        data-testid="overview-activities-timeline"
        className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif-display inline-flex items-center gap-1.5 text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
            <CalendarCheck2 className="h-4 w-4" />
            <span>Situação das Atividades e Próximos Eventos</span>
          </h3>
          <button
            type="button"
            onClick={() => onNavigatePlanner()}
            className="text-xs font-semibold text-[#8a6212] hover:underline dark:text-[#f5dc8e]"
          >
            Planejamento
          </button>
        </div>

        {/* Status counters */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Planejadas', value: intel.activityLifecycle.planejadas, tone: 'text-[#7a540e] dark:text-[#f5dc8e]' },
            { label: 'Publicadas', value: intel.activityLifecycle.publicadas, tone: 'text-[#1e1b14] dark:text-[#f5efe0]' },
            { label: 'Realizadas', value: intel.activityLifecycle.realizadas, tone: 'text-emerald-700 dark:text-emerald-400' },
            { label: 'Pendentes', value: intel.activityLifecycle.pendentes, tone: 'text-amber-700 dark:text-amber-400' },
            { label: 'Canceladas', value: intel.activityLifecycle.canceladas, tone: 'text-red-700 dark:text-red-400' },
            { label: 'Em rascunho', value: intel.activityLifecycle.rascunhosNaoPublicados, tone: 'text-sky-700 dark:text-sky-400' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2.5 text-center dark:border-[#2b220f] dark:bg-black/60"
            >
              <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">{stat.label}</p>
              <p className={`mt-0.5 text-xl font-bold tabular-nums ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Compact Upcoming Timeline */}
        <div className="mt-4 border-t border-[#efe6d2] pt-3.5 dark:border-[#241c0c]">
          <p className="mb-2.5 text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
            Linha do tempo — próximas reuniões, aniversariantes e programações especiais
          </p>
          {intel.upcomingTimeline.length === 0 ? (
            <p className="flex items-center gap-1.5 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>Nenhuma atividade futura cadastrada a partir de hoje.</span>
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {intel.upcomingTimeline.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2.5 rounded-xl border border-[#efe6d2] bg-[#faf7f0]/50 p-3 dark:border-[#2b220f] dark:bg-black/60"
                >
                  {item.kind === 'aniversario' ? (
                    <Cake className="mt-0.5 h-4 w-4 shrink-0 text-pink-600 dark:text-pink-400" />
                  ) : item.kind === 'especial' ? (
                    <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  ) : (
                    <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold tabular-nums text-[#7a540e] dark:text-[#d9b24c]">
                      {formatShortDate(item.date)} · {item.label}
                    </p>
                    <p className="truncate text-xs font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* INLINE COUPLE DETAIL MODAL (Section 5.8 — no extra tab!) */}
      <GuideCoupleDetailModal
        profile={selectedCoupleProfile}
        groupName={groupName}
        periodLabel={intel.range.label}
        onClose={() => setSelectedCoupleId(null)}
        onOpenInMembers={(cid) => onOpenMembersTab(cid)}
        onNotify={onNotify}
      />
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ExternalLink,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { MONTHS_2027 } from '../data/calendar2027';
import {
  AttendanceMap,
  CalendarEvent,
  EventCategory,
  GroupCouple,
} from '../types/calendar';
import { formatShortDate, pad2 } from '../utils/calendarMath';
import {
  computeDetailedCoupleParticipation,
  COUPLE_STATUS_LABELS,
  ENGAGEMENT_STATUS_LABELS,
  MemberEngagementStatus,
} from '../utils/guidePlannerMath';
import { countConfirmedGuests } from '../utils/loyaltyMath';
import { TabDashboardSummary } from './TabDashboardSummary';

export type FrequencyHistoryFilter =
  | 'all'
  | 'regular'
  | 'atencao'
  | 'afastando'
  | 'visitante'
  | 'inativo';

type PeriodSelection =
  | 'all'
  | 'q1'
  | 'q2'
  | 'q3'
  | 'q4'
  | `m-${number}`;

interface FrequencyHistoryPanelProps {
  calendarYear: number;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  initialCoupleId?: string | null;
  onClearInitialCoupleId?: () => void;
  initialStatusFilter?: FrequencyHistoryFilter | null;
  onClearInitialStatusFilter?: () => void;
  onOpenMeetingAttendance: (eventId: string) => void;
  onOpenCoupleInMembers?: (coupleId: string) => void;
}

const CATEGORY_LABELS: Record<EventCategory | 'all', string> = {
  all: 'Todos os tipos',
  study: 'Estudos',
  fellowship: 'Confraternizações',
  birthday: 'Aniversariantes',
};

function getPeriodBounds(year: number, period: PeriodSelection): {
  startDate?: string;
  endDate?: string;
  label: string;
} {
  if (period === 'all') return { label: `Ano ${year}` };
  if (period === 'q1') return { startDate: `${year}-01-01`, endDate: `${year}-03-31`, label: `1º trimestre ${year}` };
  if (period === 'q2') return { startDate: `${year}-04-01`, endDate: `${year}-06-30`, label: `2º trimestre ${year}` };
  if (period === 'q3') return { startDate: `${year}-07-01`, endDate: `${year}-09-30`, label: `3º trimestre ${year}` };
  if (period === 'q4') return { startDate: `${year}-10-01`, endDate: `${year}-12-31`, label: `4º trimestre ${year}` };
  const monthNum = Number(period.replace('m-', ''));
  const meta = MONTHS_2027.find((m) => m.month === monthNum);
  const lastDay = new Date(year, monthNum, 0).getDate();
  return {
    startDate: `${year}-${pad2(monthNum)}-01`,
    endDate: `${year}-${pad2(monthNum)}-${pad2(lastDay)}`,
    label: `${meta?.name ?? `Mês ${monthNum}`} ${year}`,
  };
}

function getEngagementBadgeClass(status: MemberEngagementStatus): string {
  switch (status) {
    case 'regular':
      return 'border-[#1e7f46]/70 bg-[#06140c] text-[#72e0a1]';
    case 'atencao':
      return 'border-[#d9b24c]/70 bg-[#1a1406] text-[#f5dc8e]';
    case 'afastando':
      return 'border-[#b84a14]/80 bg-[#240d04] text-[#ffc069]';
    case 'inativo':
      return 'border-[#5a2020] bg-[#1a0808] text-[#fca5a5]';
    default:
      return 'border-[#3a2d10] bg-[#0a0a0a] text-[#a69d88]';
  }
}

export function FrequencyHistoryPanel({
  calendarYear,
  couples,
  events,
  attendance,
  initialCoupleId,
  onClearInitialCoupleId,
  initialStatusFilter,
  onClearInitialStatusFilter,
  onOpenMeetingAttendance,
  onOpenCoupleInMembers,
}: FrequencyHistoryPanelProps) {
  const [period, setPeriod] = useState<PeriodSelection>('all');
  const [category, setCategory] = useState<EventCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<FrequencyHistoryFilter>(
    initialStatusFilter ?? 'all'
  );
  const [search, setSearch] = useState('');
  const [expandedCoupleId, setExpandedCoupleId] = useState<string | null>(
    initialCoupleId ?? null
  );

  useEffect(() => {
    if (initialCoupleId) {
      setExpandedCoupleId(initialCoupleId);
      setStatusFilter('all');
      setSearch('');
      onClearInitialCoupleId?.();
    }
  }, [initialCoupleId, onClearInitialCoupleId]);

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      onClearInitialStatusFilter?.();
    }
  }, [initialStatusFilter, onClearInitialStatusFilter]);

  const periodBounds = useMemo(
    () => getPeriodBounds(calendarYear, period),
    [calendarYear, period]
  );

  const detailed = useMemo(
    () =>
      computeDetailedCoupleParticipation({
        couples,
        events,
        attendance,
        startDate: periodBounds.startDate,
        endDate: periodBounds.endDate,
        category,
      }),
    [couples, events, attendance, periodBounds.startDate, periodBounds.endDate, category]
  );

  const periodEventStats = useMemo(() => {
    const inPeriod = events.filter((e) => {
      if (category !== 'all' && e.category !== category) return false;
      if (periodBounds.startDate && e.date < periodBounds.startDate) return false;
      if (periodBounds.endDate && e.date > periodBounds.endDate) return false;
      return true;
    });
    const canceled = inPeriod.filter((e) => e.status === 'cancelada');
    const completed = inPeriod.filter(
      (e) =>
        e.status !== 'cancelada' &&
        (e.status === 'realizada' || Boolean(attendance[e.id]?.completed))
    );
    const totalVisitorsConfirmed = completed.reduce(
      (acc, evt) => acc + countConfirmedGuests(attendance[evt.id]),
      0
    );
    return {
      totalInPeriod: inPeriod.length,
      completedCount: completed.length,
      canceledCount: canceled.length,
      totalVisitorsConfirmed,
    };
  }, [events, attendance, category, periodBounds.startDate, periodBounds.endDate]);

  const summary = useMemo(() => {
    const activeRows = detailed.filter((d) => d.active);
    const evaluated = activeRows.filter((d) => d.meetingsEvaluated > 0);
    const avgPct =
      evaluated.length > 0
        ? Math.round(evaluated.reduce((acc, r) => acc + r.attendancePct, 0) / evaluated.length)
        : 0;
    const regularCount = activeRows.filter((d) => d.engagementStatus === 'regular').length;
    const attentionCount = activeRows.filter((d) => d.engagementStatus === 'atencao').length;
    const driftingCount = activeRows.filter((d) => d.engagementStatus === 'afastando').length;
    const visitorCount = activeRows.filter((d) => d.status === 'visitante').length;
    const inactiveCount = detailed.filter((d) => !d.active).length;

    return {
      activeCount: activeRows.length,
      avgPct,
      regularCount,
      attentionCount,
      driftingCount,
      visitorCount,
      inactiveCount,
    };
  }, [detailed]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return detailed
      .filter((row) => {
        if (statusFilter === 'regular' && row.engagementStatus !== 'regular') return false;
        if (statusFilter === 'atencao' && row.engagementStatus !== 'atencao') return false;
        if (statusFilter === 'afastando' && row.engagementStatus !== 'afastando') return false;
        if (statusFilter === 'visitante' && (!row.active || row.status !== 'visitante')) {
          return false;
        }
        if (statusFilter === 'inativo' && row.active) return false;
        if (!q) return true;
        const hay = [
          row.spouse1Code,
          row.spouse2Code,
          row.fullName,
          row.shortName,
          row.spouse1Name,
          row.spouse2Name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return b.attendancePct - a.attendancePct || a.shortName.localeCompare(b.shortName, 'pt-BR');
      });
  }, [detailed, statusFilter, search]);

  const filterChips: { id: FrequencyHistoryFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Todos', count: detailed.length },
    { id: 'regular', label: 'Regulares', count: summary.regularCount },
    { id: 'atencao', label: 'Em atenção', count: summary.attentionCount },
    { id: 'afastando', label: 'Se afastando', count: summary.driftingCount },
    { id: 'visitante', label: 'Visitantes', count: summary.visitorCount },
    { id: 'inativo', label: 'Inativos', count: summary.inactiveCount },
  ];

  return (
    <div className="space-y-4" data-testid="frequency-history-panel">
      {/* Executive Consolidated KPIs */}
      <TabDashboardSummary
        ariaLabel="Resumo consolidado de participação por casal e membro"
        testId="frequency-history-summary"
        headerLeft={
          <span className="inline-flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
            <strong className="font-semibold text-[#f5dc8e]">
              Consolidado · {periodBounds.label}
            </strong>
            <span aria-hidden="true">·</span>
            <span>{CATEGORY_LABELS[category]}</span>
          </span>
        }
        headerRight={
          <span className="text-[11px] text-[#a69d88] tabular-nums">
            {periodEventStats.completedCount} encontros contabilizados
            {periodEventStats.canceledCount > 0
              ? ` · ${periodEventStats.canceledCount} cancelado(s) excluído(s)`
              : ''}
          </span>
        }
        items={[
          {
            id: 'avg',
            label: 'Assiduidade média',
            value: `${summary.avgPct}%`,
            subtext: `${summary.activeCount} ativos avaliados (inativos excluídos)`,
            tone: summary.avgPct >= 75 ? 'emerald' : summary.avgPct >= 50 ? 'gold' : 'amber',
            testId: 'history-kpi-avg',
          },
          {
            id: 'regular',
            label: 'Participando regularmente',
            value: summary.regularCount,
            subtext: 'Frequência consistente nos encontros',
            tone: 'emerald',
            testId: 'history-kpi-regular',
          },
          {
            id: 'drifting',
            label: 'Atenção / Se afastando',
            value: summary.attentionCount + summary.driftingCount,
            subtext:
              summary.driftingCount > 0
                ? `${summary.driftingCount} se afastando · ${summary.attentionCount} em atenção`
                : 'Acompanhamento pastoral em dia',
            tone: summary.driftingCount > 0 ? 'amber' : 'neutral',
            testId: 'history-kpi-drifting',
          },
          {
            id: 'visitors',
            label: 'Visitantes e convidados',
            value: periodEventStats.totalVisitorsConfirmed,
            subtext: `${summary.visitorCount} cadastrado(s) como visitante`,
            tone: periodEventStats.totalVisitorsConfirmed > 0 ? 'gold' : 'neutral',
            testId: 'history-kpi-visitors',
          },
        ]}
      />

      {/* Unified Filter Bar */}
      <section
        aria-label="Filtros de período, tipo de encontro e situação"
        className="space-y-3 rounded-[14px] border border-[#d6c39a] bg-white p-4 shadow-xs sm:p-5 dark:border-[#4a3a14] dark:bg-black"
      >
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label
              htmlFor="history-period-select"
              className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8a5d0c] dark:text-[#d9b24c]"
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Período</span>
            </label>
            <select
              id="history-period-select"
              value={period}
              onChange={(e) => setPeriod(e.target.value as PeriodSelection)}
              className="h-10 w-full rounded-lg border border-[#cbb78c] bg-white px-3 text-xs font-medium text-[#14110c] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none sm:text-sm dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
            >
              <option value="all">Ano completo ({calendarYear})</option>
              <option value="q1">1º Trimestre (Jan–Mar)</option>
              <option value="q2">2º Trimestre (Abr–Jun)</option>
              <option value="q3">3º Trimestre (Jul–Set)</option>
              <option value="q4">4º Trimestre (Out–Dez)</option>
              <optgroup label="Por mês">
                {MONTHS_2027.map((m) => (
                  <option key={m.month} value={`m-${m.month}`}>
                    {m.name} ({calendarYear})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="history-category-select"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#8a5d0c] dark:text-[#d9b24c]"
            >
              Tipo de encontro
            </label>
            <select
              id="history-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as EventCategory | 'all')}
              className="h-10 w-full rounded-lg border border-[#cbb78c] bg-white px-3 text-xs font-medium text-[#14110c] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none sm:text-sm dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
            >
              {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="history-member-search"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#8a5d0c] dark:text-[#d9b24c]"
            >
              Buscar casal ou membro
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6416] dark:text-[#e6c25e]"
                aria-hidden="true"
              />
              <input
                id="history-member-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nome do casal, cônjuge ou código..."
                className="gp-search-input h-10 w-full rounded-lg border border-[#cbb78c] bg-white pl-8 pr-9 text-xs font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none sm:text-sm dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Limpar busca de casal ou membro"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#6e614d] transition-colors hover:bg-[#f2ead9] hover:text-[#14110c] dark:text-[#c8bfa8] dark:hover:bg-[#241c0d] dark:hover:text-[#fffdf7]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Situation / Engagement Filter Chips */}
        <div
          role="group"
          aria-label="Filtrar por situação e assiduidade"
          className="flex flex-wrap items-center gap-1.5 border-t border-[#e8dec7] pt-3 dark:border-[#261e0c]"
        >
          {filterChips.map((chip) => {
            const active = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(chip.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold tabular-nums transition-colors ${
                  active
                    ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                    : 'border-[#d6c39a] bg-[#faf7f0] text-[#4a4134] hover:border-[#9a6f18] hover:text-[#14110c] dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#cfc6b0] dark:hover:border-[#8f6f22] dark:hover:text-[#f5dc8e]'
                }`}
              >
                <span>{chip.label}</span>
                <span className={active ? 'opacity-80' : 'text-[#786b56] dark:text-[#a69d88]'}>({chip.count})</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Consolidated Couple & Individual Attendance List */}
      <section
        aria-label="Histórico consolidado de presença por casal e membro"
        className="overflow-hidden rounded-[14px] border border-[#4a3a14] bg-black"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#382b12] px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="font-serif-display text-xl font-bold text-[#f5dc8e]">
              Participação Consolidada (Casais e Membros)
            </h2>
            <p className="text-xs text-[#a69d88]">
              Sem registros duplicados: cada chamada alimenta automaticamente o histórico do casal e
              o acompanhamento individual de cada cônjuge.
            </p>
          </div>
          <span className="text-xs text-[#c8bfa8] tabular-nums">
            {filteredRows.length} de {detailed.length} registros
          </span>
        </div>

        {filteredRows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Users className="mx-auto mb-2 h-6 w-6 text-[#8f6f22]" aria-hidden="true" />
            <p className="text-sm font-medium text-[#f5efe0]">
              Nenhum membro ou casal encontrado para os filtros aplicados.
            </p>
            <p className="mt-1 text-xs text-[#a69d88]">
              Ajuste o período, o tipo de encontro ou a situação acima para ver o histórico completo.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#251d0b]" data-testid="frequency-history-list">
            {filteredRows.map((row) => {
              const isExpanded = expandedCoupleId === row.coupleId;
              return (
                <li
                  key={row.coupleId}
                  data-testid={`history-row-${row.coupleId}`}
                  className={row.active ? 'bg-black' : 'bg-[#090505] opacity-85'}
                >
                  <div className="flex flex-col gap-3 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                    {/* Left: Identity & Badges */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-[#3a2d10] bg-[#0c0a05] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#d9b24c] tabular-nums">
                          {row.spouse1Code || '—'}
                          {row.isLinkedCouple && row.spouse2Code ? ` / ${row.spouse2Code}` : ''}
                        </span>
                        <h3 className="font-serif-display text-lg font-bold text-[#f5dc8e]">
                          {row.fullName}
                        </h3>
                        <span className="rounded border border-[#3a2d10] bg-[#0b0904] px-1.5 py-0.5 text-[10px] font-medium text-[#c8bfa8]">
                          {row.isLinkedCouple ? 'Casal' : 'Individual'}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${getEngagementBadgeClass(
                            row.engagementStatus
                          )}`}
                        >
                          {ENGAGEMENT_STATUS_LABELS[row.engagementStatus]}
                        </span>
                        {row.status !== 'ativo' && (
                          <span className="rounded border border-[#3a2d10] px-1.5 py-0.5 text-[10px] text-[#c8bfa8]">
                            {COUPLE_STATUS_LABELS[row.status]}
                          </span>
                        )}
                      </div>

                      {/* Individual breakdown line */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#c8bfa8] tabular-nums">
                        {row.isLinkedCouple ? (
                          <>
                            <span>
                              Casal junto:{' '}
                              <strong className="text-[#72e0a1]">{row.couplePresentCount}</strong>
                            </span>
                            <span>
                              {row.spouse1Name.split(' ')[0]}:{' '}
                              <strong className="text-[#f5efe0]">{row.spouse1Pct}%</strong> (
                              {row.spouse1PresentCount})
                            </span>
                            <span>
                              {row.spouse2Name.split(' ')[0]}:{' '}
                              <strong className="text-[#f5efe0]">{row.spouse2Pct}%</strong> (
                              {row.spouse2PresentCount})
                            </span>
                          </>
                        ) : (
                          <span>
                            Presenças:{' '}
                            <strong className="text-[#72e0a1]">{row.couplePresentCount}</strong>
                          </span>
                        )}
                        <span>
                          Ausências:{' '}
                          <strong className={row.absentCount > 0 ? 'text-[#ffc069]' : 'text-[#a69d88]'}>
                            {row.absentCount}
                          </strong>
                        </span>
                        {row.guestsBroughtCount > 0 && (
                          <span>
                            Convidados:{' '}
                            <strong className="text-[#d9b24c]">{row.guestsBroughtCount}</strong>
                          </span>
                        )}
                      </div>

                      {row.attentionReason && row.active && (
                        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#ffc069]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{row.attentionReason}</span>
                        </p>
                      )}
                    </div>

                    {/* Right: Attendance % + Expand History */}
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-left sm:text-right">
                        <p
                          className={`text-2xl font-bold leading-none tabular-nums ${
                            !row.active
                              ? 'text-[#fca5a5]'
                              : row.attendancePct >= 75
                                ? 'text-[#72e0a1]'
                                : row.attendancePct >= 50
                                  ? 'text-[#f5dc8e]'
                                  : 'text-[#ffc069]'
                          }`}
                        >
                          {row.attendancePct}%
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#a69d88] tabular-nums">
                          {row.meetingsEvaluated}{' '}
                          {row.meetingsEvaluated === 1 ? 'encontro' : 'encontros'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {onOpenCoupleInMembers && (
                          <button
                            type="button"
                            onClick={() => onOpenCoupleInMembers(row.coupleId)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs font-medium text-[#cfc6b0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cadastro</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedCoupleId((prev) =>
                              prev === row.coupleId ? null : row.coupleId
                            )
                          }
                          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                            isExpanded
                              ? 'border-[#d9b24c] bg-[#1a1406] text-[#f5dc8e]'
                              : 'border-[#3a2d10] bg-black text-[#cfc6b0] hover:border-[#d9b24c] hover:text-[#f5dc8e]'
                          }`}
                        >
                          <span>Histórico</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Meeting-by-Meeting Timeline */}
                  {isExpanded && (
                    <div className="border-t border-[#261e0c] bg-[#060604] px-4 py-3.5 sm:px-5">
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#d9b24c]">
                          Histórico por encontro ({row.meetingHistory.length})
                        </p>
                        {row.joinedDate && (
                          <span className="text-[11px] text-[#a69d88] tabular-nums">
                            No grupo desde {formatShortDate(row.joinedDate)}
                          </span>
                        )}
                      </div>

                      {row.meetingHistory.length === 0 ? (
                        <p className="text-xs text-[#a69d88]">
                          Nenhum encontro realizado com chamada registrada neste período.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-[#32270f] text-[11px] text-[#a69d88]">
                                <th className="py-2 pr-3 font-medium">Data</th>
                                <th className="py-2 pr-3 font-medium">Encontro</th>
                                <th className="py-2 px-2 font-medium">Situação</th>
                                {row.isLinkedCouple && (
                                  <th className="py-2 px-2 font-medium">Individual</th>
                                )}
                                <th className="py-2 px-2 font-medium">Convidados / Obs.</th>
                                <th className="py-2 pl-2 text-right font-medium">Chamada</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#1f1809] tabular-nums">
                              {row.meetingHistory.map((entry) => (
                                <tr key={entry.eventId} className="hover:bg-[#0d0c08]">
                                  <td className="py-2 pr-3 font-medium text-[#ffc069]">
                                    {formatShortDate(entry.date)}
                                  </td>
                                  <td className="py-2 pr-3 text-[#f5efe0]">{entry.title}</td>
                                  <td className="py-2 px-2">
                                    {entry.status === 'present' ? (
                                      <span className="inline-flex items-center gap-1 font-semibold text-[#72e0a1]">
                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                        Presente
                                      </span>
                                    ) : entry.status === 'partial' ? (
                                      <span className="inline-flex items-center gap-1 font-semibold text-[#f5dc8e]">
                                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                        Parcial / Justif.
                                      </span>
                                    ) : entry.status === 'absent' ? (
                                      <span className="inline-flex items-center gap-1 font-semibold text-[#ffc069]">
                                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                                        Ausente
                                      </span>
                                    ) : (
                                      <span className="text-[#8a816e]">Sem marcação</span>
                                    )}
                                  </td>
                                  {row.isLinkedCouple && (
                                    <td className="py-2 px-2 text-[#c8bfa8]">
                                      <span
                                        className={
                                          entry.spouse1Present ? 'text-[#72e0a1]' : 'text-[#8a816e]'
                                        }
                                      >
                                        {row.spouse1Name.split(' ')[0]}:{' '}
                                        {entry.spouse1Present ? 'Sim' : 'Não'}
                                      </span>
                                      <span className="mx-1.5 text-[#5a4e37]">·</span>
                                      <span
                                        className={
                                          entry.spouse2Present ? 'text-[#72e0a1]' : 'text-[#8a816e]'
                                        }
                                      >
                                        {row.spouse2Name.split(' ')[0]}:{' '}
                                        {entry.spouse2Present ? 'Sim' : 'Não'}
                                      </span>
                                    </td>
                                  )}
                                  <td className="py-2 px-2 text-[#a69d88]">
                                    {entry.guestsConfirmed > 0 && (
                                      <span className="mr-2 font-medium text-[#72e0a1]">
                                        +{entry.guestsConfirmed} conv.
                                      </span>
                                    )}
                                    {entry.note || (entry.guestsConfirmed === 0 ? '—' : '')}
                                  </td>
                                  <td className="py-2 pl-2 text-right">
                                    <button
                                      type="button"
                                      onClick={() => onOpenMeetingAttendance(entry.eventId)}
                                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#d9b24c] hover:underline"
                                    >
                                      <ClipboardCheck className="h-3 w-3" aria-hidden="true" />
                                      <span>Abrir</span>
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

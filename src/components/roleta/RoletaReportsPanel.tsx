import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  FileDown,
  FileText,
  History,
  Printer,
  Save,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { AttendanceMap, CalendarEvent, GroupCouple } from '../../types/calendar';
import {
  RoletaActiveRound,
  RoletaCategory,
  RoletaScoreAuditEntry,
  RoletaSettings,
  RoletaTurnOutcome,
  SpecialResourceId,
} from '../../types/roleta';
import { ROLETA_MODALITIES } from '../../data/roletaSeed';
import { SPECIAL_RESOURCE_BY_ID } from '../../utils/roletaShuffle';
import {
  exportAnnualRoletaReportPdf,
  exportCoupleRoletaReportPdf,
  exportRoletaHistoryPdf,
  exportRoletaRoundPdf,
} from '../../utils/roletaPdfGenerator';
import {
  RoletaPeriodFilter,
  RoletaReportPeriodType,
  buildAnnualRoletaReport,
  buildCoupleRoletaReport,
  formatRoundDuration,
  getAvailableRoletaYears,
  getIsoMonth,
  getIsoYear,
  getQuarterForMonth,
  getRoundCalendarYear,
  getRoundDateIso,
} from '../../utils/roletaReportsMath';
import { loadAnnualObservations, saveAnnualObservation } from '../../utils/roletaStorage';
import { CorrectionModalTab } from './RoletaCorrectionModal';

interface RoletaReportsPanelProps {
  couples: GroupCouple[];
  history: RoletaActiveRound[];
  categories: RoletaCategory[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  auditLog: RoletaScoreAuditEntry[];
  settings: RoletaSettings;
  groupName: string;
  isAdmin: boolean;
  todayIso: string;
  onOpenCorrection: (round: RoletaActiveRound, initialTab?: CorrectionModalTab) => void;
  onNotify: (message: string) => void;
}

type ReportsSubTab = 'individual' | 'anual' | 'historico';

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

const OUTCOME_LABEL: Record<RoletaTurnOutcome, string> = {
  correct: 'Acerto',
  passed_correct: 'Acerto (Repasse)',
  needs_complement: 'Precisou complementar',
  wrong: 'Não acertou',
  passed_wrong: 'Não acertou (Repasse)',
  skipped: 'Pulada',
  annulled: 'Anulada',
};

function formatBrDate(iso?: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

function formatBrDateTime(iso?: string): string {
  if (!iso) return '—';
  const datePart = formatBrDate(iso);
  const timePart = iso.length >= 16 ? iso.slice(11, 16) : '';
  return timePart ? `${datePart} ${timePart}` : datePart;
}

export const RoletaReportsPanel: React.FC<RoletaReportsPanelProps> = ({
  couples,
  history,
  categories,
  events,
  attendance,
  auditLog,
  settings,
  groupName,
  isAdmin,
  todayIso,
  onOpenCorrection,
  onNotify,
}) => {
  const defaultYear = useMemo(() => getIsoYear(todayIso), [todayIso]);
  const defaultMonth = useMemo(() => getIsoMonth(todayIso), [todayIso]);
  const availableYears = useMemo(
    () => getAvailableRoletaYears(history, defaultYear),
    [history, defaultYear]
  );

  const [subTab, setSubTab] = useState<ReportsSubTab>('individual');
  const [selectedCoupleId, setSelectedCoupleId] = useState<string>(() => couples[0]?.id ?? '');
  const [periodType, setPeriodType] = useState<RoletaReportPeriodType>('year');
  const [selectedYear, setSelectedYear] = useState<number>(() => availableYears[0] ?? defaultYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(defaultMonth);
  const [selectedQuarter, setSelectedQuarter] = useState<number>(() =>
    getQuarterForMonth(defaultMonth)
  );
  const [annualYear, setAnnualYear] = useState<number>(() => availableYears[0] ?? defaultYear);
  const [historyYearFilter, setHistoryYearFilter] = useState<string>('all');
  const [expandedRoundId, setExpandedRoundId] = useState<string | null>(null);

  const modalityLabelMap = useMemo(
    () => new Map(ROLETA_MODALITIES.map((m) => [m.id, m.shortName])),
    []
  );

  // Persisted annual guide observations keyed by calendar year
  const [observationsMap, setObservationsMap] = useState<Record<number, string>>(() =>
    loadAnnualObservations()
  );
  const [obsDraft, setObsDraft] = useState<string>(
    () => loadAnnualObservations()[availableYears[0] ?? defaultYear] ?? ''
  );

  useEffect(() => {
    setObsDraft(observationsMap[annualYear] ?? '');
  }, [annualYear, observationsMap]);

  useEffect(() => {
    if (!couples.some((c) => c.id === selectedCoupleId) && couples.length > 0) {
      setSelectedCoupleId(couples[0].id);
    }
  }, [couples, selectedCoupleId]);

  const activePeriod: RoletaPeriodFilter = useMemo(
    () => ({
      periodType,
      year: selectedYear,
      month: periodType === 'month' ? selectedMonth : undefined,
      quarter: periodType === 'quarter' ? selectedQuarter : undefined,
    }),
    [periodType, selectedYear, selectedMonth, selectedQuarter]
  );

  const selectedCouple = useMemo(
    () => couples.find((c) => c.id === selectedCoupleId) ?? couples[0] ?? null,
    [couples, selectedCoupleId]
  );

  const coupleReport = useMemo(() => {
    if (!selectedCouple) return null;
    return buildCoupleRoletaReport({
      couple: selectedCouple,
      rounds: history,
      categories,
      events,
      attendance,
      auditLog,
      period: activePeriod,
    });
  }, [selectedCouple, history, categories, events, attendance, auditLog, activePeriod]);

  const annualReport = useMemo(
    () =>
      buildAnnualRoletaReport({
        year: annualYear,
        rounds: history,
        couples,
        categories,
        events,
        attendance,
        auditLog,
        guideObservations: observationsMap[annualYear] ?? '',
      }),
    [annualYear, history, couples, categories, events, attendance, auditLog, observationsMap]
  );

  const filteredHistoryRounds = useMemo(() => {
    const sorted = [...history].sort((a, b) =>
      getRoundDateIso(b).localeCompare(getRoundDateIso(a))
    );
    if (historyYearFilter === 'all') return sorted;
    const yr = Number(historyYearFilter);
    return sorted.filter((r) => getRoundCalendarYear(r) === yr);
  }, [history, historyYearFilter]);

  const handleSaveObservation = () => {
    const updated = saveAnnualObservation(annualYear, obsDraft);
    setObservationsMap(updated);
    onNotify(`Observações do Guia para o ano ${annualYear} salvas com sucesso.`);
  };

  const showPointsInIndividual = Boolean(settings.scoringEnabled && coupleReport?.hasScoringData);

  return (
    <div className="space-y-5" data-testid="roleta-reports-panel">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4a3a14] bg-[#14110b] p-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
            Acompanhamento Educativo &amp; Registro Anual
          </div>
          <h2 className="mt-0.5 font-serif-display text-2xl font-bold text-[#f7f2e7]">
            Relatórios da Roleta da Verdade
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Tipo de relatório">
          {[
            { id: 'individual' as const, label: 'Individual por Casal', icon: UserCheck },
            { id: 'anual' as const, label: 'Registro Geral Anual', icon: Calendar },
            { id: 'historico' as const, label: 'Histórico & Auditoria', icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`roleta-reports-subtab-${tab.id}`}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-[#d9b24c] bg-[#d9b24c] text-[#0e0c08]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#c8bda6] hover:border-[#4a3a14] hover:text-[#f7f2e7]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: RELATÓRIO INDIVIDUAL POR CASAL                             */}
      {/* ===================================================================== */}
      {subTab === 'individual' && (
        <div className="space-y-4" data-testid="roleta-individual-report">
          {/* Filters & Actions */}
          <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="lg:col-span-2">
                <label
                  htmlFor="roleta-report-couple-select"
                  className="mb-1 block text-xs font-semibold text-[#c8bda6]"
                >
                  Casal Cadastrado
                </label>
                <select
                  id="roleta-report-couple-select"
                  value={selectedCoupleId}
                  onChange={(e) => setSelectedCoupleId(e.target.value)}
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
                >
                  {couples.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.names} {!c.active ? '(Inativo)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="roleta-report-period-type"
                  className="mb-1 block text-xs font-semibold text-[#c8bda6]"
                >
                  Período
                </label>
                <select
                  id="roleta-report-period-type"
                  value={periodType}
                  onChange={(e) => setPeriodType(e.target.value as RoletaReportPeriodType)}
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
                >
                  <option value="month">Mensal</option>
                  <option value="quarter">Trimestral</option>
                  <option value="year">Anual</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="roleta-report-year-select"
                  className="mb-1 block text-xs font-semibold text-[#c8bda6]"
                >
                  Ano
                </label>
                <select
                  id="roleta-report-year-select"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {periodType === 'month' && (
                <div>
                  <label
                    htmlFor="roleta-report-month-select"
                    className="mb-1 block text-xs font-semibold text-[#c8bda6]"
                  >
                    Mês
                  </label>
                  <select
                    id="roleta-report-month-select"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {periodType === 'quarter' && (
                <div>
                  <label
                    htmlFor="roleta-report-quarter-select"
                    className="mb-1 block text-xs font-semibold text-[#c8bda6]"
                  >
                    Trimestre
                  </label>
                  <select
                    id="roleta-report-quarter-select"
                    value={selectedQuarter}
                    onChange={(e) => setSelectedQuarter(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
                  >
                    <option value={1}>1º Trimestre (Jan–Mar)</option>
                    <option value={2}>2º Trimestre (Abr–Jun)</option>
                    <option value={3}>3º Trimestre (Jul–Set)</option>
                    <option value={4}>4º Trimestre (Out–Dez)</option>
                  </select>
                </div>
              )}
            </div>

            {coupleReport && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#2c2416] pt-3.5">
                <p className="text-xs text-[#b9ae98]">
                  Acompanhamento individual de caráter educativo e pastoral — sem exposição de
                  ranking competitivo.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3.5 py-2 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Imprimir</span>
                  </button>
                  <button
                    type="button"
                    data-testid="roleta-export-couple-pdf-btn"
                    onClick={() => {
                      exportCoupleRoletaReportPdf(
                        coupleReport,
                        groupName,
                        showPointsInIndividual
                      );
                      onNotify(`Relatório PDF de ${coupleReport.coupleName} gerado.`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-4 py-2 text-xs font-bold text-[#0e0c08] hover:brightness-110"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    <span>Exportar PDF</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {!coupleReport ? (
            <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-8 text-center text-sm text-[#c8bda6]">
              Cadastre ao menos um casal na aba Membros para visualizar o relatório individual.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Couple Header + Period Comparison */}
              <div className="rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#d9b24c]">
                      Relatório Individual · {coupleReport.periodLabel}
                    </div>
                    <h3 className="mt-1 font-serif-display text-2xl font-bold text-[#f7f2e7]">
                      {coupleReport.coupleName}
                    </h3>
                  </div>

                  <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3.5 py-2 text-xs">
                    <div className="text-[#9e937d]">
                      Comparativo ({coupleReport.previousPeriodComparison.previousPeriodLabel})
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#f7f2e7]">
                        {coupleReport.previousPeriodComparison.questionsDelta >= 0 ? (
                          <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <TrendingDown className="h-3.5 w-3.5 text-amber-400" />
                        )}
                        {coupleReport.previousPeriodComparison.questionsDelta >= 0 ? '+' : ''}
                        {coupleReport.previousPeriodComparison.questionsDelta} perguntas
                      </span>
                      <span className="text-[#c8bda6]">
                        Aproveitamento:{' '}
                        {coupleReport.previousPeriodComparison.accuracyDelta >= 0 ? '+' : ''}
                        {coupleReport.previousPeriodComparison.accuracyDelta} pp
                      </span>
                    </div>
                  </div>
                </div>

                {/* Strict separation: Reuniões do Grupo vs. Roleta da Verdade */}
                <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {/* Reuniões do Grupo */}
                  <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
                      Presença nas Reuniões do Grupo
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-3 tabular-nums">
                      <div>
                        <div className="text-xl font-bold text-[#f7f2e7]">
                          {coupleReport.meetingsHeldInPeriod}
                        </div>
                        <div className="text-[11px] text-[#a79c84]">Reuniões realizadas</div>
                      </div>
                      <div>
                        <div className="text-xl font-bold text-[#f5dc8e]">
                          {coupleReport.meetingsAttendedInPeriod}
                        </div>
                        <div className="text-[11px] text-[#a79c84]">Reuniões presentes</div>
                      </div>
                      <div>
                        <div className="text-xl font-bold text-emerald-300">
                          {coupleReport.meetingPresenceRatePct}%
                        </div>
                        <div className="text-[11px] text-[#a79c84]">Frequência</div>
                      </div>
                    </div>
                  </div>

                  {/* Participação na Roleta da Verdade */}
                  <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-4">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
                      Participação na Roleta da Verdade
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums">
                      <div>
                        <div className="text-xl font-bold text-[#f7f2e7]">
                          {coupleReport.roundsParticipated}
                          <span className="text-xs font-normal text-[#8c806a]">
                            /{coupleReport.roletaActivitiesInPeriod}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#a79c84]">Rodadas</div>
                      </div>
                      <div>
                        <div className="text-xl font-bold text-[#f5dc8e]">
                          {coupleReport.questionsAnswered}
                        </div>
                        <div className="text-[11px] text-[#a79c84]">Perguntas</div>
                      </div>
                      <div>
                        <div className="text-xl font-bold text-emerald-300">
                          {coupleReport.hitsCount}
                        </div>
                        <div className="text-[11px] text-[#a79c84]">Acertos</div>
                      </div>
                      <div>
                        <div className="text-xl font-bold text-amber-300">
                          {coupleReport.needsComplementCount}
                        </div>
                        <div className="text-[11px] text-[#a79c84]">A complementar</div>
                      </div>
                    </div>

                    {showPointsInIndividual && (
                      <div className="mt-3 border-t border-[#241d12] pt-2.5 text-xs text-[#c8bda6] tabular-nums">
                        Pontuação acumulada no período (pontuação ativa):{' '}
                        <strong className="text-[#f5dc8e]">
                          {coupleReport.accumulatedPoints} pts
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Categories Studied */}
              <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
                  <BookOpen className="h-4 w-4" />
                  <span>Categorias e Temas Bíblicos Estudados</span>
                </div>
                {coupleReport.categoriesStudied.length === 0 ? (
                  <p className="mt-2 text-xs text-[#9e937d]">
                    Nenhuma pergunta registrada para este casal no período selecionado.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {coupleReport.categoriesStudied.map((cat) => (
                      <div
                        key={cat.categoryId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="truncate text-xs font-semibold text-[#f7f2e7]">
                            {cat.categoryName}
                          </span>
                        </div>
                        <span className="shrink-0 text-xs tabular-nums text-[#c8bda6]">
                          <strong className="text-[#f5dc8e]">{cat.count}</strong> perg. ({cat.hits}{' '}
                          acertos)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Chronological Participation History */}
              <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
                <div className="text-sm font-bold text-[#f5dc8e]">
                  Histórico Cronológico de Participação ({coupleReport.participationHistory.length})
                </div>
                {coupleReport.participationHistory.length === 0 ? (
                  <p className="mt-2 text-xs text-[#9e937d]">
                    Sem participações registradas na Roleta da Verdade neste período.
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#2c2416] text-[11px] uppercase tracking-wider text-[#9e937d]">
                          <th className="py-2 pr-3">Data</th>
                          <th className="py-2 pr-3">Categoria</th>
                          <th className="py-2 pr-3">Pergunta / Referência</th>
                          <th className="py-2 pr-3">Resultado</th>
                          {showPointsInIndividual && <th className="py-2 text-right">Pontos</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#221c12]">
                        {coupleReport.participationHistory.map((item) => (
                          <tr
                            key={`${item.roundId}-${item.turnId}`}
                            className={item.annulled ? 'opacity-55 line-through' : ''}
                          >
                            <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-[#c8bda6]">
                              {formatBrDate(item.dateIso)}
                            </td>
                            <td className="py-2.5 pr-3 text-[#f5dc8e]">{item.categoryName}</td>
                            <td className="py-2.5 pr-3 text-[#f7f2e7]">
                              <div className="line-clamp-2">{item.prompt}</div>
                              <div className="mt-0.5 text-[11px] text-[#9e937d]">
                                {item.bibleRefLabel} · {item.roundTitle}
                              </div>
                              {(item.selectedAnswerText || item.specialResourceUsed) && (
                                <div className="mt-0.5 text-[11px] text-[#c8bda6]">
                                  {item.selectedAnswerText ? (
                                    <span>Resp. escolhida: {item.selectedAnswerText}</span>
                                  ) : null}
                                  {item.selectedAnswerText && item.specialResourceUsed ? ' · ' : ''}
                                  {item.specialResourceUsed ? (
                                    <span className="text-[#f5dc8e]">
                                      Recurso:{' '}
                                      {SPECIAL_RESOURCE_BY_ID[
                                        item.specialResourceUsed as SpecialResourceId
                                      ]?.title ?? item.specialResourceUsed}
                                    </span>
                                  ) : null}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 whitespace-nowrap font-semibold text-[#f7f2e7]">
                              {OUTCOME_LABEL[item.outcome] ?? item.outcome}
                            </td>
                            {showPointsInIndividual && (
                              <td className="py-2.5 text-right tabular-nums font-bold text-[#f5dc8e]">
                                {item.scoringEnabled && !item.annulled
                                  ? `${item.pointsAwarded} pts`
                                  : '—'}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Couple Corrections Log */}
              {coupleReport.correctionsLog.length > 0 && (
                <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Correções e Ajustes Registrados ({coupleReport.correctionsLog.length})</span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {coupleReport.correctionsLog.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[#c8bda6]">
                          <strong className="text-[#f5dc8e]">
                            {entry.fieldLabel || 'Ajuste de rodada'}
                          </strong>
                          <span className="tabular-nums text-[11px]">
                            {formatBrDateTime(entry.timestamp)} · {entry.actor}
                          </span>
                        </div>
                        <p className="mt-1 text-[#f7f2e7]">{entry.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: REGISTRO GERAL ANUAL (ALL 9 MANDATORY SECTIONS)            */}
      {/* ===================================================================== */}
      {subTab === 'anual' && (
        <div className="space-y-4" data-testid="roleta-annual-report">
          {/* Year selector + PDF export */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
                Registro Isolado por Ano Calendário
              </div>
              <h3 className="mt-0.5 font-serif-display text-2xl font-bold text-[#f7f2e7]">
                Relatório Anual da Roleta da Verdade · {annualYear}
              </h3>
              <p className="mt-1 text-xs text-[#b9ae98]">
                Os registros de cada ano permanecem separados para preservação histórica e consulta
                de anos anteriores.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label htmlFor="roleta-annual-year-select" className="sr-only">
                Selecionar ano do relatório anual
              </label>
              <select
                id="roleta-annual-year-select"
                value={annualYear}
                onChange={(e) => setAnnualYear(Number(e.target.value))}
                className="rounded-xl border border-[#4a3a14] bg-[#0e0c08] px-3.5 py-2 text-xs font-semibold text-[#f5dc8e]"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Ano {yr}
                  </option>
                ))}
              </select>

              <button
                type="button"
                data-testid="roleta-export-annual-pdf-btn"
                onClick={() => {
                  exportAnnualRoletaReportPdf(annualReport, groupName);
                  onNotify(`Relatório Anual ${annualYear} exportado em PDF.`);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-4 py-2 text-xs font-bold text-[#0e0c08] hover:brightness-110"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Exportar Relatório Anual (PDF)</span>
              </button>
            </div>
          </div>

          {/* Section 1: Resumo geral das atividades do ano */}
          <section className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
            <h4 className="text-sm font-bold text-[#f5dc8e]">
              1. Resumo Geral das Atividades de {annualYear}
            </h4>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums">
              <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3.5">
                <div className="text-2xl font-bold text-[#f5dc8e]">
                  {annualReport.summary.validRounds}
                </div>
                <div className="text-[11px] text-[#a79c84]">Rodadas válidas</div>
              </div>
              <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3.5">
                <div className="text-2xl font-bold text-[#f7f2e7]">
                  {annualReport.summary.totalValidQuestions}
                </div>
                <div className="text-[11px] text-[#a79c84]">Perguntas aplicadas</div>
              </div>
              <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3.5">
                <div className="text-2xl font-bold text-emerald-300">
                  {annualReport.summary.activeCouplesReached}/{annualReport.summary.totalActiveCouples}
                </div>
                <div className="text-[11px] text-[#a79c84]">Casais alcançados</div>
              </div>
              <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3.5">
                <div className="text-2xl font-bold text-[#f5dc8e]">
                  {annualReport.summary.overallAccuracyPct}%
                </div>
                <div className="text-[11px] text-[#a79c84]">Aproveitamento geral</div>
              </div>
            </div>
          </section>

          {/* Section 2: Total de reuniões realizadas com a Roleta da Verdade */}
          <section className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
            <h4 className="text-sm font-bold text-[#f5dc8e]">
              2. Reuniões Realizadas com a Roleta da Verdade (
              {annualReport.meetingsWithRoleta.totalMeetingsWithRoleta})
            </h4>
            {annualReport.meetingsWithRoleta.meetings.length === 0 ? (
              <p className="mt-2 text-xs text-[#9e937d]">
                Nenhuma reunião com Roleta registrada em {annualYear}.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {annualReport.meetingsWithRoleta.meetings.map((m) => (
                  <div
                    key={m.roundId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#f7f2e7]">
                        {m.eventTitle || m.title}
                      </span>
                      <span className="ml-2 tabular-nums text-[#9e937d]">
                        {formatBrDate(m.dateIso)}
                      </span>
                    </div>
                    <div className="tabular-nums text-[#c8bda6]">
                      {m.questionsCount} perguntas · {m.participantsCount} casais
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 3: Total de rodadas e perguntas aplicadas */}
          <section className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
            <h4 className="text-sm font-bold text-[#f5dc8e]">
              3. Total de Rodadas e Perguntas Aplicadas
            </h4>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs tabular-nums">
              <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3">
                <div className="text-lg font-bold text-[#f7f2e7]">
                  {annualReport.roundsAndQuestions.validRounds}
                </div>
                <div className="text-[#9e937d]">Rodadas válidas</div>
              </div>
              <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3">
                <div className="text-lg font-bold text-emerald-300">
                  {annualReport.roundsAndQuestions.hitsCount}
                </div>
                <div className="text-[#9e937d]">Acertos</div>
              </div>
              <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3">
                <div className="text-lg font-bold text-amber-300">
                  {annualReport.roundsAndQuestions.needsComplementCount}
                </div>
                <div className="text-[#9e937d]">Precisou complementar</div>
              </div>
              <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3">
                <div className="text-lg font-bold text-[#c8bda6]">
                  {annualReport.roundsAndQuestions.wrongOrSkippedCount}
                </div>
                <div className="text-[#9e937d]">Não acertou / Puladas</div>
              </div>
              <div className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3">
                <div className="text-lg font-bold text-rose-300">
                  {annualReport.roundsAndQuestions.annulledRounds} /{' '}
                  {annualReport.roundsAndQuestions.annulledQuestions}
                </div>
                <div className="text-[#9e937d]">Rodadas / perg. anuladas</div>
              </div>
            </div>
          </section>

          {/* Section 4: Participação geral do grupo e por casal */}
          <section className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
            <h4 className="text-sm font-bold text-[#f5dc8e]">
              4. Participação Geral do Grupo e por Casal
            </h4>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#2c2416] text-[11px] uppercase tracking-wider text-[#9e937d]">
                    <th className="py-2 pr-3">Casal</th>
                    <th className="py-2 pr-3 text-right">Rodadas</th>
                    <th className="py-2 pr-3 text-right">Perguntas</th>
                    <th className="py-2 pr-3 text-right">Acertos</th>
                    <th className="py-2 pr-3 text-right">A complementar</th>
                    <th className="py-2 text-right">Aproveitamento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#221c12] tabular-nums">
                  {annualReport.participationByCouple.map((row) => (
                    <tr key={row.coupleId}>
                      <td className="py-2 pr-3 font-semibold text-[#f7f2e7]">{row.coupleName}</td>
                      <td className="py-2 pr-3 text-right text-[#c8bda6]">
                        {row.roundsParticipated}
                      </td>
                      <td className="py-2 pr-3 text-right text-[#f5dc8e]">
                        {row.questionsAnswered}
                      </td>
                      <td className="py-2 pr-3 text-right text-emerald-300">{row.hitsCount}</td>
                      <td className="py-2 pr-3 text-right text-amber-300">
                        {row.needsComplementCount}
                      </td>
                      <td className="py-2 text-right font-semibold text-[#f7f2e7]">
                        {row.questionsAnswered > 0 ? `${row.accuracyPct}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 5: Categorias e temas bíblicos mais trabalhados */}
          <section className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
            <h4 className="text-sm font-bold text-[#f5dc8e]">
              5. Categorias e Temas Bíblicos Mais Trabalhados
            </h4>
            {annualReport.topCategories.length === 0 ? (
              <p className="mt-2 text-xs text-[#9e937d]">
                Ainda não há categorias aplicadas em {annualYear}.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {annualReport.topCategories.slice(0, 8).map((cat) => (
                  <div key={cat.categoryId} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#f7f2e7]">{cat.categoryName}</span>
                      <span className="tabular-nums text-[#c8bda6]">
                        {cat.count} perg. ({cat.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#241e14]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, cat.percentage)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 6: Evolução mensal */}
          <section className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
            <h4 className="text-sm font-bold text-[#f5dc8e]">
              6. Evolução Mensal ({annualYear})
            </h4>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12 tabular-nums">
              {annualReport.monthlyEvolution.map((m) => (
                <div
                  key={m.month}
                  className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-2.5 text-center"
                >
                  <div className="text-[11px] font-bold uppercase text-[#d9b24c]">
                    {m.monthShort}
                  </div>
                  <div className="mt-1 text-base font-bold text-[#f7f2e7]">{m.roundsCount}</div>
                  <div className="text-[10px] text-[#9e937d]">{m.questionsCount} perg.</div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 7: Relatórios individuais por casal */}
          <section className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
            <h4 className="text-sm font-bold text-[#f5dc8e]">
              7. Relatórios Individuais por Casal ({annualReport.individualReports.length})
            </h4>
            <p className="mt-1 text-xs text-[#9e937d]">
              Clique em um casal para abrir a visão individual detalhada ou exportar o PDF do casal.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {annualReport.individualReports.map((rep) => (
                <div
                  key={rep.coupleId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#f7f2e7]">{rep.coupleName}</div>
                    <div className="text-[11px] tabular-nums text-[#9e937d]">
                      {rep.roundsParticipated} rodadas · {rep.questionsAnswered} perg. · Presença{' '}
                      {rep.meetingPresenceRatePct}%
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCoupleId(rep.coupleId);
                      setPeriodType('year');
                      setSelectedYear(annualYear);
                      setSubTab('individual');
                    }}
                    className="shrink-0 rounded-lg border border-[#3a3020] bg-[#18140d] px-2.5 py-1 text-[11px] font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
                  >
                    Abrir
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Section 8: Correções e anulações registradas */}
          <section className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
            <h4 className="text-sm font-bold text-[#f5dc8e]">
              8. Correções e Anulações Registradas (
              {annualReport.correctionsAndAnnulments.auditEntries.length})
            </h4>
            {annualReport.correctionsAndAnnulments.auditEntries.length === 0 &&
            annualReport.correctionsAndAnnulments.annulledRounds.length === 0 ? (
              <p className="mt-2 text-xs text-[#9e937d]">
                Nenhuma correção ou anulação registrada em {annualYear}.
              </p>
            ) : (
              <div className="mt-3 space-y-2 text-xs">
                {annualReport.correctionsAndAnnulments.annulledRounds.map((ar) => (
                  <div
                    key={ar.roundId}
                    className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-3 text-rose-200"
                  >
                    <strong>Rodada Anulada:</strong> {ar.title} ({formatBrDate(ar.dateIso)}) —{' '}
                    {ar.reason}
                  </div>
                ))}
                {annualReport.correctionsAndAnnulments.auditEntries.slice(0, 12).map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#c8bda6]">
                      <strong className="text-[#f5dc8e]">
                        {entry.coupleName} · {entry.fieldLabel || 'Ajuste'}
                      </strong>
                      <span className="tabular-nums text-[11px]">
                        {formatBrDateTime(entry.timestamp)} · {entry.actor}
                      </span>
                    </div>
                    <p className="mt-1 text-[#f7f2e7]">{entry.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 9: Observações finais do Guia */}
          <section className="rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#f5dc8e]">
                9. Observações Finais do Guia ({annualYear})
              </h4>
              {isAdmin && (
                <button
                  type="button"
                  data-testid="roleta-save-annual-obs-btn"
                  onClick={handleSaveObservation}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#d9b24c] px-3.5 py-1.5 text-xs font-bold text-[#0e0c08] hover:brightness-110"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Salvar Observações</span>
                </button>
              )}
            </div>
            <label htmlFor="roleta-annual-obs-textarea" className="sr-only">
              Observações finais do Guia para o ano {annualYear}
            </label>
            <textarea
              id="roleta-annual-obs-textarea"
              rows={4}
              readOnly={!isAdmin}
              value={obsDraft}
              onChange={(e) => setObsDraft(e.target.value)}
              placeholder="Registre aqui as observações pastorais, temas marcantes, testemunhos e metas para o próximo ano..."
              className="mt-3 w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] p-3 text-xs leading-relaxed text-[#f7f2e7] placeholder:text-[#7c725e] read-only:opacity-80"
            />
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: HISTÓRICO & AUDITORIA                                      */}
      {/* ===================================================================== */}
      {subTab === 'historico' && (
        <div className="space-y-4" data-testid="roleta-history-audit-tab">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2c2416] bg-[#14110b] p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="roleta-history-year-filter"
                className="text-xs font-semibold text-[#c8bda6]"
              >
                Filtrar por ano:
              </label>
              <select
                id="roleta-history-year-filter"
                value={historyYearFilter}
                onChange={(e) => setHistoryYearFilter(e.target.value)}
                className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-1.5 text-xs text-[#f7f2e7]"
              >
                <option value="all">Todos os anos ({history.length})</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={String(yr)}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                exportRoletaHistoryPdf(
                  filteredHistoryRounds,
                  historyYearFilter === 'all' ? 'Todos os anos' : `Ano ${historyYearFilter}`,
                  groupName
                );
                onNotify('Histórico exportado em PDF.');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#4a3a14] bg-[#1c170e] px-3.5 py-2 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>Exportar Histórico (PDF)</span>
            </button>
          </div>

          {filteredHistoryRounds.length === 0 ? (
            <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-8 text-center text-sm text-[#9e937d]">
              Nenhuma rodada concluída encontrada para este filtro.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredHistoryRounds.map((round) => {
                const isAnnulled = round.status === 'annulled';
                const validTurns = round.turns.filter(
                  (t) => !t.annulled && t.outcome !== 'annulled'
                );
                const isExpanded = expandedRoundId === round.id;
                const modalityLabel = modalityLabelMap.get(round.modalityId) ?? round.modalityId;
                const durationLabel = formatRoundDuration(round.durationSeconds);
                const mvw = round.menVsWomen?.enabled ? round.menVsWomen : null;
                return (
                  <div
                    key={round.id}
                    className={`rounded-2xl border p-4 ${
                      isAnnulled
                        ? 'border-rose-500/40 bg-rose-950/15'
                        : 'border-[#2c2416] bg-[#14110b]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="tabular-nums text-[#d9b24c]">
                            {formatBrDate(getRoundDateIso(round))}
                          </span>
                          <span className="text-[#c8bda6]">· {modalityLabel}</span>
                          {durationLabel !== '—' && (
                            <span className="tabular-nums text-[#9e937d]">
                              · Duração: {durationLabel}
                            </span>
                          )}
                          {round.eventTitle && (
                            <span className="text-[#9e937d]">· {round.eventTitle}</span>
                          )}
                          {isAnnulled && (
                            <span className="inline-flex items-center gap-1 font-bold text-rose-300">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Anulada
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1 font-serif-display text-lg font-bold text-[#f7f2e7]">
                          {round.title}
                        </h4>
                        <p className="mt-0.5 text-xs tabular-nums text-[#b9ae98]">
                          {validTurns.length} pergunta(s) válida(s) · {round.participants.length}{' '}
                          participante(s)
                          {round.annulReason ? ` · Motivo: ${round.annulReason}` : ''}
                        </p>
                        {mvw && (
                          <p className="mt-1.5 text-xs tabular-nums text-[#e6dcc6]">
                            <span className="font-semibold text-sky-300">
                              Homens {mvw.teamStats.homens.points} pts
                            </span>{' '}
                            ×{' '}
                            <span className="font-semibold text-rose-300">
                              Mulheres {mvw.teamStats.mulheres.points} pts
                            </span>
                            {mvw.tiebreakerWinner && (
                              <span className="ml-2 text-[#f5dc8e]">
                                · Vitória:{' '}
                                {mvw.tiebreakerWinner === 'homens'
                                  ? 'Equipe Homens'
                                  : 'Equipe Mulheres'}
                                {mvw.tiebreakerActive ? ' (Desempate)' : ''}
                              </span>
                            )}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid={`roleta-history-expand-${round.id}`}
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedRoundId(isExpanded ? null : round.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-1.5 text-xs font-semibold text-[#e8dfc8] hover:border-[#d9b24c]"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                          <span>{isExpanded ? 'Ocultar Detalhes' : 'Ver Detalhes'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenCorrection(round, 'turns')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-950/30 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/40"
                        >
                          <Wrench className="h-3.5 w-3.5" />
                          <span>Corrigir Rodada</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            exportRoletaRoundPdf(round, categories, groupName);
                            onNotify(`PDF da rodada "${round.title}" gerado.`);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-1.5 text-xs font-semibold text-[#f5dc8e] hover:border-[#d9b24c]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div
                        className="mt-3.5 space-y-2 border-t border-[#2c2416] pt-3.5"
                        data-testid={`roleta-history-turns-${round.id}`}
                      >
                        {round.turns.length === 0 ? (
                          <p className="text-xs text-[#9e937d]">
                            Nenhuma pergunta registrada nesta rodada.
                          </p>
                        ) : (
                          round.turns.map((turn) => {
                            const resourceTitle = turn.specialResourceUsed
                              ? SPECIAL_RESOURCE_BY_ID[
                                  turn.specialResourceUsed as SpecialResourceId
                                ]?.title ?? turn.specialResourceUsed
                              : null;
                            return (
                              <div
                                key={turn.turnId}
                                className={`rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3 text-xs ${
                                  turn.annulled ? 'opacity-60 line-through' : ''
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="font-semibold text-[#f5dc8e]">
                                    #{turn.turnNumber} · {turn.answeringParticipantName}
                                    {turn.representativeName ? ` (${turn.representativeName})` : ''}
                                    {turn.selectedSpouseName ? ` (${turn.selectedSpouseName})` : ''}
                                  </div>
                                  <div className="tabular-nums text-[#c8bda6]">
                                    <strong className="text-[#f7f2e7]">
                                      {OUTCOME_LABEL[turn.outcome] ?? turn.outcome}
                                    </strong>
                                    {round.scoringEnabled !== false && !turn.annulled
                                      ? ` · ${turn.pointsAwarded} pts`
                                      : ''}
                                  </div>
                                </div>
                                <p className="mt-1 text-[#f7f2e7]">{turn.questionPrompt}</p>
                                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#b9ae98]">
                                  <span>Ref.: {turn.bibleRefLabel}</span>
                                  {turn.selectedAnswerText && (
                                    <span>
                                      Resposta escolhida:{' '}
                                      <strong className="text-[#e8dfc8]">
                                        {turn.selectedAnswerText}
                                      </strong>
                                    </span>
                                  )}
                                  <span>
                                    Resposta correta:{' '}
                                    <strong className="text-emerald-300">
                                      {turn.correctAnswerText || turn.questionAnswer}
                                    </strong>
                                  </span>
                                  {resourceTitle && (
                                    <span className="text-[#f5dc8e]">
                                      Recurso especial: {resourceTitle}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Immutable Audit Log */}
          <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
              <ShieldCheck className="h-4 w-4" />
              <span>Registro Imutável de Auditoria ({auditLog.length})</span>
            </div>
            {auditLog.length === 0 ? (
              <p className="mt-2 text-xs text-[#9e937d]">
                Nenhuma correção ou anulação registrada até o momento.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {auditLog.slice(0, 30).map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-[#f5dc8e]">
                        {entry.coupleName} · {entry.fieldLabel || entry.action || 'Correção'}
                      </strong>
                      <span className="tabular-nums text-[11px] text-[#9e937d]">
                        {formatBrDateTime(entry.timestamp)} · {entry.actor}
                      </span>
                    </div>
                    {(entry.previousValue || entry.correctedValue) && (
                      <div className="mt-1 text-[11px] text-[#c8bda6]">
                        {entry.previousValue ? `Antes: ${entry.previousValue}` : ''}
                        {entry.previousValue && entry.correctedValue ? ' → ' : ''}
                        {entry.correctedValue ? `Depois: ${entry.correctedValue}` : ''}
                      </div>
                    )}
                    <p className="mt-1 text-[#f7f2e7]">{entry.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

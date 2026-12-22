import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Cake,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  Settings2,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Bar,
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
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  GroupCouple,
  LoyaltyBonusItem,
  LoyaltyConfig,
  MeetingStudyPlan,
  MonthlyThemePlan,
  ReadingProgressState,
  StudyCadence,
} from '../../types/calendar';
import { formatShortDate, pad2 } from '../../utils/calendarMath';
import { exportGuideReportExcel, exportGuideReportPdf } from '../../utils/guideExport';
import {
  COUPLE_STATUS_LABELS,
  MEETING_STATUS_LABELS,
  MONTHLY_THEME_STATUS_LABELS,
  ReportFilterConfig,
  ReportPeriodPreset,
  computeGuideReportDataset,
  computeMonthlyGroupEvolution,
  getEffectiveMeetingStatus,
} from '../../utils/guidePlannerMath';
import { formatBirthdayMemberShort } from '../../utils/nameFormat';
import { RankingDashboardPanel } from '../AnalyticsView';
import { ConfirmRestoreModal } from '../ConfirmRestoreModal';

interface GuideReportsTabProps {
  calendarYear: number;
  groupName: string;
  studyCadence: StudyCadence;
  studyWeekday: number;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  birthdays: BirthdayMember[];
  readingProgress: ReadingProgressState;
  loyaltyConfig: LoyaltyConfig;
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  onUpdateLoyaltyConfig: (next: LoyaltyConfig) => void;
  onOpenMeetingInPlanner: (eventId: string) => void;
  onOpenAttendanceForEvent: (eventId: string) => void;
}

const PRESET_OPTIONS: { id: ReportPeriodPreset; label: string }[] = [
  { id: 'year', label: 'Ano' },
  { id: 'semester', label: 'Semestre' },
  { id: 'quarter', label: 'Trimestre' },
  { id: 'month', label: 'Mês' },
  { id: 'custom', label: 'Personalizado' },
];

export function GuideReportsTab({
  calendarYear,
  groupName,
  studyCadence,
  studyWeekday,
  couples,
  events,
  attendance,
  birthdays,
  readingProgress,
  loyaltyConfig,
  monthlyThemes,
  studies,
  onUpdateLoyaltyConfig,
  onOpenMeetingInPlanner,
  onOpenAttendanceForEvent,
}: GuideReportsTabProps) {
  const [preset, setPreset] = useState<ReportPeriodPreset>('year');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedQuarter, setSelectedQuarter] = useState<1 | 2 | 3 | 4>(1);
  const [selectedSemester, setSelectedSemester] = useState<1 | 2>(1);
  const [customStart, setCustomStart] = useState<string>(`${calendarYear}-01-01`);
  const [customEnd, setCustomEnd] = useState<string>(`${calendarYear}-12-31`);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  // Loyalty configuration editor (edit-only with explicit confirmation)
  const [criteriaOpen, setCriteriaOpen] = useState(false);
  const [draftLoyalty, setDraftLoyalty] = useState<LoyaltyConfig>(loyaltyConfig);
  const [confirmSaveLoyalty, setConfirmSaveLoyalty] = useState(false);
  const [newBonusLabel, setNewBonusLabel] = useState('');
  const [newBonusPoints, setNewBonusPoints] = useState('1');
  const [newBonusDesc, setNewBonusDesc] = useState('');

  useEffect(() => {
    setDraftLoyalty(loyaltyConfig);
  }, [loyaltyConfig]);

  const isLoyaltyDirty = useMemo(
    () => JSON.stringify(draftLoyalty) !== JSON.stringify(loyaltyConfig),
    [draftLoyalty, loyaltyConfig]
  );

  const filterConfig: ReportFilterConfig = useMemo(
    () => ({
      preset,
      year: calendarYear,
      month: selectedMonth,
      quarter: selectedQuarter,
      semester: selectedSemester,
      startDate: customStart,
      endDate: customEnd,
    }),
    [preset, calendarYear, selectedMonth, selectedQuarter, selectedSemester, customStart, customEnd]
  );

  const dataset = useMemo(
    () =>
      computeGuideReportDataset({
        filter: filterConfig,
        couples,
        events,
        attendance,
        birthdays,
        monthlyThemes,
        studies,
      }),
    [filterConfig, couples, events, attendance, birthdays, monthlyThemes, studies]
  );

  const evolutionSeries = useMemo(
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

  const handleExportPdf = () => {
    const filename = exportGuideReportPdf(groupName, dataset);
    setExportMessage(`Relatório PDF gerado: ${filename}`);
    window.setTimeout(() => setExportMessage(null), 4000);
  };

  const handleExportExcel = () => {
    const filename = exportGuideReportExcel(groupName, dataset);
    setExportMessage(`Planilha Excel (.csv) exportada: ${filename}`);
    window.setTimeout(() => setExportMessage(null), 4000);
  };

  const handleAddBonusItem = (e: FormEvent) => {
    e.preventDefault();
    const label = newBonusLabel.trim();
    if (!label) return;
    const pts = Math.max(0, Number(newBonusPoints) || 1);
    const created: LoyaltyBonusItem = {
      id: `bonus-${Date.now()}`,
      label,
      points: pts,
      description: newBonusDesc.trim() || undefined,
      active: true,
    };
    setDraftLoyalty((prev) => ({
      ...prev,
      bonusItems: [...prev.bonusItems, created],
    }));
    setNewBonusLabel('');
    setNewBonusPoints('1');
    setNewBonusDesc('');
  };

  const handleToggleBonus = (id: string) => {
    setDraftLoyalty((prev) => ({
      ...prev,
      bonusItems: prev.bonusItems.map((b) =>
        b.id === id ? { ...b, active: !b.active } : b
      ),
    }));
  };

  const handleUpdateBonusPoints = (id: string, pts: number) => {
    setDraftLoyalty((prev) => ({
      ...prev,
      bonusItems: prev.bonusItems.map((b) =>
        b.id === id ? { ...b, points: Math.max(0, pts) } : b
      ),
    }));
  };

  const handleDeleteBonus = (id: string) => {
    setDraftLoyalty((prev) => ({
      ...prev,
      bonusItems: prev.bonusItems.filter((b) => b.id !== id),
    }));
  };

  return (
    <div className="space-y-6" data-testid="guide-reports-tab">
      {/* Period Filter & Export Toolbar */}
      <section className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif-display text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Relatórios e Evolução do Grupo
            </h2>
            <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Período ativo: <strong className="text-[#1e1b14] dark:text-[#f5efe0]">{dataset.rangeLabel}</strong> · Dados sincronizados em tempo real com o calendário e chamadas
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#9a6f18] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Exportar PDF</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-4 py-2 text-sm font-medium text-[#1e1b14] transition-colors hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>Exportar Excel</span>
            </button>
          </div>
        </div>

        {/* Period Selectors */}
        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#ece2cd] pt-4 dark:border-[#2a2110]">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtro de período do relatório">
            {PRESET_OPTIONS.map((opt) => {
              const active = preset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreset(opt.id)}
                  className={`min-h-[36px] whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                      : 'border-[#dfd2b5] bg-[#faf7f0] text-[#5a5143] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {preset === 'month' && (
            <div>
              <label htmlFor="report-month-select" className="mb-1 block text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Mês de referência
              </label>
              <select
                id="report-month-select"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="min-h-[36px] rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                {MONTHS_2027.map((m) => (
                  <option key={m.month} value={m.month}>
                    {m.name} de {calendarYear}
                  </option>
                ))}
              </select>
            </div>
          )}

          {preset === 'quarter' && (
            <div>
              <label htmlFor="report-quarter-select" className="mb-1 block text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Trimestre
              </label>
              <select
                id="report-quarter-select"
                value={selectedQuarter}
                onChange={(e) => setSelectedQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)}
                className="min-h-[36px] rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                <option value={1}>1º Trimestre (Jan–Mar)</option>
                <option value={2}>2º Trimestre (Abr–Jun)</option>
                <option value={3}>3º Trimestre (Jul–Set)</option>
                <option value={4}>4º Trimestre (Out–Dez)</option>
              </select>
            </div>
          )}

          {preset === 'semester' && (
            <div>
              <label htmlFor="report-semester-select" className="mb-1 block text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Semestre
              </label>
              <select
                id="report-semester-select"
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(Number(e.target.value) as 1 | 2)}
                className="min-h-[36px] rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                <option value={1}>1º Semestre (Jan–Jun)</option>
                <option value={2}>2º Semestre (Jul–Dez)</option>
              </select>
            </div>
          )}

          {preset === 'custom' && (
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="report-start-date" className="mb-1 block text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                  Início
                </label>
                <input
                  id="report-start-date"
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="min-h-[36px] rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-2.5 text-sm tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
              <div>
                <label htmlFor="report-end-date" className="mb-1 block text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                  Fim
                </label>
                <input
                  id="report-end-date"
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="min-h-[36px] rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-2.5 text-sm tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
            </div>
          )}
        </div>

        {exportMessage && (
          <p
            role="status"
            className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exportMessage}</span>
          </p>
        )}
      </section>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">Total de casais</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
            {dataset.totalCouples}
          </p>
          <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
            {dataset.activeCouples} ativos · {dataset.inactiveCouples} inat.
          </p>
        </div>

        <div className="rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">Novos no período</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
            {dataset.newCouplesInPeriod.length}
          </p>
          <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
            Novos integrantes
          </p>
        </div>

        <div className="rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">Frequência média</p>
          <p
            data-testid="report-avg-attendance"
            className="mt-1.5 text-2xl font-bold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]"
          >
            {dataset.averageAttendancePct}%
          </p>
          <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
            Excluindo canceladas
          </p>
        </div>

        <div className="rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">Reuniões realizadas</p>
          <p
            data-testid="report-completed-meetings"
            className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400"
          >
            {dataset.completedMeetings.length}
          </p>
          <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
            De {dataset.meetingsInPeriod.length} no período
          </p>
        </div>

        <div className="rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">Reuniões canceladas</p>
          <p
            data-testid="report-canceled-meetings"
            className="mt-1.5 text-2xl font-bold tabular-nums text-red-700 dark:text-red-400"
          >
            {dataset.canceledMeetings.length}
          </p>
          <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
            Fora da média
          </p>
        </div>

        <div className="rounded-xl border border-[#e3d7be] bg-white p-4 dark:border-[#3e3115] dark:bg-[#080808]">
          <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">Convidados confirm.</p>
          <p
            data-testid="report-guests-confirmed"
            className="mt-1.5 text-2xl font-bold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]"
          >
            {dataset.totalGuestsConfirmed}
          </p>
          <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
            Visitantes recebidos
          </p>
        </div>
      </div>

      {/* Annual Evolution Chart */}
      <section className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="flex items-center gap-2 font-serif-display text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
            <BarChart3 className="h-5 w-5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
            <span>Evolução Mensal do Grupo ({calendarYear})</span>
          </h3>
          <p className="text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
            Reuniões realizadas, frequência média (%) e crescimento de casais
          </p>
        </div>

        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={evolutionSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(180,150,80,0.18)" />
              <XAxis dataKey="monthShort" tick={{ fontSize: 12, fill: '#9a8f7a' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 12, fill: '#9a8f7a' }} allowDecimals={false} />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 100]}
                unit="%"
                tick={{ fontSize: 12, fill: '#9a8f7a' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#11100d',
                  borderColor: '#6f5518',
                  borderRadius: '10px',
                  color: '#f5efe0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar
                yAxisId="left"
                dataKey="completedMeetings"
                name="Reuniões realizadas"
                fill="#c79b2e"
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgAttendancePct"
                name="Frequência média (%)"
                stroke="#22c55e"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="cumulativeCouples"
                name="Casais acumulados"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Couple & Individual Participation Table */}
      <section className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]">
        <h3 className="flex items-center gap-2 font-serif-display text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
          <Users className="h-5 w-5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
          <span>Participação por Casal e Cônjuge no Período</span>
        </h3>
        <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
          {dataset.rangeLabel} · Casais ativos, novos, visitantes e afastados
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#ece2cd] text-xs font-semibold uppercase tracking-wide text-[#6b5f4d] dark:border-[#2a2110] dark:text-[#a69d88]">
                <th className="py-2 pr-3">Casal</th>
                <th className="px-2 py-2">Situação</th>
                <th className="px-2 py-2 text-right">Casal</th>
                <th className="px-2 py-2 text-right">Só 1º</th>
                <th className="px-2 py-2 text-right">Só 2º</th>
                <th className="px-2 py-2 text-right">Ausências</th>
                <th className="px-2 py-2 text-right">Freq.</th>
                <th className="pl-2 py-2 text-right">Individual (1º / 2º)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0e8d7] dark:divide-[#1e170a]">
              {dataset.coupleParticipation.map((row) => (
                <tr key={row.coupleId} className="hover:bg-[#faf7f0]/70 dark:hover:bg-[#120e06]">
                  <td className="py-2 pr-3 font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                    {row.shortName}
                  </td>
                  <td className="px-2 py-2 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                    {COUPLE_STATUS_LABELS[row.status]}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-emerald-700 dark:text-emerald-300">
                    {row.couplePresentCount}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
                    {row.spouse1OnlyCount}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-[#7a540e] dark:text-[#f5dc8e]">
                    {row.spouse2OnlyCount}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-[#6b5f4d] dark:text-[#c8bfa8]">
                    {row.absentCount}
                  </td>
                  <td className="px-2 py-2 text-right font-semibold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]">
                    {row.attendancePct}%
                  </td>
                  <td className="pl-2 py-2 text-right text-xs tabular-nums text-[#6b5f4d] dark:text-[#c8bfa8]">
                    {row.spouse1Pct}% / {row.spouse2Pct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Two-Column Breakdown: Themes & Studies + Meetings */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Monthly Themes & Studies Worked */}
        <section className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]">
          <h3 className="flex items-center gap-2 font-serif-display text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
            <BookOpen className="h-5 w-5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
            <span>Temas Mensais e Estudos no Período</span>
          </h3>
          <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
            {dataset.themesWorked.length} temas · {dataset.studiesConducted.length} estudos cadastrados
          </p>

          <div className="mt-4 space-y-3">
            {dataset.themesWorked.map((theme) => {
              const monthMeta = MONTHS_2027.find((m) => m.month === theme.month);
              const monthStudies = dataset.studiesConducted.filter(
                (s) => s.year === theme.year && s.month === theme.month
              );
              return (
                <div
                  key={theme.id}
                  className="rounded-lg border border-[#ece2cd] bg-[#faf7f0]/60 p-3 dark:border-[#2a2110] dark:bg-black/60"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      {monthMeta?.name ?? pad2(theme.month)} · {theme.title}
                    </p>
                    <span className="shrink-0 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                      {MONTHLY_THEME_STATUS_LABELS[theme.status]}
                    </span>
                  </div>
                  {theme.mainVerse && (
                    <p className="mt-0.5 text-xs italic text-[#7a540e] dark:text-[#f5dc8e]">
                      {theme.mainVerse}
                    </p>
                  )}
                  {monthStudies.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-[#e7dcc5] pt-2 text-xs text-[#5a5143] dark:border-[#241c0d] dark:text-[#c8bfa8]">
                      {monthStudies.map((st) => (
                        <li key={st.id} className="flex items-baseline justify-between gap-2">
                          <span className="truncate">
                            {st.order}º · {st.title}
                          </span>
                          <span className="shrink-0 tabular-nums text-[#6b5f4d] dark:text-[#a69d88]">
                            {st.date ? formatShortDate(st.date) : 'Sem data'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}

            {dataset.themesWorked.length === 0 && (
              <p className="text-sm text-[#6b5f4d] dark:text-[#a69d88]">
                Nenhum tema mensal registrado no período selecionado.
              </p>
            )}
          </div>
        </section>

        {/* Meetings in Period + Birthdays & New Members */}
        <div className="space-y-6">
          <section className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]">
            <h3 className="flex items-center gap-2 font-serif-display text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              <CalendarDays className="h-5 w-5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <span>Reuniões Realizadas e Canceladas</span>
            </h3>
            <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Clique em uma reunião para abrir sua configuração no Planejamento
            </p>

            <ul className="mt-3 max-h-[340px] divide-y divide-[#f0e8d7] overflow-y-auto text-sm dark:divide-[#1e170a]">
              {dataset.meetingsInPeriod.map((evt) => {
                const status = getEffectiveMeetingStatus(evt, attendance);
                const isCanceled = status === 'cancelada';
                return (
                  <li key={evt.id} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenMeetingInPlanner(evt.id)}
                      className="flex w-full items-start justify-between gap-3 text-left hover:opacity-85"
                    >
                      <div className="min-w-0">
                        <p
                          className={`font-medium ${
                            isCanceled
                              ? 'text-red-700 line-through dark:text-red-300'
                              : 'text-[#1e1b14] dark:text-[#f5efe0]'
                          }`}
                        >
                          {formatShortDate(evt.date)} · {evt.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                          {evt.time}
                          {evt.host ? ` · Anfitrião: ${evt.host}` : ''}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-semibold ${
                          status === 'realizada'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : status === 'cancelada'
                              ? 'text-red-700 dark:text-red-400'
                              : status === 'adiada'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-[#6b5f4d] dark:text-[#c8bfa8]'
                        }`}
                      >
                        {MEETING_STATUS_LABELS[status]}
                      </span>
                    </button>
                  </li>
                );
              })}

              {dataset.meetingsInPeriod.length === 0 && (
                <li className="py-6 text-center text-sm text-[#6b5f4d] dark:text-[#a69d88]">
                  Nenhuma reunião encontrada neste período.
                </li>
              )}
            </ul>
          </section>

          <section className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]">
            <h3 className="flex items-center gap-2 font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              <Cake className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <span>Aniversariantes e Novos Integrantes</span>
            </h3>

            <div className="mt-3 space-y-3 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#6b5f4d] dark:text-[#a69d88]">
                  Aniversariantes no período ({dataset.birthdaysInPeriod.length})
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#1e1b14] dark:text-[#f5efe0]">
                  {dataset.birthdaysInPeriod.length > 0
                    ? dataset.birthdaysInPeriod
                        .map((b) => `${pad2(b.day)}/${pad2(b.month)} ${formatBirthdayMemberShort(b)}`)
                        .join(' · ')
                    : 'Nenhum aniversariante no período selecionado.'}
                </p>
              </div>

              <div className="border-t border-[#ece2cd] pt-3 dark:border-[#2a2110]">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#6b5f4d] dark:text-[#a69d88]">
                  Novos casais / integrantes ({dataset.newCouplesInPeriod.length})
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#1e1b14] dark:text-[#f5efe0]">
                  {dataset.newCouplesInPeriod.length > 0
                    ? dataset.newCouplesInPeriod
                        .map((c) => `${c.names}${c.joinedDate ? ` (${c.joinedDate})` : ''}`)
                        .join(' · ')
                    : 'Nenhum novo casal registrado no período.'}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Embedded Fidelity Ranking Dashboard */}
      <section className="rounded-xl border border-[#e3d7be] bg-white p-5 dark:border-[#3e3115] dark:bg-[#080808]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-serif-display text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
            <Award className="h-5 w-5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
            <span>Ranking de Fidelidade e Engajamento</span>
          </h3>

          <button
            type="button"
            onClick={() => setCriteriaOpen((v) => !v)}
            aria-expanded={criteriaOpen}
            className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 text-xs font-medium text-[#1e1b14] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Critérios de Pontuação</span>
            {criteriaOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Collapsible Scoring Rules Editor */}
        {criteriaOpen && (
          <div className="mb-5 rounded-xl border border-[#dfd2b5] bg-[#faf7f0] p-4 dark:border-[#4a3a14] dark:bg-black">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5d8bc] pb-3 dark:border-[#2a2110]">
              <div>
                <h4 className="text-sm font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Configuração dos Pontos do Ranking
                </h4>
                <p className="text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                  Edite os pesos de presença, convidados e bônus extras e confirme para aplicar
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isLoyaltyDirty && (
                  <button
                    type="button"
                    onClick={() => setDraftLoyalty(loyaltyConfig)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 text-xs font-medium text-[#5a5143] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#c8bfa8]"
                  >
                    <span>Descartar</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="save-loyalty-criteria-btn"
                  disabled={!isLoyaltyDirty}
                  onClick={() => setConfirmSaveLoyalty(true)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salvar critérios</span>
                </button>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="flex items-center justify-between gap-2 rounded-lg border border-[#e3d7be] bg-white px-3 py-2 text-xs dark:border-[#3e3115] dark:bg-[#0a0a0a]">
                <span className="flex items-center gap-2 text-[#1e1b14] dark:text-[#f5efe0]">
                  <input
                    type="checkbox"
                    checked={draftLoyalty.countPresence}
                    onChange={(e) =>
                      setDraftLoyalty((prev) => ({ ...prev, countPresence: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#9a6f18] dark:accent-[#d9b24c]"
                  />
                  <span>Casal presente</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  aria-label="Pontos por casal presente"
                  value={draftLoyalty.presencePoints}
                  onChange={(e) =>
                    setDraftLoyalty((prev) => ({
                      ...prev,
                      presencePoints: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-16 rounded border border-[#dfd2b5] bg-[#faf7f0] px-2 py-1 text-right text-xs tabular-nums dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </label>

              <label className="flex items-center justify-between gap-2 rounded-lg border border-[#e3d7be] bg-white px-3 py-2 text-xs dark:border-[#3e3115] dark:bg-[#0a0a0a]">
                <span className="flex items-center gap-2 text-[#1e1b14] dark:text-[#f5efe0]">
                  <input
                    type="checkbox"
                    checked={draftLoyalty.countPartial}
                    onChange={(e) =>
                      setDraftLoyalty((prev) => ({ ...prev, countPartial: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#9a6f18] dark:accent-[#d9b24c]"
                  />
                  <span>1 cônjuge presente</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  aria-label="Pontos por presença parcial"
                  value={draftLoyalty.partialPresencePoints}
                  onChange={(e) =>
                    setDraftLoyalty((prev) => ({
                      ...prev,
                      partialPresencePoints: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-16 rounded border border-[#dfd2b5] bg-[#faf7f0] px-2 py-1 text-right text-xs tabular-nums dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </label>

              <label className="flex items-center justify-between gap-2 rounded-lg border border-[#e3d7be] bg-white px-3 py-2 text-xs dark:border-[#3e3115] dark:bg-[#0a0a0a]">
                <span className="flex items-center gap-2 text-[#1e1b14] dark:text-[#f5efe0]">
                  <input
                    type="checkbox"
                    checked={draftLoyalty.countGuests}
                    onChange={(e) =>
                      setDraftLoyalty((prev) => ({ ...prev, countGuests: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#9a6f18] dark:accent-[#d9b24c]"
                  />
                  <span>Convidado confirm.</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  aria-label="Pontos por convidado confirmado"
                  value={draftLoyalty.guestPoints}
                  onChange={(e) =>
                    setDraftLoyalty((prev) => ({
                      ...prev,
                      guestPoints: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-16 rounded border border-[#dfd2b5] bg-[#faf7f0] px-2 py-1 text-right text-xs tabular-nums dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </label>
            </div>

            <div className="mt-3 space-y-2">
              {draftLoyalty.bonusItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e3d7be] bg-white px-3 py-2 text-xs dark:border-[#3e3115] dark:bg-[#0a0a0a]"
                >
                  <label className="flex items-center gap-2 text-[#1e1b14] dark:text-[#f5efe0]">
                    <input
                      type="checkbox"
                      checked={item.active}
                      onChange={() => handleToggleBonus(item.id)}
                      className="h-4 w-4 accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <span className="font-medium">{item.label}</span>
                    {item.description && (
                      <span className="hidden text-[#6b5f4d] sm:inline dark:text-[#a69d88]">
                        · {item.description}
                      </span>
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={20}
                      aria-label={`Pontos do critério ${item.label}`}
                      value={item.points}
                      onChange={(e) =>
                        handleUpdateBonusPoints(item.id, Number(e.target.value) || 0)
                      }
                      className="w-16 rounded border border-[#dfd2b5] bg-[#faf7f0] px-2 py-1 text-right tabular-nums dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteBonus(item.id)}
                      aria-label={`Remover critério ${item.label}`}
                      className="rounded p-1 text-[#6b5f4d] hover:text-red-600 dark:text-[#a69d88] dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddBonusItem} className="mt-3 flex flex-wrap gap-2">
              <input
                type="text"
                value={newBonusLabel}
                onChange={(e) => setNewBonusLabel(e.target.value)}
                placeholder="Novo critério extra (ex: Recebeu visitantes)"
                className="min-h-[36px] flex-1 rounded-lg border border-[#dfd2b5] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
              />
              <input
                type="text"
                value={newBonusDesc}
                onChange={(e) => setNewBonusDesc(e.target.value)}
                placeholder="Descrição opcional"
                className="min-h-[36px] w-44 rounded-lg border border-[#dfd2b5] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={newBonusPoints}
                onChange={(e) => setNewBonusPoints(e.target.value)}
                aria-label="Pontos do novo critério"
                className="min-h-[36px] w-16 rounded-lg border border-[#dfd2b5] bg-white px-2 text-right text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
              />
              <button
                type="submit"
                className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Incluir</span>
              </button>
            </form>
          </div>
        )}

        <RankingDashboardPanel
          calendarYear={calendarYear}
          couples={couples}
          events={events}
          attendance={attendance}
          readingProgress={readingProgress}
          loyaltyConfig={loyaltyConfig}
          studyCadence={studyCadence}
          studyWeekday={studyWeekday}
          isAdmin
          onOpenAttendanceForEvent={onOpenAttendanceForEvent}
          embedded
        />
      </section>

      <ConfirmRestoreModal
        open={confirmSaveLoyalty}
        eyebrow="Confirmação de Edição"
        variant="edit"
        title="Confirmar edição dos critérios de pontuação?"
        description="As novas regras de pontuação serão aplicadas imediatamente ao ranking de fidelidade e engajamento do grupo."
        confirmLabel="Sim, salvar critérios"
        onCancel={() => setConfirmSaveLoyalty(false)}
        onConfirm={() => {
          onUpdateLoyaltyConfig(draftLoyalty);
          setConfirmSaveLoyalty(false);
        }}
      />
    </div>
  );
}

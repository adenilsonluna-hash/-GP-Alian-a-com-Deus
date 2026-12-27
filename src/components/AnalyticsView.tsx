import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Camera, ClipboardCheck, FileText, Lock, Trophy, Users } from 'lucide-react';
import {
  AnalyticsQuarterFilter,
  AnnualPlanningState,
  AttendanceMap,
  AttendanceMetaPatch,
  BirthdayMember,
  CalendarEvent,
  GroupAction,
  GroupCouple,
  IndividualSpousePresence,
  LeadershipConfig,
  LoyaltyConfig,
  MeetingGuest,
  MeetingStudyPlan,
  MonthlyThemePlan,
  PresenceStatus,
  ReadingProgressState,
  StudyCadence,
} from '../types/calendar';
import {
  BiweeklyStudyPoint,
  computeBiweeklyStudySeries,
  computeCoupleFrequencyRanking,
  computeOverviewKpis,
  computeQuarterlyProgressSeries,
  CoupleFrequencyItem,
  QuarterlyProgressPoint,
} from '../utils/analyticsMath';
import { CoupleLoyaltySummary, computeLoyaltyLeaderboard } from '../utils/loyaltyMath';
import { getWeekdayShortLower } from '../utils/studyScheduleMath';
import { AttendanceQuickView } from './AttendanceQuickView';
import { FrequencyHistoryFilter } from './FrequencyHistoryPanel';
import { MeetingMinutesView } from './MeetingMinutesView';
import { GroupAlbumView } from './album/GroupAlbumView';

export type PresenceWorkspaceMode = 'chamada' | 'ata' | 'album';

export interface RankingDashboardPanelProps {
  calendarYear: number;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  readingProgress: ReadingProgressState;
  loyaltyConfig: LoyaltyConfig;
  studyCadence?: StudyCadence;
  studyWeekday?: number;
  isAdmin?: boolean;
  onRequestAdminLogin?: () => void;
  onOpenAttendanceForEvent?: (eventId: string) => void;
  embedded?: boolean;
}

interface AnalyticsViewProps {
  mode: PresenceWorkspaceMode;
  calendarYear: number;
  groupName: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  readingProgress: ReadingProgressState;
  loyaltyConfig: LoyaltyConfig;
  studyCadence?: StudyCadence;
  studyWeekday?: number;
  initialEventId?: string | null;
  onClearInitialEventId?: () => void;
  initialCoupleId?: string | null;
  onClearInitialCoupleId?: () => void;
  initialStatusFilter?: FrequencyHistoryFilter | null;
  onClearInitialStatusFilter?: () => void;
  onOpenCoupleInMembers?: (coupleId: string) => void;
  isAdmin: boolean;
  onSwitchMode: (mode: PresenceWorkspaceMode) => void;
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
  onUpdateEventAttendance: (eventId: string, patch: AttendanceMetaPatch) => void;
  onOpenEventWhatsApp: (event: CalendarEvent) => void;
  onSetIndividualSpousePresence?: (
    eventId: string,
    coupleId: string,
    patch: IndividualSpousePresence
  ) => void;
  leadership?: LeadershipConfig;
  birthdays?: BirthdayMember[];
  monthlyThemes?: Record<string, MonthlyThemePlan>;
  studies?: MeetingStudyPlan[];
  annualPlanning?: AnnualPlanningState;
  actions?: GroupAction[];
  onNotify?: (message: string) => void;
  embedded?: boolean;
}

const QUARTER_OPTIONS: { value: AnalyticsQuarterFilter; label: string }[] = [
  { value: 'all', label: 'Anual' },
  { value: 1, label: '1º trim' },
  { value: 2, label: '2º trim' },
  { value: 3, label: '3º trim' },
  { value: 4, label: '4º trim' },
];

function StudyTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: BiweeklyStudyPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="max-w-[260px] rounded-lg border border-[#8f6f22] bg-black px-3.5 py-2.5 text-xs shadow-xl">
      <p className="font-medium text-[#f5dc8e]">
        {point.dateLabel} · {point.monthName}
      </p>
      <p className="mt-0.5 text-[#f5efe0]">{point.title}</p>
      <div className="mt-2 space-y-1 border-t border-[#4a3a14]/70 pt-1.5 tabular-nums text-[#c8bfa8]">
        <p className="flex justify-between gap-4">
          <span>Casais presentes:</span>
          <strong className="text-[#f5dc8e]">
            {point.casaisPresentes} ({point.taxaPresenca}%)
          </strong>
        </p>
        <p className="flex justify-between gap-4">
          <span>Convidados:</span>
          <strong className="text-[#72e0a1]">{point.visitantes}</strong>
        </p>
      </div>
    </div>
  );
}

function QuarterlyTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: QuarterlyProgressPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const q = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#8f6f22] bg-black px-3.5 py-2.5 text-xs shadow-xl tabular-nums">
      <p className="font-medium text-[#f5dc8e]">{q.label}</p>
      <div className="mt-1.5 space-y-1 text-[#c8bfa8]">
        <p className="flex justify-between gap-4">
          <span>Frequência dos casais:</span>
          <strong className="text-[#f5dc8e]">{q.frequenciaCasais}%</strong>
        </p>
        <p className="flex justify-between gap-4">
          <span>Participação nos estudos:</span>
          <strong className="text-[#ffc069]">{q.participacaoEstudos}%</strong>
        </p>
        <p className="flex justify-between gap-4">
          <span>Progresso geral:</span>
          <strong className="text-[#72e0a1]">{q.progressoGeral}%</strong>
        </p>
        <p className="flex justify-between gap-4 border-t border-[#4a3a14]/70 pt-1">
          <span>Média por encontro:</span>
          <strong className="text-[#f5efe0]">{q.mediaCasais} casais</strong>
        </p>
      </div>
    </div>
  );
}

function CoupleTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: CoupleFrequencyItem }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#8f6f22] bg-black px-3.5 py-2.5 text-xs shadow-xl tabular-nums">
      <p className="font-medium text-[#f5dc8e]">{item.names}</p>
      <p className="text-[#c8bfa8]">
        {item.status}
        {item.birthdaysShort ? ` · ${item.birthdaysShort}` : ''}
      </p>
      <div className="mt-1.5 space-y-1 border-t border-[#4a3a14]/70 pt-1.5 text-[#c8bfa8]">
        <p className="flex justify-between gap-4">
          <span>Frequência geral:</span>
          <strong className="text-[#f5dc8e]">{item.taxaGeral}%</strong>
        </p>
        <p className="flex justify-between gap-4">
          <span>Estudos do grupo:</span>
          <strong className="text-[#f5efe0]">
            {item.estudosPresentes}/{item.totalEstudos}
          </strong>
        </p>
        <p className="flex justify-between gap-4">
          <span>Confraternizações:</span>
          <strong className="text-[#f5efe0]">
            {item.confraternizacoesPresentes}/{item.totalConfraternizacoes}
          </strong>
        </p>
      </div>
    </div>
  );
}

function PointsTooltip({
  active,
  payload,
  guestWeight,
}: {
  active?: boolean;
  payload?: Array<{ payload: CoupleLoyaltySummary }>;
  guestWeight: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#8f6f22] bg-black px-3.5 py-2.5 text-xs shadow-xl tabular-nums">
      <p className="font-medium text-[#f5dc8e]">{row.names}</p>
      <div className="mt-1.5 space-y-1 border-t border-[#4a3a14]/70 pt-1.5 text-[#c8bfa8]">
        <p className="flex justify-between gap-4">
          <span>Presenças ({row.presentCount + row.partialCount}):</span>
          <strong className="text-[#f5dc8e]">+{row.presencePoints} pts</strong>
        </p>
        <p className="flex justify-between gap-4">
          <span>
            Convidados ({row.guestsBroughtCount} × {guestWeight} pt{guestWeight === 1 ? '' : 's'}):
          </span>
          <strong className="text-[#72e0a1]">+{row.guestPoints} pts</strong>
        </p>
        {row.bonusPoints > 0 && (
          <p className="flex justify-between gap-4">
            <span>Extras:</span>
            <strong className="text-[#ffc069]">+{row.bonusPoints} pts</strong>
          </p>
        )}
        {(row.roletaPoints ?? 0) > 0 && (
          <p className="flex justify-between gap-4">
            <span>Roleta da Verdade:</span>
            <strong className="text-[#d9b24c]">+{row.roletaPoints} pts</strong>
          </p>
        )}
        <p className="flex justify-between gap-4 border-t border-[#4a3a14]/70 pt-1">
          <span>Total de pontos:</span>
          <strong className="text-[#f5efe0]">{row.totalPoints} pts</strong>
        </p>
      </div>
    </div>
  );
}

export function RankingDashboardPanel({
  calendarYear,
  couples,
  events,
  attendance,
  readingProgress,
  loyaltyConfig,
  studyCadence = 'biweekly',
  studyWeekday = 5,
  isAdmin = true,
  onRequestAdminLogin,
  onOpenAttendanceForEvent,
  embedded = false,
}: RankingDashboardPanelProps) {
  const [quarter, setQuarter] = useState<AnalyticsQuarterFilter>('all');

  const kpis = useMemo(
    () => computeOverviewKpis(couples, events, attendance, readingProgress, quarter),
    [couples, events, attendance, readingProgress, quarter]
  );

  const quarterlySeries = useMemo(
    () => computeQuarterlyProgressSeries(couples, events, attendance, readingProgress),
    [couples, events, attendance, readingProgress]
  );

  const studySeries = useMemo(
    () => computeBiweeklyStudySeries(couples, events, attendance, quarter),
    [couples, events, attendance, quarter]
  );

  const coupleRanking = useMemo(
    () => computeCoupleFrequencyRanking(couples, events, attendance, quarter),
    [couples, events, attendance, quarter]
  );

  const loyaltyLeaderboardQuarter = useMemo(
    () => computeLoyaltyLeaderboard(couples, events, attendance, loyaltyConfig, quarter),
    [couples, events, attendance, loyaltyConfig, quarter]
  );

  const totalLoyaltyPointsAll = loyaltyLeaderboardQuarter.reduce(
    (acc, c) => acc + c.totalPoints,
    0
  );

  return (
    <div
      className={
        embedded
          ? 'space-y-6'
          : 'mx-auto max-w-[1200px] space-y-6 px-4 pb-14 pt-2 sm:px-6'
      }
    >
      {/* 1. Quarter Filter Strip */}
      <section
        aria-label="Filtro por trimestre do Ranking"
        className="flex flex-col gap-3 rounded-[14px] border border-[#4a3a14] bg-black/90 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
      >
        <div
          role="group"
          aria-label="Selecionar período de análise"
          className="flex flex-nowrap items-center gap-1 overflow-x-auto rounded-lg border border-[#4a3a14] bg-black p-1"
        >
          {QUARTER_OPTIONS.map((opt) => {
            const active = quarter === opt.value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                aria-pressed={active}
                onClick={() => setQuarter(opt.value)}
                className={`min-h-[36px] flex-1 shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:flex-none sm:px-3 sm:text-sm ${
                  active ? 'bg-[#d9b24c] text-black' : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {!isAdmin && onRequestAdminLogin && (
          <button
            type="button"
            onClick={onRequestAdminLogin}
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black/70 px-3.5 py-1.5 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            <Lock className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
            <span>Entrar como admin para registrar presença</span>
          </button>
        )}
      </section>

      {/* 2. 4-Column Editorial KPI Strip */}
      <section
        aria-label="Indicadores gerais do grupo"
        data-testid="analytics-kpi-strip"
        className="grid grid-cols-1 divide-y divide-[#382b12] rounded-[14px] border border-[#4a3a14] bg-black/90 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-[#c8bfa8]">Frequência média dos casais</p>
          <p
            data-testid="kpi-avg-frequency"
            className="font-sans mt-1.5 text-3xl font-semibold tracking-tight text-[#f5dc8e] tabular-nums sm:text-4xl"
          >
            {kpis.averageFrequencyPct}%
          </p>
          <p className="mt-1 text-xs text-[#c8bfa8] tabular-nums">
            Média de {kpis.averageCouplesPerMeeting} de {kpis.activeCouplesCount} casais/encontro
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#c8bfa8]">
            {studyCadence === 'weekly'
              ? 'Participação nos estudos semanais'
              : 'Participação nos estudos quinzenais'}
          </p>
          <p
            data-testid="kpi-study-participation"
            className="font-sans mt-1.5 text-3xl font-semibold tracking-tight text-[#ffc069] tabular-nums sm:text-4xl"
          >
            {kpis.studyParticipationPct}%
          </p>
          <p className="mt-1 text-xs text-[#c8bfa8] tabular-nums">
            {kpis.studiesCompletedCount} de {kpis.totalStudiesCount} estudos no período
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#c8bfa8]">Progresso geral do grupo</p>
          <p
            data-testid="kpi-overall-progress"
            className="font-sans mt-1.5 text-3xl font-semibold tracking-tight text-[#72e0a1] tabular-nums sm:text-4xl"
          >
            {kpis.overallProgressPct}%
          </p>
          <p className="mt-1 text-xs text-[#c8bfa8] tabular-nums">
            {kpis.completedMeetingsCount}/{kpis.totalMeetingsCount} encontros ·{' '}
            {readingProgress.completedDays.length}/365 leitura
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#c8bfa8]">Pontuação total</p>
          <p
            data-testid="kpi-loyalty-points"
            className="font-sans mt-1.5 text-3xl font-semibold tracking-tight text-[#f5efe0] tabular-nums sm:text-4xl"
          >
            {totalLoyaltyPointsAll} pts
          </p>
          <p className="mt-1 text-xs text-[#c8bfa8] tabular-nums">
            {kpis.activeCouplesCount} casais ativos · +{kpis.totalVisitorsCount} convidados
          </p>
        </div>
      </section>

      {/* 3. Loyalty Points Leaderboard */}
      <section
        aria-labelledby="loyalty-ranking-title"
        data-testid="loyalty-leaderboard"
        className="rounded-[14px] border border-[#4a3a14] bg-black/90 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-2 border-b border-[#4a3a14] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#d9b24c]">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pontuação do Grupo</span>
            </p>
            <h2
              id="loyalty-ranking-title"
              className="font-serif-display mt-0.5 text-2xl font-bold text-[#f5dc8e]"
            >
              Ranking de Pontuação dos Casais
            </h2>
            <p className="mt-1 text-xs text-[#c8bfa8] tabular-nums">
              {loyaltyConfig.countPresence !== false
                ? `${loyaltyConfig.presencePoints} ${loyaltyConfig.presencePoints === 1 ? 'pt' : 'pts'} por presença`
                : 'Presença desativada'}{' '}
              ·{' '}
              {loyaltyConfig.countPartial !== false
                ? `${loyaltyConfig.partialPresencePoints} ${loyaltyConfig.partialPresencePoints === 1 ? 'pt' : 'pts'} parcial`
                : 'Parcial desativada'}{' '}
              ·{' '}
              {loyaltyConfig.countGuests !== false
                ? `${loyaltyConfig.guestPoints} ${loyaltyConfig.guestPoints === 1 ? 'pt' : 'pts'} por convidado confirmado`
                : 'Convidados desativados'}
            </p>
          </div>
          {loyaltyLeaderboardQuarter[0] && loyaltyLeaderboardQuarter[0].totalPoints > 0 ? (
            <div className="text-left sm:text-right">
              <p className="text-[11px] text-[#c8bfa8]">Destaque no período</p>
              <p className="font-serif-display text-lg font-bold text-[#f5dc8e]">
                {loyaltyLeaderboardQuarter[0].names}{' '}
                <span className="font-sans text-xs font-semibold text-[#ffc069] tabular-nums">
                  ({loyaltyLeaderboardQuarter[0].totalPoints} pts)
                </span>
              </p>
            </div>
          ) : (
            <div className="text-left sm:text-right">
              <p className="text-[11px] text-[#c8bfa8]">Destaque no período</p>
              <p className="font-sans text-sm font-medium text-[#a69d88] tabular-nums">
                Aguardando registros · 0 pts
              </p>
            </div>
          )}
        </div>

        {loyaltyLeaderboardQuarter.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#c8bfa8]">
            Cadastre os casais do grupo para acompanhar a pontuação e o ranking.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#4a3a14]/80 text-[11px] uppercase tracking-wider text-[#c8bfa8]">
                  <th className="py-2.5 pr-3 font-medium">#</th>
                  <th className="py-2.5 pr-3 font-medium">Casal</th>
                  <th className="py-2.5 px-3 text-right font-medium">Presenças</th>
                  <th className="py-2.5 px-3 text-right font-medium">Convidados</th>
                  {loyaltyLeaderboardQuarter.some((r) => r.bonusPoints > 0) && (
                    <th className="py-2.5 px-3 text-right font-medium">Extras</th>
                  )}
                  <th className="py-2.5 pl-3 text-right font-semibold text-[#f5dc8e]">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2c220c] tabular-nums">
                {loyaltyLeaderboardQuarter.map((row, idx) => (
                  <tr key={row.coupleId} className="hover:bg-[#0d0d0d]/60">
                    <td className="py-2.5 pr-3 font-semibold text-[#d9b24c]">{idx + 1}º</td>
                    <td className="py-2.5 pr-3 font-medium text-[#f5efe0]">
                      <span>{row.names}</span>
                      {row.birthdaysShort && (
                        <span className="ml-2 text-[11px] font-normal text-[#a69d88] tabular-nums">
                          {row.birthdaysShort}
                        </span>
                      )}
                      {row.partialCount > 0 && (
                        <span className="ml-2 text-[11px] font-normal text-[#c8bfa8]">
                          ({row.partialCount} parcial)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#f5efe0]">
                      +{row.presencePoints} pts{' '}
                      <span className="text-[11px] text-[#c8bfa8]">
                        ({row.presentCount + row.partialCount})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#72e0a1]">
                      +{row.guestPoints} pts{' '}
                      <span className="text-[11px] text-[#c8bfa8]">
                        ({row.guestsBroughtCount})
                      </span>
                    </td>
                    {loyaltyLeaderboardQuarter.some((r) => r.bonusPoints > 0) && (
                      <td className="py-2.5 px-3 text-right text-[#ffc069]">
                        +{row.bonusPoints} pts
                      </td>
                    )}
                    <td className="py-2.5 pl-3 text-right font-bold text-[#f5dc8e]">
                      {row.totalPoints} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3b. Couple Points Breakdown Chart (Presence + Confirmed Guests automatically weighted) */}
      <section
        aria-labelledby="chart-couple-points-title"
        data-testid="chart-couple-points"
        className="rounded-[14px] border border-[#4a3a14] bg-black/90 p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="chart-couple-points-title"
              className="font-serif-display text-2xl font-bold text-[#f5dc8e]"
            >
              Pontuação dos casais (Presenças e Convidados)
            </h2>
            <p className="mt-1 text-xs text-[#c8bfa8] tabular-nums">
              Contabiliza automaticamente{' '}
              <strong className="text-[#72e0a1]">
                +{loyaltyConfig.countGuests !== false ? loyaltyConfig.guestPoints : 0}{' '}
                {loyaltyConfig.guestPoints === 1 ? 'pt' : 'pts'}
              </strong>{' '}
              por cada convidado confirmado como comparecido, conforme os Critérios de Pontuação acima.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#c8bfa8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#d9b24c]" aria-hidden="true" />
              <span>Presenças (pts)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#6fd69b]" aria-hidden="true" />
              <span>Convidados (pts)</span>
            </span>
            {loyaltyLeaderboardQuarter.some((r) => r.bonusPoints > 0) && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#ffc069]" aria-hidden="true" />
                <span>Extras (pts)</span>
              </span>
            )}
          </div>
        </div>

        {loyaltyLeaderboardQuarter.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <Users className="mb-2 h-5 w-5 text-[#8f6f22]" aria-hidden="true" />
            <p className="text-sm text-[#c8bfa8]">
              Cadastre os casais do grupo para visualizar o gráfico de pontuação.
            </p>
          </div>
        ) : (
          <div
            className="w-full"
            style={{ height: Math.max(220, loyaltyLeaderboardQuarter.length * 38 + 44) }}
          >
            <ResponsiveContainer
              width="100%"
              height={Math.max(220, loyaltyLeaderboardQuarter.length * 38 + 44)}
            >
              <BarChart
                data={loyaltyLeaderboardQuarter}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid
                  stroke="#4a3a14"
                  strokeDasharray="3 3"
                  horizontal={false}
                  strokeOpacity={0.45}
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  domain={[0, 'dataMax + 1']}
                  stroke="#8c846f"
                  tick={{ fill: '#a89d82', fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: '#4a3a14' }}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={140}
                  stroke="#8c846f"
                  tick={{ fill: '#e9e2d0', fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: '#4a3a14' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(217, 178, 76, 0.08)' }}
                  content={<PointsTooltip guestWeight={loyaltyConfig.guestPoints} />}
                />
                <Bar
                  dataKey="presencePoints"
                  name="Presenças (pts)"
                  stackId="points"
                  fill="#d9b24c"
                  barSize={18}
                />
                <Bar
                  dataKey="guestPoints"
                  name="Convidados (pts)"
                  stackId="points"
                  fill="#6fd69b"
                  radius={
                    loyaltyLeaderboardQuarter.some((r) => r.bonusPoints > 0)
                      ? undefined
                      : [0, 4, 4, 0]
                  }
                  barSize={18}
                />
                {loyaltyLeaderboardQuarter.some((r) => r.bonusPoints > 0) && (
                  <Bar
                    dataKey="bonusPoints"
                    name="Extras (pts)"
                    stackId="points"
                    fill="#ffc069"
                    radius={[0, 4, 4, 0]}
                    barSize={18}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 4. Primary Chart: Biweekly Studies Participation */}
      <section
        aria-labelledby="chart-studies-title"
        data-testid="chart-biweekly-studies"
        className="rounded-[14px] border border-[#4a3a14] bg-black/90 p-5 sm:p-6"
      >
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="chart-studies-title"
              className="font-serif-display text-2xl font-bold text-[#f5dc8e]"
            >
              {studyCadence === 'weekly'
                ? 'Participações nos estudos semanais'
                : 'Participações nos estudos quinzenais'}
            </h2>
            <p className="mt-1 text-xs text-[#c8bfa8] sm:text-sm">
              Evolução de casais presentes e convidados em cada encontro de estudo (
              {getWeekdayShortLower(studyWeekday)}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#c8bfa8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#d9b24c]" aria-hidden="true" />
              <span>Casais presentes</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#6fd69b]" aria-hidden="true" />
              <span>Convidados</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[2px] w-4 border-t border-dashed border-[#ffc069]" aria-hidden="true" />
              <span>Meta 80%</span>
            </span>
          </div>
        </div>

        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart
              data={studySeries}
              margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
              onClick={(state) => {
                if (!isAdmin || !onOpenAttendanceForEvent) return;
                const activePayload = (
                  state as { activePayload?: Array<{ payload: BiweeklyStudyPoint }> } | null
                )?.activePayload;
                if (activePayload && activePayload[0]?.payload?.eventId) {
                  onOpenAttendanceForEvent(activePayload[0].payload.eventId);
                }
              }}
            >
              <defs>
                <linearGradient id="goldStudyFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#d9b24c" stopOpacity={0.42} />
                  <stop offset="95%" stopColor="#d9b24c" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#4a3a14" strokeDasharray="3 3" strokeOpacity={0.45} />
              <XAxis
                dataKey="dateLabel"
                interval={studySeries.length > 26 ? 'preserveStartEnd' : 0}
                minTickGap={16}
                stroke="#8c846f"
                tick={{ fill: '#a89d82', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#4a3a14' }}
              />
              <YAxis
                stroke="#8c846f"
                allowDecimals={false}
                domain={[0, Math.max(kpis.activeCouplesCount + 1, 6)]}
                tick={{ fill: '#a89d82', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#4a3a14' }}
              />
              <Tooltip
                cursor={{ stroke: '#8f6f22', strokeDasharray: '3 3', fill: 'rgba(217, 178, 76, 0.06)' }}
                content={<StudyTooltip />}
              />
              {kpis.activeCouplesCount > 0 && (
                <ReferenceLine
                  y={Math.round(kpis.activeCouplesCount * 0.8)}
                  stroke="#ffc069"
                  strokeDasharray="4 4"
                  strokeOpacity={0.8}
                />
              )}
              <Bar
                dataKey="visitantes"
                name="Convidados"
                fill="#6fd69b"
                fillOpacity={0.85}
                radius={[4, 4, 0, 0]}
                barSize={studySeries.length > 30 ? 7 : quarter === 'all' ? 12 : 24}
              />
              <Area
                type="monotone"
                dataKey="casaisPresentes"
                name="Casais presentes"
                stroke="#d9b24c"
                strokeWidth={2.5}
                fill="url(#goldStudyFill)"
                activeDot={{ r: 5, fill: '#f2d98c', stroke: '#000', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 5. Secondary Charts Grid: Quarterly Progress & Couple Frequency Ranking */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        <section
          aria-labelledby="chart-quarterly-title"
          data-testid="chart-quarterly-progress"
          className="flex flex-col rounded-[14px] border border-[#4a3a14] bg-black/90 p-5 sm:p-6"
        >
          <div className="mb-4">
            <h2
              id="chart-quarterly-title"
              className="font-serif-display text-2xl font-bold text-[#f5dc8e]"
            >
              Progresso geral por trimestre
            </h2>
            <p className="mt-1 text-xs text-[#c8bfa8]">
              Comparativo de frequência dos casais, participação nos estudos e índice geral ao longo
              de {calendarYear}.
            </p>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-[#c8bfa8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#d9b24c]" aria-hidden="true" />
              <span>Frequência (%)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#ffc069]" aria-hidden="true" />
              <span>Estudos (%)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#6fd69b]" aria-hidden="true" />
              <span>Progresso geral (%)</span>
            </span>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height={290}>
              <BarChart
                data={quarterlySeries}
                margin={{ top: 8, right: 8, left: -16, bottom: 4 }}
                onClick={(state) => {
                  const activePayload = (
                    state as { activePayload?: Array<{ payload: QuarterlyProgressPoint }> } | null
                  )?.activePayload;
                  if (activePayload && activePayload[0]?.payload?.quarter) {
                    const clickedQ = activePayload[0].payload.quarter;
                    setQuarter((prev) => (prev === clickedQ ? 'all' : clickedQ));
                  }
                }}
              >
                <CartesianGrid stroke="#4a3a14" strokeDasharray="3 3" strokeOpacity={0.45} />
                <XAxis
                  dataKey="shortLabel"
                  stroke="#8c846f"
                  tick={{ fill: '#e9e2d0', fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: '#4a3a14' }}
                />
                <YAxis
                  domain={[0, 100]}
                  unit="%"
                  stroke="#8c846f"
                  tick={{ fill: '#a89d82', fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: '#4a3a14' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(217, 178, 76, 0.08)' }}
                  content={<QuarterlyTooltip />}
                />
                <Bar
                  dataKey="frequenciaCasais"
                  name="Frequência (%)"
                  fill="#d9b24c"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
                <Bar
                  dataKey="participacaoEstudos"
                  name="Estudos (%)"
                  fill="#ffc069"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
                <Bar
                  dataKey="progressoGeral"
                  name="Progresso geral (%)"
                  fill="#6fd69b"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section
          aria-labelledby="chart-couples-title"
          data-testid="chart-couple-frequency"
          className="flex flex-col rounded-[14px] border border-[#4a3a14] bg-black/90 p-5 sm:p-6"
        >
          <div className="mb-4">
            <h2
              id="chart-couples-title"
              className="font-serif-display text-2xl font-bold text-[#f5dc8e]"
            >
              Frequência dos casais
            </h2>
            <p className="mt-1 text-xs text-[#c8bfa8]">
              Presença percentual por casal no período selecionado. Constante (≥80%), Regular
              (60–79%) e Atenção (&lt;60%).
            </p>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-[#c8bfa8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#d9b24c]" aria-hidden="true" />
              <span>Constante (≥80%)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#ffc069]" aria-hidden="true" />
              <span>Regular (60–79%)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#ff9a1f]" aria-hidden="true" />
              <span>Atenção (&lt;60%)</span>
            </span>
          </div>

          {coupleRanking.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <Users className="mb-2 h-5 w-5 text-[#8f6f22]" aria-hidden="true" />
              <p className="text-sm text-[#c8bfa8]">
                Cadastre os casais do grupo para acompanhar a frequência individual.
              </p>
            </div>
          ) : (
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height={290}>
                <BarChart
                  data={coupleRanking}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke="#4a3a14"
                    strokeDasharray="3 3"
                    horizontal={false}
                    strokeOpacity={0.45}
                  />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    unit="%"
                    stroke="#8c846f"
                    tick={{ fill: '#a89d82', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#4a3a14' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={126}
                    stroke="#8c846f"
                    tick={{ fill: '#e9e2d0', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#4a3a14' }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(217, 178, 76, 0.08)' }}
                    content={<CoupleTooltip />}
                  />
                  <Bar dataKey="taxaGeral" name="Frequência" radius={[0, 4, 4, 0]} barSize={16}>
                    {coupleRanking.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={
                          entry.status === 'Constante'
                            ? '#d9b24c'
                            : entry.status === 'Regular'
                              ? '#ffc069'
                              : '#ff9a1f'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function AnalyticsView({
  mode,
  calendarYear,
  groupName,
  couples,
  events,
  attendance,
  initialEventId,
  onClearInitialEventId,
  isAdmin,
  onSwitchMode,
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
  leadership,
  birthdays = [],
  monthlyThemes = {},
  studies = [],
  annualPlanning,
  actions = [],
  onNotify,
  embedded = false,
}: AnalyticsViewProps) {
  const [focusedEventId, setFocusedEventId] = useState<string | null>(initialEventId ?? null);

  useEffect(() => {
    if (initialEventId) {
      setFocusedEventId(initialEventId);
      onClearInitialEventId?.();
    }
  }, [initialEventId, onClearInitialEventId]);

  const effectiveMode: PresenceWorkspaceMode =
    mode === 'ata' ? 'ata' : mode === 'album' ? 'album' : 'chamada';

  const workspaceTabs: {
    id: PresenceWorkspaceMode;
    label: string;
    icon: typeof ClipboardCheck;
  }[] = [
    {
      id: 'chamada',
      label: 'Chamada por Encontro',
      icon: ClipboardCheck,
    },
    {
      id: 'ata',
      label: 'Ata da Reunião',
      icon: FileText,
    },
    {
      id: 'album',
      label: 'Álbum do Grupo',
      icon: Camera,
    },
  ];

  return (
    <div
      className={
        embedded
          ? 'space-y-5 pb-6 pt-1'
          : 'mx-auto max-w-[1200px] space-y-5 px-4 pb-14 pt-2 sm:px-6'
      }
      data-testid="frequency-hub-view"
    >
      {/* Clean 3-Tab Frequency Workspace Bar */}
      <nav
        aria-label="Áreas da aba Frequência"
        className="flex flex-col gap-3 rounded-[14px] border border-[#e3d7be] bg-white p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-4 dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none"
      >
        <div role="tablist" className="flex flex-wrap items-center gap-2">
          {workspaceTabs.map((tab) => {
            const Icon = tab.icon;
            const active = effectiveMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`freq-tab-${tab.id}`}
                onClick={() => onSwitchMode(tab.id)}
                className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                  active
                    ? 'bg-[#9a6f18] font-semibold text-white shadow-xs dark:bg-[#d9b24c] dark:text-black'
                    : 'border border-[#e8dec9] bg-[#faf7f0] text-[#5a5143] hover:border-[#c8ab66] hover:bg-[#f2ead9] hover:text-[#1e1b14] dark:border-[#2c2310] dark:bg-[#14110a] dark:text-[#c8bfa8] dark:hover:border-[#8f6f22] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">
          {effectiveMode === 'chamada'
            ? 'Marque presenças, convidados e feche o encontro para alimentar a Ata automaticamente.'
            : effectiveMode === 'ata'
              ? 'Ata sincronizada com a lista de presença, planejamento e cadastro oficial de membros.'
              : 'Memória fotográfica dos encontros, backup no Google Drive e retrospectiva em tela cheia.'}
        </p>
      </nav>

      {effectiveMode === 'chamada' && (
        <AttendanceQuickView
          calendarYear={calendarYear}
          groupName={groupName}
          couples={couples}
          events={events}
          attendance={attendance}
          isAdmin={isAdmin}
          onRequestAdminLogin={onRequestAdminLogin}
          onSetCouplePresence={onSetCouplePresence}
          onClearCouplePresence={onClearCouplePresence}
          onClearMeetingAttendance={onClearMeetingAttendance}
          onAddMeetingGuest={onAddMeetingGuest}
          onToggleMeetingGuestAttended={onToggleMeetingGuestAttended}
          onRemoveMeetingGuest={onRemoveMeetingGuest}
          onUpdateEventAttendance={onUpdateEventAttendance}
          onOpenEventWhatsApp={onOpenEventWhatsApp}
          onSetIndividualSpousePresence={onSetIndividualSpousePresence}
          controlledEventId={focusedEventId}
          onControlledEventIdChange={setFocusedEventId}
          onOpenMinutes={() => onSwitchMode('ata')}
        />
      )}

      {effectiveMode === 'ata' && (
        <MeetingMinutesView
          calendarYear={calendarYear}
          groupName={groupName}
          couples={couples}
          events={events}
          attendance={attendance}
          leadership={leadership}
          birthdays={birthdays}
          monthlyThemes={monthlyThemes}
          studies={studies}
          annualPlanning={annualPlanning}
          actions={actions}
          controlledEventId={focusedEventId}
          onControlledEventIdChange={setFocusedEventId}
          onOpenAttendanceCall={() => onSwitchMode('chamada')}
          onNotify={onNotify}
        />
      )}

      {effectiveMode === 'album' && (
        <GroupAlbumView
          calendarYear={calendarYear}
          groupName={groupName}
          events={events}
          monthlyThemes={monthlyThemes}
          studies={studies}
          annualPlanning={annualPlanning}
          isAdmin={isAdmin}
          initialEventId={focusedEventId}
          onRequestAdminLogin={onRequestAdminLogin}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}

import { useMemo } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  HeartHandshake,
  Minus,
  Trophy,
} from 'lucide-react';
import {
  AttendanceMap,
  CalendarEvent,
  GroupCouple,
  LoyaltyConfig,
  PresenceStatus,
} from '../types/calendar';
import { formatShortDate } from '../utils/calendarMath';
import { CoupleLoyaltySummary } from '../utils/loyaltyMath';
import { computeCoupleAttendanceInsights } from '../utils/pastoralMath';
import {
  buildMonthlyPresenceMatrix,
  cyclePresenceStatus,
} from '../utils/presenceMatrixMath';

interface MonthlyPresenceMatrixProps {
  monthName: string;
  monthTheme: string;
  couples: GroupCouple[];
  monthEvents: CalendarEvent[];
  attendance: AttendanceMap;
  loyaltyConfig: LoyaltyConfig;
  onSetCouplePresence: (
    eventId: string,
    coupleId: string,
    status: PresenceStatus,
    partialNote?: string
  ) => void;
  onSelectEventDetail: (eventId: string) => void;
}

export function MonthlyPresenceMatrix({
  monthName,
  monthTheme,
  couples,
  monthEvents,
  attendance,
  loyaltyConfig,
  onSetCouplePresence,
  onSelectEventDetail,
}: MonthlyPresenceMatrixProps) {
  const sortedEvents = useMemo(
    () => [...monthEvents].sort((a, b) => a.date.localeCompare(b.date)),
    [monthEvents]
  );

  const rows = useMemo(
    () => buildMonthlyPresenceMatrix(couples, sortedEvents, attendance, loyaltyConfig),
    [couples, sortedEvents, attendance, loyaltyConfig]
  );

  if (sortedEvents.length === 0) {
    return (
      <section className="gp-card rounded-2xl border p-8 text-center">
        <p className="font-serif-display text-xl font-bold text-[#f5dc8e]">
          Nenhum encontro em {monthName}
        </p>
        <p className="mt-1 text-xs text-[#c8bfa8]">
          Selecione outro mês acima ou planeje novas reuniões no Painel do Guia.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label={`Grade mensal de presença de ${monthName}`}
      data-testid="presence-monthly-matrix"
      className="gp-card rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#261e0c] pb-3">
        <div>
          <h2 className="font-serif-display text-xl font-bold text-[#f5dc8e]">
            Grade Mensal · {monthName}
          </h2>
          <p className="mt-0.5 text-xs text-[#c8bfa8]">
            {monthTheme} · Clique em qualquer célula para alternar{' '}
            <strong className="text-[#72e0a1]">Presente</strong> →{' '}
            <strong className="text-[#ffc069]">Just./Parc.</strong> →{' '}
            <strong className="text-[#c8bfa8]">Falta</strong>. Clique na data para abrir convidados e justificativas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#c8bfa8]">
          <span className="inline-flex items-center gap-1 text-[#72e0a1]">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Presente</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#ffc069]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Just./Parc.</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#a69d88]">
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Falta</span>
          </span>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[540px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#2c220d] text-[11px] font-medium text-[#c8bfa8]">
              <th className="py-2 pr-3">Casal</th>
              {sortedEvents.map((evt) => {
                const isDone = Boolean(attendance[evt.id]?.completed);
                return (
                  <th key={evt.id} className="px-2 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => onSelectEventDetail(evt.id)}
                      title={`Abrir lista detalhada de ${evt.title}`}
                      className="group inline-flex flex-col items-center rounded-lg px-2 py-1 transition-colors hover:bg-[#0d0d0d]"
                    >
                      <span className="font-semibold text-[#f5dc8e] group-hover:underline tabular-nums">
                        {formatShortDate(evt.date)}
                      </span>
                      <span className="max-w-[110px] truncate text-[10px] font-normal text-[#a69d88]">
                        {evt.label}
                        {isDone ? ' · ✓' : ''}
                      </span>
                    </button>
                  </th>
                );
              })}
              <th className="w-24 px-2 py-2 text-right text-[#d9b24c]">Mês</th>
              <th className="w-16 py-2 pl-2 text-right text-[#f5dc8e]">Pts</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f180b]">
            {rows.map((row) => (
              <tr
                key={row.coupleId}
                className="transition-colors hover:bg-[#0d0d0d]"
              >
                <td className="py-2.5 pr-3 font-semibold text-[#f5efe0]">
                  {row.shortName}
                </td>
                {row.cells.map((cell, idx) => {
                  const evt = sortedEvents[idx];
                  const nextStatus = cyclePresenceStatus(cell.status);
                  const statusLabel =
                    cell.status === 'present'
                      ? 'Presente'
                      : cell.status === 'partial'
                        ? 'Just./Parcial'
                        : 'Falta';
                  return (
                    <td key={cell.eventId} className="px-2 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onSetCouplePresence(
                            cell.eventId,
                            row.coupleId,
                            nextStatus,
                            attendance[cell.eventId]?.partialNotes?.[row.coupleId] ?? ''
                          )
                        }
                        aria-label={`${row.shortName} em ${formatShortDate(evt.date)}: ${statusLabel}. Clique para alterar`}
                        className={`inline-flex min-h-[34px] min-w-[78px] items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors tabular-nums ${
                          cell.status === 'present'
                            ? 'border-[#1e7f46]/70 bg-black text-[#72e0a1] hover:border-[#6fd69b]'
                            : cell.status === 'partial'
                              ? 'border-[#ff9a1f]/60 bg-black text-[#ffc069] hover:border-[#ffc069]'
                              : 'border-[#2c220d] bg-black text-[#a69d88] hover:border-[#6c531b] hover:text-[#f5efe0]'
                        }`}
                      >
                        {cell.status === 'present' ? (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : cell.status === 'partial' ? (
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {cell.status === 'present'
                            ? 'Pres.'
                            : cell.status === 'partial'
                              ? 'Parc.'
                              : 'Falta'}
                        </span>
                        {cell.guestCount > 0 && (
                          <span className="text-[10px] text-[#f5dc8e]">+{cell.guestCount}</span>
                        )}
                      </button>
                    </td>
                  );
                })}
                <td className="px-2 py-2 text-right tabular-nums">
                  <span className="font-semibold text-[#f5efe0]">
                    {row.attendedCount}/{sortedEvents.length}
                  </span>{' '}
                  <span className="text-[10.5px] text-[#a69d88]">({row.monthRate}%)</span>
                </td>
                <td className="py-2 pl-2 text-right font-semibold text-[#d9b24c] tabular-nums">
                  +{row.monthPoints}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface PresenceFrequencyReportProps {
  calendarYear: number;
  activeMonthShort: string;
  viewedMonth: number;
  reportPeriod: 'all' | 'month' | 1 | 2 | 3 | 4;
  onChangeReportPeriod: (next: 'all' | 'month' | 1 | 2 | 3 | 4) => void;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  loyaltyLeaderboard: CoupleLoyaltySummary[];
  onOpenCoupleCare?: (coupleId: string) => void;
  onOpenCharts?: () => void;
}

export function PresenceFrequencyReport({
  calendarYear,
  activeMonthShort,
  viewedMonth,
  reportPeriod,
  onChangeReportPeriod,
  couples,
  events,
  attendance,
  loyaltyLeaderboard,
  onOpenCoupleCare,
  onOpenCharts,
}: PresenceFrequencyReportProps) {
  const periodInsights = useMemo(() => {
    const scope =
      reportPeriod === 'month'
        ? { month: viewedMonth }
        : reportPeriod === 'all'
          ? {}
          : { quarter: reportPeriod };
    return computeCoupleAttendanceInsights(couples, events, attendance, scope);
  }, [couples, events, attendance, reportPeriod, viewedMonth]);

  const outreachList = useMemo(
    () => periodInsights.filter((item) => item.needsOutreach),
    [periodInsights]
  );

  const pointsByCouple = useMemo(
    () => new Map(loyaltyLeaderboard.map((row) => [row.coupleId, row.totalPoints])),
    [loyaltyLeaderboard]
  );

  const totals = useMemo(() => {
    let pres = 0;
    let part = 0;
    let abs = 0;
    for (const row of periodInsights) {
      pres += row.presentCount;
      part += row.partialCount;
      abs += row.absentCount;
    }
    const meetings = periodInsights[0]?.completedMeetings ?? 0;
    const totalSlots = pres + part + abs;
    const avgRate = totalSlots > 0 ? Math.round(((pres + part) / totalSlots) * 100) : 0;
    return { pres, part, abs, meetings, avgRate };
  }, [periodInsights]);

  return (
    <div className="space-y-4" data-testid="attendance-period-report">
      {/* Period Selector & KPI Strip */}
      <section className="gp-card rounded-2xl border p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#261e0c] pb-3">
          <div>
            <h2 className="font-serif-display flex items-center gap-2 text-xl font-bold text-[#f5dc8e]">
              <HeartHandshake className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
              <span>Frequência por Período & Cuidado Pastoral</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#c8bfa8]">
              Acompanhe a assiduidade dos casais e identifique rapidamente quem precisa de aproximação.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="attendance-report-period" className="text-xs text-[#c8bfa8]">
              Período:
            </label>
            <select
              id="attendance-report-period"
              value={String(reportPeriod)}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'all' || val === 'month') onChangeReportPeriod(val);
                else onChangeReportPeriod(Number(val) as 1 | 2 | 3 | 4);
              }}
              className="min-h-[34px] rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs font-medium text-[#f5dc8e] focus:border-[#d9b24c] focus:outline-none"
            >
              <option value="all">Ano inteiro ({calendarYear})</option>
              <option value="month">Mês selecionado ({activeMonthShort})</option>
              <option value="1">1º Trimestre</option>
              <option value="2">2º Trimestre</option>
              <option value="3">3º Trimestre</option>
              <option value="4">4º Trimestre</option>
            </select>
            {onOpenCharts && (
              <button
                type="button"
                onClick={onOpenCharts}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#4a3a14] bg-black px-3 text-xs font-medium text-[#f5efe0] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                <Trophy className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                <span>Ver Ranking</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 tabular-nums">
          <div className="rounded-xl border border-[#261e0c] bg-black/70 px-3.5 py-2.5">
            <p className="text-[11px] text-[#a69d88]">Encontros realizados</p>
            <p className="font-sans mt-0.5 text-2xl font-semibold tracking-tight text-[#f5dc8e]">
              {totals.meetings}
            </p>
            <p className="text-[11px] text-[#c8bfa8]">Taxa média {totals.avgRate}%</p>
          </div>
          <div className="rounded-xl border border-[#261e0c] bg-black/70 px-3.5 py-2.5">
            <p className="text-[11px] text-[#a69d88]">Presenças</p>
            <p className="font-sans mt-0.5 text-2xl font-semibold tracking-tight text-[#72e0a1]">
              {totals.pres}
            </p>
            <p className="text-[11px] text-[#c8bfa8]">Casal completo</p>
          </div>
          <div className="rounded-xl border border-[#261e0c] bg-black/70 px-3.5 py-2.5">
            <p className="text-[11px] text-[#a69d88]">Justificadas / Parciais</p>
            <p className="font-sans mt-0.5 text-2xl font-semibold tracking-tight text-[#ffc069]">
              {totals.part}
            </p>
            <p className="text-[11px] text-[#c8bfa8]">1 cônjuge ou aviso</p>
          </div>
          <div className="rounded-xl border border-[#261e0c] bg-black/70 px-3.5 py-2.5">
            <p className="text-[11px] text-[#a69d88]">Faltas</p>
            <p className="font-sans mt-0.5 text-2xl font-semibold tracking-tight text-[#f5efe0]">
              {totals.abs}
            </p>
            <p className="text-[11px] text-[#c8bfa8]">
              {outreachList.length} em atenção pastoral
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Couple Frequency Table (8 cols) */}
        <section className="gp-card rounded-2xl border p-4 sm:p-5 lg:col-span-8">
          <h3 className="font-serif-display text-lg font-bold text-[#f5dc8e]">
            Histórico de Frequência por Casal
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[460px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#2c220d] text-[11px] font-medium text-[#a69d88]">
                  <th className="py-2 pr-2">Casal</th>
                  <th className="px-2 py-2 text-center text-[#72e0a1]">Pres.</th>
                  <th className="px-2 py-2 text-center text-[#ffc069]">Parc.</th>
                  <th className="px-2 py-2 text-center">Falt.</th>
                  <th className="w-36 px-2 py-2">Assiduidade</th>
                  <th className="py-2 pl-2 text-right text-[#d9b24c]">Fidelidade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f180b] tabular-nums">
                {periodInsights.map((row) => (
                  <tr key={row.coupleId} className="hover:bg-[#0d0d0d]">
                    <td className="py-2.5 pr-2 font-semibold text-[#f5efe0]">
                      <div className="flex items-center gap-2">
                        <span>{row.shortName}</span>
                        {row.needsOutreach && (
                          <span className="text-[10.5px] font-medium text-[#ffc069]">
                            · Atenção
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-2 text-center font-medium text-[#72e0a1]">
                      {row.presentCount}
                    </td>
                    <td className="px-2 py-2 text-center font-medium text-[#ffc069]">
                      {row.partialCount}
                    </td>
                    <td className="px-2 py-2 text-center text-[#c8bfa8]">
                      {row.absentCount}
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1a1a1a]">
                          <div
                            className={`h-full rounded-full ${
                              row.attendanceRatePct >= 75
                                ? 'bg-[#6fd69b]'
                                : row.attendanceRatePct >= 50
                                  ? 'bg-[#d9b24c]'
                                  : 'bg-[#ff9a1f]'
                            }`}
                            style={{ width: `${row.attendanceRatePct}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-[11px] font-medium text-[#f5efe0]">
                          {row.attendanceRatePct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2 pl-2 text-right font-semibold text-[#f5dc8e]">
                      {pointsByCouple.get(row.coupleId) ?? 0} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Pastoral Outreach Alerts (4 cols) */}
        <section className="gp-card rounded-2xl border p-4 sm:p-5 lg:col-span-4">
          <h3 className="font-serif-display text-lg font-bold text-[#f5dc8e]">
            Aproximação Pastoral ({outreachList.length})
          </h3>
          <p className="mt-0.5 text-xs text-[#c8bfa8]">
            Casais com ausências recorrentes ou baixa participação no período.
          </p>

          {outreachList.length === 0 ? (
            <div className="mt-4 rounded-xl border border-[#261e0c] bg-black/60 p-4 text-center">
              <p className="text-xs font-medium text-[#72e0a1]">
                Nenhum casal em alerta neste período.
              </p>
              <p className="mt-1 text-[11px] text-[#a69d88]">
                Todos mantiveram boa presença nos encontros realizados.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {outreachList.map((item) => (
                <li
                  key={item.coupleId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#ff9a1f]/35 bg-black px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#f5efe0]">{item.shortName}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#ffc069]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.outreachReason}</span>
                    </p>
                  </div>
                  {onOpenCoupleCare && (
                    <button
                      type="button"
                      onClick={() => onOpenCoupleCare(item.coupleId)}
                      className="min-h-[32px] shrink-0 rounded-lg border border-[#d9b24c]/60 bg-black px-2.5 py-1 text-[11px] font-medium text-[#f5dc8e] hover:bg-[#d9b24c] hover:text-black"
                    >
                      Acompanhar
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

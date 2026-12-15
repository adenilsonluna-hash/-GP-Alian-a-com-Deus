import { CalendarDays, Sparkles } from 'lucide-react';
import { MONTHS_2027 } from '../data/calendar2027';
import { formatShortDate, getChurchServicesForMonth } from '../utils/calendarMath';
import { getSpecialDatesForYear } from '../utils/calendarYearMath';

interface ChurchServicesViewProps {
  year: number;
}

export function ChurchServicesView({ year }: ChurchServicesViewProps) {
  const summaries = MONTHS_2027.map((m) => ({
    monthMeta: m,
    services: getChurchServicesForMonth(m.month, year),
  }));
  const specialDates = getSpecialDatesForYear(year);

  const totalWednesdays = summaries.reduce((acc, s) => acc + s.services.wednesdays.length, 0);
  const totalSundays = summaries.reduce((acc, s) => acc + s.services.sundays.length, 0);
  const firstHalf = summaries.slice(0, 6);
  const secondHalf = summaries.slice(6, 12);

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-12 sm:px-6">
      {/* Unified Single-View Church Services Panel */}
      <section className="gp-card rounded-2xl border p-5 sm:p-6">
        {/* Header Summary */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#261e0c] pb-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#72e0a1]">
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Agenda fixa na igreja · {year}</span>
            </div>
            <h2 className="font-serif-display mt-1 text-2xl font-bold text-[#f5dc8e] sm:text-3xl">
              Cultos de Quarta e Domingo
            </h2>
          </div>

          <p className="text-xs text-[#c8bfa8] tabular-nums sm:text-sm">
            <strong className="text-[#72e0a1]">{totalWednesdays}</strong> quartas ·{' '}
            <strong className="text-[#72e0a1]">{totalSundays}</strong> domingos ·{' '}
            <strong className="text-[#f5efe0]">{totalWednesdays + totalSundays}</strong> cultos no
            ano
          </p>
        </div>

        {/* Special Dates Strip */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          {specialDates.map((item) => (
            <div
              key={item.date}
              className="event-card-fellowship rounded-xl px-3.5 py-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#ffc069] tabular-nums">
                  {formatShortDate(item.date)}
                </span>
                <Sparkles className="h-3.5 w-3.5 text-[#8f6f22]" aria-hidden="true" />
              </div>
              <p className="mt-0.5 text-sm font-medium text-[#f5efe0]">{item.title}</p>
              <p className="text-xs text-[#a69d88]">{item.note}</p>
            </div>
          ))}
        </div>

        {/* Consolidated 12-Month Schedule in 2 Clean Semesters Side-by-Side */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[
            { label: '1º Semestre (Jan – Jun)', rows: firstHalf },
            { label: '2º Semestre (Jul – Dez)', rows: secondHalf },
          ].map((half) => (
            <div
              key={half.label}
              className="overflow-hidden rounded-xl border border-[#2a210d] bg-black/75"
            >
              <div className="border-b border-[#261e0c] bg-black px-3.5 py-2 text-xs font-semibold text-[#d9b24c]">
                {half.label}
              </div>
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[#20190a] text-[11px] font-medium text-[#a69d88]">
                    <th className="px-3.5 py-2">Mês</th>
                    <th className="px-2 py-2">Quartas</th>
                    <th className="px-2 py-2">Domingos</th>
                    <th className="px-3.5 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1c1609]">
                  {half.rows.map(({ monthMeta, services }) => (
                    <tr
                      key={monthMeta.month}
                      className="transition-colors hover:bg-[#0d0d0d]"
                    >
                      <td className="px-3.5 py-2.5 font-serif-display text-base font-semibold text-[#f5dc8e]">
                        {monthMeta.name}
                      </td>
                      <td className="px-2 py-2.5 text-[#d8cfbc]">
                        {services.wednesdays.join(', ')}
                      </td>
                      <td className="px-2 py-2.5 text-[#d8cfbc]">
                        {services.sundays.join(', ')}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-medium text-[#72e0a1]">
                        {services.wednesdays.length + services.sundays.length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

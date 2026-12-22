import React from 'react';
import { Share2 } from 'lucide-react';
import { WEEKDAY_INITIALS } from '../data/calendar2027';
import {
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarEvent,
  EventCategory,
  MonthMeta,
} from '../types/calendar';
import {
  MonthDayCell,
  buildMonthGrid,
  formatMonthsShortTitle,
  formatShortDate,
  getChurchServicesForMonth,
  getCycleMonthsForCelebrationMonth,
  getQuarterForMonth,
} from '../utils/calendarMath';
import { formatBirthdayMemberShort } from '../utils/nameFormat';

interface MonthCardProps {
  monthMeta: MonthMeta;
  year: number;
  events: CalendarEvent[];
  showChurchServices: boolean;
  quarterlyBirthdayMembers: BirthdayMember[];
  birthdayCadence?: BirthdayCadence;
  birthdaySchedule?: BirthdayCelebrationRule[];
  onSelectEvent: (event: CalendarEvent) => void;
  onAddEventOnDate?: (isoDate: string) => void;
  onShareMonth?: (month: number) => void;
}

function getDayCellClasses(marker: MonthDayCell['primaryMarker']): string {
  switch (marker) {
    case 'study':
      return 'bg-[#ff9a1f] text-black font-bold hover:brightness-110 cursor-pointer';
    case 'fellowship':
      return 'border-2 border-[#d97706] text-[#9a4d06] dark:border-[#ff9a1f] dark:text-[#ffd18a] font-bold hover:bg-[#ff9a1f]/15 cursor-pointer';
    case 'birthday':
      return 'bg-white text-black font-bold ring-[2.5px] ring-inset ring-[#ff9a1f] hover:brightness-95 cursor-pointer';
    case 'church':
      return 'bg-[#1e7f46] text-white font-bold';
    default:
      return 'text-[#4a4235] dark:text-[#d4cbb5] font-medium';
  }
}

function EventDot({ category }: { category: EventCategory | 'church' }) {
  if (category === 'study') {
    return <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#ff9a1f]" />;
  }
  if (category === 'fellowship') {
    return (
      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-[1.6px] border-[#ff9a1f] bg-transparent" />
    );
  }
  if (category === 'birthday') {
    return (
      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-[#ff9a1f] bg-white" />
    );
  }
  return <span className="h-2 w-2 shrink-0 rounded-full bg-[#1e7f46] ring-2 ring-[#72e0a1]/30" />;
}

const EMPTY_CELL: MonthDayCell = {
  day: null,
  isoDate: null,
  dayOfWeek: 0,
  events: [],
  isChurchService: false,
  primaryMarker: null,
};

export const MonthCard: React.FC<MonthCardProps> = ({
  monthMeta,
  year,
  events,
  showChurchServices,
  quarterlyBirthdayMembers,
  birthdayCadence = 1,
  birthdaySchedule,
  onSelectEvent,
  onAddEventOnDate,
  onShareMonth,
}) => {
  const weeks = buildMonthGrid(monthMeta.month, events, {
    year,
    showChurchServices,
  });

  // Always render 6 uniform calendar rows so every month grid has identical height
  const paddedWeeks: MonthDayCell[][] = [...weeks];
  while (paddedWeeks.length < 6) {
    paddedWeeks.push(
      Array.from({ length: 7 }, (_, idx) => ({
        ...EMPTY_CELL,
        dayOfWeek: idx,
      }))
    );
  }

  const monthEvents = [...events].sort((a, b) => a.date.localeCompare(b.date));
  const churchServices = getChurchServicesForMonth(monthMeta.month, year);
  const totalChurchServices = churchServices.wednesdays.length + churchServices.sundays.length;
  const hasBirthdayEvent = monthEvents.some((e) => e.category === 'birthday');

  const scheduleCycleMonths =
    birthdaySchedule && birthdaySchedule.length > 0
      ? getCycleMonthsForCelebrationMonth(monthMeta.month, birthdayCadence, birthdaySchedule)
      : [];

  const cadenceBadgeLabel =
    scheduleCycleMonths.length > 1
      ? formatMonthsShortTitle(scheduleCycleMonths)
      : scheduleCycleMonths.length === 1
        ? 'Aniv.'
        : birthdayCadence === 3
          ? `${getQuarterForMonth(monthMeta.month)}º tri`
          : birthdayCadence === 2
            ? `${Math.ceil(monthMeta.month / 2)}º bim`
            : 'Aniv.';

  return (
    <article
      data-month={monthMeta.month}
      className={`month-card gp-card flex h-full flex-col overflow-hidden rounded-2xl border transition-colors ${
        hasBirthdayEvent ? 'border-[#8f6f22]/90' : 'border-[#3e3115]'
      }`}
    >
      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5 pb-4">
        {/* Standardized Month Header (uniform height across all 12 cards) */}
        <div className="mb-3 flex min-h-[54px] items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2 className="font-serif-display text-[1.68rem] font-bold leading-none text-[#7a540e] dark:text-[#e0b84f]">
                {monthMeta.name}
              </h2>
              {hasBirthdayEvent && (
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9a6f18] dark:text-[#d9b24c]">
                  · {cadenceBadgeLabel}
                </span>
              )}
            </div>
            <p className="font-serif-display mt-1 text-[1rem] italic leading-snug text-[#8c6416] dark:text-[#f5dc8e] break-words">
              {monthMeta.theme}
            </p>
          </div>

          {onShareMonth && (
            <button
              type="button"
              onClick={() => onShareMonth(monthMeta.month)}
              title={`Compartilhar imagem de ${monthMeta.name}`}
              aria-label={`Compartilhar imagem de ${monthMeta.name}`}
              className="no-print flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#d6c39a] text-[#6b5f4d] transition-colors hover:border-[#9a6f18] hover:bg-[#faf7f0] hover:text-[#7a540e] dark:border-[#3e3115] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:bg-[#d9b24c]/10 dark:hover:text-[#f5dc8e]"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Standardized 6-Row Mini Calendar Table (larger, high-legibility day numbers) */}
        <div data-calendar-grid="true" className="mb-3.5">
          <table className="w-full table-fixed border-collapse text-center tabular-nums">
            <thead>
              <tr>
                {WEEKDAY_INITIALS.map((letter, idx) => (
                  <th
                    key={`${monthMeta.month}-wd-${idx}`}
                    className="pb-2 text-xs font-semibold tracking-wider text-[#6b5f4d] dark:text-[#cfc6b0]"
                  >
                    {letter}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paddedWeeks.map((week, wIdx) => (
                <tr key={`${monthMeta.month}-w-${wIdx}`}>
                  {week.map((cell, dIdx) => {
                    if (!cell.day) {
                      return (
                        <td
                          key={`${monthMeta.month}-e-${wIdx}-${dIdx}`}
                          className="h-[38px] p-0"
                          aria-hidden="true"
                        />
                      );
                    }
                    const hasGpEvents = cell.events.length > 0;
                    const primaryEvent = cell.events[0];
                    const cellClasses = getDayCellClasses(cell.primaryMarker);
                    const tooltip = hasGpEvents
                      ? cell.events.map((ev) => `${ev.label}: ${ev.title}`).join(' | ')
                      : cell.isChurchService
                        ? `Culto na igreja (${cell.dayOfWeek === 3 ? 'Quarta' : 'Domingo'})`
                        : onAddEventOnDate
                          ? `Clique para agendar evento em ${cell.day}/${String(monthMeta.month).padStart(2, '0')}/${year}`
                          : undefined;

                    return (
                      <td
                        key={`${monthMeta.month}-d-${cell.day}`}
                        className="h-[38px] p-0 align-middle"
                      >
                        {hasGpEvents ? (
                          <button
                            type="button"
                            onClick={() => onSelectEvent(primaryEvent)}
                            title={tooltip}
                            aria-label={`Dia ${cell.day} de ${monthMeta.name}: ${primaryEvent.label} - ${primaryEvent.title}`}
                            className={`mx-auto flex h-[34px] w-[34px] items-center justify-center rounded-full text-[0.96rem] leading-none transition-transform focus:outline-none focus:ring-2 focus:ring-[#d9b24c] sm:text-[1.02rem] ${cellClasses}`}
                          >
                            {cell.day}
                          </button>
                        ) : onAddEventOnDate && cell.isoDate ? (
                          <button
                            type="button"
                            onClick={() => onAddEventOnDate(cell.isoDate!)}
                            title={tooltip}
                            aria-label={`Dia ${cell.day} de ${monthMeta.name} de ${year}`}
                            className={`mx-auto flex h-[34px] w-[34px] items-center justify-center rounded-full text-[0.96rem] leading-none transition-colors hover:ring-1 hover:ring-[#d9b24c]/60 focus:outline-none focus:ring-2 focus:ring-[#d9b24c] sm:text-[1.02rem] ${cellClasses}`}
                          >
                            {cell.day}
                          </button>
                        ) : (
                          <span
                            title={tooltip}
                            className={`mx-auto flex h-[34px] w-[34px] items-center justify-center rounded-full text-[0.96rem] leading-none sm:text-[1.02rem] ${cellClasses}`}
                          >
                            {cell.day}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Standardized Divider & Top-Aligned Events List */}
        <div
          data-month-divider="true"
          className="flex-1 border-t border-[#e8dec9] pt-3 dark:border-[#2a2210]"
        >
          <ul
            className={`grid ${
              monthEvents.length >= 5
                ? 'gap-0.5 text-[0.76rem] leading-[1.3]'
                : 'gap-1.5 text-[0.8rem] leading-[1.36]'
            }`}
          >
            {monthEvents.map((evt) => {
              const hasLocation =
                evt.location &&
                evt.location !== 'A definir pelo grupo' &&
                !evt.location.endsWith('a combinar');
              const checklistDone = evt.checklist.filter((c) => c.done).length;
              const checklistTotal = evt.checklist.length;
              const isCanceled = evt.status === 'cancelada';
              const isPostponed = evt.status === 'adiada';
              const isDone = evt.status === 'realizada';

              return (
                <li key={evt.id}>
                  <button
                    type="button"
                    onClick={() => onSelectEvent(evt)}
                    className={`group flex w-full items-start gap-2 rounded-lg px-2 text-left transition-colors hover:bg-[#faf6ee] focus:bg-[#faf6ee] focus:outline-none focus:ring-1 focus:ring-[#9a6f18]/70 dark:hover:bg-[#0d0d0d] dark:focus:bg-[#0d0d0d] dark:focus:ring-[#d9b24c]/70 ${
                      monthEvents.length >= 5 ? 'py-1' : 'py-1.5'
                    } ${isCanceled ? 'opacity-70' : ''}`}
                  >
                    <EventDot category={evt.category} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`text-[0.84rem] font-semibold leading-snug tabular-nums break-words ${
                            isCanceled
                              ? 'text-red-600 line-through dark:text-red-400'
                              : isPostponed
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-[#b45309] group-hover:text-[#92400e] dark:text-[#ffc069] dark:group-hover:text-[#ffd696]'
                          }`}
                        >
                          {formatShortDate(evt.date)} · {evt.label}
                          {isCanceled ? ' (Cancelada)' : isPostponed ? ' (Adiada)' : isDone ? ' (Realizada)' : ''}
                        </span>
                        {evt.time && (
                          <span className="mt-0.5 shrink-0 text-[0.78rem] font-medium tabular-nums text-[#5c503e] dark:text-[#cfc6b0]">
                            {evt.time}
                            {evt.endTime ? `–${evt.endTime}` : ''}
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-0.5 break-words ${
                          isCanceled
                            ? 'text-[#7a6f5d] line-through dark:text-[#a69d88]'
                            : 'text-[#1e1b14] dark:text-[#f5efe0]'
                        } ${
                          monthEvents.length >= 5
                            ? 'text-[0.75rem] leading-[1.34]'
                            : 'text-[0.79rem] leading-[1.4]'
                        }`}
                      >
                        {evt.title}
                      </p>
                      {(evt.host || hasLocation || checklistDone > 0) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[0.71rem] leading-snug text-[#5c503e] dark:text-[#c8bfa8] break-words">
                          {evt.host && <span>Resp.: {evt.host}</span>}
                          {hasLocation && <span>{evt.location}</span>}
                          {checklistDone > 0 && (
                            <span className="shrink-0 font-medium text-emerald-700 dark:text-[#72e0a1]">
                              ✓ {checklistDone}/{checklistTotal}
                            </span>
                          )}
                        </div>
                      )}
                      {evt.category === 'birthday' && quarterlyBirthdayMembers.length > 0 && (
                        <p className="mt-1 text-[0.72rem] font-medium leading-snug text-[#7a540e] dark:text-[#f5dc8e] break-words">
                          Aniv.:{' '}
                          {quarterlyBirthdayMembers
                            .map((m) => formatBirthdayMemberShort(m))
                            .join(', ')}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}

            {monthEvents.length === 0 && (
              <li className="px-2 py-2 text-xs italic text-[#6b5f4d] dark:text-[#a69d88]">
                Nenhum encontro do GP corresponde ao filtro atual.
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* Modern Professional Architectural Card Base */}
      {showChurchServices ? (
        <div
          data-church-footer="true"
          className="mt-auto border-t border-[#1e7f46]/25 bg-[#f4f8f5] px-5 py-3.5 dark:border-[#1e7f46]/35 dark:bg-[#070707]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <EventDot category="church" />
              <strong className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#156536] dark:text-[#72e0a1]">
                Cultos na igreja
              </strong>
            </div>
            <span className="rounded-md border border-[#1e7f46]/35 bg-white px-2 py-0.5 text-[10.5px] font-medium text-[#2c4a38] tabular-nums dark:border-[#1e7f46]/45 dark:bg-black dark:text-[#c8bfa8]">
              {totalChurchServices} cultos
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 divide-x divide-[#dce9e0] border-t border-[#dce9e0] pt-2.5 dark:divide-[#1f1f1f] dark:border-[#171717]">
            <div className="pr-2.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#557060] dark:text-[#a69d88]">
                Quartas
              </span>
              <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-[#1c2b22] tabular-nums dark:text-[#f5efe0]">
                {churchServices.wednesdays.join(', ')}
              </span>
            </div>
            <div className="pl-2.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#557060] dark:text-[#a69d88]">
                Domingos
              </span>
              <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-[#1c2b22] tabular-nums dark:text-[#f5efe0]">
                {churchServices.sundays.join(', ')}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div
          data-church-footer="true"
          className="mt-auto flex items-center justify-between border-t border-[#e8dec9] bg-[#faf7f0] px-5 py-2.5 text-[11px] text-[#5c503e] tabular-nums dark:border-[#261e0c] dark:bg-[#070707] dark:text-[#c8bfa8]"
        >
          <span className="font-medium text-[#7a540e] dark:text-[#d9b24c]">{monthMeta.shortName} · {year}</span>
          <span>
            {monthEvents.length}{' '}
            {monthEvents.length === 1 ? 'encontro listado' : 'encontros listados'}
          </span>
        </div>
      )}
    </article>
  );
};

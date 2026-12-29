import React, { useMemo } from 'react';
import { Cake, Maximize2, Share2 } from 'lucide-react';
import { WEEKDAY_INITIALS } from '../data/calendar2027';
import {
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarCategoryConfig,
  CalendarEvent,
  MonthMeta,
} from '../types/calendar';
import {
  getBirthdaysOnMonthDay,
  resolveCategoryConfig,
} from '../utils/calendarCategories';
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
import {
  CategoryDot,
  CategoryIcon,
  getCategoryDayBadgePresentation,
} from './CategoryIcon';

interface MonthCardProps {
  monthMeta: MonthMeta;
  year: number;
  todayIso?: string;
  events: CalendarEvent[];
  categories?: CalendarCategoryConfig[];
  showChurchServices: boolean;
  quarterlyBirthdayMembers: BirthdayMember[];
  allBirthdays?: BirthdayMember[];
  birthdayCadence?: BirthdayCadence;
  birthdaySchedule?: BirthdayCelebrationRule[];
  onSelectEvent: (event: CalendarEvent) => void;
  onSelectDay?: (isoDate: string) => void;
  onFocusMonth?: (month: number) => void;
  onAddEventOnDate?: (isoDate: string) => void;
  onShareMonth?: (month: number) => void;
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
  todayIso,
  events,
  categories,
  showChurchServices,
  quarterlyBirthdayMembers,
  allBirthdays = [],
  birthdayCadence = 1,
  birthdaySchedule,
  onSelectEvent,
  onSelectDay,
  onFocusMonth,
  onAddEventOnDate,
  onShareMonth,
}) => {
  const churchCategory = useMemo(
    () => resolveCategoryConfig('church', categories),
    [categories]
  );
  const birthdayCategory = useMemo(
    () => resolveCategoryConfig('birthday', categories),
    [categories]
  );

  const effectiveShowChurch = showChurchServices && churchCategory.active;

  const weeks = buildMonthGrid(monthMeta.month, events, {
    year,
    showChurchServices: effectiveShowChurch,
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

  const monthMemberBirthdays = useMemo(
    () =>
      allBirthdays
        .filter((b) => b.month === monthMeta.month)
        .sort((a, b) => a.day - b.day || a.name.localeCompare(b.name)),
    [allBirthdays, monthMeta.month]
  );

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

  const getMarkerPresentation = (marker: MonthDayCell['primaryMarker']) => {
    if (!marker) {
      return {
        style: undefined as React.CSSProperties | undefined,
        className: 'text-[#4a4235] dark:text-[#d4cbb5] font-medium',
      };
    }

    const cat = resolveCategoryConfig(marker, categories);
    const shared = getCategoryDayBadgePresentation(cat);
    return {
      style: shared.style,
      className: `${shared.className} font-bold ${
        cat.indicatorStyle === 'solid' ? 'hover:brightness-110' : 'hover:brightness-95'
      }`,
    };
  };

  return (
    <article
      data-month={monthMeta.month}
      className={`month-card gp-card flex h-full flex-col overflow-hidden rounded-2xl border transition-colors ${
        hasBirthdayEvent ? 'border-[#8f6f22]/90' : 'border-[#d6c39a] dark:border-[#3e3115]'
      }`}
    >
      {/* Card Body */}
      <div className="flex flex-1 flex-col p-4 pb-3.5 sm:p-5 sm:pb-4">
        {/* Standardized Month Header (Centered) */}
        <div
          data-month-header="true"
          className="relative mb-3 min-h-[108px] text-center sm:min-h-[114px]"
        >
          <div className="no-print absolute right-0 top-0 flex shrink-0 items-center gap-1">
            {onFocusMonth && (
              <button
                type="button"
                onClick={() => onFocusMonth(monthMeta.month)}
                title={`Ampliar ${monthMeta.name}`}
                aria-label={`Ampliar mês de ${monthMeta.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#d6c39a] text-[#6b5f4d] transition-colors hover:border-[#9a6f18] hover:bg-[#faf7f0] hover:text-[#7a540e] sm:h-7 sm:w-7 dark:border-[#3e3115] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:bg-[#d9b24c]/10 dark:hover:text-[#f5dc8e]"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {onShareMonth && (
              <button
                type="button"
                onClick={() => onShareMonth(monthMeta.month)}
                title={`Compartilhar imagem de ${monthMeta.name}`}
                aria-label={`Compartilhar imagem de ${monthMeta.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#d6c39a] text-[#6b5f4d] transition-colors hover:border-[#9a6f18] hover:bg-[#faf7f0] hover:text-[#7a540e] sm:h-7 sm:w-7 dark:border-[#3e3115] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:bg-[#d9b24c]/10 dark:hover:text-[#f5dc8e]"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="mx-auto min-w-0">
            <div className="flex flex-wrap items-baseline justify-center gap-x-2 gap-y-0.5 px-14 sm:px-16">
              {onFocusMonth ? (
                <button
                  type="button"
                  onClick={() => onFocusMonth(monthMeta.month)}
                  className="font-serif-display text-center text-[1.55rem] font-bold leading-none text-[#7a540e] transition-colors hover:text-[#b45309] sm:text-[1.68rem] dark:text-[#e0b84f] dark:hover:text-[#f5dc8e]"
                  title={`Abrir visualização mensal de ${monthMeta.name}`}
                >
                  {monthMeta.name}
                </button>
              ) : (
                <h2 className="font-serif-display text-center text-[1.55rem] font-bold leading-none text-[#7a540e] sm:text-[1.68rem] dark:text-[#e0b84f]">
                  {monthMeta.name}
                </h2>
              )}
              {hasBirthdayEvent && (
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9a6f18] dark:text-[#d9b24c]">
                  · {cadenceBadgeLabel}
                </span>
              )}
            </div>
            <p
              data-testid={`month-card-theme-${monthMeta.month}`}
              className="font-serif-display mx-auto mt-1 break-words px-2 text-center text-[0.98rem] italic leading-snug text-[#8c6416] sm:text-[1rem] dark:text-[#f5dc8e]"
            >
              {monthMeta.theme}
            </p>
            {monthMeta.plannedStudies && monthMeta.plannedStudies.length > 1 ? (
              <div
                data-testid={`month-card-study-${monthMeta.month}`}
                className="mx-auto mt-1.5 space-y-0.5 px-1 text-center text-[11px] leading-snug text-[#5a5143] dark:text-[#c8bfa8]"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#7a540e] dark:text-[#d9b24c]">
                  Devocionais ({monthMeta.plannedStudies.length})
                </p>
                {monthMeta.plannedStudies.map((st, sIdx) => (
                  <p key={st.id} className="truncate" title={st.title}>
                    <span className="font-mono text-[10px] font-semibold text-[#9a6f18] dark:text-[#d9b24c]">
                      {String(sIdx + 1).padStart(2, '0')}.
                    </span>{' '}
                    <span>{st.title}</span>
                  </p>
                ))}
              </div>
            ) : (
              monthMeta.studyTitle && (
                <p
                  data-testid={`month-card-study-${monthMeta.month}`}
                  title={`${monthMeta.studyTitle}${monthMeta.studyBibleRef ? ` · ${monthMeta.studyBibleRef}` : ''}`}
                  className="mx-auto mt-1 line-clamp-2 min-h-[2.05rem] break-words px-1 text-center text-[11.5px] leading-snug text-[#5a5143] dark:text-[#c8bfa8]"
                >
                  <span className="font-semibold text-[#7a540e] dark:text-[#d9b24c]">
                    Devocional:{' '}
                  </span>
                  <span>{monthMeta.studyTitle}</span>
                  {monthMeta.studyBibleRef && (
                    <span className="text-[#7c715f] dark:text-[#a69d88]">
                      {' '}
                      · {monthMeta.studyBibleRef}
                    </span>
                  )}
                </p>
              )
            )}
          </div>
        </div>

        {/* Standardized 6-Row Mini Calendar Table */}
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
                    if (!cell.day || !cell.isoDate) {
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
                    const dayBirthdays = getBirthdaysOnMonthDay(
                      allBirthdays,
                      monthMeta.month,
                      cell.day
                    );
                    const isToday = Boolean(todayIso && cell.isoDate === todayIso);
                    const presentation = getMarkerPresentation(cell.primaryMarker);

                    const tooltipParts: string[] = [];
                    if (isToday) tooltipParts.push('Hoje');
                    if (hasGpEvents) {
                      tooltipParts.push(
                        ...cell.events.map((ev) => `${ev.label}: ${ev.title}`)
                      );
                    }
                    if (dayBirthdays.length > 0) {
                      tooltipParts.push(
                        `Aniversário: ${dayBirthdays.map((b) => formatBirthdayMemberShort(b)).join(', ')}`
                      );
                    }
                    if (!hasGpEvents && cell.isChurchService && effectiveShowChurch) {
                      tooltipParts.push(
                        `${churchCategory.name} (${cell.dayOfWeek === 3 ? 'Quarta' : 'Domingo'})`
                      );
                    }
                    if (tooltipParts.length === 0 && onAddEventOnDate) {
                      tooltipParts.push(
                        `Clique para agendar evento em ${cell.day}/${String(monthMeta.month).padStart(2, '0')}/${year}`
                      );
                    }
                    const tooltip = tooltipParts.join(' · ') || undefined;

                    const todayRingClass = isToday
                      ? 'ring-2 ring-[#d9b24c] ring-offset-1 ring-offset-white dark:ring-offset-black'
                      : '';

                    const handleCellClick = () => {
                      if (hasGpEvents && cell.events.length === 1 && dayBirthdays.length === 0) {
                        onSelectEvent(primaryEvent);
                      } else if ((hasGpEvents || dayBirthdays.length > 0) && onSelectDay) {
                        onSelectDay(cell.isoDate!);
                      } else if (hasGpEvents) {
                        onSelectEvent(primaryEvent);
                      } else if (onAddEventOnDate) {
                        onAddEventOnDate(cell.isoDate!);
                      } else if (onSelectDay) {
                        onSelectDay(cell.isoDate!);
                      }
                    };

                    const isInteractive = Boolean(
                      hasGpEvents || dayBirthdays.length > 0 || onAddEventOnDate || onSelectDay
                    );

                    const innerContent = (
                      <>
                        <span>{cell.day}</span>
                        {dayBirthdays.length > 0 && (
                          <span
                            aria-hidden="true"
                            className="absolute -bottom-0.5 right-0 inline-flex items-center justify-center rounded-full bg-white p-[1px] dark:bg-black"
                          >
                            <CategoryDot category={birthdayCategory} size="sm" className="!h-2 !w-2" />
                          </span>
                        )}
                      </>
                    );

                    return (
                      <td
                        key={`${monthMeta.month}-d-${cell.day}`}
                        className="h-[38px] p-0 align-middle"
                      >
                        {isInteractive ? (
                          <button
                            type="button"
                            onClick={handleCellClick}
                            title={tooltip}
                            aria-label={`Dia ${cell.day} de ${monthMeta.name} de ${year}${
                              isToday ? ' (Hoje)' : ''
                            }${
                              hasGpEvents
                                ? `: ${primaryEvent.label} - ${primaryEvent.title}`
                                : dayBirthdays.length > 0
                                  ? `: Aniversário de ${dayBirthdays.map((b) => b.name).join(', ')}`
                                  : ''
                            }`}
                            style={presentation.style}
                            className={`relative mx-auto flex h-[34px] w-[34px] items-center justify-center rounded-full text-[0.96rem] leading-none transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#d9b24c] sm:text-[1.02rem] ${presentation.className} ${todayRingClass}`}
                          >
                            {innerContent}
                          </button>
                        ) : (
                          <span
                            title={tooltip}
                            style={presentation.style}
                            className={`relative mx-auto flex h-[34px] w-[34px] items-center justify-center rounded-full text-[0.96rem] leading-none sm:text-[1.02rem] ${presentation.className} ${todayRingClass}`}
                          >
                            {innerContent}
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

        {/* Standardized Divider & Events List */}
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
              const cat = resolveCategoryConfig(evt.category, categories);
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
                    <span className="mt-1 shrink-0">
                      <CategoryIcon
                        icon={cat.icon}
                        className="h-3.5 w-3.5"
                        style={{ color: cat.color }}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`break-words text-[0.84rem] font-semibold leading-snug tabular-nums ${
                            isCanceled
                              ? 'text-red-600 line-through dark:text-red-400'
                              : isPostponed
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-[#7a540e] group-hover:text-[#92400e] dark:text-[#ffc069] dark:group-hover:text-[#ffd696]'
                          }`}
                        >
                          {formatShortDate(evt.date)} · {evt.label}
                          {isCanceled
                            ? ' (Cancelada)'
                            : isPostponed
                              ? ' (Adiada)'
                              : isDone
                                ? ' (Realizada)'
                                : ''}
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
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 break-words text-[0.71rem] leading-snug text-[#5c503e] dark:text-[#c8bfa8]">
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
                        <p className="mt-1 break-words text-[0.72rem] font-medium leading-snug text-[#7a540e] dark:text-[#f5dc8e]">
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
              <li
                data-testid={`month-card-empty-${monthMeta.month}`}
                className="px-2 py-2 text-xs italic text-[#6b5f4d] dark:text-[#a69d88]"
              >
                Nenhum evento agendado neste mês.
              </li>
            )}
          </ul>

          {/* Automatic Registered Member Birthdays strip (when not already shown via celebration event) */}
          {!hasBirthdayEvent && monthMemberBirthdays.length > 0 && (
            <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-[#eadcc0] bg-[#faf6ee]/80 px-2.5 py-1.5 text-[11px] text-[#7a540e] dark:border-[#2e240e] dark:bg-[#0d0a04] dark:text-[#f5dc8e]">
              <Cake
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                style={{ color: birthdayCategory.color }}
                aria-hidden="true"
              />
              <span className="min-w-0 leading-snug">
                <strong>Aniversariantes do mês:</strong>{' '}
                {monthMemberBirthdays
                  .map((m) => formatBirthdayMemberShort(m))
                  .join(', ')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Architectural Card Base: Church Services with synced green-border indicator */}
      {effectiveShowChurch ? (
        <div
          data-church-footer="true"
          className="mt-auto border-t border-[#1e7f46]/25 bg-[#f4f8f5] px-5 py-3.5 dark:border-[#1e7f46]/35 dark:bg-[#070707]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CategoryDot category={churchCategory} size="md" />
              <strong className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#156536] dark:text-[#72e0a1]">
                {churchCategory.name}
              </strong>
            </div>
            <span className="rounded-md border border-[#1e7f46]/35 bg-white px-2 py-0.5 text-[10.5px] font-medium tabular-nums text-[#2c4a38] dark:border-[#1e7f46]/45 dark:bg-black dark:text-[#c8bfa8]">
              {totalChurchServices} cultos
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 divide-x divide-[#dce9e0] border-t border-[#dce9e0] pt-2.5 dark:divide-[#1f1f1f] dark:border-[#171717]">
            <div className="pr-2.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#557060] dark:text-[#a69d88]">
                Quartas
              </span>
              <span className="mt-0.5 block text-[13px] font-semibold leading-snug tabular-nums text-[#1c2b22] dark:text-[#f5efe0]">
                {churchServices.wednesdays.join(', ')}
              </span>
            </div>
            <div className="pl-2.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#557060] dark:text-[#a69d88]">
                Domingos
              </span>
              <span className="mt-0.5 block text-[13px] font-semibold leading-snug tabular-nums text-[#1c2b22] dark:text-[#f5efe0]">
                {churchServices.sundays.join(', ')}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div
          data-church-footer="true"
          className="mt-auto flex items-center justify-between border-t border-[#e8dec9] bg-[#faf7f0] px-5 py-2.5 text-[11px] tabular-nums text-[#5c503e] dark:border-[#261e0c] dark:bg-[#070707] dark:text-[#c8bfa8]"
        >
          <span className="font-medium text-[#7a540e] dark:text-[#d9b24c]">
            {monthMeta.shortName} · {year}
          </span>
          <span>
            {monthEvents.length}{' '}
            {monthEvents.length === 1 ? 'encontro listado' : 'encontros listados'}
          </span>
        </div>
      )}
    </article>
  );
};

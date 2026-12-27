import {
  Cake,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  MapPin,
  Plus,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import { MONTHS_2027, WEEKDAY_FULL, WEEKDAY_SHORT } from '../data/calendar2027';
import {
  BirthdayMember,
  CalendarCategoryConfig,
  CalendarDisplayMode,
  CalendarEvent,
  FilterCategory,
  MonthMeta,
} from '../types/calendar';
import {
  getBirthdaysOnMonthDay,
  getEventsOnIsoDate,
  getWeekDatesForIso,
  hexToRgba,
  isChurchServiceIsoDate,
  resolveCategoryConfig,
  stepIsoDateByDays,
} from '../utils/calendarCategories';
import {
  buildMonthGrid,
  formatFullDate,
  formatShortDate,
  getPrimaryMarker,
  pad2,
  parseIsoDate,
  toIsoDate,
} from '../utils/calendarMath';
import { formatBirthdayMemberShort } from '../utils/nameFormat';
import { CategoryDayBadge, CategoryDot, CategoryIcon, CategoryPill } from './CategoryIcon';

interface CalendarDetailViewsProps {
  mode: Exclude<CalendarDisplayMode, 'annual'>;
  focusedDate: string;
  todayIso: string;
  year: number;
  months: MonthMeta[];
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  categories: CalendarCategoryConfig[];
  activeCategoryFilter: FilterCategory;
  churchNotice: string;
  isAdmin: boolean;
  onChangeFocusedDate: (isoDate: string) => void;
  onJumpToToday: () => void;
  onSelectEvent: (event: CalendarEvent) => void;
  onAddEventOnDate?: (isoDate: string) => void;
  onOpenDayView: (isoDate: string) => void;
  onReturnToAnnual?: () => void;
}

export function CalendarDetailViews({
  mode,
  focusedDate,
  todayIso,
  year,
  months,
  events,
  birthdays,
  categories,
  activeCategoryFilter,
  churchNotice,
  isAdmin,
  onChangeFocusedDate,
  onJumpToToday,
  onSelectEvent,
  onAddEventOnDate,
  onOpenDayView,
  onReturnToAnnual,
}: CalendarDetailViewsProps) {
  const parsedFocused = parseIsoDate(focusedDate) ?? {
    year,
    month: 1,
    day: 1,
    dayOfWeek: 0,
  };

  const churchCategory = useMemo(
    () => resolveCategoryConfig('church', categories),
    [categories]
  );
  const birthdayCategory = useMemo(
    () => resolveCategoryConfig('birthday', categories),
    [categories]
  );

  const showChurch =
    churchCategory.active &&
    (activeCategoryFilter === 'all' || activeCategoryFilter === 'church');

  const focusedMonthMeta =
    months.find((m) => m.month === parsedFocused.month) ?? MONTHS_2027[0];

  // Filter events matching active category (note: `events` passed in is already search+category filtered for non-church)
  const visibleEvents = events;

  const stepMonth = (delta: -1 | 1) => {
    let nextMonth = parsedFocused.month + delta;
    let nextYear = parsedFocused.year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear = parsedFocused.year;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear = parsedFocused.year;
    }
    onChangeFocusedDate(toIsoDate(nextYear, nextMonth, 1));
  };

  const stepWeek = (delta: -1 | 1) => {
    onChangeFocusedDate(stepIsoDateByDays(focusedDate, delta * 7));
  };

  const stepDay = (delta: -1 | 1) => {
    onChangeFocusedDate(stepIsoDateByDays(focusedDate, delta));
  };

  /* ──────────────────────────── MONTHLY VIEW ──────────────────────────── */
  if (mode === 'monthly') {
    const monthEvents = visibleEvents.filter((evt) => {
      const p = parseIsoDate(evt.date);
      return p?.year === year && p.month === parsedFocused.month;
    });
    const weeks = buildMonthGrid(parsedFocused.month, monthEvents, {
      year,
      showChurchServices: showChurch,
    });

    const selectedDayEvents = getEventsOnIsoDate(visibleEvents, focusedDate);
    const selectedDayBirthdays = getBirthdaysOnMonthDay(
      birthdays,
      parsedFocused.month,
      parsedFocused.day
    );
    const selectedIsChurch = showChurch && isChurchServiceIsoDate(focusedDate);

    return (
      <div
        data-testid="calendar-monthly-view"
        className="mx-auto max-w-[1200px] space-y-4 px-4 pb-12 sm:px-6"
      >
        {/* Month Navigation Header */}
        <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 sm:px-5">
          <div>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="font-serif-display text-2xl font-bold text-[#7a540e] sm:text-3xl dark:text-[#f5dc8e]">
                {focusedMonthMeta.name} {year}
              </h2>
              <span className="font-serif-display text-base italic text-[#8c6416] dark:text-[#d9b24c]">
                · {focusedMonthMeta.theme}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#6d6250] tabular-nums dark:text-[#a69d88]">
              {monthEvents.length}{' '}
              {monthEvents.length === 1 ? 'evento encontrado' : 'eventos encontrados'} neste mês
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onReturnToAnnual && (
              <button
                type="button"
                onClick={onReturnToAnnual}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#d6c39a] bg-[#faf6ee] px-3 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#8a6212] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ver 12 meses</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Mês anterior"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#d6c39a] bg-white text-[#5a5143] transition-colors hover:border-[#8a6212] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onJumpToToday}
              className="inline-flex h-9 items-center rounded-xl border border-[#d6c39a] bg-white px-3 text-xs font-semibold text-[#7a540e] hover:border-[#8a6212] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="Próximo mês"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#d6c39a] bg-white text-[#5a5143] transition-colors hover:border-[#8a6212] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Interactive Month Grid + Day Inspector */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="gp-card overflow-hidden rounded-2xl border lg:col-span-8">
            <div className="grid grid-cols-7 border-b border-[#e5d9bc] bg-[#faf6ee] text-center dark:border-[#261e0c] dark:bg-[#0b0904]">
              {WEEKDAY_SHORT.map((wd) => (
                <div
                  key={wd}
                  className="py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#6d6250] dark:text-[#c8bfa8]"
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="divide-y divide-[#efe6d2] dark:divide-[#1f180a]">
              {weeks.map((week, wIdx) => (
                <div
                  key={wIdx}
                  className="grid grid-cols-7 divide-x divide-[#efe6d2] dark:divide-[#1f180a]"
                >
                  {week.map((cell, dIdx) => {
                    if (!cell.day || !cell.isoDate) {
                      return (
                        <div
                          key={`empty-${wIdx}-${dIdx}`}
                          className="min-h-[82px] bg-[#faf7f2]/50 sm:min-h-[106px] dark:bg-[#050505]"
                        />
                      );
                    }

                    const isSelected = cell.isoDate === focusedDate;
                    const isToday = cell.isoDate === todayIso;
                    const dayBirthdays = getBirthdaysOnMonthDay(
                      birthdays,
                      parsedFocused.month,
                      cell.day
                    );
                    const cellIsChurch = showChurch && cell.isChurchService;

                    return (
                      <div
                        key={cell.isoDate}
                        className={`flex min-h-[82px] flex-col p-1.5 transition-colors sm:min-h-[106px] sm:p-2 ${
                          isSelected
                            ? 'bg-[#fff8e7] ring-1 ring-inset ring-[#d9b24c] dark:bg-[#161106]'
                            : 'bg-white hover:bg-[#faf6ee]/70 dark:bg-black dark:hover:bg-[#0c0a06]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => onChangeFocusedDate(cell.isoDate!)}
                            aria-label={`Selecionar dia ${cell.day} de ${focusedMonthMeta.name}`}
                            className="inline-flex items-center gap-1 text-left focus:outline-none"
                          >
                            {cell.primaryMarker ? (
                              <CategoryDayBadge
                                category={resolveCategoryConfig(cell.primaryMarker, categories)}
                                label={cell.day}
                                size="xs"
                                isToday={isToday}
                              />
                            ) : (
                              <span
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                                  isToday
                                    ? 'bg-[#d9b24c] font-bold text-black'
                                    : isSelected
                                      ? 'text-[#7a540e] dark:text-[#f5dc8e]'
                                      : 'text-[#3c352a] dark:text-[#d4cbb5]'
                                }`}
                              >
                                {cell.day}
                              </span>
                            )}
                          </button>

                          {dayBirthdays.length > 0 && (
                            <span
                              title={`Aniversário: ${dayBirthdays.map((b) => formatBirthdayMemberShort(b)).join(', ')}`}
                              className="inline-flex items-center"
                            >
                              <Cake
                                className="h-3.5 w-3.5"
                                style={{ color: birthdayCategory.color }}
                                aria-hidden="true"
                              />
                            </span>
                          )}
                        </div>

                        {/* Event Chips inside Monthly Cell */}
                        <div className="mt-1 flex flex-1 flex-col gap-1 overflow-hidden">
                          {cell.events.slice(0, 2).map((evt) => {
                            const cat = resolveCategoryConfig(evt.category, categories);
                            return (
                              <button
                                key={evt.id}
                                type="button"
                                onClick={() => onSelectEvent(evt)}
                                style={{
                                  borderColor: hexToRgba(cat.color, 0.5),
                                  backgroundColor: hexToRgba(cat.color, 0.14),
                                }}
                                className="flex w-full items-center gap-1 truncate rounded-md border px-1.5 py-0.5 text-left text-[10px] font-medium text-[#1c1812] transition-opacity hover:opacity-85 dark:text-[#f5efe0]"
                                title={`${evt.label}: ${evt.title}`}
                              >
                                <CategoryIcon
                                  icon={cat.icon}
                                  className="h-2.5 w-2.5 shrink-0"
                                  style={{ color: cat.color }}
                                />
                                <span className="truncate">{evt.label}</span>
                              </button>
                            );
                          })}
                          {cell.events.length > 2 && (
                            <button
                              type="button"
                              onClick={() => onOpenDayView(cell.isoDate!)}
                              className="text-left text-[10px] font-semibold text-[#8a6212] hover:underline dark:text-[#d9b24c]"
                            >
                              +{cell.events.length - 2} mais
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Selected Day Inspector Panel */}
          <aside className="gp-card flex flex-col rounded-2xl border p-4 lg:col-span-4">
            <div className="flex items-start justify-between gap-2 border-b border-[#e5d9bc] pb-3 dark:border-[#261e0c]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a6212] dark:text-[#d9b24c]">
                  {focusedDate === todayIso ? 'Hoje' : 'Dia selecionado'}
                </p>
                <h3 className="font-serif-display mt-0.5 text-xl font-bold text-[#1c1812] dark:text-[#f5dc8e]">
                  {(() => {
                    const txt = formatFullDate(focusedDate);
                    return txt.charAt(0).toUpperCase() + txt.slice(1);
                  })()}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onOpenDayView(focusedDate)}
                className="shrink-0 rounded-lg border border-[#d6c39a] px-2.5 py-1 text-[11px] font-semibold text-[#7a540e] hover:border-[#8a6212] dark:border-[#3a2d10] dark:text-[#f5dc8e]"
              >
                Abrir dia
              </button>
            </div>

            <div className="mt-3 flex-1 space-y-2.5">
              {selectedIsChurch && (
                <div className="flex items-center gap-2.5 rounded-xl border border-[#1e7f46]/35 bg-[#f4f8f5] px-3 py-2.5 dark:bg-[#08120c]">
                  <CategoryDayBadge
                    category={churchCategory}
                    label={pad2(parsedFocused.day)}
                    size="xs"
                  />
                  <div className="min-w-0 text-xs">
                    <p className="font-semibold text-[#156536] dark:text-[#72e0a1]">
                      {churchCategory.name}
                    </p>
                    <p className="text-[11px] text-[#456350] dark:text-[#9ec7ae]">
                      {WEEKDAY_FULL[parsedFocused.dayOfWeek]} · {churchNotice}
                    </p>
                  </div>
                </div>
              )}

              {selectedDayBirthdays.length > 0 && (
                <div className="rounded-xl border border-[#e5d09b] bg-[#fffaf0] px-3 py-2.5 dark:border-[#4a3a14] dark:bg-[#130f05]">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                    <Cake
                      className="h-3.5 w-3.5"
                      style={{ color: birthdayCategory.color }}
                      aria-hidden="true"
                    />
                    <span>Aniversariantes nesta data</span>
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#3c352a] dark:text-[#f5efe0]">
                    {selectedDayBirthdays.map((b) => (
                      <li key={b.id} className="flex items-center justify-between gap-2">
                        <span>{formatBirthdayMemberShort(b)}</span>
                        <span className="text-[10.5px] text-[#6d6250] dark:text-[#a69d88]">
                          {b.kind === 'anniversary' ? 'Casamento' : 'Aniversário'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedDayEvents.length > 0 ? (
                selectedDayEvents.map((evt) => {
                  const cat = resolveCategoryConfig(evt.category, categories);
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => onSelectEvent(evt)}
                      style={{ borderLeftColor: cat.color, borderLeftWidth: '3px' }}
                      className="w-full rounded-xl border border-[#dfd2b5] bg-[#faf6ee] p-3 text-left transition-colors hover:border-[#8a6212] dark:border-[#2e240e] dark:bg-[#0d0d0d] dark:hover:border-[#d9b24c]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <CategoryPill category={cat} compact />
                        {evt.time && (
                          <span className="text-xs font-medium tabular-nums text-[#5a5143] dark:text-[#c8bfa8]">
                            {evt.time}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                        {evt.title}
                      </p>
                      {(evt.host || evt.location) && (
                        <p className="mt-1 text-xs text-[#6d6250] dark:text-[#a69d88]">
                          {[evt.host, evt.location].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </button>
                  );
                })
              ) : (
                !selectedIsChurch &&
                selectedDayBirthdays.length === 0 && (
                  <p className="rounded-xl border border-dashed border-[#dfd2b5] px-3.5 py-6 text-center text-xs text-[#6d6250] dark:border-[#2e240e] dark:text-[#a69d88]">
                    Nenhum evento agendado para este dia.
                  </p>
                )
              )}
            </div>

            {isAdmin && onAddEventOnDate && (
              <button
                type="button"
                onClick={() => onAddEventOnDate(focusedDate)}
                className="mt-4 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black hover:bg-[#f5dc8e]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Agendar evento neste dia</span>
              </button>
            )}
          </aside>
        </div>
      </div>
    );
  }

  /* ──────────────────────────── WEEKLY VIEW ──────────────────────────── */
  if (mode === 'weekly') {
    const weekDates = getWeekDatesForIso(focusedDate);
    const firstLabel = weekDates[0] ? formatShortDate(weekDates[0]) : '';
    const lastLabel = weekDates[6] ? formatShortDate(weekDates[6]) : '';

    return (
      <div
        data-testid="calendar-weekly-view"
        className="mx-auto max-w-[1200px] space-y-4 px-4 pb-12 sm:px-6"
      >
        {/* Week Navigation Header */}
        <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 sm:px-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a6212] dark:text-[#d9b24c]">
              Visualização semanal · {focusedMonthMeta.name} {parsedFocused.year}
            </p>
            <h2 className="font-serif-display mt-0.5 text-2xl font-bold text-[#7a540e] tabular-nums dark:text-[#f5dc8e]">
              {firstLabel} — {lastLabel}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onReturnToAnnual && (
              <button
                type="button"
                onClick={onReturnToAnnual}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#d6c39a] bg-[#faf6ee] px-3 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#8a6212] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ver 12 meses</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => stepWeek(-1)}
              aria-label="Semana anterior"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#d6c39a] bg-white text-[#5a5143] hover:border-[#8a6212] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onJumpToToday}
              className="inline-flex h-9 items-center rounded-xl border border-[#d6c39a] bg-white px-3 text-xs font-semibold text-[#7a540e] hover:border-[#8a6212] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => stepWeek(1)}
              aria-label="Próxima semana"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#d6c39a] bg-white text-[#5a5143] hover:border-[#8a6212] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 7-Day Columns */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {weekDates.map((iso) => {
            const p = parseIsoDate(iso);
            if (!p) return null;
            const isToday = iso === todayIso;
            const dayEvents = getEventsOnIsoDate(visibleEvents, iso);
            const dayBirthdays = getBirthdaysOnMonthDay(birthdays, p.month, p.day);
            const dayIsChurch = showChurch && isChurchServiceIsoDate(iso);
            const primaryMarker = getPrimaryMarker(dayEvents, dayIsChurch, showChurch);

            return (
              <div
                key={iso}
                className={`gp-card flex flex-col rounded-2xl border p-3 ${
                  isToday
                    ? 'border-[#d9b24c] ring-1 ring-[#d9b24c]/60'
                    : 'border-[#dfd2b5] dark:border-[#2e240e]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 border-b border-[#efe6d2] pb-2 dark:border-[#241c0c]">
                  <button
                    type="button"
                    onClick={() => onOpenDayView(iso)}
                    className="text-left focus:outline-none"
                  >
                    <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#6d6250] dark:text-[#a69d88]">
                      {WEEKDAY_SHORT[p.dayOfWeek]}
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1.5">
                      {primaryMarker ? (
                        <CategoryDayBadge
                          category={resolveCategoryConfig(primaryMarker, categories)}
                          label={pad2(p.day)}
                          size="md"
                          isToday={isToday}
                        />
                      ) : (
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold tabular-nums ${
                            isToday
                              ? 'bg-[#d9b24c] text-black'
                              : 'text-[#1c1812] dark:text-[#f5efe0]'
                          }`}
                        >
                          {pad2(p.day)}
                        </span>
                      )}
                      <span className="text-[11px] text-[#6d6250] dark:text-[#a69d88]">
                        /{pad2(p.month)}
                      </span>
                    </span>
                  </button>

                  {isAdmin && onAddEventOnDate && (
                    <button
                      type="button"
                      onClick={() => onAddEventOnDate(iso)}
                      aria-label={`Adicionar evento em ${pad2(p.day)}/${pad2(p.month)}`}
                      title="Adicionar evento neste dia"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#6d6250] hover:border-[#8a6212] hover:text-[#7a540e] dark:border-[#322710] dark:text-[#a69d88] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="mt-2.5 flex flex-1 flex-col gap-2">
                  {dayIsChurch && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-[#1e7f46]/35 bg-[#f4f8f5] px-2 py-1.5 text-[11px] font-medium text-[#156536] dark:bg-[#08120c] dark:text-[#72e0a1]">
                      <CategoryDot category={churchCategory} size="sm" />
                      <span className="truncate">{churchCategory.name}</span>
                    </div>
                  )}

                  {dayBirthdays.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center gap-1.5 rounded-lg border border-[#e5d09b] bg-[#fffaf0] px-2 py-1.5 text-[11px] text-[#7a540e] dark:border-[#4a3a14] dark:bg-[#130f05] dark:text-[#f5dc8e]"
                    >
                      <Cake
                        className="h-3 w-3 shrink-0"
                        style={{ color: birthdayCategory.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{formatBirthdayMemberShort(b)}</span>
                    </div>
                  ))}

                  {dayEvents.map((evt) => {
                    const cat = resolveCategoryConfig(evt.category, categories);
                    return (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={() => onSelectEvent(evt)}
                        style={{
                          borderColor: hexToRgba(cat.color, 0.5),
                          backgroundColor: hexToRgba(cat.color, 0.12),
                        }}
                        className="rounded-xl border p-2 text-left transition-transform hover:scale-[1.01]"
                      >
                        <div className="flex items-center gap-1 text-[10.5px] font-semibold">
                          <CategoryIcon
                            icon={cat.icon}
                            className="h-3 w-3 shrink-0"
                            style={{ color: cat.color }}
                          />
                          <span className="truncate text-[#1c1812] dark:text-[#f5efe0]">
                            {evt.label}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-[#3c352a] dark:text-[#d4cbb5]">
                          {evt.title}
                        </p>
                        {evt.time && (
                          <span className="mt-1 block text-[10px] font-medium tabular-nums text-[#6d6250] dark:text-[#a69d88]">
                            {evt.time}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {!dayIsChurch && dayBirthdays.length === 0 && dayEvents.length === 0 && (
                    <p className="py-4 text-center text-[11px] text-[#8c816f] dark:text-[#6f6758]">
                      Livre
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* ──────────────────────────── DAILY VIEW ──────────────────────────── */
  const dayEvents = getEventsOnIsoDate(visibleEvents, focusedDate);
  const dayBirthdays = getBirthdaysOnMonthDay(
    birthdays,
    parsedFocused.month,
    parsedFocused.day
  );
  const dayIsChurch = showChurch && isChurchServiceIsoDate(focusedDate);
  const isToday = focusedDate === todayIso;

  return (
    <div
      data-testid="calendar-daily-view"
      className="mx-auto max-w-[920px] space-y-4 px-4 pb-12 sm:px-6"
    >
      {/* Day Header */}
      <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a6212] dark:text-[#d9b24c]">
              Agenda do dia
            </span>
            {isToday && (
              <span className="rounded-md bg-[#d9b24c] px-2 py-0.5 text-[10px] font-bold uppercase text-black">
                Hoje
              </span>
            )}
          </div>
          <h2 className="font-serif-display mt-1 text-2xl font-bold text-[#7a540e] sm:text-3xl dark:text-[#f5dc8e]">
            {(() => {
              const txt = formatFullDate(focusedDate);
              return txt.charAt(0).toUpperCase() + txt.slice(1);
            })()}
          </h2>
          <p className="mt-0.5 text-xs text-[#6d6250] dark:text-[#a69d88]">
            Tema de {focusedMonthMeta.name}: <em>{focusedMonthMeta.theme}</em>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onReturnToAnnual && (
            <button
              type="button"
              onClick={onReturnToAnnual}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#d6c39a] bg-[#faf6ee] px-3 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#8a6212] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ver 12 meses</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => stepDay(-1)}
            aria-label="Dia anterior"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#d6c39a] bg-white text-[#5a5143] hover:border-[#8a6212] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onJumpToToday}
            className="inline-flex h-9 items-center rounded-xl border border-[#d6c39a] bg-white px-3 text-xs font-semibold text-[#7a540e] hover:border-[#8a6212] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => stepDay(1)}
            aria-label="Próximo dia"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#d6c39a] bg-white text-[#5a5143] hover:border-[#8a6212] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          {isAdmin && onAddEventOnDate && (
            <button
              type="button"
              onClick={() => onAddEventOnDate(focusedDate)}
              className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#d9b24c] px-3.5 text-xs font-semibold text-black hover:bg-[#f5dc8e]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Adicionar</span>
            </button>
          )}
        </div>
      </div>

      {/* Church Service Banner */}
      {dayIsChurch && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#1e7f46]/40 bg-[#f4f8f5] p-4 dark:bg-[#08120c]">
          <CategoryDayBadge category={churchCategory} label={pad2(parsedFocused.day)} size="md" />
          <div>
            <p className="text-sm font-semibold text-[#156536] dark:text-[#72e0a1]">
              {churchCategory.name}
            </p>
            <p className="text-xs text-[#456350] dark:text-[#a7d4b8]">
              {WEEKDAY_FULL[parsedFocused.dayOfWeek]} · {churchNotice}
            </p>
          </div>
        </div>
      )}

      {/* Member Birthdays on this date */}
      {dayBirthdays.length > 0 && (
        <div className="rounded-2xl border border-[#e5d09b] bg-[#fffaf0] p-4 dark:border-[#4a3a14] dark:bg-[#130f05]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
            <Cake className="h-4 w-4" style={{ color: birthdayCategory.color }} aria-hidden="true" />
            <span>
              Aniversariantes do dia ({dayBirthdays.length})
            </span>
          </div>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {dayBirthdays.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-xl border border-[#eadcc0] bg-white px-3 py-2 text-xs dark:border-[#2e240e] dark:bg-black"
              >
                <span className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                  {formatBirthdayMemberShort(b)}
                </span>
                <span className="text-[#6d6250] dark:text-[#a69d88]">
                  {b.kind === 'anniversary' ? 'Aniv. de casamento' : 'Aniversário'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scheduled Events */}
      <div className="space-y-3">
        {dayEvents.map((evt) => {
          const cat = resolveCategoryConfig(evt.category, categories);
          return (
            <button
              key={evt.id}
              type="button"
              onClick={() => onSelectEvent(evt)}
              style={{ borderLeftColor: cat.color, borderLeftWidth: '4px' }}
              className="gp-card block w-full rounded-2xl border p-4 text-left transition-all hover:border-[#8a6212] sm:p-5 dark:hover:border-[#d9b24c]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CategoryPill category={cat} />
                {evt.time && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-[#5a5143] dark:text-[#c8bfa8]">
                    <Clock className="h-3.5 w-3.5 text-[#8a6212] dark:text-[#d9b24c]" aria-hidden="true" />
                    {evt.time}
                    {evt.endTime ? `–${evt.endTime}` : ''}
                  </span>
                )}
              </div>

              <h3 className="font-serif-display mt-2 text-xl font-bold text-[#1c1812] dark:text-[#f5dc8e]">
                {evt.title}
              </h3>
              {evt.description && (
                <p className="mt-1 text-sm text-[#5a5143] dark:text-[#c8bfa8]">
                  {evt.description}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#6d6250] dark:text-[#a69d88]">
                {evt.host && (
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-[#8a6212] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span>{evt.host}</span>
                  </span>
                )}
                {evt.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#8a6212] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span>{evt.location}</span>
                  </span>
                )}
              </div>
            </button>
          );
        })}

        {dayEvents.length === 0 && !dayIsChurch && dayBirthdays.length === 0 && (
          <div className="gp-card rounded-2xl border p-10 text-center">
            <p className="font-serif-display text-2xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              Nenhum compromisso registrado neste dia
            </p>
            <p className="mt-1.5 text-sm text-[#6d6250] dark:text-[#a69d88]">
              Navegue pelos botões acima para conferir outras datas do calendário.
            </p>
            {isAdmin && onAddEventOnDate && (
              <button
                type="button"
                onClick={() => onAddEventOnDate(focusedDate)}
                className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black hover:bg-[#f5dc8e]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Agendar evento neste dia</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

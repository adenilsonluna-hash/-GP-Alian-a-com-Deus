import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Calendar, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  AppSettings,
  CalendarCategoryConfig,
  CalendarEvent,
  FilterCategory,
  StudyCadence,
} from '../types/calendar';
import {
  getActiveLegendCategories,
  hexToRgba,
  normalizeCalendarCategories,
} from '../utils/calendarCategories';
import { formatShortDate } from '../utils/calendarMath';
import {
  getStudyCadenceShortLabel,
  getWeekdayShortLower,
} from '../utils/studyScheduleMath';
import { CategoryDayBadge, CategoryIcon } from './CategoryIcon';
import { TabDashboardSummary } from './TabDashboardSummary';

interface HeroHeaderProps {
  settings: AppSettings;
  nextEvent: CalendarEvent | null;
  events: CalendarEvent[];
  birthdaysCount?: number;
  activeCategory?: FilterCategory;
  onSelectCategory?: (category: FilterCategory) => void;
  isAdmin?: boolean;
  onChangeStudySchedule?: (cadence: StudyCadence, weekday: number) => void;
  onOpenLegendConfig?: () => void;
  onSelectEvent: (event: CalendarEvent) => void;
}

export function HeroHeader({
  settings,
  nextEvent,
  events,
  birthdaysCount = 0,
  activeCategory = 'all',
  onSelectCategory,
  isAdmin = false,
  onChangeStudySchedule,
  onOpenLegendConfig,
  onSelectEvent,
}: HeroHeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [settings.logoUrl]);

  const studyCadence = settings.studyCadence ?? 'biweekly';
  const studyWeekday = settings.studyWeekday ?? 5;
  const weekdayLabel = getWeekdayShortLower(studyWeekday);

  const allCategories = useMemo(
    () => normalizeCalendarCategories(settings.calendarCategories),
    [settings.calendarCategories]
  );

  const activeLegendCategories = useMemo(
    () => getActiveLegendCategories(allCategories),
    [allCategories]
  );

  const counts = useMemo(() => {
    let study = 0;
    let birthday = 0;
    let custom = 0;
    for (const evt of events) {
      if (evt.category === 'study') study++;
      else if (evt.category === 'birthday') birthday++;
      else if (evt.category === 'fellowship') study++;
      else custom++;
    }
    return {
      total: events.length,
      study,
      birthday,
      custom,
    };
  }, [events]);

  const studyCat = allCategories.find((c) => c.id === 'study');
  const birthdayCat = allCategories.find((c) => c.id === 'birthday');

  const birthdaySubtext =
    counts.birthday === 4
      ? 'Celebração trimestral'
      : counts.birthday === 6
        ? 'A cada 2 meses'
        : counts.birthday >= 12
          ? 'Celebração mensal'
          : counts.birthday > 0
            ? `${counts.birthday} ${counts.birthday === 1 ? 'celebração no ano' : 'celebrações no ano'}`
            : settings.birthdayCadence === 1
              ? 'Celebração mensal'
              : settings.birthdayCadence === 2
                ? 'A cada 2 meses'
                : 'Celebração trimestral';

  const getLegendSubtitle = (cat: CalendarCategoryConfig): string => {
    if (cat.id === 'study') {
      if (cat.subtitle && cat.subtitle !== 'Encontros do grupo') return cat.subtitle;
      return studyCadence === 'weekly'
        ? `Toda ${weekdayLabel}`
        : `${weekdayLabel.charAt(0).toUpperCase() + weekdayLabel.slice(1)} quinzenal`;
    }
    if (cat.id === 'birthday') {
      if (cat.subtitle && cat.subtitle !== 'Celebrações e datas') return cat.subtitle;
      return birthdaySubtext;
    }
    if (cat.id === 'church') {
      return cat.subtitle || 'Quartas e domingos';
    }
    const catCount = events.filter((e) => e.category === cat.id).length;
    if (cat.subtitle) return cat.subtitle;
    return `${catCount} ${catCount === 1 ? 'evento no ano' : 'eventos no ano'}`;
  };

  const getSampleDay = (cat: CalendarCategoryConfig, index: number): string => {
    if (cat.id === 'study') return '15';
    if (cat.id === 'birthday') return '20';
    if (cat.id === 'church') return '07';
    return String(10 + ((index * 3) % 18)).padStart(2, '0');
  };

  const handleToggleLegendCategory = (categoryId: string) => {
    if (!onSelectCategory) return;
    onSelectCategory(activeCategory === categoryId ? 'all' : (categoryId as FilterCategory));
  };

  const legendGridCols =
    activeLegendCategories.length <= 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <section className="hero-glow px-4 pb-4 pt-5 sm:px-6 sm:pt-6">
      <div className="mx-auto max-w-[1200px]">
        {/* Editorial Header: Logo + Title, Description & Dynamic Customizable Legend */}
        <div className="gp-card rounded-2xl border p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <div className="shrink-0">
              {!logoFailed ? (
                <img
                  src={settings.logoUrl || '/logo-gp.jpg'}
                  alt={`Logo ${settings.groupName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="logo-halo h-18 w-18 rounded-full object-cover sm:h-22 sm:w-22"
                />
              ) : (
                <div
                  aria-label={`Logo ${settings.groupName}`}
                  className="logo-halo flex h-18 w-18 flex-col items-center justify-center rounded-full border border-[#d9b24c]/50 bg-black px-2 text-center sm:h-22 sm:w-22"
                >
                  <span className="font-serif-display text-3xl font-bold text-[#f5dc8e]">GP</span>
                  <span className="line-clamp-1 text-[10px] tracking-wider text-[#c8bfa8]">
                    {settings.groupName}
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8a6212] dark:text-[#d9b24c]">
                  {settings.groupName}
                </p>

                {isAdmin && onChangeStudySchedule && (
                  <div
                    role="group"
                    aria-label="Ritmo das reuniões no calendário"
                    data-testid="calendar-study-cadence-toggle"
                    className="no-print inline-flex items-center rounded-lg border border-[#d6c39a] bg-[#faf6ee] p-0.5 text-[11px] dark:border-[#3a2d10] dark:bg-black"
                  >
                    <button
                      type="button"
                      aria-pressed={studyCadence === 'biweekly'}
                      onClick={() => onChangeStudySchedule('biweekly', studyWeekday)}
                      className={`min-h-[28px] whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
                        studyCadence === 'biweekly'
                          ? 'bg-[#d9b24c] font-semibold text-black'
                          : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                      }`}
                    >
                      Quinzenal
                    </button>
                    <button
                      type="button"
                      aria-pressed={studyCadence === 'weekly'}
                      onClick={() => onChangeStudySchedule('weekly', studyWeekday)}
                      className={`min-h-[28px] whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
                        studyCadence === 'weekly'
                          ? 'bg-[#d9b24c] font-semibold text-black'
                          : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                      }`}
                    >
                      Semanal
                    </button>
                  </div>
                )}
              </div>

              <h1 className="font-serif-display mt-1 text-3xl font-semibold leading-[1.06] tracking-[0.015em] text-[#7a540e] sm:text-[2.75rem] dark:text-[#f5dc8e]">
                {settings.calendarTitle}
              </h1>

              <p className="mt-2 max-w-none text-left text-sm leading-relaxed text-[#5a5143] sm:text-[15px] dark:text-[#c8bfa8]">
                {settings.description}
              </p>
            </div>
          </div>

          {/* Modernized Visual & Interactive Customizable Legend */}
          <div className="mt-5 border-t border-[#e5d9bc] pt-4 dark:border-[#261e0c]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a6212] dark:text-[#d9b24c]">
                  Legenda do calendário
                </span>
                {onSelectCategory && (
                  <span className="no-print text-xs text-[#6d6250] dark:text-[#a69d88]">
                    <span className="hidden sm:inline" aria-hidden="true">
                      ·{' '}
                    </span>
                    Clique em uma categoria para filtrar
                  </span>
                )}
                {onSelectCategory && activeCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => onSelectCategory('all')}
                    className="no-print inline-flex items-center gap-1 rounded-md border border-[#d6c39a] bg-[#faf6ee] px-2 py-0.5 text-[11px] font-medium text-[#7a540e] transition-colors hover:border-[#8a6212] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Mostrar todos</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && onOpenLegendConfig && (
                  <button
                    type="button"
                    onClick={onOpenLegendConfig}
                    data-testid="open-legend-config-btn"
                    className="no-print inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-[#d6c39a] bg-[#faf6ee] px-3 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#8a6212] hover:bg-[#f5ecd9] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Personalizar legenda</span>
                  </button>
                )}

                {nextEvent && (
                  <button
                    type="button"
                    onClick={() => onSelectEvent(nextEvent)}
                    className="no-print group inline-flex min-h-[34px] max-w-full shrink-0 items-center gap-2 rounded-lg border border-[#d6c39a] bg-[#faf6ee] px-3 py-1.5 text-left text-xs text-[#7a540e] transition-colors hover:border-[#8a6212] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c] dark:hover:bg-[#0d0d0d]"
                  >
                    <Calendar
                      className="h-3.5 w-3.5 shrink-0 text-[#8a6212] dark:text-[#d9b24c]"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      <span className="text-[#6d6250] dark:text-[#a69d88]">Próximo: </span>
                      <strong className="font-semibold text-[#b45309] tabular-nums dark:text-[#ffc069]">
                        {formatShortDate(nextEvent.date)}
                      </strong>
                      <span aria-hidden="true"> · </span>
                      <span className="text-[#1c1812] dark:text-[#f5efe0]">{nextEvent.title}</span>
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-[#8a6212] transition-transform group-hover:translate-x-0.5 dark:text-[#d9b24c]"
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            </div>

            <div
              role={onSelectCategory ? 'group' : undefined}
              aria-label="Legenda de categorias do calendário"
              data-testid="calendar-legend"
              className={`grid gap-2.5 ${legendGridCols}`}
            >
              {activeLegendCategories.map((cat, idx) => {
                const isSelected = activeCategory === cat.id;
                const isDimmed = activeCategory !== 'all' && !isSelected;
                const sampleDay = getSampleDay(cat, idx);
                const subtitle = getLegendSubtitle(cat);

                const content = (
                  <>
                    <CategoryDayBadge category={cat} label={sampleDay} size="md" />
                    <span className="min-w-0 flex-1 text-left">
                      <span className="flex items-center gap-1.5">
                        <CategoryIcon
                          icon={cat.icon}
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: cat.color }}
                        />
                        <span className="truncate text-[13.5px] font-semibold leading-tight text-[#1c1812] dark:text-[#f5efe0]">
                          {cat.name}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-[#6d6250] dark:text-[#b5ac96]">
                        {subtitle}
                      </span>
                    </span>
                  </>
                );

                if (!onSelectCategory) {
                  return (
                    <div
                      key={cat.id}
                      data-testid={`calendar-legend-${cat.id}`}
                      className="flex items-center gap-3 rounded-xl border border-[#dfd2b5] bg-[#faf6ee] px-3 py-2.5 dark:border-[#2b220f] dark:bg-[#060606]"
                    >
                      {content}
                    </div>
                  );
                }

                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`calendar-legend-${cat.id}`}
                    aria-pressed={isSelected}
                    onClick={() => handleToggleLegendCategory(cat.id)}
                    style={
                      isSelected
                        ? {
                            borderColor: cat.color,
                            backgroundColor: hexToRgba(cat.color, 0.12),
                          }
                        : undefined
                    }
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all ${
                      isSelected
                        ? 'shadow-sm'
                        : isDimmed
                          ? 'border-[#e6dcc6] bg-[#faf6ee]/70 opacity-60 hover:opacity-100 dark:border-[#221b0c] dark:bg-[#040404]'
                          : 'border-[#dfd2b5] bg-[#faf6ee] hover:border-[#b38a35] dark:border-[#2b220f] dark:bg-[#060606] dark:hover:border-[#8f6f22] dark:hover:bg-[#0b0904]'
                    }`}
                  >
                    {content}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Calendar Top Summary Dashboard */}
        <div className="mt-4">
          <TabDashboardSummary
            ariaLabel="Resumo anual do calendário"
            testId="calendar-dashboard-summary"
            items={[
              {
                id: 'cal-total',
                label: 'Encontros no ano',
                value: counts.total,
                subtext: `Programação ${settings.calendarYear ?? 2027}`,
                tone: 'gold',
                testId: 'calendar-metric-total',
              },
              {
                id: 'cal-studies',
                label: studyCat?.name ?? 'Reunião de Casais',
                value: counts.study,
                subtext: getStudyCadenceShortLabel(studyCadence, studyWeekday),
                tone: 'amber',
                testId: 'calendar-metric-studies',
              },
              {
                id: 'cal-birthdays',
                label: birthdayCat?.name ?? 'Aniversariantes',
                value: counts.birthday,
                subtext:
                  birthdaysCount > 0
                    ? `${birthdaysCount} datas cadastradas`
                    : 'Comemorações do grupo',
                tone: 'neutral',
                testId: 'calendar-metric-birthdays',
              },
              {
                id: 'cal-categories',
                label:
                  counts.custom > 0 ? 'Eventos personalizados' : 'Categorias ativas',
                value: counts.custom > 0 ? counts.custom : activeLegendCategories.length,
                subtext:
                  counts.custom > 0
                    ? 'Em categorias personalizadas'
                    : 'Legenda sincronizada',
                tone: 'neutral',
                testId: 'calendar-metric-categories',
              },
            ]}
          />
        </div>
      </div>
    </section>
  );
}

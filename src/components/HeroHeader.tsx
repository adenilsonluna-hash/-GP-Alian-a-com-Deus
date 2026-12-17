import { useEffect, useState } from 'react';
import { ArrowRight, Calendar, RotateCcw } from 'lucide-react';
import { AppSettings, CalendarEvent, FilterCategory, StudyCadence } from '../types/calendar';
import { formatShortDate } from '../utils/calendarMath';
import {
  getStudyCadenceShortLabel,
  getWeekdayShortLower,
} from '../utils/studyScheduleMath';
import { TabDashboardSummary } from './TabDashboardSummary';

interface HeroHeaderProps {
  settings: AppSettings;
  nextEvent: CalendarEvent | null;
  studyCount: number;
  fellowshipCount: number;
  birthdayCount: number;
  activeCategory?: FilterCategory;
  onSelectCategory?: (category: FilterCategory) => void;
  isAdmin?: boolean;
  onChangeStudySchedule?: (cadence: StudyCadence, weekday: number) => void;
  onSelectEvent: (event: CalendarEvent) => void;
}

export function HeroHeader({
  settings,
  nextEvent,
  studyCount,
  fellowshipCount,
  birthdayCount,
  activeCategory = 'all',
  onSelectCategory,
  isAdmin = false,
  onChangeStudySchedule,
  onSelectEvent,
}: HeroHeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [settings.logoUrl]);

  const studyCadence = settings.studyCadence ?? 'biweekly';
  const studyWeekday = settings.studyWeekday ?? 5;
  const weekdayLabel = getWeekdayShortLower(studyWeekday);
  const birthdaySubtext =
    birthdayCount === 4
      ? 'Celebração trimestral'
      : birthdayCount === 6
        ? 'A cada 2 meses'
        : birthdayCount >= 12
          ? 'Celebração mensal'
          : birthdayCount > 0
            ? `${birthdayCount} ${birthdayCount === 1 ? 'festa no ano' : 'festas no ano'}`
            : settings.birthdayCadence === 1
              ? 'Celebração mensal'
              : settings.birthdayCadence === 2
                ? 'A cada 2 meses'
                : 'Celebração trimestral';

  const legendItems: Array<{
    category: Exclude<FilterCategory, 'all'>;
    sampleDay: string;
    badgeClass: string;
    title: string;
    subtitle: string;
  }> = [
    {
      category: 'study',
      sampleDay: '12',
      badgeClass: 'bg-[#ff9a1f] text-black font-bold',
      title: studyCadence === 'weekly' ? 'Estudo semanal' : 'Estudo de casais',
      subtitle:
        studyCadence === 'weekly'
          ? `Toda ${weekdayLabel}`
          : `${weekdayLabel.charAt(0).toUpperCase() + weekdayLabel.slice(1)} quinzenal`,
    },
    {
      category: 'fellowship',
      sampleDay: '16',
      badgeClass: 'border-2 border-[#ff9a1f] bg-black text-[#ffd18a] font-bold',
      title: 'Confraternização',
      subtitle: 'Sábados de comunhão',
    },
    {
      category: 'birthday',
      sampleDay: '20',
      badgeClass: 'bg-white text-black font-bold ring-[2.5px] ring-inset ring-[#ff9a1f]',
      title: 'Aniversariantes',
      subtitle: birthdaySubtext,
    },
    {
      category: 'church',
      sampleDay: '07',
      badgeClass: 'bg-[#1e7f46] text-white font-bold',
      title: 'Culto na igreja',
      subtitle: 'Quartas e domingos',
    },
  ];

  const handleToggleLegendCategory = (category: Exclude<FilterCategory, 'all'>) => {
    if (!onSelectCategory) return;
    onSelectCategory(activeCategory === category ? 'all' : category);
  };

  return (
    <section className="hero-glow px-4 pb-4 pt-5 sm:px-6 sm:pt-6">
      <div className="mx-auto max-w-[1200px]">
        {/* Clean Editorial Header: Logo + Wide Left-Aligned Title, Description & Enhanced Legend */}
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
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#d9b24c]">
                  {settings.groupName}
                </p>

                {isAdmin && onChangeStudySchedule && (
                  <div
                    role="group"
                    aria-label="Ritmo dos estudos no calendário"
                    data-testid="calendar-study-cadence-toggle"
                    className="no-print inline-flex items-center rounded-lg border border-[#3a2d10] bg-black p-0.5 text-[11px]"
                  >
                    <button
                      type="button"
                      aria-pressed={studyCadence === 'biweekly'}
                      onClick={() => onChangeStudySchedule('biweekly', studyWeekday)}
                      className={`min-h-[28px] whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
                        studyCadence === 'biweekly'
                          ? 'bg-[#d9b24c] font-semibold text-black'
                          : 'text-[#c8bfa8] hover:text-[#f5dc8e]'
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
                          : 'text-[#c8bfa8] hover:text-[#f5dc8e]'
                      }`}
                    >
                      Semanal
                    </button>
                  </div>
                )}
              </div>

              <h1 className="font-serif-display mt-1 text-3xl font-semibold leading-[1.06] tracking-[0.015em] text-[#f5dc8e] sm:text-[2.75rem]">
                {settings.calendarTitle}
              </h1>

              <p className="mt-2 max-w-none text-left text-sm leading-relaxed text-[#c8bfa8] sm:text-[15px]">
                {settings.description}
              </p>
            </div>
          </div>

          {/* Upgraded Visual & Interactive Calendar Legend + Next Event Shortcut */}
          <div className="mt-5 border-t border-[#261e0c] pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d9b24c]">
                  Legenda do calendário
                </span>
                {onSelectCategory && (
                  <span className="no-print text-xs text-[#a69d88]">
                    <span className="hidden sm:inline" aria-hidden="true">
                      ·{' '}
                    </span>
                    Clique em uma marcação para filtrar
                  </span>
                )}
                {onSelectCategory && activeCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => onSelectCategory('all')}
                    className="no-print inline-flex items-center gap-1 rounded-md border border-[#4a3a14] bg-black px-2 py-0.5 text-[11px] font-medium text-[#f5dc8e] transition-colors hover:border-[#d9b24c]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Mostrar todos</span>
                  </button>
                )}
              </div>

              {nextEvent && (
                <button
                  type="button"
                  onClick={() => onSelectEvent(nextEvent)}
                  className="no-print group inline-flex min-h-[34px] max-w-full shrink-0 items-center gap-2 rounded-lg border border-[#3a2d10] bg-black px-3 py-1.5 text-left text-xs text-[#f5dc8e] transition-colors hover:border-[#d9b24c] hover:bg-[#0d0d0d] hover:text-white"
                >
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                  <span className="truncate">
                    <span className="text-[#a69d88]">Próximo: </span>
                    <strong className="font-semibold text-[#ffc069] tabular-nums">
                      {formatShortDate(nextEvent.date)}
                    </strong>
                    <span aria-hidden="true"> · </span>
                    <span className="text-[#f5efe0]">{nextEvent.title}</span>
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-[#d9b24c] transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>

            <div
              role={onSelectCategory ? 'group' : undefined}
              aria-label="Legenda de marcações do calendário"
              data-testid="calendar-legend"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
            >
              {legendItems.map((item) => {
                const isSelected = activeCategory === item.category;
                const isDimmed = activeCategory !== 'all' && !isSelected;

                const content = (
                  <>
                    <span
                      aria-hidden="true"
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] leading-none tabular-nums ${item.badgeClass}`}
                    >
                      {item.sampleDay}
                    </span>
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-[13.5px] font-semibold leading-tight text-[#f5efe0]">
                        {item.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-[#b5ac96]">
                        {item.subtitle}
                      </span>
                    </span>
                  </>
                );

                if (!onSelectCategory) {
                  return (
                    <div
                      key={item.category}
                      className="flex items-center gap-3 rounded-xl border border-[#2b220f] bg-[#060606] px-3 py-2.5"
                    >
                      {content}
                    </div>
                  );
                }

                return (
                  <button
                    key={item.category}
                    type="button"
                    data-testid={`calendar-legend-${item.category}`}
                    aria-pressed={isSelected}
                    onClick={() => handleToggleLegendCategory(item.category)}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all ${
                      isSelected
                        ? 'border-[#d9b24c] bg-[#100c04] shadow-[inset_0_1px_0_rgba(245,220,142,0.16)]'
                        : isDimmed
                          ? 'border-[#221b0c] bg-[#040404] opacity-60 hover:border-[#6e561c] hover:opacity-100'
                          : 'border-[#2b220f] bg-[#060606] hover:border-[#8f6f22] hover:bg-[#0b0904]'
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
                value: studyCount + fellowshipCount + birthdayCount,
                subtext: `Programação ${settings.calendarYear ?? 2027}`,
                tone: 'gold',
                testId: 'calendar-metric-total',
              },
              {
                id: 'cal-studies',
                label: 'Estudos de casais',
                value: studyCount,
                subtext: getStudyCadenceShortLabel(studyCadence, studyWeekday),
                tone: 'amber',
                testId: 'calendar-metric-studies',
              },
              {
                id: 'cal-fellowships',
                label: 'Confraternizações',
                value: fellowshipCount + birthdayCount,
                subtext: 'Sábados de comunhão',
                tone: 'emerald',
                testId: 'calendar-metric-fellowships',
              },
              {
                id: 'cal-birthdays',
                label: 'Festas de aniversariantes',
                value: birthdayCount,
                subtext: 'Comemorações do grupo',
                tone: 'neutral',
                testId: 'calendar-metric-birthdays',
              },
            ]}
          />
        </div>
      </div>
    </section>
  );
}

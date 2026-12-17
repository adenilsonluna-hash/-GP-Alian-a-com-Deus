import { useEffect, useState } from 'react';
import { ArrowRight, Calendar } from 'lucide-react';
import { AppSettings, CalendarEvent, StudyCadence } from '../types/calendar';
import { formatShortDate } from '../utils/calendarMath';
import {
  getStudyCadenceShortLabel,
  getStudyLegendLabel,
} from '../utils/studyScheduleMath';
import { TabDashboardSummary } from './TabDashboardSummary';

interface HeroHeaderProps {
  settings: AppSettings;
  nextEvent: CalendarEvent | null;
  studyCount: number;
  fellowshipCount: number;
  birthdayCount: number;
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

  return (
    <section className="hero-glow px-4 pb-4 pt-5 sm:px-6 sm:pt-6">
      <div className="mx-auto max-w-[1200px]">
        {/* Clean Editorial Header: Logo + Wide Left-Aligned Title, Description & Legend */}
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

          {/* Clean Bottom Bar: Legend on left, Next Event shortcut on right */}
          <div className="mt-4 flex flex-col gap-3 border-t border-[#261e0c] pt-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div
              aria-label="Legenda de marcações do calendário"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#e5dcc6]"
            >
              <span className="inline-flex items-center gap-2">
                <i
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#ff9a1f]"
                />
                <span>{getStudyLegendLabel(studyCadence, studyWeekday)}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <i
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border-2 border-[#ff9a1f]"
                />
                <span>Confraternização (sábado)</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <i
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-white shadow-[0_0_0_2px_#ff9a1f]"
                />
                <span>Aniversariantes</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <i
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#1e7f46]"
                />
                <span>Culto (qua e dom)</span>
              </span>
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

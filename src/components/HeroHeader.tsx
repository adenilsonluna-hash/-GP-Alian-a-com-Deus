import { useEffect, useMemo, useState } from 'react';
import { AppSettings } from '../types/calendar';
import {
  getActiveLegendCategories,
  getLegendSampleDay,
  normalizeCalendarCategories,
} from '../utils/calendarCategories';
import { CategoryDayBadge, CategoryIcon } from './CategoryIcon';
import { sanitizeImageSrc } from '../utils/safeUrl';

interface HeroHeaderProps {
  settings: AppSettings;
  activeYear: number;
}

export function HeroHeader({ settings, activeYear }: HeroHeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [settings.logoUrl]);

  const allCategories = useMemo(
    () => normalizeCalendarCategories(settings.calendarCategories),
    [settings.calendarCategories]
  );

  const activeLegendCategories = useMemo(
    () => getActiveLegendCategories(allCategories),
    [allCategories]
  );

  return (
    <section
      aria-label={`Cabeçalho institucional do Calendário ${activeYear}`}
      data-testid="calendar-hero-header"
      className="hero-glow px-3 pb-3 pt-3 sm:px-6 sm:pb-4 sm:pt-7"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="gp-card rounded-2xl border px-4 py-5 text-center sm:px-8 sm:py-7">
          {/* 1. Official Group Logo + 2. Group Identification */}
          <div className="flex flex-col items-center justify-center">
            {!logoFailed ? (
              <div className="inline-flex items-center justify-center rounded-2xl border border-[#d6c39a]/80 bg-[#faf6ee] p-1.5 shadow-xs sm:p-2 dark:border-[#4a3a14]/90 dark:bg-black/90">
                <img
                  src={sanitizeImageSrc(settings.logoUrl, '/logo-gp.jpg')}
                  alt={`Logo oficial ${settings.groupName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-16 w-auto max-w-[180px] rounded-xl object-contain sm:h-24 sm:max-w-[200px]"
                />
              </div>
            ) : (
              <div
                aria-label={`Logo oficial ${settings.groupName}`}
                className="logo-halo flex h-16 w-16 flex-col items-center justify-center rounded-2xl border border-[#d9b24c]/50 bg-black px-2 text-center sm:h-24 sm:w-24"
              >
                <span className="font-serif-display text-2xl font-bold text-[#f5dc8e] sm:text-3xl">GP</span>
              </div>
            )}

            <p
              data-testid="calendar-group-name"
              className="mt-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8a6212] sm:mt-3 sm:text-[13px] sm:tracking-[0.2em] dark:text-[#d9b24c]"
            >
              {settings.groupName}
            </p>
          </div>

          {/* 3. Dynamic Annual Title */}
          <h1
            data-testid="calendar-dynamic-title"
            className="font-serif-display mt-1.5 text-[1.75rem] font-bold uppercase leading-[1.08] tracking-[0.04em] text-[#7a540e] tabular-nums sm:mt-2 sm:text-[2.75rem] dark:text-[#f5dc8e]"
          >
            CALENDÁRIO {activeYear}
          </h1>

          {/* 4. Brief Institutional Description */}
          <p
            data-testid="calendar-institutional-description"
            className="mx-auto mt-2 max-w-2xl text-center text-xs leading-relaxed text-[#5a5143] sm:mt-3 sm:text-[15px] dark:text-[#c8bfa8]"
          >
            {settings.description}
          </p>

          {/* 5. Strictly Explanatory Horizontal Visual Legend (Non-Clickable) */}
          <div className="mt-4 border-t border-[#e5d9bc] pt-3.5 sm:mt-5 sm:pt-4 dark:border-[#261e0c]">
            <div
              role="list"
              aria-label="Legenda do calendário"
              data-testid="calendar-legend"
              className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5"
            >
              {activeLegendCategories.map((cat, idx) => {
                const sampleDay = getLegendSampleDay(cat, idx);
                return (
                  <div
                    key={cat.id}
                    role="listitem"
                    data-testid={`calendar-legend-${cat.id}`}
                    className="inline-flex min-h-[34px] shrink-0 select-none items-center gap-1.5 rounded-xl border border-[#dfd2b5] bg-[#faf6ee] px-2.5 py-1 sm:min-h-[36px] sm:gap-2 sm:px-3 sm:py-1.5 dark:border-[#2b220f] dark:bg-[#060606]"
                  >
                    <CategoryDayBadge category={cat} label={sampleDay} size="sm" />
                    <CategoryIcon
                      icon={cat.icon}
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: cat.color }}
                    />
                    <span className="whitespace-nowrap text-[11px] font-semibold text-[#1c1812] sm:text-[13px] dark:text-[#f5efe0]">
                      {cat.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

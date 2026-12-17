import { ReactNode } from 'react';

export type DashboardMetricTone = 'gold' | 'emerald' | 'amber' | 'neutral';

export interface DashboardMetricItem {
  id: string;
  label: string;
  value: string | number;
  suffix?: string;
  subtext?: string;
  tone?: DashboardMetricTone;
  testId?: string;
}

export interface DashboardProgressSegment {
  value: number;
  colorClass: string;
  label?: string;
}

export interface DashboardProgressConfig {
  label: string;
  valueText: string;
  percent: number;
  total?: number;
  segments?: DashboardProgressSegment[];
}

interface TabDashboardSummaryProps {
  ariaLabel: string;
  testId?: string;
  items: DashboardMetricItem[];
  progress?: DashboardProgressConfig;
  headerLeft?: ReactNode;
  headerRight?: ReactNode;
}

const VALUE_TONE_CLASSES: Record<DashboardMetricTone, string> = {
  gold: 'text-[#8a6012] dark:text-[#f5dc8e]',
  emerald: 'text-[#166534] dark:text-[#72e0a1]',
  amber: 'text-[#b45309] dark:text-[#ffc069]',
  neutral: 'text-[#1c1812] dark:text-[#f5efe0]',
};

export function TabDashboardSummary({
  ariaLabel,
  testId,
  items,
  progress,
  headerLeft,
  headerRight,
}: TabDashboardSummaryProps) {
  const colClass =
    items.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : items.length === 5
        ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
        : 'grid-cols-2 lg:grid-cols-4';

  return (
    <section
      aria-label={ariaLabel}
      data-testid={testId}
      className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white shadow-xs dark:border-[#4a3a14] dark:bg-black dark:shadow-none"
    >
      {(headerLeft || headerRight) && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#ece3d0] bg-[#faf6ee] px-4 py-2.5 sm:px-5 dark:border-[#261e0c] dark:bg-[#050505]">
          <div className="min-w-0 text-xs text-[#5a5143] dark:text-[#c8bfa8]">{headerLeft}</div>
          {headerRight && <div className="flex shrink-0 items-center gap-2">{headerRight}</div>}
        </div>
      )}

      <div className={`grid ${colClass} divide-y divide-[#ece3d0] sm:divide-y-0 lg:divide-x dark:divide-[#261e0c]`}>
        {items.map((item, idx) => {
          const tone = item.tone ?? 'neutral';
          const mobileRightBorder =
            idx % 2 === 0 ? 'max-lg:border-r max-lg:border-[#ece3d0] dark:max-lg:border-[#261e0c]' : '';
          const mobileTopBorder =
            idx >= 2 ? 'max-lg:border-t max-lg:border-[#ece3d0] dark:max-lg:border-[#261e0c]' : '';

          return (
            <div
              key={item.id}
              data-testid={item.testId}
              className={`px-4 py-3.5 sm:px-5 sm:py-4 ${mobileRightBorder} ${mobileTopBorder}`}
            >
              <p className="truncate text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                {item.label}
              </p>
              <p
                className={`font-sans mt-1 text-2xl font-semibold leading-none tracking-tight tabular-nums sm:text-3xl ${VALUE_TONE_CLASSES[tone]}`}
              >
                <span>{item.value}</span>
                {item.suffix && (
                  <span className="ml-1 font-sans text-xs font-normal text-[#6f6452] dark:text-[#a69d88]">
                    {item.suffix}
                  </span>
                )}
              </p>
              {item.subtext && (
                <p className="mt-1.5 truncate text-[11px] text-[#6f6452] tabular-nums dark:text-[#a69d88]">
                  {item.subtext}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {progress && (
        <div className="border-t border-[#ece3d0] bg-[#faf6ee] px-4 py-2.5 sm:px-5 dark:border-[#261e0c] dark:bg-[#050505]">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5a5143] tabular-nums dark:text-[#c8bfa8]">
            <span>{progress.label}</span>
            <span className="font-semibold text-[#8a6012] dark:text-[#f5dc8e]">
              {progress.valueText}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={Math.max(0, Math.min(100, Math.round(progress.percent)))}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={progress.label}
            className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#e9dfc9] dark:bg-[#161616]"
          >
            {progress.segments && progress.segments.length > 0 && (progress.total ?? 0) > 0 ? (
              progress.segments.map((seg, i) => {
                const widthPct = Math.max(
                  0,
                  Math.min(100, (seg.value / Math.max(1, progress.total ?? 1)) * 100)
                );
                if (widthPct <= 0) return null;
                return (
                  <div
                    key={i}
                    className={`h-full transition-all duration-200 ${seg.colorClass}`}
                    style={{ width: `${widthPct}%` }}
                  />
                );
              })
            ) : (
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#b88622] to-[#d9b24c] transition-all duration-200 dark:from-[#d9b24c] dark:to-[#f5dc8e]"
                style={{ width: `${Math.max(0, Math.min(100, progress.percent))}%` }}
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}

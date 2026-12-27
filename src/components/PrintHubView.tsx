import { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  ListChecks,
  Moon,
  Printer,
  Sun,
} from 'lucide-react';
import { MONTHS_2027, WEEKDAY_INITIALS } from '../data/calendar2027';
import { READING_PLAN_INTRO } from '../data/readingPlan365';
import {
  AppSettings,
  BirthdayMember,
  CalendarEvent,
  MonthMeta,
  PeriodSelection,
  PrintDocType,
  ReadingProgressState,
} from '../types/calendar';
import {
  getActiveLegendCategories,
  getLegendSampleDay,
  normalizeCalendarCategories,
  resolveCategoryConfig,
} from '../utils/calendarCategories';
import {
  buildMonthGrid,
  formatMonthsShortTitle,
  formatShortDate,
  getBirthdayMembersForCelebrationMonth,
  getChurchServicesForMonth,
  getCycleMonthsForCelebrationMonth,
  getQuarterForMonth,
  parseIsoDate,
} from '../utils/calendarMath';
import {
  PdfTheme,
  downloadAgendaPdf,
  downloadCalendarPdf,
  downloadReadingPlanPdf,
  getPeriodLabel,
  getReadingDaysForPeriod,
  getReadingPlanPageSlices,
} from '../utils/pdfGenerator';
import {
  formatBirthdayMemberShort,
  formatBirthdayNoteShort,
  formatFirstNamesDisplay,
} from '../utils/nameFormat';
import { applySettingsToMonths, getDateForReadingDay } from '../utils/readingMath';
import { CategoryIcon, getCategoryDayBadgePresentation } from './CategoryIcon';
import { TabDashboardSummary } from './TabDashboardSummary';

interface PrintHubViewProps {
  selectedDoc: PrintDocType;
  onSelectDoc: (doc: PrintDocType) => void;
  settings: AppSettings;
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  readingProgress: ReadingProgressState;
  onExportFullIcs: () => void;
  onPdfDownloaded: (filename: string) => void;
}

const PERIOD_OPTIONS: { value: PeriodSelection; label: string }[] = [
  { value: 'annual', label: 'Anual' },
  { value: 'monthly', label: 'Mensal' },
  { value: 1, label: '1º trim' },
  { value: 2, label: '2º trim' },
  { value: 3, label: '3º trim' },
  { value: 4, label: '4º trim' },
];

interface AgendaPageChunk {
  pageNumber: number;
  months: { monthMeta: MonthMeta; events: CalendarEvent[] }[];
  includeBirthdays: boolean;
}

function buildAgendaPreviewPages(
  scopedMonths: MonthMeta[],
  scopedEvents: CalendarEvent[],
  hasBirthdays: boolean
): AgendaPageChunk[] {
  const nonEmptyMonths = scopedMonths
    .map((m) => ({
      monthMeta: m,
      events: scopedEvents.filter((e) => parseIsoDate(e.date)?.month === m.month),
    }))
    .filter((g) => g.events.length > 0);

  if (nonEmptyMonths.length === 0) {
    return [{ pageNumber: 1, months: [], includeBirthdays: hasBirthdays }];
  }

  const pages: AgendaPageChunk[] = [];
  let currentMonths: { monthMeta: MonthMeta; events: CalendarEvent[] }[] = [];
  let currentLines = 0;
  const maxLinesFirstPage = 16;
  const maxLinesNextPage = 19;

  for (const group of nonEmptyMonths) {
    const cost = 1.6 + group.events.length * 1.3;
    const limit = pages.length === 0 ? maxLinesFirstPage : maxLinesNextPage;
    if (currentMonths.length > 0 && currentLines + cost > limit) {
      pages.push({
        pageNumber: pages.length + 1,
        months: currentMonths,
        includeBirthdays: false,
      });
      currentMonths = [];
      currentLines = 0;
    }
    currentMonths.push(group);
    currentLines += cost;
  }

  if (currentMonths.length > 0) {
    pages.push({
      pageNumber: pages.length + 1,
      months: currentMonths,
      includeBirthdays: hasBirthdays,
    });
  }

  return pages;
}

export function PrintHubView({
  selectedDoc,
  onSelectDoc,
  settings,
  events,
  birthdays,
  readingProgress,
  onExportFullIcs,
  onPdfDownloaded,
}: PrintHubViewProps) {
  const [theme, setTheme] = useState<PdfTheme>('light');
  const [period, setPeriod] = useState<PeriodSelection>('annual');
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [pageFilter, setPageFilter] = useState<'all' | number>('all');
  const [includeProgress, setIncludeProgress] = useState(false);
  const [showReadingDates, setShowReadingDates] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isLight = theme === 'light';
  const periodLabel = getPeriodLabel(period, selectedMonth);
  const allMonths = useMemo(() => applySettingsToMonths(MONTHS_2027, settings), [settings]);

  const scopedMonths = useMemo(
    () =>
      allMonths.filter((m) => {
        if (period === 'annual') return true;
        if (period === 'monthly') return m.month === selectedMonth;
        return m.quarter === period;
      }),
    [allMonths, period, selectedMonth]
  );

  const allowedMonthSet = useMemo(
    () => new Set(scopedMonths.map((m) => m.month)),
    [scopedMonths]
  );

  const scopedEvents = useMemo(
    () =>
      [...events]
        .filter((e) => {
          const p = parseIsoDate(e.date);
          return p ? allowedMonthSet.has(p.month) : false;
        })
        .sort((a, b) => a.date.localeCompare(b.date)),
    [events, allowedMonthSet]
  );

  const scopedBirthdays = useMemo(
    () =>
      birthdays
        .filter((b) => allowedMonthSet.has(b.month))
        .sort((a, b) => (a.month !== b.month ? a.month - b.month : a.day - b.day)),
    [birthdays, allowedMonthSet]
  );

  const completedSet = useMemo(
    () => new Set(readingProgress.completedDays),
    [readingProgress.completedDays]
  );

  const scopedReadingDays = useMemo(
    () => getReadingDaysForPeriod(period, selectedMonth, settings.readingStartDate),
    [period, selectedMonth, settings.readingStartDate]
  );

  const readingPageSlices = useMemo(
    () => getReadingPlanPageSlices(period, scopedReadingDays.length),
    [period, scopedReadingDays.length]
  );

  const calendarPages = useMemo(() => {
    if (period === 'annual') {
      return [
        { pageNumber: 1, label: '1º Semestre (Jan–Jun)', months: scopedMonths.slice(0, 6) },
        { pageNumber: 2, label: '2º Semestre (Jul–Dez)', months: scopedMonths.slice(6, 12) },
      ];
    }
    return [{ pageNumber: 1, label: periodLabel, months: scopedMonths }];
  }, [period, periodLabel, scopedMonths]);

  const agendaPages = useMemo(
    () => buildAgendaPreviewPages(scopedMonths, scopedEvents, scopedBirthdays.length > 0),
    [scopedMonths, scopedEvents, scopedBirthdays.length]
  );

  const totalPages =
    selectedDoc === 'calendar'
      ? calendarPages.length
      : selectedDoc === 'reading'
        ? readingPageSlices.length
        : agendaPages.length;

  const effectivePageFilter: 'all' | number =
    pageFilter === 'all' || (typeof pageFilter === 'number' && pageFilter <= totalPages)
      ? pageFilter
      : 'all';

  const studyCount = scopedEvents.filter((e) => e.category === 'study').length;
  const fellowshipTotal = scopedEvents.filter(
    (e) => e.category === 'fellowship' || e.category === 'birthday'
  ).length;
  const birthdayCount = scopedEvents.filter((e) => e.category === 'birthday').length;

  const docCards: {
    id: PrintDocType;
    title: string;
    subtitle: string;
    pagesLabel: string;
    icon: typeof Calendar;
  }[] = [
    {
      id: 'calendar',
      title: period === 'annual' ? 'Calendário Anual' : `Calendário · ${periodLabel}`,
      subtitle:
        period === 'annual'
          ? '12 meses com reuniões de casais, aniversariantes e cultos na igreja.'
          : period === 'monthly'
            ? `Folha dedicada a ${periodLabel} com programação completa.`
            : `${periodLabel} (3 meses) pronto para impressão em A4.`,
      pagesLabel: `${calendarPages.length} ${calendarPages.length === 1 ? 'folha A4' : 'folhas A4'}`,
      icon: Calendar,
    },
    {
      id: 'reading',
      title:
        period === 'annual'
          ? 'Leitura 365 dias'
          : `Leitura 365 dias · ${periodLabel}`,
      subtitle:
        period === 'annual'
          ? 'Roteiro cronológico completo da Bíblia dividido em 3 folhas A4 equilibradas.'
          : `${scopedReadingDays.length} dias do roteiro cronológico com caixinhas imprimíveis.`,
      pagesLabel: `${readingPageSlices.length} ${readingPageSlices.length === 1 ? 'folha A4' : 'folhas A4'}`,
      icon: BookOpen,
    },
    {
      id: 'agenda',
      title: period === 'annual' ? 'Agenda e Aniversariantes' : `Agenda · ${periodLabel}`,
      subtitle: 'Lista organizada por mês com datas, horários, locais e aniversariantes.',
      pagesLabel: `${agendaPages.length} ${agendaPages.length === 1 ? 'folha A4' : 'folhas A4'}`,
      icon: ListChecks,
    },
  ];

  const handleSelectPeriod = (next: PeriodSelection) => {
    setPeriod(next);
    setPageFilter('all');
    setDownloadedFile(null);
    setErrorMsg(null);
  };

  const handleStepMonth = (delta: -1 | 1) => {
    setSelectedMonth((curr) => {
      const next = curr + delta;
      if (next < 1) return 12;
      if (next > 12) return 1;
      return next;
    });
    setDownloadedFile(null);
  };

  const handleDirectPrint = () => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('print-light', isLight);
    }
    window.print();
  };

  const handleDownloadPdf = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    setDownloadedFile(null);
    try {
      let filename: string;
      if (selectedDoc === 'calendar') {
        filename = await downloadCalendarPdf(
          events,
          birthdays,
          theme,
          settings,
          period,
          selectedMonth
        );
      } else if (selectedDoc === 'reading') {
        filename = await downloadReadingPlanPdf(
          theme,
          readingProgress.completedDays,
          {
            includeProgress,
            showDates: showReadingDates,
            period,
            month: selectedMonth,
          },
          settings
        );
      } else {
        filename = await downloadAgendaPdf(
          events,
          birthdays,
          theme,
          settings,
          period,
          selectedMonth
        );
      }
      setDownloadedFile(filename);
      onPdfDownloaded(filename);
    } catch {
      setErrorMsg('Não foi possível gerar o PDF agora. Tente novamente.');
    } finally {
      setIsGenerating(false);
    }
  };

  const sheetThemeClasses = isLight
    ? 'border-[#d2be96] bg-white text-[#14120e]'
    : 'border-[#3a2d10] bg-black text-[#f5efe0]';

  return (
    <section
      aria-label="Central de Impressão e PDF"
      className="mx-auto max-w-[1200px] space-y-5 px-4 pb-16 pt-2 sm:px-6"
    >
      {/* Top Dashboard Summary */}
      <div className="no-print">
        <TabDashboardSummary
          ariaLabel="Resumo da central de impressão"
          testId="print-dashboard-summary"
          items={[
            {
              id: 'print-doc',
              label: 'Documento ativo',
              value:
                selectedDoc === 'calendar'
                  ? 'Calendário'
                  : selectedDoc === 'reading'
                    ? 'Leitura 365'
                    : 'Agenda',
              subtext:
                selectedDoc === 'reading' ? 'Leitura 365 dias' : `${scopedEvents.length} encontros no período`,
              tone: 'gold',
            },
            {
              id: 'print-period',
              label: 'Período selecionado',
              value: periodLabel,
              subtext: `${scopedMonths.length} ${scopedMonths.length === 1 ? 'mês' : 'meses'}`,
              tone: 'neutral',
            },
            {
              id: 'print-pages',
              label: 'Folhas A4',
              value: totalPages,
              subtext: totalPages === 1 ? 'Página pronta para PDF' : 'Páginas prontas para PDF',
              tone: 'emerald',
            },
            {
              id: 'print-theme',
              label: 'Estilo de impressão',
              value: isLight ? 'Fundo Claro' : 'Fundo Escuro',
              subtext: isLight ? 'Econômico para papel' : 'Edição premium em tela',
              tone: 'amber',
            },
          ]}
        />
      </div>

      {/* 1. Document Selector Cards */}
      <div
        role="radiogroup"
        aria-label="Escolha o documento para gerar PDF"
        className="no-print grid grid-cols-1 gap-3.5 md:grid-cols-3"
      >
        {docCards.map((card) => {
          const Icon = card.icon;
          const active = selectedDoc === card.id;
          return (
            <button
              key={card.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                onSelectDoc(card.id);
                setPageFilter('all');
                setDownloadedFile(null);
                setErrorMsg(null);
              }}
              className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all sm:p-5 ${
                active
                  ? 'gp-card-featured border-[#d9b24c]'
                  : 'gp-card hover:border-[#8f6f22]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                      active
                        ? 'border-[#d9b24c] bg-[#d9b24c] text-black'
                        : 'border-[#3a2d10] bg-black text-[#d9b24c]'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-medium text-[#c8bfa8] tabular-nums">
                    {card.pagesLabel}
                  </span>
                </div>
                <h2 className="font-serif-display mt-3 text-xl font-bold text-[#f5dc8e]">
                  {card.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">{card.subtitle}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* 2. Unified Print & PDF Controls */}
      <div className="no-print gp-card mt-4 rounded-2xl border p-4 sm:p-5">
        {/* Row A: Period Selection */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#261e0c] pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#c8bfa8]">Período:</span>
            <div
              role="group"
              aria-label="Selecionar período da impressão"
              className="flex flex-wrap items-center gap-1 rounded-xl border border-[#2f2510] bg-black p-1"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectPeriod(opt.value)}
                    className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#d9b24c] font-semibold text-black'
                        : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {period === 'monthly' && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#d9b24c]/55 bg-black p-0.5">
                <button
                  type="button"
                  aria-label="Mês anterior"
                  onClick={() => handleStepMonth(-1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#c8bfa8] hover:bg-[#0d0d0d] hover:text-[#f5dc8e]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <label htmlFor="print-month-select" className="sr-only">
                  Escolher mês para impressão
                </label>
                <select
                  id="print-month-select"
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(Number(e.target.value));
                    setDownloadedFile(null);
                  }}
                  className="h-8 bg-black px-2 text-xs font-medium text-[#f5dc8e] focus:outline-none"
                >
                  {MONTHS_2027.map((m) => (
                    <option key={m.month} value={m.month}>
                      {m.name} {settings.calendarYear ?? 2027}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="Próximo mês"
                  onClick={() => handleStepMonth(1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#c8bfa8] hover:bg-[#0d0d0d] hover:text-[#f5dc8e]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <span className="text-xs text-[#a69d88] tabular-nums">
            Formato A4 · <strong className="font-medium text-[#f5dc8e]">{totalPages}</strong>{' '}
            {totalPages === 1 ? 'folha' : 'folhas'}
          </span>
        </div>

        {/* Row B: Theme + Page Filter + Print & PDF Actions */}
        <div className="mt-3.5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Style Toggle */}
            <div
              role="group"
              aria-label="Estilo visual do PDF"
              className="flex w-full items-center gap-1 rounded-xl border border-[#2f2510] bg-black p-1 sm:w-auto"
            >
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => {
                  setTheme('light');
                  setDownloadedFile(null);
                }}
                className={`inline-flex min-h-[34px] flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors sm:flex-none ${
                  theme === 'light'
                    ? 'bg-[#d9b24c] font-semibold text-black'
                    : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                }`}
              >
                <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Econômico (Fundo Branco)</span>
              </button>

              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => {
                  setTheme('dark');
                  setDownloadedFile(null);
                }}
                className={`inline-flex min-h-[34px] flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors sm:flex-none ${
                  theme === 'dark'
                    ? 'bg-[#d9b24c] font-semibold text-black'
                    : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                }`}
              >
                <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Preto e Dourado</span>
              </button>
            </div>

            {/* Page Scope Selector (when document has > 1 page) */}
            {totalPages > 1 && (
              <div
                role="group"
                aria-label="Visualizar folhas A4"
                className="flex flex-wrap items-center gap-1 rounded-xl border border-[#2f2510] bg-black p-1"
              >
                <button
                  type="button"
                  aria-pressed={effectivePageFilter === 'all'}
                  onClick={() => setPageFilter('all')}
                  className={`min-h-[34px] whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    effectivePageFilter === 'all'
                      ? 'bg-[#111111] text-[#f5dc8e]'
                      : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                  }`}
                >
                  Todas ({totalPages})
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    aria-pressed={effectivePageFilter === pg}
                    onClick={() => setPageFilter(pg)}
                    className={`min-h-[34px] whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors tabular-nums ${
                      effectivePageFilter === pg
                        ? 'bg-[#111111] text-[#f5dc8e]'
                        : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                    }`}
                  >
                    Folha {pg}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Primary Actions: Download PDF + Print Now + .ics */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleDownloadPdf}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c] disabled:opacity-60 sm:text-sm"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isGenerating ? 'Gerando PDF...' : 'Baixar PDF (.pdf)'}</span>
            </button>

            <button
              type="button"
              onClick={handleDirectPrint}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#4a3a14] bg-black px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
            >
              <Printer className="h-4 w-4 shrink-0 text-[#d9b24c]" aria-hidden="true" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              onClick={onExportFullIcs}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#2f2510] bg-black px-3 py-2 text-xs font-medium text-[#c8bfa8] transition-colors hover:border-[#8f6f22] hover:text-[#f5dc8e]"
            >
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" aria-hidden="true" />
              <span>.ics</span>
            </button>
          </div>
        </div>

        {/* Reading-specific options */}
        {selectedDoc === 'reading' && (
          <div className="mt-3.5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#261e0c] pt-3 text-xs text-[#f5efe0]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeProgress}
                onChange={(e) => setIncludeProgress(e.target.checked)}
                className="h-4 w-4 rounded accent-[#d9b24c]"
              />
              <span>
                Espelhar meu progresso atual ({readingProgress.completedDays.length}/365 marcados)
              </span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={showReadingDates}
                onChange={(e) => setShowReadingDates(e.target.checked)}
                className="h-4 w-4 rounded accent-[#d9b24c]"
              />
              <span>Exibir datas (DD/MM) ao lado de cada dia</span>
            </label>
          </div>
        )}

        {/* Inline status feedback */}
        {(downloadedFile || errorMsg) && (
          <div className="mt-3 border-t border-[#261e0c] pt-3 text-xs">
            {errorMsg ? (
              <span role="alert" className="text-[#ffc069]">
                {errorMsg}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#72e0a1]">
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>PDF gerado e baixado: {downloadedFile}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. True WYSIWYG Page-by-Page A4 Preview */}
      <div
        data-testid="print-hub-preview"
        data-doc={selectedDoc}
        data-theme={theme}
        data-period={String(period)}
        className="a4-print-container mt-6 rounded-2xl border border-[#261e0c] bg-black p-4 sm:p-6"
      >
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#a69d88]">
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
            <span>
              Visualização fiel em A4 ·{' '}
              <strong className="text-[#f5efe0]">
                {effectivePageFilter === 'all'
                  ? `${totalPages} ${totalPages === 1 ? 'página' : 'páginas'}`
                  : `Página ${effectivePageFilter} de ${totalPages}`}
              </strong>
            </span>
          </span>
          <span>Cada folha abaixo corresponde exatamente a uma página A4 no PDF e na impressão</span>
        </div>

        <div className="space-y-8">
          {/* PREVIEW A: CALENDAR SHEETS */}
          {selectedDoc === 'calendar' &&
            calendarPages
              .filter((p) => effectivePageFilter === 'all' || p.pageNumber === effectivePageFilter)
              .map((page) => {
                const isFirstPage = page.pageNumber === 1;
                const isLastPage = page.pageNumber === calendarPages.length;
                return (
                  <div key={page.pageNumber} className="a4-sheet-wrapper space-y-2">
                    <div className="no-print mx-auto flex max-w-[820px] items-center justify-between text-[11px] text-[#a69d88] tabular-nums">
                      <span>
                        Folha {page.pageNumber} de {calendarPages.length} · {page.label}
                      </span>
                      <span>A4 Retrato (210 × 297 mm)</span>
                    </div>

                    <article
                      data-testid={`a4-sheet-${page.pageNumber}`}
                      className={`a4-sheet mx-auto flex max-w-[820px] flex-col justify-between rounded-xl border p-6 shadow-2xl transition-colors sm:min-h-[1060px] sm:p-8 ${sheetThemeClasses}`}
                    >
                      <div>
                        {/* Header: Editorial Left-Aligned Wide Layout on Page 1 */}
                        {isFirstPage ? (
                          <header className="mb-4">
                            <div className="flex items-center gap-4">
                              <img
                                src={settings.logoUrl || '/logo-gp.jpg'}
                                alt={`Logo ${settings.groupName}`}
                                referrerPolicy="no-referrer"
                                className={`h-16 w-16 shrink-0 rounded-full object-cover ring-1 ${
                                  isLight ? 'ring-[#8c6612]' : 'ring-[#d9b24c]'
                                }`}
                              />
                              <div className="min-w-0 flex-1 text-left">
                                <p
                                  className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
                                    isLight ? 'text-[#7a560b]' : 'text-[#d9b24c]'
                                  }`}
                                >
                                  {settings.groupName}
                                </p>
                                <h3
                                  className={`font-serif-display text-2xl font-bold leading-tight sm:text-3xl ${
                                    isLight ? 'text-[#5c3e05]' : 'text-[#f5dc8e]'
                                  }`}
                                >
                                  {settings.calendarTitle}
                                  {period !== 'annual' ? ` · ${periodLabel}` : ''}
                                </h3>
                                <p
                                  className={`mt-1 text-left text-xs leading-relaxed ${
                                    isLight ? 'text-[#4a4336]' : 'text-[#c8bfa8]'
                                  }`}
                                >
                                  {settings.description}
                                </p>
                              </div>
                            </div>

                            <div
                              data-testid="print-calendar-legend"
                              className={`mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-y py-2.5 text-[11.5px] font-medium ${
                                isLight ? 'border-[#dfd0b0] text-[#1e1a14]' : 'border-[#3a2d10] text-[#f5efe0]'
                              }`}
                            >
                              {getActiveLegendCategories(
                                normalizeCalendarCategories(settings.calendarCategories)
                              ).map((cat, idx) => {
                                const badgePres = getCategoryDayBadgePresentation(cat, {
                                  forceLightSurface: isLight,
                                });
                                return (
                                  <span
                                    key={cat.id}
                                    data-testid={`print-legend-${cat.id}`}
                                    className="inline-flex items-center gap-1.5"
                                  >
                                    <span
                                      aria-hidden="true"
                                      style={badgePres.style}
                                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold leading-none tabular-nums ${badgePres.className}`}
                                    >
                                      {getLegendSampleDay(cat, idx)}
                                    </span>
                                    <CategoryIcon
                                      icon={cat.icon}
                                      className="h-3 w-3 shrink-0"
                                      style={{ color: cat.color }}
                                    />
                                    <span className="leading-tight">{cat.name}</span>
                                  </span>
                                );
                              })}
                            </div>
                          </header>
                        ) : (
                          <header
                            className={`mb-4 flex items-baseline justify-between border-b pb-2.5 ${
                              isLight ? 'border-[#dfd0b0]' : 'border-[#3a2d10]'
                            }`}
                          >
                            <h3
                              className={`font-serif-display text-lg font-bold ${
                                isLight ? 'text-[#5c3e05]' : 'text-[#f5dc8e]'
                              }`}
                            >
                              {settings.groupName} · {settings.calendarTitle}
                            </h3>
                            <span
                              className={`text-xs ${isLight ? 'text-[#4a4336]' : 'text-[#c8bfa8]'}`}
                            >
                              {page.label}
                            </span>
                          </header>
                        )}

                        <div
                          className={
                            page.months.length === 1
                              ? 'mx-auto grid max-w-[440px] grid-cols-1 gap-3.5'
                              : 'grid grid-cols-1 gap-3 sm:grid-cols-3'
                          }
                        >
                          {page.months.map((monthMeta) => {
                            const activeYear = settings.calendarYear ?? 2027;
                            const monthEvents = events
                              .filter((e) => parseIsoDate(e.date)?.month === monthMeta.month)
                              .sort((a, b) => a.date.localeCompare(b.date));
                            const rawWeeks = buildMonthGrid(monthMeta.month, monthEvents, {
                              year: activeYear,
                              showChurchServices: true,
                            });
                            const weeks = [...rawWeeks];
                            while (weeks.length < 6) {
                              weeks.push(
                                Array.from({ length: 7 }, (_, idx) => ({
                                  day: null,
                                  isoDate: null,
                                  dayOfWeek: idx,
                                  events: [],
                                  isChurchService: false,
                                  primaryMarker: null,
                                }))
                              );
                            }
                            const church = getChurchServicesForMonth(monthMeta.month, activeYear);
                            const totalChurch = church.wednesdays.length + church.sundays.length;
                            const hasBirthdayEvent = monthEvents.some(
                              (e) => e.category === 'birthday'
                            );
                            const qMembers = hasBirthdayEvent
                              ? getBirthdayMembersForCelebrationMonth(
                                  birthdays,
                                  monthMeta.month,
                                  settings.birthdayCadence,
                                  settings.birthdaySchedule
                                )
                              : [];

                            return (
                              <div
                                key={monthMeta.month}
                                className={`flex flex-col overflow-hidden rounded-xl border ${
                                  isLight
                                    ? hasBirthdayEvent
                                      ? 'border-[#8a6212] bg-[#fdfbf7]'
                                      : 'border-[#d2be96] bg-[#fdfbf7]'
                                    : hasBirthdayEvent
                                      ? 'border-[#8f6f22] bg-black'
                                      : 'border-[#33270f] bg-black'
                                }`}
                              >
                                <div className="flex flex-1 flex-col p-3">
                                  <div className="text-center">
                                    <div className="flex flex-wrap items-baseline justify-center gap-x-1.5">
                                      <p
                                        className={`font-serif-display text-lg font-bold leading-none ${
                                          isLight ? 'text-[#7a560b]' : 'text-[#d9b24c]'
                                        }`}
                                      >
                                        {monthMeta.name}
                                      </p>
                                      {hasBirthdayEvent && (
                                        <span
                                          className={`text-[9px] font-semibold uppercase tracking-[0.12em] ${
                                            isLight ? 'text-[#7a560b]' : 'text-[#d9b24c]'
                                          }`}
                                        >
                                          ·{' '}
                                          {(() => {
                                            const cycleMonths =
                                              settings.birthdaySchedule &&
                                              settings.birthdaySchedule.length > 0
                                                ? getCycleMonthsForCelebrationMonth(
                                                    monthMeta.month,
                                                    settings.birthdayCadence,
                                                    settings.birthdaySchedule
                                                  )
                                                : [];
                                            if (cycleMonths.length > 1) {
                                              return formatMonthsShortTitle(cycleMonths);
                                            }
                                            if (cycleMonths.length === 1) return 'Aniv.';
                                            if (settings.birthdayCadence === 3) {
                                              return `${getQuarterForMonth(monthMeta.month)}º tri`;
                                            }
                                            if (settings.birthdayCadence === 2) {
                                              return `${Math.ceil(monthMeta.month / 2)}º bim`;
                                            }
                                            return 'Aniv.';
                                          })()}
                                        </span>
                                      )}
                                    </div>
                                    <p
                                      className={`font-serif-display mb-2 mt-0.5 text-xs italic ${
                                        isLight ? 'text-[#5c3e05]' : 'text-[#f5dc8e]'
                                      }`}
                                    >
                                      {monthMeta.theme}
                                    </p>
                                  </div>

                                  <table className="mb-2.5 w-full table-fixed text-center text-[11.5px] tabular-nums">
                                    <thead>
                                      <tr>
                                        {WEEKDAY_INITIALS.map((d, i) => (
                                          <th
                                            key={i}
                                            className={`pb-1 text-[10.5px] font-semibold ${
                                              isLight ? 'text-[#4a4336]' : 'text-[#cfc6b0]'
                                            }`}
                                          >
                                            {d}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {weeks.map((week, wIdx) => (
                                        <tr key={wIdx}>
                                          {week.map((cell, dIdx) => {
                                            if (!cell.day) {
                                              return (
                                                <td key={dIdx} className="py-[1.5px]">
                                                  <span className="inline-flex h-[22px] w-[22px]" aria-hidden="true" />
                                                </td>
                                              );
                                            }
                                            const m = cell.primaryMarker;
                                            const markerPres = m
                                              ? getCategoryDayBadgePresentation(
                                                  resolveCategoryConfig(
                                                    m,
                                                    settings.calendarCategories
                                                  ),
                                                  { forceLightSurface: isLight }
                                                )
                                              : null;
                                            return (
                                              <td key={dIdx} className="py-[1.5px]">
                                                <span
                                                  style={markerPres?.style}
                                                  className={`inline-flex h-[22px] w-[22px] items-center justify-center rounded-full leading-none ${
                                                    markerPres
                                                      ? `font-bold ${markerPres.className}`
                                                      : isLight
                                                        ? 'font-medium text-[#3c352a]'
                                                        : 'font-medium text-[#d4cbb5]'
                                                  }`}
                                                >
                                                  {cell.day}
                                                </span>
                                              </td>
                                            );
                                          })}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>

                                  <div
                                    className={`border-t pt-2 ${
                                      monthEvents.length >= 5
                                        ? 'space-y-1 text-[8.8px] leading-[1.24]'
                                        : 'space-y-1.5 text-[9.5px] leading-[1.32]'
                                    } ${isLight ? 'border-[#dfd0b0]' : 'border-[#2f2510]'}`}
                                  >
                                    {monthEvents.map((evt) => {
                                      const evtCat = resolveCategoryConfig(
                                        evt.category,
                                        settings.calendarCategories
                                      );
                                      const hasCustomLoc =
                                        evt.location &&
                                        evt.location !== 'A definir pelo grupo' &&
                                        !evt.location.endsWith('a combinar');
                                      const extraInfo = [
                                        evt.time && evt.time !== '19:30' ? evt.time : null,
                                        hasCustomLoc ? evt.location : null,
                                        evt.host ? `Resp.: ${evt.host}` : null,
                                      ].filter(Boolean);
                                      return (
                                        <div key={evt.id} className="flex items-start gap-1.5">
                                          <CategoryIcon
                                            icon={evtCat.icon}
                                            className="mt-0.5 h-2.5 w-2.5 shrink-0"
                                            style={{ color: evtCat.color }}
                                          />
                                          <div className="min-w-0 flex-1">
                                            <p
                                              className={`font-semibold leading-tight break-words ${
                                                isLight ? 'text-[#a85204]' : 'text-[#ffc069]'
                                              }`}
                                            >
                                              {formatShortDate(evt.date)} · {evt.label}
                                            </p>
                                            <p
                                              className={`mt-0.5 break-words ${
                                                isLight ? 'text-[#14120e]' : 'text-[#f5efe0]'
                                              }`}
                                            >
                                              {evt.title}
                                            </p>
                                            {extraInfo.length > 0 && (
                                              <p
                                                className={`mt-0.5 text-[8.5px] break-words ${
                                                  isLight ? 'text-[#4a4336]' : 'text-[#c8bfa8]'
                                                }`}
                                              >
                                                {extraInfo.join(' · ')}
                                              </p>
                                            )}
                                            {evt.category === 'birthday' && qMembers.length > 0 && (
                                              <p
                                                className={`mt-0.5 text-[8.5px] font-medium leading-tight break-words ${
                                                  isLight ? 'text-[#7a560b]' : 'text-[#f5dc8e]'
                                                }`}
                                              >
                                                Aniv.:{' '}
                                                {qMembers
                                                  .map((m) => formatBirthdayMemberShort(m))
                                                  .join(', ')}
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Modern Pinned Card Base */}
                                <div
                                  className={`mt-auto border-t px-3 py-2 tabular-nums ${
                                    isLight
                                      ? 'border-[#c4dbcd] bg-[#f5f3ee]'
                                      : 'border-[#1e7f46]/35 bg-[#070707]'
                                  }`}
                                >
                                  <div className="mb-1 flex items-center justify-between gap-1">
                                    <span
                                      className={`inline-flex items-center gap-1.5 text-[8.5px] font-semibold uppercase tracking-[0.12em] ${
                                        isLight ? 'text-[#126334]' : 'text-[#72e0a1]'
                                      }`}
                                    >
                                      <i className="h-1.5 w-1.5 rounded-full bg-[#1e7f46]" />
                                      <span>Cultos na igreja</span>
                                    </span>
                                    <span
                                      className={`text-[8.5px] font-medium ${
                                        isLight ? 'text-[#4a4336]' : 'text-[#a69d88]'
                                      }`}
                                    >
                                      {totalChurch} cultos
                                    </span>
                                  </div>
                                  <div
                                    className={`grid grid-cols-2 divide-x text-[9.5px] leading-tight ${
                                      isLight ? 'divide-[#dfd0b0]' : 'divide-[#1f1f1f]'
                                    }`}
                                  >
                                    <div className="pr-1.5">
                                      <span
                                        className={`block text-[8px] font-semibold uppercase tracking-wider ${
                                          isLight ? 'text-[#4a4336]' : 'text-[#a69d88]'
                                        }`}
                                      >
                                        Quartas
                                      </span>
                                      <span
                                        className={`font-medium ${
                                          isLight ? 'text-[#14120e]' : 'text-[#f5efe0]'
                                        }`}
                                      >
                                        {church.wednesdays.join(', ')}
                                      </span>
                                    </div>
                                    <div className="pl-1.5">
                                      <span
                                        className={`block text-[8px] font-semibold uppercase tracking-wider ${
                                          isLight ? 'text-[#4a4336]' : 'text-[#a69d88]'
                                        }`}
                                      >
                                        Domingos
                                      </span>
                                      <span
                                        className={`font-medium ${
                                          isLight ? 'text-[#14120e]' : 'text-[#f5efe0]'
                                        }`}
                                      >
                                        {church.sundays.join(', ')}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Standardized Footer */}
                      <footer
                        className={`mt-5 border-t pt-3 text-center text-[10px] ${
                          isLight
                            ? 'border-[#dfd0b0] text-[#4a4336]'
                            : 'border-[#2f2510] text-[#c8bfa8]'
                        }`}
                      >
                        {isLastPage && (
                          <>
                            <p
                              className={
                                isLight
                                  ? 'font-semibold text-[#126334]'
                                  : 'font-semibold text-[#72e0a1]'
                              }
                            >
                              Cultos na igreja: {settings.churchNotice}
                            </p>
                            <p className="mt-0.5 tabular-nums">
                              {studyCount + Math.max(0, fellowshipTotal - birthdayCount)} reuniões de casais e encontros ·{' '}
                              {birthdayCount} celebrações de aniversariantes
                            </p>
                            <p className="mt-0.5">{settings.footerNotice}</p>
                          </>
                        )}
                        <p className="mt-1.5 font-medium tabular-nums">
                          {settings.groupName} · {settings.calendarTitle} · Página{' '}
                          {page.pageNumber} de {calendarPages.length}
                        </p>
                      </footer>
                    </article>
                  </div>
                );
              })}

          {/* PREVIEW B: 365-DAY READING PLAN (ALL REAL PAGINATED A4 SHEETS) */}
          {selectedDoc === 'reading' &&
            readingPageSlices
              .filter((s) => effectivePageFilter === 'all' || s.pageNumber === effectivePageFilter)
              .map((slice) => {
                const sliceDays = scopedReadingDays.slice(slice.startIdx, slice.endIdx);
                const col1 = sliceDays.slice(0, slice.rowsPerCol);
                const col2 = sliceDays.slice(slice.rowsPerCol);
                const firstDay = sliceDays[0]?.day ?? 1;
                const lastDay = sliceDays[sliceDays.length - 1]?.day ?? scopedReadingDays.length;
                const doneInScope = scopedReadingDays.filter((d) => completedSet.has(d.day)).length;

                return (
                  <div key={slice.pageNumber} className="a4-sheet-wrapper space-y-2">
                    <div className="no-print mx-auto flex max-w-[820px] items-center justify-between text-[11px] text-[#a69d88] tabular-nums">
                      <span>{slice.label}</span>
                      <span>
                        {sliceDays.length} dias nesta folha · A4 Retrato (210 × 297 mm)
                      </span>
                    </div>

                    <article
                      data-testid={`a4-reading-sheet-${slice.pageNumber}`}
                      className={`a4-sheet mx-auto flex max-w-[820px] flex-col justify-between rounded-xl border p-6 shadow-2xl transition-colors sm:min-h-[1060px] sm:p-7 ${sheetThemeClasses}`}
                    >
                      <div>
                        {/* Page 1 Full Header vs Continuation Header */}
                        {slice.pageNumber === 1 ? (
                          <header className="mb-3">
                            <div className="flex items-center gap-3.5">
                              <img
                                src={settings.logoUrl || '/logo-gp.jpg'}
                                alt={`Logo ${settings.groupName}`}
                                referrerPolicy="no-referrer"
                                className={`h-12 w-12 shrink-0 rounded-full object-cover ring-1 ${
                                  isLight ? 'ring-[#8c6612]' : 'ring-[#d9b24c]'
                                }`}
                              />
                              <div className="min-w-0 flex-1 text-left">
                                <p
                                  className={`text-[9.5px] font-semibold uppercase tracking-[0.16em] ${
                                    isLight ? 'text-[#7a560b]' : 'text-[#d9b24c]'
                                  }`}
                                >
                                  {settings.groupName}
                                </p>
                                <h3
                                  className={`font-serif-display text-2xl font-bold leading-tight ${
                                    isLight ? 'text-[#5c3e05]' : 'text-[#f5dc8e]'
                                  }`}
                                >
                                  Plano de Leitura Cronológica da Bíblia
                                  {period !== 'annual' ? ` · ${periodLabel}` : ''}
                                </h3>
                                <p
                                  className={`text-[11px] ${
                                    isLight ? 'text-[#4a4336]' : 'text-[#c8bfa8]'
                                  }`}
                                >
                                  {includeProgress
                                    ? `${scopedReadingDays.length} dias (${periodLabel}) · Progresso: ${doneInScope}/${scopedReadingDays.length} concluídos`
                                    : `${scopedReadingDays.length} dias (${periodLabel}) · Marque cada caixinha ao concluir a leitura diária`}
                                </p>
                              </div>
                            </div>

                            <div
                              className={`mt-2.5 border-y py-2 text-left text-[10.5px] leading-relaxed ${
                                isLight
                                  ? 'border-[#e0d4ba] text-[#383228]'
                                  : 'border-[#2f2510] text-[#c8bfa8]'
                              }`}
                            >
                              <p>{READING_PLAN_INTRO}</p>
                            </div>
                          </header>
                        ) : (
                          <header
                            className={`mb-3 flex items-baseline justify-between border-b pb-2 ${
                              isLight ? 'border-[#e0d4ba]' : 'border-[#2f2510]'
                            }`}
                          >
                            <h3
                              className={`font-serif-display text-lg font-bold ${
                                isLight ? 'text-[#5c3e05]' : 'text-[#f5dc8e]'
                              }`}
                            >
                              Plano de Leitura Cronológica da Bíblia · 365 Dias
                            </h3>
                            <span
                              className={`text-[11px] tabular-nums ${
                                isLight ? 'text-[#4a4336]' : 'text-[#c8bfa8]'
                              }`}
                            >
                              {settings.groupName} · Dias {firstDay} a {lastDay}
                            </span>
                          </header>
                        )}

                        {/* Exact 2-Column Top-to-Bottom Flow Matching the PDF */}
                        <div className="grid grid-cols-1 gap-x-5 sm:grid-cols-2">
                          {[col1, col2].map((columnItems, colIdx) => (
                            <div
                              key={colIdx}
                              className={
                                colIdx === 1
                                  ? `sm:border-l sm:pl-4 ${
                                      isLight ? 'sm:border-[#e6dcc6]' : 'sm:border-[#241c0b]'
                                    }`
                                  : ''
                              }
                            >
                              {columnItems.map((item, rowIdx) => {
                                const checked = includeProgress && completedSet.has(item.day);
                                const mapped = getDateForReadingDay(
                                  settings.readingStartDate,
                                  item.day
                                );
                                const isSpacious = period === 'monthly';
                                return (
                                  <div
                                    key={item.day}
                                    className={`flex items-center gap-1.5 rounded px-1 ${
                                      isSpacious ? 'py-1.5 text-xs' : 'py-[2px] text-[10px]'
                                    } ${
                                      rowIdx % 2 === 1
                                        ? isLight
                                          ? 'bg-[#f8f4eb]'
                                          : 'bg-black'
                                        : ''
                                    }`}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={`inline-flex shrink-0 items-center justify-center rounded-[2.5px] border text-[8px] font-bold ${
                                        isSpacious ? 'h-3.5 w-3.5' : 'h-3 w-3'
                                      } ${
                                        checked
                                          ? 'border-[#ff9a1f] bg-[#ff9a1f] text-black'
                                          : isLight
                                            ? 'border-[#8c6612]'
                                            : 'border-[#d9b24c]'
                                      }`}
                                    >
                                      {checked ? '✓' : ''}
                                    </span>
                                    <span
                                      className={`w-10 shrink-0 font-semibold tabular-nums ${
                                        isLight ? 'text-[#7a560b]' : 'text-[#d9b24c]'
                                      }`}
                                    >
                                      Dia {item.day}
                                    </span>
                                    {showReadingDates && (
                                      <span
                                        className={`w-9 shrink-0 text-[9.5px] tabular-nums ${
                                          isLight ? 'text-[#4a4336]' : 'text-[#a69d88]'
                                        }`}
                                      >
                                        {mapped.shortLabel}
                                      </span>
                                    )}
                                    <span className="min-w-0 flex-1 truncate">{item.passage}</span>
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>

                      <footer
                        className={`mt-4 border-t pt-2.5 text-center text-[10px] tabular-nums ${
                          isLight
                            ? 'border-[#e0d4ba] text-[#4a4336]'
                            : 'border-[#2f2510] text-[#c8bfa8]'
                        }`}
                      >
                        Plano de Leitura Cronológica · {settings.groupName} · {periodLabel} · Página{' '}
                        {slice.pageNumber} de {slice.totalPages}
                      </footer>
                    </article>
                  </div>
                );
              })}

          {/* PREVIEW C: AGENDA + ANIVERSARIANTES SHEETS */}
          {selectedDoc === 'agenda' &&
            agendaPages
              .filter((p) => effectivePageFilter === 'all' || p.pageNumber === effectivePageFilter)
              .map((page) => (
                <div key={page.pageNumber} className="a4-sheet-wrapper space-y-2">
                  <div className="no-print mx-auto flex max-w-[820px] items-center justify-between text-[11px] text-[#a69d88] tabular-nums">
                    <span>
                      Folha {page.pageNumber} de {agendaPages.length} · Agenda {periodLabel}
                    </span>
                    <span>A4 Retrato (210 × 297 mm)</span>
                  </div>

                  <article
                    data-testid={`a4-agenda-sheet-${page.pageNumber}`}
                    className={`a4-sheet mx-auto flex max-w-[820px] flex-col justify-between rounded-xl border p-6 shadow-2xl transition-colors sm:min-h-[1060px] sm:p-8 ${sheetThemeClasses}`}
                  >
                    <div>
                      {page.pageNumber === 1 ? (
                        <header
                          className={`mb-5 flex items-center gap-3.5 border-b pb-3.5 ${
                            isLight ? 'border-[#e0d4ba]' : 'border-[#2f2510]'
                          }`}
                        >
                          <img
                            src={settings.logoUrl || '/logo-gp.jpg'}
                            alt={`Logo ${settings.groupName}`}
                            referrerPolicy="no-referrer"
                            className={`h-12 w-12 shrink-0 rounded-full object-cover ring-1 ${
                              isLight ? 'ring-[#8c6612]' : 'ring-[#d9b24c]'
                            }`}
                          />
                          <div className="min-w-0 flex-1 text-left">
                            <p
                              className={`text-[9.5px] font-semibold uppercase tracking-[0.16em] ${
                                isLight ? 'text-[#7a560b]' : 'text-[#d9b24c]'
                              }`}
                            >
                              {settings.groupName}
                            </p>
                            <h3
                              className={`font-serif-display text-2xl font-bold leading-tight ${
                                isLight ? 'text-[#5c3e05]' : 'text-[#f5dc8e]'
                              }`}
                            >
                              Agenda
                              {period !== 'annual' ? ` · ${periodLabel}` : ' e Aniversariantes'}
                            </h3>
                            <p className={`text-xs ${isLight ? 'text-[#4a4336]' : 'text-[#c8bfa8]'}`}>
                              {settings.calendarTitle} · {scopedEvents.length} encontros ·{' '}
                              {scopedBirthdays.length} aniversariantes no período
                            </p>
                          </div>
                        </header>
                      ) : (
                        <header
                          className={`mb-4 flex items-baseline justify-between border-b pb-2 ${
                            isLight ? 'border-[#e0d4ba]' : 'border-[#2f2510]'
                          }`}
                        >
                          <h3
                            className={`font-serif-display text-lg font-bold ${
                              isLight ? 'text-[#5c3e05]' : 'text-[#f5dc8e]'
                            }`}
                          >
                            {settings.groupName} · Agenda ({periodLabel})
                          </h3>
                          <span
                            className={`text-[11px] tabular-nums ${
                              isLight ? 'text-[#4a4336]' : 'text-[#c8bfa8]'
                            }`}
                          >
                            Continuação · Página {page.pageNumber} de {agendaPages.length}
                          </span>
                        </header>
                      )}

                      {page.months.length === 0 ? (
                        <p
                          className={`py-8 text-center text-xs ${
                            isLight ? 'text-[#4a4336]' : 'text-[#c8bfa8]'
                          }`}
                        >
                          Nenhum encontro programado neste período.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {page.months.map(({ monthMeta, events: mEvents }) => (
                            <div key={monthMeta.month}>
                              <div
                                className={`flex items-baseline justify-between rounded-lg border px-3 py-1.5 ${
                                  isLight
                                    ? 'border-[#e0d4ba] bg-[#fcfaf5]'
                                    : 'border-[#2f2510] bg-black'
                                }`}
                              >
                                <span
                                  className={`font-serif-display text-base font-bold ${
                                    isLight ? 'text-[#7a560b]' : 'text-[#d9b24c]'
                                  }`}
                                >
                                  {monthMeta.name}
                                </span>
                                <span
                                  className={`font-serif-display text-sm italic ${
                                    isLight ? 'text-[#5c3e05]' : 'text-[#f5dc8e]'
                                  }`}
                                >
                                  {monthMeta.theme}
                                </span>
                              </div>

                              <div className="mt-2 space-y-2 px-1">
                                {mEvents.map((evt) => (
                                  <div
                                    key={evt.id}
                                    className={`flex flex-wrap items-baseline justify-between gap-2 border-b pb-1.5 text-xs ${
                                      isLight ? 'border-[#eee5d2]' : 'border-[#241c0b]'
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <span
                                        className={`font-semibold tabular-nums ${
                                          isLight ? 'text-[#a85204]' : 'text-[#ffc069]'
                                        }`}
                                      >
                                        {formatShortDate(evt.date)} · {evt.label}
                                      </span>
                                      <p className="mt-0.5 font-medium">{evt.title}</p>
                                    </div>
                                    <div
                                      className={`text-[11px] tabular-nums ${
                                        isLight ? 'text-[#4a4336]' : 'text-[#c8bfa8]'
                                      }`}
                                    >
                                      {[evt.time, evt.location].filter(Boolean).join(' · ')}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {page.includeBirthdays && scopedBirthdays.length > 0 && (
                        <div
                          className={`mt-5 border-t pt-4 ${
                            isLight ? 'border-[#e0d4ba]' : 'border-[#2f2510]'
                          }`}
                        >
                          <h4
                            className={`font-serif-display text-lg font-bold ${
                              isLight ? 'text-[#5c3e05]' : 'text-[#f5dc8e]'
                            }`}
                          >
                            Aniversariantes do Período
                          </h4>
                          <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                            {scopedBirthdays.map((m) => {
                              const dd = String(m.day).padStart(2, '0');
                              const mm = String(m.month).padStart(2, '0');
                              const shortNote = formatBirthdayNoteShort(m.note);
                              return (
                                <div key={m.id} className="flex items-baseline gap-2 tabular-nums">
                                  <span
                                    className={`font-semibold ${
                                      isLight ? 'text-[#7a560b]' : 'text-[#d9b24c]'
                                    }`}
                                  >
                                    {dd}/{mm}
                                  </span>
                                  <span className="truncate">
                                    {formatFirstNamesDisplay(m.name)}
                                    {shortNote ? ` — ${shortNote}` : ''}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <footer
                      className={`mt-5 border-t pt-2.5 text-center text-[10px] tabular-nums ${
                        isLight
                          ? 'border-[#e0d4ba] text-[#4a4336]'
                          : 'border-[#2f2510] text-[#c8bfa8]'
                      }`}
                    >
                      {settings.groupName} · Agenda ({periodLabel}) · Página {page.pageNumber} de{' '}
                      {agendaPages.length}
                    </footer>
                  </article>
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}

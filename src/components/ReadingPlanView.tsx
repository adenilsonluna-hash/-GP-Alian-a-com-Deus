import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  PenLine,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { MONTHS_2027 } from '../data/calendar2027';
import {
  BIBLICAL_ERAS,
  READING_PLAN_365,
  READING_PLAN_INTRO,
  getEraById,
} from '../data/readingPlan365';
import { AppSettings, BiblicalEraId, ReadingProgressState } from '../types/calendar';
import {
  buildReadingWhatsAppShare,
  computeReadingStats,
  filterReadingDays,
  getDateForReadingDay,
} from '../utils/readingMath';
import { TabDashboardSummary } from './TabDashboardSummary';

interface ReadingPlanViewProps {
  settings: AppSettings;
  progress: ReadingProgressState;
  onToggleDay: (day: number) => void;
  onBatchSetDays: (days: number[], markCompleted: boolean) => void;
  onSaveDayNote: (day: number, note: string) => void;
  onCopySuccess: (message: string) => void;
}

export function ReadingPlanView({
  settings,
  progress,
  onToggleDay,
  onBatchSetDays,
  onSaveDayNote,
  onCopySuccess,
}: ReadingPlanViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [eraFilter, setEraFilter] = useState<'all' | BiblicalEraId>('all');
  const [monthFilter, setMonthFilter] = useState<'all' | number>('all');
  const [spotlightOffset, setSpotlightOffset] = useState<number | null>(null);
  const [editingNoteDay, setEditingNoteDay] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const completedSet = useMemo(() => new Set(progress.completedDays), [progress.completedDays]);
  const stats = useMemo(
    () => computeReadingStats(progress.completedDays),
    [progress.completedDays]
  );

  const todayReadingDay = useMemo(() => {
    const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(settings.readingStartDate || '');
    const now = new Date();
    const startUtc = startMatch
      ? Date.UTC(Number(startMatch[1]), Number(startMatch[2]) - 1, Number(startMatch[3]))
      : Date.UTC(now.getFullYear(), 0, 1);
    const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.floor((todayUtc - startUtc) / 86_400_000) + 1;
    return Math.max(1, Math.min(365, diffDays));
  }, [settings.readingStartDate]);

  const spotlightDayNumber = spotlightOffset ?? stats.nextUnreadDay ?? 365;
  const spotlightDay =
    READING_PLAN_365[Math.max(0, Math.min(364, spotlightDayNumber - 1))] ?? READING_PLAN_365[0];
  const spotlightEra = getEraById(spotlightDay.eraId);
  const spotlightDate = getDateForReadingDay(settings.readingStartDate, spotlightDay.day);
  const spotlightIsDone = completedSet.has(spotlightDay.day);

  const filteredDays = useMemo(
    () =>
      filterReadingDays(READING_PLAN_365, completedSet, {
        search,
        status: statusFilter,
        eraId: eraFilter,
        month: monthFilter,
        startDateIso: settings.readingStartDate,
      }),
    [completedSet, search, statusFilter, eraFilter, monthFilter, settings.readingStartDate]
  );

  const activeEraMeta = eraFilter !== 'all' ? getEraById(eraFilter) : null;

  const handleShareSpotlight = async () => {
    const msg = buildReadingWhatsAppShare(
      spotlightDay,
      spotlightDate.shortLabel,
      settings.groupName,
      progress.notes[spotlightDay.day]
    );
    try {
      await navigator.clipboard.writeText(msg);
      onCopySuccess(`Leitura do Dia ${spotlightDay.day} copiada para o WhatsApp.`);
    } catch {
      onCopySuccess(`Leitura do Dia ${spotlightDay.day}: ${spotlightDay.passage}`);
    }
  };

  const handleOpenNote = (day: number) => {
    if (editingNoteDay === day) {
      setEditingNoteDay(null);
      return;
    }
    setEditingNoteDay(day);
    setNoteDraft(progress.notes[day] ?? '');
  };

  const handleCommitNote = (day: number) => {
    onSaveDayNote(day, noteDraft.trim());
    setEditingNoteDay(null);
  };

  const allFilteredCompleted =
    filteredDays.length > 0 && filteredDays.every((d) => completedSet.has(d.day));

  const nextUnreadDate = useMemo(
    () =>
      stats.nextUnreadDay
        ? getDateForReadingDay(settings.readingStartDate, stats.nextUnreadDay)
        : null,
    [settings.readingStartDate, stats.nextUnreadDay]
  );

  const notesCount = useMemo(
    () => Object.values(progress.notes).filter((n) => n && n.trim().length > 0).length,
    [progress.notes]
  );

  const testamentBreakdown = useMemo(() => {
    let atTotal = 0;
    let atDone = 0;
    let ntTotal = 0;
    let ntDone = 0;
    for (const d of READING_PLAN_365) {
      if (d.testament === 'AT') {
        atTotal++;
        if (completedSet.has(d.day)) atDone++;
      } else {
        ntTotal++;
        if (completedSet.has(d.day)) ntDone++;
      }
    }
    return {
      atTotal,
      atDone,
      atPct: atTotal > 0 ? Math.round((atDone / atTotal) * 100) : 0,
      ntTotal,
      ntDone,
      ntPct: ntTotal > 0 ? Math.round((ntDone / ntTotal) * 100) : 0,
    };
  }, [completedSet]);

  return (
    <section
      aria-label="Leitura 365 dias — Plano de Leitura Cronológica"
      className="mx-auto max-w-[1200px] space-y-5 px-4 pb-16 pt-2 sm:px-6"
    >
      {/* Top Dashboard Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo da Leitura 365 dias"
        testId="reading-dashboard-summary"
        headerLeft={
          <span className="tabular-nums">
            <strong className="font-semibold text-[#f5dc8e]">Resumo · Leitura 365 dias</strong>
            <span aria-hidden="true"> · </span>
            <span>Ordem cronológica da Bíblia</span>
          </span>
        }
        headerRight={
          <span className="text-xs text-[#c8bfa8] tabular-nums">
            {notesCount === 0
              ? 'Sem anotações ainda'
              : `${notesCount} ${notesCount === 1 ? 'anotação salva' : 'anotações salvas'}`}
          </span>
        }
        items={[
          {
            id: 'reading-completed',
            label: 'Dias concluídos',
            value: stats.completedCount,
            suffix: '/ 365',
            subtext: `${stats.percent}% da jornada completa`,
            tone: 'emerald',
            testId: 'reading-metric-completed',
          },
          {
            id: 'reading-remaining',
            label: 'Dias restantes',
            value: stats.remainingCount,
            subtext: stats.remainingCount === 0 ? 'Plano concluído!' : 'Para fechar os 365 dias',
            tone: 'neutral',
            testId: 'reading-metric-remaining',
          },
          {
            id: 'reading-streak',
            label: 'Sequência atual',
            value: stats.currentStreak,
            suffix: stats.currentStreak === 1 ? 'dia' : 'dias',
            subtext: `Melhor sequência: ${stats.longestStreak} d`,
            tone: 'amber',
            testId: 'reading-metric-streak',
          },
          {
            id: 'reading-next',
            label: 'Próxima leitura',
            value: stats.nextUnreadDay ? `Dia ${stats.nextUnreadDay}` : 'Concluído',
            subtext: nextUnreadDate
              ? `${nextUnreadDate.shortLabel} · ${READING_PLAN_365[Math.max(0, (stats.nextUnreadDay ?? 1) - 1)]?.passage ?? ''}`
              : 'Todos os 365 dias lidos',
            tone: 'gold',
            testId: 'reading-metric-next',
          },
        ]}
        progress={{
          label: 'Progresso anual da Leitura 365 dias',
          valueText: `${stats.completedCount} de 365 dias (${stats.percent}%)`,
          percent: stats.percent,
        }}
      />

      {/* Top Spotlight + Journey Progress */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Daily Spotlight Card */}
        <article className="rounded-[14px] border border-[#8f6f22] bg-black p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#d9b24c]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>
                {spotlightIsDone ? 'Leitura concluída' : 'Próxima leitura da jornada'} ·{' '}
                {spotlightDay.testament === 'AT' ? 'Antigo Testamento' : 'Novo Testamento'}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Dia anterior"
                disabled={spotlightDay.day <= 1}
                onClick={() => setSpotlightOffset(Math.max(1, spotlightDay.day - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#4a3a14] text-[#c8bfa8] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[82px] text-center text-xs text-[#c8bfa8] tabular-nums">
                Dia {spotlightDay.day} / 365
              </span>
              <button
                type="button"
                aria-label="Próximo dia"
                disabled={spotlightDay.day >= 365}
                onClick={() => setSpotlightOffset(Math.min(365, spotlightDay.day + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#4a3a14] text-[#c8bfa8] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e] disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs text-[#c8bfa8] tabular-nums">
              {spotlightDate.shortLabel} · Etapa {spotlightEra.order}: {spotlightEra.name}
            </p>
            <h2 className="font-serif-display mt-1 text-3xl font-bold text-[#f5dc8e] sm:text-4xl">
              {spotlightDay.passage}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#c8bfa8]">{spotlightEra.summary}</p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onToggleDay(spotlightDay.day);
                if (!spotlightIsDone && spotlightDay.day < 365) {
                  setSpotlightOffset(null);
                }
              }}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                spotlightIsDone
                  ? 'border border-[#1e7f46] bg-[#1e7f46]/20 text-[#72e0a1] hover:bg-[#1e7f46]/30'
                  : 'bg-[#d9b24c] text-black hover:bg-[#f2d98c]'
              }`}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>
                {spotlightIsDone
                  ? `Dia ${spotlightDay.day} marcado como lido`
                  : `Marcar Dia ${spotlightDay.day} como lido`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleShareSpotlight}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black/50 px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e] sm:text-sm"
            >
              <Copy className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
              <span>WhatsApp</span>
            </button>

            {spotlightDay.day !== todayReadingDay && (
              <button
                type="button"
                data-testid="reading-jump-today"
                onClick={() => setSpotlightOffset(todayReadingDay)}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black/50 px-3 py-2 text-xs font-medium text-[#cfc6b0] tabular-nums transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                <span>Ir para hoje (Dia {todayReadingDay})</span>
              </button>
            )}

            {spotlightOffset !== null && stats.nextUnreadDay && spotlightDay.day !== stats.nextUnreadDay && (
              <button
                type="button"
                onClick={() => setSpotlightOffset(null)}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black/50 px-3 py-2 text-xs font-medium text-[#cfc6b0] tabular-nums transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                <span>Próxima pendente (Dia {stats.nextUnreadDay})</span>
              </button>
            )}
          </div>
        </article>

        {/* Chronological Context & Testament Breakdown Card */}
        <aside className="flex flex-col justify-between rounded-[14px] border border-[#4a3a14] bg-black p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
                Ordem Cronológica
              </h3>
              <span className="text-xs font-medium text-[#d9b24c] tabular-nums">
                10 etapas bíblicas
              </span>
            </div>

            <div className="mt-4 space-y-3 border-y border-[#4a3a14]/70 py-3.5 tabular-nums">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-[#e5dcc6]">Antigo Testamento</span>
                  <span className="text-[#c8bfa8]">
                    <strong className="font-semibold text-[#f5dc8e]">{testamentBreakdown.atDone}</strong>/{testamentBreakdown.atTotal} ({testamentBreakdown.atPct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#161616]">
                  <div
                    className="h-full rounded-full bg-[#d9b24c] transition-all duration-300"
                    style={{ width: `${testamentBreakdown.atPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-[#e5dcc6]">Novo Testamento</span>
                  <span className="text-[#c8bfa8]">
                    <strong className="font-semibold text-[#72e0a1]">{testamentBreakdown.ntDone}</strong>/{testamentBreakdown.ntTotal} ({testamentBreakdown.ntPct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#161616]">
                  <div
                    className="h-full rounded-full bg-[#1e7f46] transition-all duration-300"
                    style={{ width: `${testamentBreakdown.ntPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[#c8bfa8]">
            <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
            {READING_PLAN_INTRO}
          </p>
        </aside>
      </div>

      {/* 10 Chronological Biblical Eras Strip */}
      <div className="mt-7">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-serif-display text-xl font-bold text-[#f5dc8e]">
            10 Etapas da Linha do Tempo Bíblica
          </h3>
          {eraFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setEraFilter('all')}
              className="text-xs text-[#d9b24c] underline-offset-4 hover:underline"
            >
              Ver todas as etapas
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {BIBLICAL_ERAS.map((era, idx) => {
            const stat = stats.eraProgress[idx];
            const isSelected = eraFilter === era.id;
            const isCompleted = stat.completed === stat.total && stat.total > 0;
            return (
              <button
                key={era.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setEraFilter(isSelected ? 'all' : era.id)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-[#d9b24c] bg-[#111111]'
                    : 'border-[#4a3a14]/80 bg-black hover:border-[#8f6f22]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums">
                  <span className="text-[#c8bfa8]">
                    {era.dayStart}–{era.dayEnd}
                  </span>
                  <span
                    className={
                      isCompleted ? 'font-semibold text-[#72e0a1]' : 'font-medium text-[#d9b24c]'
                    }
                  >
                    {stat.completed}/{stat.total}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-semibold text-[#f5dc8e]">
                  {era.order}. {era.shortName}
                </p>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-black">
                  <div
                    className={`h-full rounded-full ${
                      isCompleted ? 'bg-[#1e7f46]' : 'bg-[#d9b24c]'
                    }`}
                    style={{ width: `${stat.percent}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {activeEraMeta && (
          <div className="mt-3 rounded-lg border border-[#4a3a14]/70 bg-black/90 px-4 py-2.5 text-xs text-[#f5efe0]">
            <strong className="text-[#f5dc8e]">
              Etapa {activeEraMeta.order} · {activeEraMeta.name} (Dias {activeEraMeta.dayStart} a{' '}
              {activeEraMeta.dayEnd}):
            </strong>{' '}
            <span className="text-[#c8bfa8]">{activeEraMeta.summary}</span>
          </div>
        )}
      </div>

      {/* Filters & Batch Controls */}
      <div className="mt-7 flex flex-col gap-3 rounded-[14px] border border-[#d6c39a] bg-white p-4 shadow-xs dark:border-[#4a3a14]/80 dark:bg-black">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <label htmlFor="reading-search" className="sr-only">
              Buscar por livro bíblico, capítulo ou número do dia
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c6416] dark:text-[#e6c25e]"
              aria-hidden="true"
            />
            <input
              id="reading-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar livro, capítulo ou dia (ex: Salmos, Jó, Dia 90)..."
              className="gp-search-input min-h-[40px] w-full rounded-lg border border-[#cbb78c] bg-white py-2 pl-10 pr-9 text-sm font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
            />
            {search && (
              <button
                type="button"
                aria-label="Limpar busca de leitura"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#6e614d] transition-colors hover:bg-[#f2ead9] hover:text-[#14110c] dark:text-[#c8bfa8] dark:hover:bg-[#241c0d] dark:hover:text-[#fffdf7]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Filtrar status da leitura"
              className="flex items-center gap-1 rounded-lg border border-[#d6c39a] bg-[#faf7f0] p-1 dark:border-[#4a3a14] dark:bg-[#0d0b07]"
            >
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'pending', label: 'Pendentes' },
                  { id: 'completed', label: 'Concluídos' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={statusFilter === opt.id}
                  onClick={() => setStatusFilter(opt.id)}
                  className={`min-h-[32px] whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    statusFilter === opt.id
                      ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                      : 'text-[#5a5143] hover:text-[#14110c] dark:text-[#c8bfa8] dark:hover:text-[#fffdf7]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label htmlFor="reading-month-select" className="sr-only">
              Filtrar por mês
            </label>
            <select
              id="reading-month-select"
              value={monthFilter === 'all' ? 'all' : String(monthFilter)}
              onChange={(e) =>
                setMonthFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="min-h-[40px] rounded-lg border border-[#cbb78c] bg-white px-3 py-2 text-xs font-medium text-[#14110c] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
            >
              <option value="all">Todos os 12 meses</option>
              {MONTHS_2027.map((m) => (
                <option key={m.month} value={m.month}>
                  {m.name}
                </option>
              ))}
            </select>

            {filteredDays.length > 0 && filteredDays.length <= 100 && (
              <button
                type="button"
                onClick={() =>
                  onBatchSetDays(
                    filteredDays.map((d) => d.day),
                    !allFilteredCompleted
                  )
                }
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white px-3 py-2 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-[#faf7f0] dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#f5dc8e] dark:hover:border-[#e6c25e]"
              >
                <CheckCheck className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>
                  {allFilteredCompleted ? 'Desmarcar exibidos' : 'Marcar exibidos'}
                </span>
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-[#5a5143] tabular-nums dark:text-[#c8bfa8]">
          Exibindo <strong className="text-[#8a5d0c] dark:text-[#f5dc8e]">{filteredDays.length}</strong> de 365 dias
          do roteiro cronológico. Marque a caixinha à esquerda de cada leitura ao concluir.
        </p>
      </div>

      {/* 365-Day Checklist Grid */}
      {filteredDays.length === 0 ? (
        <div className="mt-8 rounded-[14px] border border-[#4a3a14]/70 bg-black px-6 py-12 text-center">
          <p className="font-serif-display text-2xl text-[#f5dc8e]">
            Nenhuma leitura encontrada para este filtro
          </p>
          <p className="mt-1.5 text-sm text-[#c8bfa8]">
            Limpe a busca ou altere a etapa selecionada para ver os 365 dias do plano.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {filteredDays.map((item) => {
            const isDone = completedSet.has(item.day);
            const mapped = getDateForReadingDay(settings.readingStartDate, item.day);
            const existingNote = progress.notes[item.day] ?? '';
            const isEditingNote = editingNoteDay === item.day;

            return (
              <div
                key={item.day}
                className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
                  isDone
                    ? 'border-[#1e7f46]/60 bg-black'
                    : 'border-[#4a3a14]/70 bg-black hover:border-[#8f6f22]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => onToggleDay(item.day)}
                      aria-label={`Marcar Dia ${item.day} (${item.passage}) como lido`}
                      className="h-5 w-5 shrink-0 cursor-pointer rounded border-[#8f6f22] bg-black accent-[#d9b24c]"
                    />
                    <span className="w-[54px] shrink-0 text-xs font-semibold text-[#d9b24c] tabular-nums">
                      Dia {item.day}
                    </span>
                    <span className="w-[42px] shrink-0 text-[11px] text-[#a69d88] tabular-nums">
                      {mapped.shortLabel}
                    </span>
                    <span
                      className={`min-w-0 flex-1 truncate text-sm ${
                        isDone ? 'text-[#a8c9b4] line-through' : 'font-medium text-[#f5efe0]'
                      }`}
                    >
                      {item.passage}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={() => handleOpenNote(item.day)}
                    aria-label={`Anotação do Dia ${item.day}`}
                    title={existingNote ? 'Editar anotação' : 'Adicionar reflexão'}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      existingNote || isEditingNote
                        ? 'border-[#d9b24c] bg-[#d9b24c]/15 text-[#f5dc8e]'
                        : 'border-transparent text-[#a69d88] hover:border-[#4a3a14] hover:text-[#f5efe0]'
                    }`}
                  >
                    <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {existingNote && !isEditingNote && (
                  <p className="mt-1.5 pl-8 text-xs italic text-[#c8bfa8]">“{existingNote}”</p>
                )}

                {isEditingNote && (
                  <div className="mt-2.5 flex items-center gap-2 pl-8">
                    <input
                      type="text"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitNote(item.day);
                        if (e.key === 'Escape') setEditingNoteDay(null);
                      }}
                      placeholder="Escreva uma breve reflexão ou oração..."
                      className="min-h-[34px] flex-1 rounded-md border border-[#cbb78c] bg-white px-2.5 py-1 text-xs font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
                    />
                    <button
                      type="button"
                      onClick={() => handleCommitNote(item.day)}
                      className="min-h-[34px] shrink-0 rounded-md bg-[#d9b24c] px-3 py-1 text-xs font-semibold text-black hover:bg-[#f2d98c]"
                    >
                      Salvar
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

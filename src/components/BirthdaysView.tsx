import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Cake,
  CalendarDays,
  CalendarSync,
  Check,
  Copy,
  Heart,
  MessageCircle,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { MONTHS_2027 } from '../data/calendar2027';
import {
  BirthdayCadence,
  BirthdayKind,
  BirthdayMember,
  CalendarEvent,
} from '../types/calendar';
import {
  BirthdayCelebrationGroup,
  formatBirthdayGroupWhatsApp,
  formatIndividualBirthdayWhatsApp,
  formatShortDate,
  getCelebrationMonthsForCadence,
  getNextUpcomingBirthdays,
  groupBirthdaysByCadence,
  isCalendarSyncedWithCadence,
  normalizeText,
  pad2,
} from '../utils/calendarMath';
import { formatBirthdayNoteShort, formatFirstNamesDisplay } from '../utils/nameFormat';
import { TabDashboardSummary } from './TabDashboardSummary';

interface BirthdaysViewProps {
  calendarYear: number;
  groupName: string;
  birthdays: BirthdayMember[];
  events: CalendarEvent[];
  cadence: BirthdayCadence;
  onChangeCadence: (cadence: BirthdayCadence) => void;
  onSyncCalendarWithCadence: (cadence: BirthdayCadence) => void;
  onSelectEvent: (event: CalendarEvent) => void;
  onCopySuccess: (message: string) => void;
  isAdmin?: boolean;
  onOpenMembers?: () => void;
}

const CADENCE_OPTIONS: {
  value: BirthdayCadence;
  label: string;
}[] = [
  { value: 1, label: 'A cada mês' },
  { value: 2, label: 'A cada 2 meses' },
  { value: 3, label: 'A cada 3 meses' },
];

type VisibilityFilter = 'all' | 'current' | 'filled' | 'empty';
type KindFilter = 'all' | BirthdayKind;

export function BirthdaysView({
  calendarYear,
  groupName,
  birthdays,
  events,
  cadence,
  onChangeCadence,
  onSyncCalendarWithCadence,
  onSelectEvent,
  onCopySuccess,
  isAdmin = false,
  onOpenMembers,
}: BirthdaysViewProps) {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [visibility, setVisibility] = useState<VisibilityFilter>('all');
  const [copiedGroupId, setCopiedGroupId] = useState<string | null>(null);
  const [copiedMemberId, setCopiedMemberId] = useState<string | null>(null);
  const currentMonthNum = new Date().getMonth() + 1;

  const filteredByKindBirthdays = useMemo(() => {
    if (kindFilter === 'all') return birthdays;
    return birthdays.filter((b) => (b.kind ?? 'birthday') === kindFilter);
  }, [birthdays, kindFilter]);

  const groups = useMemo(
    () => groupBirthdaysByCadence(filteredByKindBirthdays, events, cadence),
    [filteredByKindBirthdays, events, cadence]
  );

  const allGroupsCount = useMemo(
    () => getCelebrationMonthsForCadence(cadence).length,
    [cadence]
  );

  const calendarSynced = useMemo(
    () => isCalendarSyncedWithCadence(events, cadence),
    [events, cadence]
  );

  const celebrationMonthsSummary = useMemo(() => {
    const months = getCelebrationMonthsForCadence(cadence);
    return months
      .map((m) => MONTHS_2027.find((item) => item.month === m)?.shortName ?? String(m))
      .join(' · ');
  }, [cadence]);

  const upcomingBirthdays = useMemo(() => {
    const now = new Date();
    return getNextUpcomingBirthdays(birthdays, now.getMonth() + 1, now.getDate(), 4, calendarYear);
  }, [birthdays, calendarYear]);

  const stats = useMemo(() => {
    const lifeCount = birthdays.filter((b) => (b.kind ?? 'birthday') === 'birthday').length;
    const weddingCount = birthdays.filter((b) => b.kind === 'anniversary').length;
    const activeMonths = new Set(birthdays.map((b) => b.month)).size;
    return {
      total: birthdays.length,
      lifeCount,
      weddingCount,
      activeMonths,
    };
  }, [birthdays]);

  const filteredGroups = useMemo(() => {
    const query = normalizeText(search);
    return groups
      .map((group) => {
        if (!query) return group;
        const headerMatches = normalizeText(`${group.title} ${group.monthsLabel}`).includes(query);
        if (headerMatches) return group;
        const matchedMembers = group.members.filter((m) =>
          normalizeText(
            `${formatFirstNamesDisplay(m.name)} ${m.name} ${m.note ?? ''} ${pad2(m.day)}/${pad2(m.month)}`
          ).includes(query)
        );
        return { ...group, members: matchedMembers };
      })
      .filter((group) => {
        if (query) {
          const headerMatches = normalizeText(`${group.title} ${group.monthsLabel}`).includes(query);
          if (!headerMatches && group.members.length === 0) return false;
        }
        if (visibility === 'current' && !group.months.includes(currentMonthNum)) return false;
        if (visibility === 'filled' && group.members.length === 0) return false;
        if (visibility === 'empty' && group.members.length > 0) return false;
        return true;
      });
  }, [groups, search, visibility, currentMonthNum]);

  const handleCopyGroupWhatsApp = async (group: BirthdayCelebrationGroup) => {
    const text = formatBirthdayGroupWhatsApp(group, groupName, calendarYear);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback
    }
    setCopiedGroupId(group.id);
    onCopySuccess(`Lista de aniversariantes (${group.title}) copiada para WhatsApp.`);
    window.setTimeout(() => {
      setCopiedGroupId((curr) => (curr === group.id ? null : curr));
    }, 2200);
  };

  const handleCopyIndividualWhatsApp = async (member: BirthdayMember) => {
    const text = formatIndividualBirthdayWhatsApp(member, groupName);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback
    }
    setCopiedMemberId(member.id);
    onCopySuccess(
      `Mensagem de parabéns para ${formatFirstNamesDisplay(member.name)} copiada para WhatsApp.`
    );
    window.setTimeout(() => {
      setCopiedMemberId((curr) => (curr === member.id ? null : curr));
    }, 2200);
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 pb-14 pt-2 sm:px-6">
      {/* 1. Unified Top Dashboard Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo dos aniversariantes do grupo"
        testId="birthdays-dashboard-summary"
        headerLeft={
          <span className="tabular-nums">
            <strong className="font-semibold text-[#f5dc8e]">Resumo de Aniversariantes</strong>
            <span aria-hidden="true"> · </span>
            <span>Sincronizado via Membros</span>
          </span>
        }
        headerRight={
          upcomingBirthdays[0] ? (
            <span className="text-xs text-[#c8bfa8] tabular-nums">
              Próximo:{' '}
              <strong className="font-semibold text-[#ffc069]">
                {formatFirstNamesDisplay(upcomingBirthdays[0].name)} ({pad2(upcomingBirthdays[0].day)}/
                {pad2(upcomingBirthdays[0].month)})
              </strong>
            </span>
          ) : undefined
        }
        items={[
          {
            id: 'total-dates',
            label: 'Datas no calendário',
            value: stats.total,
            subtext: 'Sincronizadas via Membros',
            tone: 'gold',
            testId: 'birthdays-metric-total',
          },
          {
            id: 'life-birthdays',
            label: 'Aniversários de vida',
            value: stats.lifeCount,
            subtext: 'Esposos, esposas e familiares',
            tone: 'amber',
            testId: 'birthdays-metric-life',
          },
          {
            id: 'weddings',
            label: 'Casamentos',
            value: stats.weddingCount,
            subtext: 'Datas de aliança marcadas',
            tone: 'neutral',
            testId: 'birthdays-metric-weddings',
          },
          {
            id: 'coverage',
            label: 'Cobertura anual',
            value: `${stats.activeMonths}/12`,
            subtext: `${allGroupsCount} ${allGroupsCount === 1 ? 'festa' : 'festas'} em ${calendarYear}`,
            tone: 'emerald',
            testId: 'birthdays-metric-coverage',
          },
        ]}
        progress={{
          label: 'Meses do ano com aniversariantes cadastrados',
          valueText: `${stats.activeMonths} de 12 meses (${Math.round((stats.activeMonths / 12) * 100)}%)`,
          percent: Math.round((stats.activeMonths / 12) * 100),
        }}
      />

      {/* 2. Upcoming Birthdays Spotlight Cards (with 1-click WhatsApp congrats) */}
      {upcomingBirthdays.length > 0 ? (
        <section
          aria-label="Próximos aniversariantes em destaque"
          data-testid="upcoming-birthdays-spotlight"
          className="rounded-2xl border border-[#8f6f22]/70 bg-black p-5"
        >
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
              <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
                Próximos Aniversariantes
              </h2>
            </div>
            <span className="text-xs text-[#c8bfa8]">
              Copie os parabéns prontos para enviar no WhatsApp
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {upcomingBirthdays.map((item) => {
              const isWedding = item.kind === 'anniversary';
              const shortName = formatFirstNamesDisplay(item.name);
              const shortNote = formatBirthdayNoteShort(item.note);
              const isCopied = copiedMemberId === item.id;
              const countdownText =
                item.daysUntil === 0
                  ? 'Hoje!'
                  : item.daysUntil === 1
                    ? 'Amanhã'
                    : `Em ${item.daysUntil} dias`;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-[#3e3115] bg-black/80 p-3.5 transition-colors hover:border-[#8f6f22]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md border border-[#8f6f22]/60 bg-black px-2 py-0.5 text-xs font-bold text-[#ffc069] tabular-nums">
                        {pad2(item.day)}/{pad2(item.month)}
                      </span>
                      <span
                        className={`text-[11px] font-semibold tabular-nums ${
                          item.daysUntil <= 1 ? 'text-[#72e0a1]' : 'text-[#c8bfa8]'
                        }`}
                      >
                        {countdownText}
                      </span>
                    </div>

                    <p className="mt-2.5 truncate text-sm font-semibold text-[#f5efe0]">
                      {shortName}
                    </p>

                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#c8bfa8]">
                      {isWedding ? (
                        <>
                          <Heart className="h-3 w-3 shrink-0 text-[#f5dc8e]" aria-hidden="true" />
                          <span className="text-[#f5dc8e]">Casamento</span>
                        </>
                      ) : (
                        <>
                          <Cake className="h-3 w-3 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                          <span>Aniversário</span>
                        </>
                      )}
                      {shortNote && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{shortNote}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyIndividualWhatsApp(item)}
                    className="mt-3 inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#3e3115] bg-black px-2.5 py-1 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                        <span className="text-[#72e0a1]">Parabéns copiado</span>
                      </>
                    ) : (
                      <>
                        <MessageCircle className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                        <span>Copiar parabéns</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 3. Celebration Frequency & Centralized Membros Source Bar */}
      <section
        aria-label="Organização das festas de aniversariantes"
        className="rounded-2xl border border-[#4a3a14] bg-black p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className="font-serif-display text-2xl font-bold text-[#f5dc8e]">
              Organização das celebrações
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">
              {upcomingBirthdays.length === 0
                ? 'Nenhuma data marcada ainda. Cadastre nascimentos e casamentos em Membros para preenchimento automático.'
                : 'Datas atualizadas automaticamente a partir do cadastro único de Membros.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isAdmin && onOpenMembers && (
              <button
                type="button"
                onClick={onOpenMembers}
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#d9b24c] px-4 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c]"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gerenciar em Membros</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            <div
              role="group"
              aria-label="Frequência das festas de aniversariantes"
              className="flex shrink-0 flex-wrap items-center gap-1 rounded-lg border border-[#4a3a14] bg-black p-1 sm:flex-nowrap"
            >
              {CADENCE_OPTIONS.map((option) => {
                const active = cadence === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeCadence(option.value)}
                    className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#d9b24c] font-semibold text-black'
                        : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Calendar Sync Strip */}
        <div className="mt-4 flex flex-col gap-3 border-t border-[#4a3a14]/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#c8bfa8]">
            <CalendarDays className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
            <span>
              Meses de festa:{' '}
              <strong className="font-medium text-[#f5dc8e]">{celebrationMonthsSummary}</strong>
            </span>
          </div>

          {calendarSynced ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#72e0a1]">
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Calendário {calendarYear} sincronizado ({allGroupsCount} festas)</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onSyncCalendarWithCadence(cadence)}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#d9b24c] bg-black px-3.5 py-1.5 text-xs font-medium text-[#f5dc8e] transition-colors hover:bg-[#d9b24c] hover:text-black"
            >
              <CalendarSync className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Aplicar {allGroupsCount} festas no Calendário</span>
            </button>
          )}
        </div>
      </section>

      {/* 4. Search, Type Filter & Cycle Filter Strip */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#c8bfa8]"
          />
          <label htmlFor="birthday-search" className="sr-only">
            Buscar aniversariante, data ou mês
          </label>
          <input
            id="birthday-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome, data (DD/MM) ou mês..."
            className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black pl-10 pr-3.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Kind Filter */}
          <div
            role="group"
            aria-label="Filtrar por tipo de comemoração"
            className="flex items-center gap-1 rounded-lg border border-[#4a3a14] bg-black p-1"
          >
            {(
              [
                { value: 'all', label: 'Todos' },
                { value: 'birthday', label: 'Aniversários' },
                { value: 'anniversary', label: 'Casamentos' },
              ] as { value: KindFilter; label: string }[]
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={kindFilter === item.value}
                onClick={() => setKindFilter(item.value)}
                className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  kindFilter === item.value
                    ? 'bg-[#d9b24c] font-semibold text-black'
                    : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Visibility Filter */}
          <div
            role="group"
            aria-label="Filtrar ciclos de aniversariantes"
            className="flex items-center gap-1 rounded-lg border border-[#4a3a14] bg-black p-1"
          >
            {(
              [
                { value: 'all', label: 'Todos os períodos' },
                { value: 'current', label: cadence === 1 ? 'Mês atual' : 'Período atual' },
                { value: 'filled', label: 'Com datas' },
                { value: 'empty', label: 'Sem datas' },
              ] as { value: VisibilityFilter; label: string }[]
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={visibility === item.value}
                onClick={() => setVisibility(item.value)}
                className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  visibility === item.value
                    ? 'bg-[#111111] text-[#f5dc8e]'
                    : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-[#c8bfa8] tabular-nums">
            {filteredGroups.length} de {groups.length}{' '}
            {cadence === 1 ? 'meses' : cadence === 2 ? 'bimestres' : 'trimestres'}
          </span>
        </div>
      </div>

      {/* 5. Dynamic Month-by-Month / Bimonthly / Quarterly Grid */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-[#4a3a14] bg-black px-5 py-12 text-center">
          <p className="font-serif-display text-2xl text-[#f5dc8e]">
            Nenhum aniversariante corresponde ao filtro atual
          </p>
          <p className="mt-1.5 text-sm text-[#c8bfa8]">
            Limpe a busca ou alterne os filtros acima para visualizar todos os períodos do ano.
          </p>
        </div>
      ) : (
        <div
          data-testid="birthdays-cycle-grid"
          data-cadence={cadence}
          className={
            cadence === 3
              ? 'grid grid-cols-1 gap-5 md:grid-cols-2'
              : 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'
          }
        >
          {filteredGroups.map((group) => {
            const isCopied = copiedGroupId === group.id;
            const hasMembers = group.members.length > 0;
            const isSyncedEvent = group.celebrationEvent?.category === 'birthday';
            const isCurrentCycle = group.months.includes(currentMonthNum);

            return (
              <article
                key={group.id}
                className={`flex flex-col rounded-2xl border bg-black p-5 transition-colors ${
                  isCurrentCycle
                    ? 'card-quarterly border-[#d9b24c]'
                    : hasMembers || isSyncedEvent
                      ? 'card-quarterly border-[#8f6f22]'
                      : 'border-[#4a3a14]'
                }`}
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3 border-b border-[#4a3a14] pb-3">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <h3 className="font-serif-display text-2xl font-bold leading-none text-[#d9b24c]">
                        {group.title}
                      </h3>
                      {isCurrentCycle && (
                        <span className="text-[11px] font-semibold text-[#72e0a1]">
                          {cadence === 1 ? 'Mês atual' : 'Período atual'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#c8bfa8]">
                      {group.monthsLabel}
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="tabular-nums">
                        {group.members.length}{' '}
                        {group.members.length === 1 ? 'data' : 'datas'}
                      </span>
                    </p>
                  </div>

                  {group.celebrationEvent && (
                    <button
                      type="button"
                      onClick={() => onSelectEvent(group.celebrationEvent!)}
                      className="shrink-0 whitespace-nowrap text-right text-xs text-[#f5dc8e] underline-offset-4 hover:underline"
                    >
                      {isSyncedEvent ? 'Festa: ' : 'Encontro: '}
                      {formatShortDate(group.celebrationEvent.date)}
                    </button>
                  )}
                </div>

                {/* Members List (Read-only synced from Membros + 1-click WhatsApp congrats) */}
                {group.members.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center py-7 text-center">
                    <Cake className="mb-2 h-4 w-4 text-[#8f6f22]" aria-hidden="true" />
                    <p className="text-xs text-[#c8bfa8]">
                      Nenhuma data marcada para exibir
                      {cadence === 1 ? ' neste mês.' : ' neste ciclo.'}
                    </p>
                  </div>
                ) : (
                  <ul className="mt-2.5 flex-1 divide-y divide-[#4a3a14]/60">
                    {group.members.map((member) => {
                      const shortName = formatFirstNamesDisplay(member.name);
                      const shortNote = formatBirthdayNoteShort(member.note);
                      const isRowCopied = copiedMemberId === member.id;

                      return (
                        <li
                          key={member.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2">
                              <span className="shrink-0 text-xs font-semibold text-[#ffc069] tabular-nums">
                                {pad2(member.day)}/{pad2(member.month)}
                              </span>
                              <span className="truncate text-sm font-medium text-[#f5efe0]">
                                {shortName}
                              </span>
                            </div>
                            {(member.kind === 'anniversary' || shortNote) && (
                              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#c8bfa8]">
                                {member.kind === 'anniversary' && (
                                  <span className="inline-flex items-center gap-1 text-[#f5dc8e]">
                                    <Heart className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span>Casamento</span>
                                  </span>
                                )}
                                {member.kind === 'anniversary' && shortNote && (
                                  <span aria-hidden="true">·</span>
                                )}
                                {shortNote && <span className="truncate">{shortNote}</span>}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopyIndividualWhatsApp(member)}
                            aria-label={`Copiar parabéns de ${shortName} para WhatsApp`}
                            title="Copiar mensagem de parabéns"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#c8bfa8] transition-colors hover:border-[#4a3a14] hover:bg-[#0d0d0d] hover:text-[#f5dc8e]"
                          >
                            {isRowCopied ? (
                              <Check className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                            ) : (
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* Card Footer Actions (shown only when group has members to copy) */}
                {hasMembers && (
                  <div className="mt-3 flex items-center justify-end border-t border-[#4a3a14]/70 pt-3">
                    <button
                      type="button"
                      onClick={() => handleCopyGroupWhatsApp(group)}
                      aria-label={`Copiar lista de ${group.title} para WhatsApp`}
                      className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#4a3a14] px-2.5 py-1 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                          <span className="text-[#72e0a1]">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#c8bfa8]" aria-hidden="true" />
                          <span>Lista WhatsApp</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

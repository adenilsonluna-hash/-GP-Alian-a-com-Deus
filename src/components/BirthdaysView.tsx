import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Cake,
  CalendarSync,
  Check,
  Copy,
  Heart,
  Lock,
  MessageCircle,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { MONTHS_2027 } from '../data/calendar2027';
import {
  BirthdayCelebrationRule,
  BirthdayKind,
  BirthdayMember,
  CalendarEvent,
} from '../types/calendar';
import {
  BirthdayCelebrationGroup,
  formatBirthdayGroupWhatsApp,
  formatIndividualBirthdayWhatsApp,
  formatMonthsListPt,
  formatMonthsShortTitle,
  formatShortDate,
  getBirthdaysForMonths,
  getLockedBirthdayMonthsMap,
  getNextUpcomingBirthdays,
  groupBirthdaysBySchedule,
  isCalendarSyncedWithSchedule,
  normalizeText,
  pad2,
  pickNextCelebrationRule,
} from '../utils/calendarMath';
import {
  areBirthdaySchedulesEqual,
  clearDraftMonthSelection,
  createBirthdayDraftState,
  getDraftOpenMonths,
  getEffectiveDraftCelebrationMonth,
  getValidDraftMonths,
  lockDraftIntoWorkingRules,
  prepareRulesForSave,
  selectAllOpenDraftMonths,
  setCustomDraftCelebrationMonth,
  toggleDraftMonthSelection,
  unlockAllWorkingRules,
  unlockSingleWorkingRule,
} from '../utils/birthdayScheduleDraft';
import { formatBirthdayNoteShort, formatFirstNamesDisplay } from '../utils/nameFormat';
import { TabDashboardSummary } from './TabDashboardSummary';

interface BirthdaysViewProps {
  calendarYear: number;
  groupName: string;
  birthdays: BirthdayMember[];
  events: CalendarEvent[];
  schedule: BirthdayCelebrationRule[];
  onChangeSchedule: (nextSchedule: BirthdayCelebrationRule[]) => void;
  onSyncCalendarWithSchedule: (nextSchedule: BirthdayCelebrationRule[]) => void;
  onSelectEvent: (event: CalendarEvent) => void;
  onCopySuccess: (message: string) => void;
  isAdmin?: boolean;
  onOpenMembers?: () => void;
  embedded?: boolean;
}

type KindFilter = 'all' | BirthdayKind;

export function BirthdaysView({
  calendarYear,
  groupName,
  birthdays,
  events,
  schedule,
  onChangeSchedule,
  onSyncCalendarWithSchedule,
  onSelectEvent,
  onCopySuccess,
  isAdmin = false,
  onOpenMembers,
  embedded = false,
}: BirthdaysViewProps) {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [onlyWithDates, setOnlyWithDates] = useState(false);

  // Explicit working draft state for Travar / Destravar -> Salvar flow
  const [draftState, setDraftState] = useState(() => createBirthdayDraftState(schedule));
  const [selectedPreviewRuleId, setSelectedPreviewRuleId] = useState<string | null>(null);
  const [lastActionHint, setLastActionHint] = useState<
    'locked' | 'unlocked' | 'saved' | null
  >(null);

  const [copiedGroupId, setCopiedGroupId] = useState<string | null>(null);
  const [copiedMemberId, setCopiedMemberId] = useState<string | null>(null);

  const builderRef = useRef<HTMLElement | null>(null);
  const prevSavedScheduleRef = useRef<BirthdayCelebrationRule[]>(schedule);

  useEffect(() => {
    if (!areBirthdaySchedulesEqual(prevSavedScheduleRef.current, schedule)) {
      prevSavedScheduleRef.current = schedule;
      setDraftState(createBirthdayDraftState(schedule));
      setSelectedPreviewRuleId(null);
    }
  }, [schedule]);

  const today = useMemo(() => new Date(), []);
  const currentMonthNum = today.getMonth() + 1;
  const currentDayNum = today.getDate();

  const lockedRules = draftState.workingRules;

  const hasUnsavedChanges = useMemo(
    () => !areBirthdaySchedulesEqual(lockedRules, schedule),
    [lockedRules, schedule]
  );

  const lockedMonthsMap = useMemo(
    () => getLockedBirthdayMonthsMap(lockedRules),
    [lockedRules]
  );

  const openMonths = useMemo(() => getDraftOpenMonths(draftState), [draftState]);

  const validDraftMonths = useMemo(() => getValidDraftMonths(draftState), [draftState]);

  const effectiveDraftCelMonth = useMemo(
    () => getEffectiveDraftCelebrationMonth(draftState),
    [draftState]
  );

  const filteredByKindBirthdays = useMemo(() => {
    if (kindFilter === 'all') return birthdays;
    return birthdays.filter((b) => (b.kind ?? 'birthday') === kindFilter);
  }, [birthdays, kindFilter]);

  const groups = useMemo(
    () => groupBirthdaysBySchedule(filteredByKindBirthdays, events, lockedRules),
    [filteredByKindBirthdays, events, lockedRules]
  );

  const activeCelebrationsCount = lockedRules.length;
  const coveredMonthsCount = 12 - openMonths.length;

  const calendarSynced = useMemo(
    () => !hasUnsavedChanges && isCalendarSyncedWithSchedule(events, schedule),
    [hasUnsavedChanges, events, schedule]
  );

  const scheduleSummaryLabel = useMemo(() => {
    if (activeCelebrationsCount === 0) {
      return 'Todos os 12 meses destravados e abertos';
    }
    return `${activeCelebrationsCount} ${
      activeCelebrationsCount === 1 ? 'comemoração' : 'comemorações'
    } · ${coveredMonthsCount}/12 meses travados`;
  }, [activeCelebrationsCount, coveredMonthsCount]);

  // Next overall birthday for the compact top summary bar
  const nextOverallBirthday = useMemo(
    () => getNextUpcomingBirthdays(birthdays, currentMonthNum, currentDayNum, 1, calendarYear)[0] ?? null,
    [birthdays, currentMonthNum, currentDayNum, calendarYear]
  );

  // Active locked celebration used when no draft months are currently checked
  const activeLockedRule = useMemo(() => {
    if (lockedRules.length === 0) return null;
    if (selectedPreviewRuleId) {
      const explicit = lockedRules.find((r) => r.id === selectedPreviewRuleId);
      if (explicit) return explicit;
    }
    return pickNextCelebrationRule(lockedRules, currentMonthNum);
  }, [lockedRules, selectedPreviewRuleId, currentMonthNum]);

  // "Próximos Aniversariantes" dynamically driven by the months marked/locked above
  const spotlightInfo = useMemo(() => {
    if (validDraftMonths.length > 0) {
      const members = getBirthdaysForMonths(
        birthdays,
        validDraftMonths,
        currentMonthNum,
        currentDayNum,
        calendarYear
      );
      return {
        mode: 'draft' as const,
        months: validDraftMonths,
        title: formatMonthsShortTitle(validDraftMonths),
        subtitle: `Meses marcados: ${formatMonthsShortTitle(validDraftMonths)}`,
        members,
      };
    }

    if (activeLockedRule) {
      const order = lockedRules.findIndex((r) => r.id === activeLockedRule.id) + 1;
      const title = formatMonthsShortTitle(activeLockedRule.months);
      const celShort =
        MONTHS_2027.find((m) => m.month === activeLockedRule.celebrationMonth)?.shortName ??
        String(activeLockedRule.celebrationMonth);
      const members = getBirthdaysForMonths(
        birthdays,
        activeLockedRule.months,
        currentMonthNum,
        currentDayNum,
        calendarYear
      );
      return {
        mode: 'locked' as const,
        months: activeLockedRule.months,
        title,
        subtitle: `${order}ª comemoração · ${title} (Festa em ${celShort})`,
        members,
      };
    }

    return {
      mode: 'empty' as const,
      months: [] as number[],
      title: '',
      subtitle: 'Marque os meses acima para filtrar',
      members: [] as (BirthdayMember & { daysUntil: number })[],
    };
  }, [
    validDraftMonths,
    activeLockedRule,
    lockedRules,
    birthdays,
    currentMonthNum,
    currentDayNum,
    calendarYear,
  ]);

  const stats = useMemo(() => {
    const lifeCount = birthdays.filter((b) => (b.kind ?? 'birthday') === 'birthday').length;
    const weddingCount = birthdays.filter((b) => b.kind === 'anniversary').length;
    return {
      total: birthdays.length,
      lifeCount,
      weddingCount,
    };
  }, [birthdays]);

  const memberCountByMonth = useMemo(() => {
    const counts = new Map<number, number>();
    for (const m of filteredByKindBirthdays) {
      counts.set(m.month, (counts.get(m.month) ?? 0) + 1);
    }
    return counts;
  }, [filteredByKindBirthdays]);

  const filteredGroups = useMemo(() => {
    const query = normalizeText(search);
    return groups
      .map((group) => {
        if (!query) return group;
        const headerMatches = normalizeText(
          `${group.title} ${group.monthsLabel} ${group.subtitle ?? ''}`
        ).includes(query);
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
          const headerMatches = normalizeText(
            `${group.title} ${group.monthsLabel} ${group.subtitle ?? ''}`
          ).includes(query);
          if (!headerMatches && group.members.length === 0) return false;
        }
        if (onlyWithDates && group.members.length === 0) return false;
        return true;
      });
  }, [groups, search, onlyWithDates]);

  const handleUnlockAll = () => {
    setDraftState(unlockAllWorkingRules());
    setSelectedPreviewRuleId(null);
    setLastActionHint('unlocked');
  };

  const handleDiscardChanges = () => {
    setDraftState(createBirthdayDraftState(schedule));
    setSelectedPreviewRuleId(null);
    setLastActionHint(null);
  };

  const handleToggleDraftMonth = (month: number) => {
    setDraftState((prev) => toggleDraftMonthSelection(prev, month));
    if (lastActionHint === 'saved') setLastActionHint(null);
  };

  const handleSelectAllOpenMonths = () => {
    setDraftState((prev) => selectAllOpenDraftMonths(prev));
    if (lastActionHint === 'saved') setLastActionHint(null);
  };

  const handleClearDraft = () => {
    setDraftState((prev) => clearDraftMonthSelection(prev));
  };

  const handleLockCelebration = () => {
    if (validDraftMonths.length === 0) return;
    const nextState = lockDraftIntoWorkingRules(draftState);
    setDraftState(nextState);
    setSelectedPreviewRuleId(nextState.lastLockedRuleId);
    setLastActionHint('locked');
  };

  const handleUnlockRule = (ruleId: string, scrollToTop = false) => {
    const nextState = unlockSingleWorkingRule(draftState, ruleId);
    if (nextState === draftState) return;
    setDraftState(nextState);
    if (selectedPreviewRuleId === ruleId) {
      setSelectedPreviewRuleId(null);
    }
    setLastActionHint('unlocked');
    if (scrollToTop) {
      builderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleSaveSchedule = () => {
    const rulesToSave = prepareRulesForSave(draftState);
    prevSavedScheduleRef.current = rulesToSave;
    setDraftState((prev) => ({
      ...prev,
      workingRules: rulesToSave,
    }));
    onChangeSchedule(rulesToSave);
    setLastActionHint('saved');
    onCopySuccess(
      rulesToSave.length === 0
        ? 'Meses destravados salvos! Agora você pode marcar as opções livremente.'
        : `Comemorações salvas (${rulesToSave.length} ${
            rulesToSave.length === 1 ? 'comemoração travada' : 'comemorações travadas'
          }).`
    );
  };

  const handleSyncCalendarClick = () => {
    const rulesToApply = prepareRulesForSave(draftState);
    if (hasUnsavedChanges) {
      prevSavedScheduleRef.current = rulesToApply;
      setDraftState((prev) => ({
        ...prev,
        workingRules: rulesToApply,
      }));
      onChangeSchedule(rulesToApply);
      setLastActionHint('saved');
    }
    onSyncCalendarWithSchedule(rulesToApply);
  };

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

  const gridColumnsClass =
    lockedRules.length <= 4
      ? 'grid grid-cols-1 gap-4 md:grid-cols-2'
      : 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3';

  const lockedChipsGridClass =
    lockedRules.length <= 4
      ? 'grid grid-cols-1 gap-2 sm:grid-cols-2'
      : lockedRules.length <= 6
        ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'
        : 'grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4';

  const nextOrder = lockedRules.length + 1;

  return (
    <div
      className={
        embedded
          ? 'space-y-5 pb-6 pt-1'
          : 'mx-auto max-w-[1200px] space-y-5 px-4 pb-14 pt-2 sm:px-6'
      }
      data-testid="birthdays-view"
    >
      {/* 1. Compact Top Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo dos aniversariantes do grupo"
        testId="birthdays-dashboard-summary"
        headerLeft={
          <span className="tabular-nums">
            <strong className="font-semibold text-[#8a6012] dark:text-[#f5dc8e]">
              Aniversariantes {calendarYear}
            </strong>
            <span aria-hidden="true"> · </span>
            <span>{scheduleSummaryLabel}</span>
          </span>
        }
        headerRight={
          nextOverallBirthday ? (
            <span className="text-xs text-[#5a5143] tabular-nums dark:text-[#c8bfa8]">
              Próximo:{' '}
              <strong className="font-semibold text-[#b45309] dark:text-[#ffc069]">
                {formatFirstNamesDisplay(nextOverallBirthday.name)} ({pad2(nextOverallBirthday.day)}/
                {pad2(nextOverallBirthday.month)})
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
            label: 'Aniversários',
            value: stats.lifeCount,
            subtext: 'Nascimentos cadastrados',
            tone: 'amber',
            testId: 'birthdays-metric-life',
          },
          {
            id: 'weddings',
            label: 'Casamentos',
            value: stats.weddingCount,
            subtext: 'Datas de aliança',
            tone: 'neutral',
            testId: 'birthdays-metric-weddings',
          },
          {
            id: 'celebrations',
            label: 'Comemorações',
            value: activeCelebrationsCount,
            subtext: `${coveredMonthsCount}/12 meses travados`,
            tone: 'emerald',
            testId: 'birthdays-metric-coverage',
          },
        ]}
      />

      {/* 2. Single-Line Celebration Builder (Escolhe os meses e trava) */}
      <section
        ref={builderRef}
        aria-label="Configuração das comemorações de aniversariantes"
        data-testid="birthday-schedule-configurator"
        className="rounded-2xl border border-[#e3d7be] bg-white p-4 shadow-xs sm:p-5 dark:border-[#4a3a14] dark:bg-black dark:shadow-none"
      >
        {/* Header + Save / Unlock / Calendar Sync CTAs */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="font-serif-display text-2xl font-bold leading-tight text-[#8a6012] dark:text-[#f5dc8e]">
              Comemorações do Ano
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
              Marque os meses na linha{' '}
              <strong className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                Comemoração:
              </strong>
              , clique em{' '}
              <strong className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">Travar</strong>{' '}
              e depois em{' '}
              <strong className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">Salvar</strong>.
              Ao destravar, clique em{' '}
              <strong className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">Salvar</strong>{' '}
              para liberar os meses e marcar novamente sem erros.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {lockedRules.length > 0 && (
              <button
                type="button"
                data-testid="birthday-unlock-all-btn"
                onClick={handleUnlockAll}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d9b24c] bg-[#fdf5e0] px-3 py-1.5 text-xs font-semibold text-[#7a520c] transition-colors hover:bg-[#f8e7be] dark:border-[#d9b24c]/70 dark:bg-[#1f1808] dark:text-[#f5dc8e] dark:hover:bg-[#2d220b]"
              >
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Destravar tudo</span>
              </button>
            )}

            {hasUnsavedChanges && (
              <button
                type="button"
                data-testid="birthday-discard-btn"
                onClick={handleDiscardChanges}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e3d7be] bg-white px-3 py-1.5 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#b88622] hover:text-[#1c1812] dark:border-[#3e3115] dark:bg-[#080808] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Descartar</span>
              </button>
            )}

            <button
              type="button"
              data-testid="birthday-save-schedule-btn"
              onClick={handleSaveSchedule}
              disabled={!hasUnsavedChanges}
              className={`inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                hasUnsavedChanges
                  ? 'bg-[#166534] text-white shadow-xs hover:bg-[#14532d] dark:bg-[#22c55e] dark:text-black dark:hover:bg-[#4ade80]'
                  : 'cursor-default border border-[#bbf7d0] bg-[#f0fdf4] text-[#166534] dark:border-[#1e7f46]/50 dark:bg-[#071a0f] dark:text-[#72e0a1]'
              }`}
            >
              {hasUnsavedChanges ? (
                <>
                  <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Salvar</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Salvo</span>
                </>
              )}
            </button>

            {calendarSynced ? (
              <span
                data-testid="birthday-calendar-synced-badge"
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-1.5 text-xs font-medium text-[#166534] dark:border-[#1e7f46]/50 dark:bg-[#071a0f] dark:text-[#72e0a1]"
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Calendário sincronizado</span>
              </span>
            ) : (
              lockedRules.length > 0 && (
                <button
                  type="button"
                  data-testid="birthday-sync-calendar-btn"
                  onClick={handleSyncCalendarClick}
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#b88622] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#9c7019] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <CalendarSync className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Aplicar {activeCelebrationsCount}{' '}
                    {activeCelebrationsCount === 1 ? 'festa' : 'festas'} no Calendário
                  </span>
                </button>
              )
            )}

            {isAdmin && onOpenMembers && !embedded && (
              <button
                type="button"
                onClick={onOpenMembers}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e3d7be] bg-[#faf6ee] px-3 py-1.5 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#b88622] hover:text-[#1c1812] dark:border-[#4a3a14] dark:bg-[#0a0a0a] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Membros</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Pending Save Status Note */}
        {hasUnsavedChanges && (
          <div
            data-testid="birthday-unsaved-banner"
            role="status"
            className="mt-3 rounded-xl border border-[#d9b24c] bg-[#fdf5e0]/85 px-3.5 py-2 text-xs text-[#7a520c] dark:border-[#d9b24c]/65 dark:bg-[#1a1407] dark:text-[#f5dc8e]"
          >
            {lastActionHint === 'unlocked' ? (
              <>
                <strong>Meses destravados.</strong> Clique em <strong>Salvar</strong> acima para
                confirmar e marcar as opções sem erros (ou já marque e clique em Travar).
              </>
            ) : (
              <>
                <strong>Alteração pendente após travar.</strong> Clique em{' '}
                <strong>Salvar</strong> acima para confirmar esta configuração.
              </>
            )}
          </div>
        )}

        {/* Single "Comemoração:" Line */}
        <div
          data-testid="birthday-celebration-line"
          className="mt-4 rounded-xl border border-[#dfcfad] bg-[#fcfaf5] p-3.5 dark:border-[#4a3a14] dark:bg-[#080808]"
        >
          {/* Line Header: "Comemoração:" + live example/open count + quick helpers */}
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#8a6012] dark:text-[#f5dc8e]">
                Comemoração:
              </span>

              {openMonths.length === 0 ? (
                <span className="text-xs text-[#166534] dark:text-[#72e0a1]">
                  Todos os 12 meses estão travados · clique em <strong>Destravar</strong> abaixo ou em{' '}
                  <strong>Destravar tudo</strong> para ajustar
                </span>
              ) : validDraftMonths.length > 0 ? (
                <span
                  data-testid="celebration-draft-preview"
                  className="text-xs text-[#5a5143] dark:text-[#c8bfa8]"
                >
                  <strong className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                    {nextOrder}ª — {formatMonthsShortTitle(validDraftMonths)}
                  </strong>{' '}
                  <span className="tabular-nums text-[#7a6f5d] dark:text-[#a69d88]">
                    ({validDraftMonths.length} selecionado{validDraftMonths.length === 1 ? '' : 's'} ·{' '}
                    {openMonths.length - validDraftMonths.length} restante
                    {openMonths.length - validDraftMonths.length === 1 ? '' : 's'} aberto
                    {openMonths.length - validDraftMonths.length === 1 ? '' : 's'})
                  </span>
                </span>
              ) : lockedRules.length === 0 ? (
                <span className="text-xs text-[#6f6452] dark:text-[#c8bfa8]">
                  Ex.: marque <strong>Jan, Fev e Mar</strong> (ou <strong>Jan, Fev, Mar e Abr</strong>) e clique em <strong>Travar</strong>
                </span>
              ) : (
                <span className="text-xs text-[#6f6452] tabular-nums dark:text-[#c8bfa8]">
                  <strong className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                    {openMonths.length} {openMonths.length === 1 ? 'mês aberto' : 'meses abertos'}
                  </strong>{' '}
                  ({formatMonthsListPt(openMonths, true)}) — escolha para a {nextOrder}ª comemoração
                </span>
              )}
            </div>

            {openMonths.length > 0 && (
              <div className="flex items-center gap-2">
                {validDraftMonths.length < openMonths.length && (
                  <button
                    type="button"
                    onClick={handleSelectAllOpenMonths}
                    className="text-xs font-semibold text-[#8a6012] underline underline-offset-2 hover:opacity-80 dark:text-[#f5dc8e]"
                  >
                    Marcar restantes ({openMonths.length})
                  </button>
                )}
                {validDraftMonths.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearDraft}
                    className="text-xs font-medium text-[#7a6f5d] hover:text-[#1c1812] dark:text-[#a69d88] dark:hover:text-[#f5efe0]"
                  >
                    Limpar
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Single Row: 12 Month Checkboxes + Festa em + Travar */}
          <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center">
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-12 xl:flex-1">
              {MONTHS_2027.map((m) => {
                const lockedInfo = lockedMonthsMap.get(m.month);
                const isLocked = Boolean(lockedInfo);
                const isChecked = !isLocked && validDraftMonths.includes(m.month);

                return (
                  <label
                    key={m.month}
                    data-month-state={isLocked ? 'locked' : isChecked ? 'selected' : 'open'}
                    title={
                      isLocked
                        ? `${m.name} travado na ${lockedInfo!.order}ª comemoração`
                        : isChecked
                          ? `${m.name} selecionado para travar`
                          : `Marcar ${m.name} nesta comemoração`
                    }
                    className={`flex min-h-[36px] select-none items-center justify-center gap-1 rounded-lg border px-1.5 py-1 text-xs transition-colors ${
                      isLocked
                        ? 'cursor-not-allowed border-[#e8e1d2] bg-[#f3eee3] text-[#9b907d] dark:border-[#241c0b] dark:bg-[#050505] dark:text-[#665e4f]'
                        : isChecked
                          ? 'cursor-pointer border-[#b88622] bg-[#fdf5e0] font-semibold text-[#7a520c] dark:border-[#d9b24c] dark:bg-[#231b09] dark:text-[#f5dc8e]'
                          : 'cursor-pointer border-[#d8cbb0] bg-white font-medium text-[#1c1812] hover:border-[#b88622] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:hover:border-[#d9b24c]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      checked={isChecked}
                      aria-label={
                        isLocked
                          ? `${m.name} (travado na ${lockedInfo!.order}ª comemoração)`
                          : `Marcar ${m.name} na comemoração`
                      }
                      onChange={() => handleToggleDraftMonth(m.month)}
                      className={
                        isLocked
                          ? 'sr-only'
                          : 'h-3.5 w-3.5 rounded accent-[#b88622] dark:accent-[#d9b24c]'
                      }
                    />
                    {isLocked && (
                      <Lock className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                    )}
                    <span>{m.shortName}</span>
                  </label>
                );
              })}
            </div>

            {/* Festa em + Travar button */}
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[#ece3d0] pt-2.5 xl:border-l xl:border-t-0 xl:pl-3 xl:pt-0 dark:border-[#2c220d]">
              <label className="flex items-center gap-1.5 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
                <span className="whitespace-nowrap">Festa em:</span>
                <select
                  aria-label="Mês da festa desta comemoração"
                  disabled={validDraftMonths.length === 0}
                  value={effectiveDraftCelMonth ?? ''}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    if (Number.isInteger(nextVal) && nextVal >= 1 && nextVal <= 12) {
                      setDraftState((prev) => setCustomDraftCelebrationMonth(prev, nextVal));
                    }
                  }}
                  className="min-h-[36px] rounded-lg border border-[#e3d7be] bg-white px-2 py-1 text-xs font-semibold text-[#1c1812] focus:border-[#b88622] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#4a3a14] dark:bg-[#0d0b08] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  {validDraftMonths.length === 0 ? (
                    <option value="">—</option>
                  ) : (
                    MONTHS_2027.map((m) => (
                      <option key={m.month} value={m.month}>
                        {m.shortName}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <button
                type="button"
                data-testid="birthday-lock-btn"
                disabled={validDraftMonths.length === 0}
                onClick={handleLockCelebration}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#b88622] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#9c7019] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Travar</span>
              </button>
            </div>
          </div>
        </div>

        {/* Locked Celebrations Summary Strip */}
        <div className="mt-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
              Comemorações travadas ({lockedRules.length})
            </span>
            <span className="text-[#7a6f5d] tabular-nums dark:text-[#a69d88]">
              {coveredMonthsCount}/12 meses travados
              {openMonths.length > 0 && ` · ${openMonths.length} abertos`}
            </span>
          </div>

          {lockedRules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#dfd2b7] bg-[#fcfaf5]/70 px-3.5 py-3 text-xs text-[#6f6452] dark:border-[#3e3115] dark:bg-[#060606] dark:text-[#a69d88]">
              Nenhuma comemoração travada ainda. Marque os meses desejados na linha{' '}
              <strong className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                Comemoração:
              </strong>{' '}
              acima e clique em <strong>Travar</strong>.
            </div>
          ) : (
            <div
              data-testid="locked-celebrations-list"
              className={lockedChipsGridClass}
            >
              {lockedRules.map((rule, idx) => {
                const order = idx + 1;
                const title = formatMonthsShortTitle(rule.months);
                const celShort =
                  MONTHS_2027.find((m) => m.month === rule.celebrationMonth)?.shortName ??
                  String(rule.celebrationMonth);
                const ruleMembersCount = rule.months.reduce(
                  (acc, m) => acc + (memberCountByMonth.get(m) ?? 0),
                  0
                );

                const isHighlighted =
                  validDraftMonths.length === 0 && activeLockedRule?.id === rule.id;

                return (
                  <div
                    key={rule.id}
                    data-testid={`locked-celebration-item-${order}`}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
                      isHighlighted
                        ? 'border-[#b88622] bg-[#fdf5e0]/70 dark:border-[#d9b24c] dark:bg-[#1a1407]'
                        : 'border-[#ece3d0] bg-[#fcfaf5] hover:border-[#d6c298] dark:border-[#33270f] dark:bg-[#070707] dark:hover:border-[#5e491c]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPreviewRuleId(rule.id);
                        handleClearDraft();
                      }}
                      aria-pressed={isHighlighted}
                      aria-label={`Ver aniversariantes da ${order}ª comemoração (${title})`}
                      className="min-w-0 flex-1 text-left focus:outline-none"
                    >
                      <div className="flex items-center gap-1.5">
                        <Lock
                          className="h-3 w-3 shrink-0 text-[#b88622] dark:text-[#d9b24c]"
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                          {order}ª · {title}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#7a6f5d] tabular-nums dark:text-[#a69d88]">
                        Festa em {celShort} · {ruleMembersCount}{' '}
                        {ruleMembersCount === 1 ? 'data' : 'datas'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleUnlockRule(rule.id, false)}
                      aria-label={`Destravar ${order}ª comemoração (${title})`}
                      className="inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[#e3d7be] bg-white px-2 py-1 text-[11px] font-medium text-[#5a5143] transition-colors hover:border-[#b88622] hover:text-[#8a6012] dark:border-[#4a3a14] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                    >
                      <Unlock className="h-3 w-3" aria-hidden="true" />
                      <span>Destravar</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 3. Upcoming Birthdays Spotlight (Synced with marked/locked months above) */}
      <section
        aria-label="Próximos aniversariantes conforme meses marcados"
        data-testid="upcoming-birthdays-spotlight"
        className="rounded-2xl border border-[#e3d7be] bg-white p-4 shadow-xs sm:p-5 dark:border-[#6e551a] dark:bg-black dark:shadow-none"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#b88622] dark:text-[#d9b24c]" aria-hidden="true" />
            <h2 className="font-serif-display text-xl font-bold text-[#8a6012] sm:text-2xl dark:text-[#f5dc8e]">
              Próximos Aniversariantes
            </h2>
            <span
              data-testid="upcoming-birthdays-scope"
              className="rounded-md border border-[#e3d7be] bg-[#faf6ee] px-2.5 py-0.5 text-xs font-medium text-[#7a520c] tabular-nums dark:border-[#4a3a14] dark:bg-[#141007] dark:text-[#f5dc8e]"
            >
              {spotlightInfo.subtitle}
              {spotlightInfo.mode !== 'empty' &&
                ` · ${spotlightInfo.members.length} ${
                  spotlightInfo.members.length === 1 ? 'data' : 'datas'
                }`}
            </span>
          </div>
          <span className="text-xs text-[#6f6452] dark:text-[#a69d88]">
            Parabéns prontos para WhatsApp
          </span>
        </div>

        {spotlightInfo.mode === 'empty' ? (
          <div className="rounded-xl border border-dashed border-[#dfd2b7] bg-[#fcfaf5]/70 px-4 py-7 text-center text-xs text-[#6f6452] dark:border-[#3e3115] dark:bg-[#060606] dark:text-[#a69d88]">
            Marque os meses na linha{' '}
            <strong className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">
              Comemoração:
            </strong>{' '}
            acima para listar aqui os aniversariantes deste período.
          </div>
        ) : spotlightInfo.members.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#dfd2b7] bg-[#fcfaf5]/70 px-4 py-7 text-center text-xs text-[#6f6452] dark:border-[#3e3115] dark:bg-[#060606] dark:text-[#a69d88]">
            Nenhum aniversariante cadastrado em{' '}
            <strong className="font-semibold text-[#1c1812] dark:text-[#f5efe0]">
              {spotlightInfo.title}
            </strong>
            .
          </div>
        ) : (
          <div
            data-testid="upcoming-birthdays-grid"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            {spotlightInfo.members.map((item) => {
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
                  className="flex flex-col justify-between rounded-xl border border-[#ece3d0] bg-[#fcfaf5] p-3.5 transition-colors hover:border-[#b88622] dark:border-[#3e3115] dark:bg-[#070707] dark:hover:border-[#8f6f22]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md border border-[#e3d7be] bg-white px-2 py-0.5 text-xs font-bold text-[#b45309] tabular-nums dark:border-[#8f6f22]/60 dark:bg-black dark:text-[#ffc069]">
                        {pad2(item.day)}/{pad2(item.month)}
                      </span>
                      <span
                        className={`text-[11px] font-semibold tabular-nums ${
                          item.daysUntil <= 1
                            ? 'text-[#166534] dark:text-[#72e0a1]'
                            : 'text-[#6f6452] dark:text-[#c8bfa8]'
                        }`}
                      >
                        {countdownText}
                      </span>
                    </div>

                    <p className="mt-2 truncate text-sm font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                      {shortName}
                    </p>

                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#6f6452] dark:text-[#c8bfa8]">
                      {isWedding ? (
                        <>
                          <Heart
                            className="h-3 w-3 shrink-0 text-[#8a6012] dark:text-[#f5dc8e]"
                            aria-hidden="true"
                          />
                          <span className="text-[#8a6012] dark:text-[#f5dc8e]">Casamento</span>
                        </>
                      ) : (
                        <>
                          <Cake
                            className="h-3 w-3 shrink-0 text-[#b88622] dark:text-[#d9b24c]"
                            aria-hidden="true"
                          />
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
                    className="mt-3 inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#e3d7be] bg-white px-2.5 py-1 text-xs font-medium text-[#1c1812] transition-colors hover:border-[#b88622] hover:text-[#8a6012] dark:border-[#3e3115] dark:bg-black dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                  >
                    {isCopied ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 text-[#166534] dark:text-[#72e0a1]"
                          aria-hidden="true"
                        />
                        <span className="text-[#166534] dark:text-[#72e0a1]">Parabéns copiado</span>
                      </>
                    ) : (
                      <>
                        <MessageCircle
                          className="h-3.5 w-3.5 text-[#b88622] dark:text-[#d9b24c]"
                          aria-hidden="true"
                        />
                        <span>Copiar parabéns</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Simplified Single-Row Filter Strip & Celebration Cards Grid */}
      {lockedRules.length > 0 && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c6416] dark:text-[#e6c25e]"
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
            className="gp-search-input min-h-[40px] w-full rounded-lg border border-[#cbb78c] bg-white pl-10 pr-9 text-sm font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
          />
          {search && (
            <button
              type="button"
              aria-label="Limpar busca de aniversariantes"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#6e614d] transition-colors hover:bg-[#f2ead9] hover:text-[#14110c] dark:text-[#c8bfa8] dark:hover:bg-[#241c0d] dark:hover:text-[#fffdf7]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Filtrar por tipo de comemoração"
            className="flex items-center gap-1 rounded-lg border border-[#e3d7be] bg-white p-1 dark:border-[#4a3a14] dark:bg-black"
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
                    ? 'bg-[#b88622] font-semibold text-white dark:bg-[#d9b24c] dark:text-black'
                    : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5efe0]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <label className="inline-flex min-h-[36px] select-none items-center gap-2 rounded-lg border border-[#e3d7be] bg-white px-3 py-1 text-xs font-medium text-[#5a5143] dark:border-[#4a3a14] dark:bg-black dark:text-[#c8bfa8]">
            <input
              type="checkbox"
              checked={onlyWithDates}
              onChange={(e) => setOnlyWithDates(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#b88622] dark:accent-[#d9b24c]"
            />
            <span>Só com datas</span>
          </label>

          <span className="text-xs text-[#6f6452] tabular-nums dark:text-[#a69d88]">
            {filteredGroups.length} de {groups.length}{' '}
            {groups.length === 1 ? 'comemoração' : 'comemorações'}
          </span>
        </div>
      </div>

      {/* 5. Celebration Cards Grid */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-[#e3d7be] bg-white px-5 py-12 text-center dark:border-[#4a3a14] dark:bg-black">
          <p className="font-serif-display text-2xl text-[#8a6012] dark:text-[#f5dc8e]">
            Nenhuma comemoração corresponde ao filtro atual
          </p>
          <p className="mt-1.5 text-sm text-[#5a5143] dark:text-[#c8bfa8]">
            Limpe a busca ou desmarque &ldquo;Só com datas&rdquo; para ver todas as comemorações.
          </p>
        </div>
      ) : (
        <div
          data-testid="birthdays-cycle-grid"
          data-group-count={groups.length}
          className={gridColumnsClass}
        >
          {filteredGroups.map((group) => {
            const isCopied = copiedGroupId === group.id;
            const hasMembers = group.members.length > 0;
            const isSyncedEvent = group.celebrationEvent?.category === 'birthday';
            const isCurrentCycle = group.months.includes(currentMonthNum);

            return (
              <article
                key={group.id}
                data-testid={`birthday-group-card-${group.index}`}
                className={`flex flex-col rounded-2xl border bg-white p-5 transition-colors dark:bg-black ${
                  isCurrentCycle
                    ? 'border-[#b88622] shadow-xs dark:card-quarterly dark:border-[#d9b24c]'
                    : hasMembers || isSyncedEvent
                      ? 'border-[#d6c298] dark:border-[#6e551a]'
                      : 'border-[#e3d7be] dark:border-[#3e3115]'
                }`}
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3 border-b border-[#ece3d0] pb-3 dark:border-[#33270f]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-medium text-[#6f6452] dark:text-[#a69d88]">
                        {group.subtitle}
                      </span>
                      {isCurrentCycle && (
                        <span className="text-[11px] font-semibold text-[#166534] dark:text-[#72e0a1]">
                          · Atual
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif-display mt-0.5 text-2xl font-bold leading-tight text-[#8a6012] dark:text-[#f5dc8e]">
                      {group.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#6f6452] tabular-nums dark:text-[#c8bfa8]">
                      {group.members.length}{' '}
                      {group.members.length === 1 ? 'data cadastrada' : 'datas cadastradas'}
                    </p>
                  </div>

                  {group.celebrationEvent && (
                    <button
                      type="button"
                      onClick={() => onSelectEvent(group.celebrationEvent!)}
                      className="shrink-0 whitespace-nowrap rounded-md border border-[#e3d7be] bg-[#faf6ee] px-2.5 py-1 text-xs font-medium text-[#8a6012] transition-colors hover:border-[#b88622] dark:border-[#4a3a14] dark:bg-[#0d0b08] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                    >
                      {isSyncedEvent ? 'Festa: ' : 'Encontro: '}
                      {formatShortDate(group.celebrationEvent.date)}
                    </button>
                  )}
                </div>

                {/* Members List */}
                {group.members.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center py-7 text-center">
                    <Cake className="mb-2 h-4 w-4 text-[#b88622] dark:text-[#8f6f22]" aria-hidden="true" />
                    <p className="text-xs text-[#6f6452] dark:text-[#c8bfa8]">
                      Nenhuma data cadastrada neste período.
                    </p>
                  </div>
                ) : (
                  <ul className="mt-2 flex-1 divide-y divide-[#ece3d0] dark:divide-[#2c220d]">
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
                              <span className="shrink-0 text-xs font-semibold text-[#b45309] tabular-nums dark:text-[#ffc069]">
                                {pad2(member.day)}/{pad2(member.month)}
                              </span>
                              <span className="truncate text-sm font-medium text-[#1c1812] dark:text-[#f5efe0]">
                                {shortName}
                              </span>
                            </div>
                            {(member.kind === 'anniversary' || shortNote) && (
                              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6f6452] dark:text-[#c8bfa8]">
                                {member.kind === 'anniversary' && (
                                  <span className="inline-flex items-center gap-1 text-[#8a6012] dark:text-[#f5dc8e]">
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
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#6f6452] transition-colors hover:border-[#e3d7be] hover:bg-[#faf6ee] hover:text-[#8a6012] dark:text-[#c8bfa8] dark:hover:border-[#4a3a14] dark:hover:bg-[#0d0d0d] dark:hover:text-[#f5dc8e]"
                          >
                            {isRowCopied ? (
                              <Check
                                className="h-3.5 w-3.5 text-[#166534] dark:text-[#72e0a1]"
                                aria-hidden="true"
                              />
                            ) : (
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* Card Footer Actions */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#ece3d0] pt-3 dark:border-[#2c220d]">
                  <button
                    type="button"
                    onClick={() => handleUnlockRule(group.id, true)}
                    className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#6f6452] transition-colors hover:bg-[#faf6ee] hover:text-[#8a6012] dark:text-[#c8bfa8] dark:hover:bg-[#111111] dark:hover:text-[#f5dc8e]"
                  >
                    <Unlock className="h-3 w-3" aria-hidden="true" />
                    <span>Destravar para editar</span>
                  </button>

                  {hasMembers && (
                    <button
                      type="button"
                      onClick={() => handleCopyGroupWhatsApp(group)}
                      aria-label={`Copiar lista de ${group.title} para WhatsApp`}
                      className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#e3d7be] bg-white px-2.5 py-1 text-xs font-medium text-[#1c1812] transition-colors hover:border-[#b88622] hover:text-[#8a6012] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                    >
                      {isCopied ? (
                        <>
                          <Check
                            className="h-3.5 w-3.5 text-[#166534] dark:text-[#72e0a1]"
                            aria-hidden="true"
                          />
                          <span className="text-[#166534] dark:text-[#72e0a1]">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy
                            className="h-3.5 w-3.5 text-[#8a7e6b] dark:text-[#c8bfa8]"
                            aria-hidden="true"
                          />
                          <span>Lista WhatsApp</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}

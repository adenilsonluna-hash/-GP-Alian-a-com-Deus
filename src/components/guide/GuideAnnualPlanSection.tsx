import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Cake,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Edit3,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AnnualBirthdayCelebrationScope,
  AnnualItemActivityType,
  AnnualMonthAssignment,
  AnnualPlanningState,
  AnnualStudySuggestion,
  AnnualThemeLibraryItem,
  BirthdayMember,
  CalendarCategoryConfig,
  MonthlyStudyFrequency,
} from '../../types/calendar';
import {
  ANNUAL_ACTIVITY_TYPE_OPTIONS,
  ANNUAL_BIRTHDAY_SCOPE_OPTIONS,
  ANNUAL_FELLOWSHIP_PRESETS,
  ANNUAL_MONTH_NAMES,
  MONTHLY_STUDY_FREQUENCY_OPTIONS,
  addAnnualMonthStudyItem,
  addAnnualTheme,
  addStudyToAnnualTheme,
  applySuggestionToMonthStudyItem,
  countSavedAnnualMonths,
  deleteAnnualTheme,
  deleteStudyFromAnnualTheme,
  ensureAnnualYearPlan,
  findAllYearPlanningDuplicates,
  findDuplicateDevotionalUsage,
  findDuplicateMonthThemeUsage,
  getAvailablePlanningYears,
  getBirthdayCelebrationMonthsForScope,
  isStudyUsedInAnyYear,
  isThemeUsedInAnyYear,
  normalizeAnnualItemActivityType,
  normalizeDuplicateTextKey,
  removeAnnualMonthStudyItem,
  reorderAnnualMonthStudyItem,
  reorderAnnualThemeStudies,
  resolveAnnualMonthDisplay,
  restoreAnnualMonthAssignment,
  saveAnnualMonthAssignment,
  selectAnnualMonthTheme,
  setAnnualMonthFrequency,
  setAnnualMonthStudyItemActivityType,
  unlockAnnualMonthAssignment,
  updateAnnualMonthAssignment,
  updateAnnualMonthStudyItem,
  updateAnnualThemeTitle,
  updateStudyInAnnualTheme,
} from '../../utils/annualPlanningMath';
import { getSelectableEventCategories } from '../../utils/calendarCategories';
import { getWeekdayPluralLower } from '../../utils/studyScheduleMath';
import { DuplicateGuardItem, DuplicateGuardModal } from './DuplicateGuardModal';

interface GuideAnnualPlanSectionProps {
  annualPlanning: AnnualPlanningState;
  planningYear: number;
  activeCalendarYear: number;
  studyWeekday: number;
  birthdays?: BirthdayMember[];
  calendarCategories?: CalendarCategoryConfig[];
  focusMonthRequest?: { month: number; token: number } | null;
  onChangePlanningYear: (year: number) => void;
  onActivateYearOnCalendar: (year: number) => void;
  onUpdateAnnualPlanning: (next: AnnualPlanningState) => void;
  onDistributeStudiesToCalendar?: (year: number, month?: number) => void;
  onNotify?: (message: string) => void;
}

const COLLAPSED_STUDIES_PREVIEW = 5;
const SHORT_MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

type AnnualFormDisplayMode = 'none' | 'monthly' | 'annual';

function formatSavedTimestamp(iso?: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const hours = String(parsed.getHours()).padStart(2, '0');
  const mins = String(parsed.getMinutes()).padStart(2, '0');
  return `${day}/${month} às ${hours}:${mins}`;
}

function formatIsoDateBr(iso?: string): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function GuideAnnualPlanSection({
  annualPlanning,
  planningYear,
  activeCalendarYear,
  studyWeekday,
  birthdays = [],
  calendarCategories,
  focusMonthRequest,
  onChangePlanningYear,
  onActivateYearOnCalendar,
  onUpdateAnnualPlanning,
  onNotify,
}: GuideAnnualPlanSectionProps) {
  const [formMode, setFormMode] = useState<AnnualFormDisplayMode>('none');
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [monthSnapshots, setMonthSnapshots] = useState<Record<string, AnnualMonthAssignment>>({});
  const [expandedStudyKey, setExpandedStudyKey] = useState<string | null>(null);
  const [expandedLongMonths, setExpandedLongMonths] = useState<Record<number, boolean>>({});
  const [editingMonthTheme, setEditingMonthTheme] = useState<number | null>(null);
  const [monthThemeTitleDraft, setMonthThemeTitleDraft] = useState('');
  const [confirmedDuplicateKeys, setConfirmedDuplicateKeys] = useState<Record<string, boolean>>({});
  const [duplicatePrompt, setDuplicatePrompt] = useState<{
    title: string;
    description: string;
    items: DuplicateGuardItem[];
    changeLabel?: string;
    keepLabel?: string;
    onChangeChoice?: () => void;
    onKeepChoice: () => void;
  } | null>(null);

  const selectableCategories = useMemo(
    () => getSelectableEventCategories(calendarCategories),
    [calendarCategories]
  );

  const yearDuplicates = useMemo(
    () => findAllYearPlanningDuplicates(annualPlanning, planningYear),
    [annualPlanning, planningYear]
  );

  useEffect(() => {
    if (!focusMonthRequest) return;
    const targetMonth = Math.max(1, Math.min(12, focusMonthRequest.month));
    setSelectedMonth(targetMonth);
    setFormMode('monthly');
    const resolved = resolveAnnualMonthDisplay(annualPlanning, planningYear, targetMonth);
    if (resolved.isSaved) {
      const unlocked = unlockAnnualMonthAssignment(annualPlanning, planningYear, targetMonth);
      onUpdateAnnualPlanning(unlocked);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusMonthRequest?.token]);

  // New year modal
  const [newYearModalOpen, setNewYearModalOpen] = useState(false);
  const [newYearValue, setNewYearValue] = useState<number>(() => planningYear + 1);
  const [newYearMode, setNewYearMode] = useState<'default' | 'clone'>('default');

  // New theme modal
  const [newThemeModalOpen, setNewThemeModalOpen] = useState(false);
  const [newThemeTitle, setNewThemeTitle] = useState('');
  const [newThemeStudyTitle, setNewThemeStudyTitle] = useState('');
  const [newThemeBibleRef, setNewThemeBibleRef] = useState('');
  const [newThemeDescription, setNewThemeDescription] = useState('');
  const [newThemeObjective, setNewThemeObjective] = useState('');

  // Manage theme & studies modal
  const [manageThemeId, setManageThemeId] = useState<string | null>(null);
  const [themeTitleEditDraft, setThemeTitleEditDraft] = useState('');
  const [editingStudyId, setEditingStudyId] = useState<string | null>(null);
  const [studyEditDraft, setStudyEditDraft] = useState({
    title: '',
    bibleRef: '',
    description: '',
    objective: '',
  });
  const [newStudyOpen, setNewStudyOpen] = useState(false);
  const [newStudyDraft, setNewStudyDraft] = useState({
    title: '',
    bibleRef: '',
    description: '',
    objective: '',
  });
  const [manageError, setManageError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const availableYears = useMemo(
    () => getAvailablePlanningYears(annualPlanning, activeCalendarYear),
    [annualPlanning, activeCalendarYear]
  );

  const managedTheme: AnnualThemeLibraryItem | null = useMemo(() => {
    if (!manageThemeId) return null;
    return annualPlanning.themes.find((t) => t.id === manageThemeId) ?? null;
  }, [annualPlanning.themes, manageThemeId]);

  const totalPlannedYearStudies = useMemo(() => {
    let totalSlots = 0;
    let totalFilled = 0;
    for (let m = 1; m <= 12; m += 1) {
      const resolved = resolveAnnualMonthDisplay(annualPlanning, planningYear, m);
      totalSlots += resolved.studies.length;
      totalFilled += resolved.filledStudiesCount;
    }
    return { totalSlots, totalFilled };
  }, [annualPlanning, planningYear]);

  const savedMonthsCount = useMemo(
    () => countSavedAnnualMonths(annualPlanning, planningYear),
    [annualPlanning, planningYear]
  );

  const weekdayPluralLabel = useMemo(
    () => getWeekdayPluralLower(studyWeekday),
    [studyWeekday]
  );

  const announce = (msg: string) => {
    setStatusMessage(msg);
    onNotify?.(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  const handleOpenNewYearModal = () => {
    const maxYear = availableYears[availableYears.length - 1] ?? planningYear;
    setNewYearValue(maxYear + 1);
    setNewYearMode('default');
    setNewYearModalOpen(true);
  };

  const handleCreateYear = (e: FormEvent) => {
    e.preventDefault();
    const targetYear = Math.max(2024, Math.min(2060, Math.round(newYearValue)));
    const nextState = ensureAnnualYearPlan(
      annualPlanning,
      targetYear,
      newYearMode === 'clone' ? planningYear : undefined
    );
    onUpdateAnnualPlanning(nextState);
    onChangePlanningYear(targetYear);
    setNewYearModalOpen(false);
    announce(
      newYearMode === 'clone'
        ? `Planejamento de ${targetYear} criado a partir de ${planningYear}.`
        : `Novo planejamento anual de ${targetYear} criado.`
    );
  };

  const applyMonthThemeSelection = (month: number, nextThemeId: string) => {
    const nextState = selectAnnualMonthTheme(annualPlanning, planningYear, month, nextThemeId);
    onUpdateAnnualPlanning(nextState);
    setEditingMonthTheme(null);
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    announce(`Tema de ${monthName} (${planningYear}) atualizado e sincronizado.`);
  };

  const handleSelectMonthTheme = (month: number, nextThemeId: string) => {
    const candidateTheme = annualPlanning.themes.find((t) => t.id === nextThemeId);
    const duplicateMatches = findDuplicateMonthThemeUsage(annualPlanning, planningYear, month, {
      themeId: nextThemeId,
      themeTitle: candidateTheme?.title,
    });
    if (duplicateMatches.length > 0) {
      const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
      const themeTitle = candidateTheme?.title ?? 'Tema selecionado';
      setDuplicatePrompt({
        title: 'Tema do mês repetido',
        description: `O tema "${themeTitle}" já está definido em outro mês de ${planningYear}. Deseja alterar o tema de ${monthName} ou manter repetido?`,
        items: duplicateMatches.map((m) => ({
          badge: `${m.monthName} (${m.code}/${planningYear})`,
          text: m.themeTitle,
          detail: 'Já possui este mesmo tema do mês.',
        })),
        changeLabel: 'Alterar tema',
        keepLabel: 'Manter repetido',
        onKeepChoice: () => {
          setConfirmedDuplicateKeys((prev) => ({
            ...prev,
            [`theme:${planningYear}:${month}:${normalizeDuplicateTextKey(themeTitle)}`]: true,
          }));
          applyMonthThemeSelection(month, nextThemeId);
        },
      });
      return;
    }
    applyMonthThemeSelection(month, nextThemeId);
  };

  const handleSelectFrequency = (
    month: number,
    frequency: MonthlyStudyFrequency,
    customCount?: number
  ) => {
    const nextState = setAnnualMonthFrequency(
      annualPlanning,
      planningYear,
      month,
      frequency,
      studyWeekday,
      customCount
    );
    onUpdateAnnualPlanning(nextState);
    const resolved = resolveAnnualMonthDisplay(nextState, planningYear, month);
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    const freqLabel =
      MONTHLY_STUDY_FREQUENCY_OPTIONS.find((opt) => opt.id === frequency)?.label ?? frequency;
    announce(
      `${monthName} (${planningYear}): frequência ${freqLabel} definida com ${resolved.studies.length} ${
        resolved.studies.length === 1 ? 'encontro' : 'encontros'
      }.`
    );
  };

  const handleChangeCustomCount = (month: number, rawValue: string) => {
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    const daysInMonth = new Date(planningYear, month, 0).getDate();
    const clamped = Math.max(1, Math.min(daysInMonth, Math.round(parsed)));
    const nextState = setAnnualMonthFrequency(
      annualPlanning,
      planningYear,
      month,
      'personalizado',
      studyWeekday,
      clamped
    );
    onUpdateAnnualPlanning(nextState);
  };

  const handleUpdateStudyItemField = (
    month: number,
    itemId: string,
    patch: {
      title?: string;
      bibleRef?: string;
      description?: string;
      objective?: string;
      scheduledDate?: string;
      customCategoryId?: string;
      customActivityLabel?: string;
    }
  ) => {
    const nextState = updateAnnualMonthStudyItem(
      annualPlanning,
      planningYear,
      month,
      itemId,
      patch
    );
    onUpdateAnnualPlanning(nextState);
  };

  const handleChangeItemActivityType = (
    month: number,
    itemId: string,
    nextType: AnnualItemActivityType
  ) => {
    const nextState = setAnnualMonthStudyItemActivityType(
      annualPlanning,
      planningYear,
      month,
      itemId,
      nextType
    );
    onUpdateAnnualPlanning(nextState);
  };

  const handleChangeBirthdayScope = (
    month: number,
    itemId: string,
    scope: AnnualBirthdayCelebrationScope
  ) => {
    const nextState = setAnnualMonthStudyItemActivityType(
      annualPlanning,
      planningYear,
      month,
      itemId,
      'birthday',
      { birthdayScope: scope }
    );
    onUpdateAnnualPlanning(nextState);
  };

  const handleToggleCustomBirthdayMonth = (
    month: number,
    itemId: string,
    currentMonths: number[],
    targetMonth: number
  ) => {
    const exists = currentMonths.includes(targetMonth);
    const nextMonths = exists
      ? currentMonths.filter((m) => m !== targetMonth)
      : [...currentMonths, targetMonth].sort((a, b) => a - b);
    const safeMonths = nextMonths.length > 0 ? nextMonths : [month];
    const nextState = setAnnualMonthStudyItemActivityType(
      annualPlanning,
      planningYear,
      month,
      itemId,
      'birthday',
      { birthdayScope: 'personalizado', birthdayMonths: safeMonths }
    );
    onUpdateAnnualPlanning(nextState);
  };

  const applyStudySuggestion = (month: number, itemId: string, suggestionId: string) => {
    const nextState = applySuggestionToMonthStudyItem(
      annualPlanning,
      planningYear,
      month,
      itemId,
      suggestionId
    );
    onUpdateAnnualPlanning(nextState);
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    announce(`Sugestão de devocional aplicada em ${monthName} (${planningYear}).`);
  };

  const handlePickStudySuggestion = (month: number, itemId: string, suggestionId: string) => {
    if (!suggestionId) return;
    const duplicateMatches = findDuplicateDevotionalUsage(
      annualPlanning,
      planningYear,
      month,
      itemId,
      { suggestionId }
    );
    if (duplicateMatches.length > 0) {
      const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
      const matchedTitle = duplicateMatches[0]?.title ?? 'Devocional selecionado';
      setDuplicatePrompt({
        title: 'Devocional repetido no calendário',
        description: `O devocional "${matchedTitle}" já está planejado em ${planningYear}. Deseja alterar o devocional de ${monthName} ou manter repetido?`,
        items: duplicateMatches.map((m) => ({
          badge: `${m.monthName} · Encontro ${String(m.order).padStart(2, '0')}`,
          text: m.title,
          detail: m.scheduledDate
            ? `Data prevista: ${formatIsoDateBr(m.scheduledDate) ?? m.scheduledDate}`
            : 'Já incluído no planejamento anual.',
        })),
        changeLabel: 'Alterar devocional',
        keepLabel: 'Manter repetido',
        onKeepChoice: () => {
          setConfirmedDuplicateKeys((prev) => ({
            ...prev,
            [`dev:${planningYear}:${month}:${itemId}:${normalizeDuplicateTextKey(matchedTitle)}`]: true,
          }));
          applyStudySuggestion(month, itemId, suggestionId);
        },
      });
      return;
    }
    applyStudySuggestion(month, itemId, suggestionId);
  };

  const handleBlurDevotionalTitle = (
    month: number,
    itemId: string,
    title: string,
    activityType: AnnualItemActivityType
  ) => {
    if (activityType !== 'study') return;
    const normKey = normalizeDuplicateTextKey(title);
    if (normKey.length < 3) return;
    const confirmKey = `dev:${planningYear}:${month}:${itemId}:${normKey}`;
    if (confirmedDuplicateKeys[confirmKey]) return;

    const duplicateMatches = findDuplicateDevotionalUsage(
      annualPlanning,
      planningYear,
      month,
      itemId,
      { title }
    );
    if (duplicateMatches.length === 0) return;

    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    setDuplicatePrompt({
      title: 'Devocional repetido no calendário',
      description: `O devocional "${title.trim()}" já está cadastrado em outro encontro de ${planningYear}. Deseja alterar agora ou manter repetido?`,
      items: duplicateMatches.map((m) => ({
        badge: `${m.monthName} · Encontro ${String(m.order).padStart(2, '0')}`,
        text: m.title,
        detail: m.scheduledDate
          ? `Data prevista: ${formatIsoDateBr(m.scheduledDate) ?? m.scheduledDate}`
          : 'Já incluído no planejamento anual.',
      })),
      changeLabel: 'Alterar devocional',
      keepLabel: 'Manter repetido',
      onChangeChoice: () => {
        handleUpdateStudyItemField(month, itemId, { title: '' });
        announce(`Campo de devocional em ${monthName} liberado para alteração.`);
      },
      onKeepChoice: () => {
        setConfirmedDuplicateKeys((prev) => ({ ...prev, [confirmKey]: true }));
        announce(`Devocional mantido em ${monthName} (${planningYear}).`);
      },
    });
  };

  const handleAddStudyItem = (month: number) => {
    const { state: nextState, createdItem } = addAnnualMonthStudyItem(
      annualPlanning,
      planningYear,
      month,
      studyWeekday
    );
    if (!createdItem) return;
    onUpdateAnnualPlanning(nextState);
    setExpandedLongMonths((prev) => ({ ...prev, [month]: true }));
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    announce(
      `Encontro ${String(createdItem.order).padStart(2, '0')} adicionado em ${monthName} (${planningYear}).`
    );
  };

  const handleRemoveStudyItem = (month: number, itemId: string) => {
    const nextState = removeAnnualMonthStudyItem(annualPlanning, planningYear, month, itemId);
    onUpdateAnnualPlanning(nextState);
    if (expandedStudyKey === `${month}:${itemId}`) {
      setExpandedStudyKey(null);
    }
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    announce(`Lista de encontros de ${monthName} (${planningYear}) atualizada.`);
  };

  const handleReorderStudyItem = (month: number, itemId: string, direction: 'up' | 'down') => {
    const nextState = reorderAnnualMonthStudyItem(
      annualPlanning,
      planningYear,
      month,
      itemId,
      direction
    );
    onUpdateAnnualPlanning(nextState);
  };

  const handleStartEditMonthThemeTitle = (month: number, currentTitle: string) => {
    setEditingMonthTheme(month);
    setMonthThemeTitleDraft(currentTitle);
  };

  const applyMonthThemeTitle = (month: number, cleanTitle: string) => {
    const nextState = updateAnnualMonthAssignment(annualPlanning, planningYear, month, {
      customThemeTitle: cleanTitle,
    });
    onUpdateAnnualPlanning(nextState);
    setEditingMonthTheme(null);
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    announce(`Título do tema de ${monthName} (${planningYear}) atualizado.`);
  };

  const handleSaveMonthThemeTitle = (month: number) => {
    const cleanTitle = monthThemeTitleDraft.trim();
    const duplicateMatches = findDuplicateMonthThemeUsage(annualPlanning, planningYear, month, {
      themeTitle: cleanTitle,
    });
    if (duplicateMatches.length > 0 && cleanTitle.length >= 2) {
      const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
      setDuplicatePrompt({
        title: 'Tema do mês repetido',
        description: `O título "${cleanTitle}" já está usado em outro mês de ${planningYear}. Deseja alterar o título de ${monthName} ou manter repetido?`,
        items: duplicateMatches.map((m) => ({
          badge: `${m.monthName} (${m.code}/${planningYear})`,
          text: m.themeTitle,
          detail: 'Outro mês com o mesmo tema.',
        })),
        changeLabel: 'Alterar título',
        keepLabel: 'Manter repetido',
        onKeepChoice: () => {
          setConfirmedDuplicateKeys((prev) => ({
            ...prev,
            [`theme:${planningYear}:${month}:${normalizeDuplicateTextKey(cleanTitle)}`]: true,
          }));
          applyMonthThemeTitle(month, cleanTitle);
        },
      });
      return;
    }
    applyMonthThemeTitle(month, cleanTitle);
  };

  const handleResetMonthThemeTitle = (month: number) => {
    const nextState = updateAnnualMonthAssignment(annualPlanning, planningYear, month, {
      customThemeTitle: '',
    });
    onUpdateAnnualPlanning(nextState);
    setEditingMonthTheme(null);
  };

  const handleCreateNewTheme = (e: FormEvent) => {
    e.preventDefault();
    if (!newThemeTitle.trim()) return;
    const { state: nextState, createdTheme } = addAnnualTheme(annualPlanning, newThemeTitle, {
      title: newThemeStudyTitle,
      bibleRef: newThemeBibleRef,
      description: newThemeDescription,
      objective: newThemeObjective,
    });
    if (!createdTheme) return;
    onUpdateAnnualPlanning(nextState);
    setNewThemeTitle('');
    setNewThemeStudyTitle('');
    setNewThemeBibleRef('');
    setNewThemeDescription('');
    setNewThemeObjective('');
    setNewThemeModalOpen(false);
    announce(`Tema "${createdTheme.number}. ${createdTheme.title}" adicionado à biblioteca.`);
  };

  const handleOpenManageTheme = (theme: AnnualThemeLibraryItem) => {
    setManageThemeId(theme.id);
    setThemeTitleEditDraft(theme.title);
    setEditingStudyId(null);
    setNewStudyOpen(false);
    setManageError(null);
  };

  const handleSaveManagedThemeTitle = () => {
    if (!managedTheme || !themeTitleEditDraft.trim()) return;
    const nextState = updateAnnualThemeTitle(annualPlanning, managedTheme.id, themeTitleEditDraft);
    onUpdateAnnualPlanning(nextState);
    announce('Nome do tema atualizado na biblioteca.');
  };

  const handleDeleteManagedTheme = () => {
    if (!managedTheme) return;
    const result = deleteAnnualTheme(annualPlanning, managedTheme.id);
    if (!result.deleted) {
      setManageError(result.reason ?? 'Não foi possível excluir este tema.');
      return;
    }
    onUpdateAnnualPlanning(result.state);
    setManageThemeId(null);
    announce('Tema personalizado excluído da biblioteca.');
  };

  const handleStartEditStudy = (study: AnnualStudySuggestion) => {
    setEditingStudyId(study.id);
    setStudyEditDraft({
      title: study.title,
      bibleRef: study.bibleRef,
      description: study.description,
      objective: study.objective,
    });
    setManageError(null);
  };

  const handleSaveEditStudy = (studyId: string) => {
    if (!managedTheme || !studyEditDraft.title.trim()) return;
    const nextState = updateStudyInAnnualTheme(
      annualPlanning,
      managedTheme.id,
      studyId,
      studyEditDraft
    );
    onUpdateAnnualPlanning(nextState);
    setEditingStudyId(null);
    announce('Sugestão de estudo atualizada.');
  };

  const handleAddStudyToManagedTheme = (e: FormEvent) => {
    e.preventDefault();
    if (!managedTheme || !newStudyDraft.title.trim()) return;
    const { state: nextState, createdStudy } = addStudyToAnnualTheme(
      annualPlanning,
      managedTheme.id,
      newStudyDraft
    );
    if (!createdStudy) return;
    onUpdateAnnualPlanning(nextState);
    setNewStudyDraft({ title: '', bibleRef: '', description: '', objective: '' });
    setNewStudyOpen(false);
    announce('Nova sugestão de estudo adicionada ao tema.');
  };

  const handleDeleteStudy = (studyId: string) => {
    if (!managedTheme) return;
    const result = deleteStudyFromAnnualTheme(annualPlanning, managedTheme.id, studyId);
    if (!result.deleted) {
      setManageError(result.reason ?? 'Não foi possível excluir este estudo.');
      return;
    }
    onUpdateAnnualPlanning(result.state);
    setManageError(null);
    announce('Sugestão de estudo removida.');
  };

  const handleReorderStudy = (studyId: string, direction: 'up' | 'down') => {
    if (!managedTheme) return;
    const nextState = reorderAnnualThemeStudies(
      annualPlanning,
      managedTheme.id,
      studyId,
      direction
    );
    onUpdateAnnualPlanning(nextState);
  };

  const handleToggleFormMode = (mode: 'monthly' | 'annual') => {
    setFormMode((prev) => (prev === mode ? 'none' : mode));
  };

  const handleOpenMonthDirectly = (month: number) => {
    setSelectedMonth(month);
    setFormMode('monthly');
  };

  const executeSaveMonth = (month: number) => {
    const nextState = saveAnnualMonthAssignment(annualPlanning, planningYear, month);
    onUpdateAnnualPlanning(nextState);
    const snapKey = `${planningYear}:${month}`;
    setMonthSnapshots((prev) => {
      if (!(snapKey in prev)) return prev;
      const next = { ...prev };
      delete next[snapKey];
      return next;
    });
    if (editingMonthTheme === month) {
      setEditingMonthTheme(null);
    }
    if (expandedStudyKey?.startsWith(`${month}:`)) {
      setExpandedStudyKey(null);
    }
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    announce(
      `${monthName} (${planningYear}) salvo e protegido até novo planejamento ou clique em "Editar mês".`
    );
  };

  const handleSaveMonth = (month: number) => {
    const resolved = resolveAnnualMonthDisplay(annualPlanning, planningYear, month);
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    const conflictItems: DuplicateGuardItem[] = [];

    const themeDupes = findDuplicateMonthThemeUsage(annualPlanning, planningYear, month, {
      themeId: resolved.themeId,
      themeTitle: resolved.themeTitle,
    });
    if (themeDupes.length > 0) {
      conflictItems.push({
        badge: 'Tema do mês repetido',
        text: resolved.themeTitle,
        detail: `Também usado em: ${themeDupes.map((m) => m.monthName).join(', ')}`,
      });
    }

    for (const studyItem of resolved.studies) {
      if (normalizeAnnualItemActivityType(studyItem.activityType) !== 'study') continue;
      if (normalizeDuplicateTextKey(studyItem.title).length < 3) continue;
      const devDupes = findDuplicateDevotionalUsage(
        annualPlanning,
        planningYear,
        month,
        studyItem.id,
        { title: studyItem.title, suggestionId: studyItem.suggestionId }
      );
      if (devDupes.length > 0) {
        conflictItems.push({
          badge: `Encontro ${String(studyItem.order).padStart(2, '0')} · Devocional repetido`,
          text: studyItem.title.trim(),
          detail: `Também em: ${devDupes
            .map((m) => `${m.monthName} (Encontro ${String(m.order).padStart(2, '0')})`)
            .join(', ')}`,
        });
      }
    }

    if (conflictItems.length > 0) {
      setDuplicatePrompt({
        title: `Conteúdo repetido em ${monthName}`,
        description: `Antes de salvar ${monthName} (${planningYear}), identificamos tema do mês ou devocional repetido. Deseja alterar antes de salvar ou manter assim?`,
        items: conflictItems,
        changeLabel: 'Alterar antes de salvar',
        keepLabel: 'Manter e salvar mês',
        onKeepChoice: () => executeSaveMonth(month),
      });
      return;
    }

    executeSaveMonth(month);
  };

  const handleStartEditMonth = (month: number) => {
    const currentAssignment = annualPlanning.years[String(planningYear)]?.months[month];
    if (currentAssignment?.isSaved) {
      const snapKey = `${planningYear}:${month}`;
      setMonthSnapshots((prev) => ({
        ...prev,
        [snapKey]: {
          ...currentAssignment,
          studies: currentAssignment.studies?.map((item) => ({ ...item })),
          preservedStudies: currentAssignment.preservedStudies?.map((item) => ({ ...item })),
        },
      }));
    }
    const nextState = unlockAnnualMonthAssignment(annualPlanning, planningYear, month);
    onUpdateAnnualPlanning(nextState);
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    announce(`${monthName} (${planningYear}) aberto para edição.`);
  };

  const handleCancelEditMonth = (month: number) => {
    const snapKey = `${planningYear}:${month}`;
    const snapshot = monthSnapshots[snapKey];
    if (!snapshot) return;
    const nextState = restoreAnnualMonthAssignment(annualPlanning, planningYear, month, snapshot);
    onUpdateAnnualPlanning(nextState);
    setMonthSnapshots((prev) => {
      const next = { ...prev };
      delete next[snapKey];
      return next;
    });
    if (editingMonthTheme === month) {
      setEditingMonthTheme(null);
    }
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    announce(`Edição de ${monthName} (${planningYear}) cancelada; dados salvos preservados.`);
  };

  const isCurrentCalendarYear = planningYear === activeCalendarYear;

  const renderMonthRow = ({
    month,
    code,
    name,
  }: {
    month: number;
    code: string;
    name: string;
  }) => {
    const yearPlan = annualPlanning.years[String(planningYear)];
    const assignment = yearPlan?.months[month];
    const resolved = resolveAnnualMonthDisplay(annualPlanning, planningYear, month);
    const selectedTheme =
      annualPlanning.themes.find((t) => t.id === resolved.themeId) ?? annualPlanning.themes[0];
    const isMonthSaved = resolved.isSaved;
    const savedAtLabel = formatSavedTimestamp(resolved.savedAt);
    const snapKey = `${planningYear}:${month}`;
    const hasCancelSnapshot = Boolean(monthSnapshots[snapKey]);
    const isEditingThemeName = editingMonthTheme === month;
    const hasCustomThemeTitle = Boolean(assignment?.customThemeTitle?.trim());
    const activeFrequency = resolved.studyFrequency;
    const activeFrequencyLabel =
      MONTHLY_STUDY_FREQUENCY_OPTIONS.find((opt) => opt.id === activeFrequency)?.label ?? null;
    const monthStudies = resolved.studies;
    const daysInMonth = new Date(planningYear, month, 0).getDate();
    const isLongList = monthStudies.length > COLLAPSED_STUDIES_PREVIEW + 1;
    const isMonthListExpanded = Boolean(expandedLongMonths[month]);
    const visibleStudies =
      isLongList && !isMonthListExpanded
        ? monthStudies.slice(0, COLLAPSED_STUDIES_PREVIEW)
        : monthStudies;

    const monthThemeDup = findDuplicateMonthThemeUsage(annualPlanning, planningYear, month, {
      themeId: resolved.themeId,
      themeTitle: resolved.themeTitle,
    });

    // PROTECTED READ-ONLY VIEW (once saved, stays protected until new planning or "Editar mês")
    if (isMonthSaved) {
      return (
        <div
          key={month}
          data-testid={`annual-plan-month-row-${code}`}
          data-month-saved="true"
          className="grid grid-cols-1 gap-4 bg-[#fcfaf4]/70 p-4 transition-colors sm:p-5 lg:grid-cols-12 lg:gap-0 dark:bg-[#0f0e0a]"
        >
          {/* COLUMN 1: 1. TEMA DO MÊS (Read-Only Saved Card) */}
          <div className="space-y-3 lg:col-span-4 lg:pr-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs font-bold text-[#9a6f18] tabular-nums dark:text-[#d9b24c]">
                  {code}
                </span>
                <span className="font-serif text-lg font-bold text-[#1e1b14] dark:text-[#f5dc8e]">
                  {name}
                </span>
              </div>

              <span
                data-testid={`annual-month-saved-badge-${code}`}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-600/35 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-700/45 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Salvo</span>
              </span>
            </div>

            <div className="rounded-xl border border-[#e3d7bd] bg-white p-3.5 dark:border-[#332912] dark:bg-[#141109]">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8a6012] dark:text-[#d9b24c]">
                1. Tema do Mês
              </p>
              <p className="mt-1 font-serif text-sm font-bold leading-snug text-[#1e1b14] dark:text-[#f5dc8e]">
                {resolved.themeTitle}
              </p>
              <p className="mt-1 text-[11px] text-[#6b6050] dark:text-[#a89e8a]">
                {hasCustomThemeTitle
                  ? `Personalizado · Base nº ${selectedTheme?.number}`
                  : `Tema nº ${selectedTheme?.number}`}
              </p>

              {monthThemeDup.length > 0 && (
                <div
                  data-testid={`annual-theme-dup-notice-${code}`}
                  className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-500/45 bg-amber-50/80 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-600/45 dark:bg-amber-950/35 dark:text-amber-200"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    Tema repetido em{' '}
                    <strong>{monthThemeDup.map((c) => c.monthName).join(', ')}</strong>.
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => handleStartEditMonth(month)}
                data-testid={`annual-edit-month-${code}`}
                aria-label={`Editar mês ${name}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#9a6f18] bg-[#faf7f0] px-3.5 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:bg-[#9a6f18] hover:text-white dark:border-[#d9b24c] dark:bg-[#1a150a] dark:text-[#f5dc8e] dark:hover:bg-[#d9b24c] dark:hover:text-black"
              >
                <Edit3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Editar mês</span>
              </button>

              {savedAtLabel && (
                <span className="text-[11px] text-[#7c705c] tabular-nums dark:text-[#9c917c]">
                  Salvo em {savedAtLabel}
                </span>
              )}
            </div>
          </div>

          {/* COLUMN 2: 2. ENCONTROS E COMEMORAÇÕES (Read-Only Saved Summary) */}
          <div className="space-y-3 border-t border-[#ece2cc] pt-3.5 lg:col-span-8 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0 dark:border-[#2c2310]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                <span className="font-bold uppercase tracking-wider text-[#7a540e] dark:text-[#d9b24c]">
                  2. Encontros e Comemorações
                </span>
                <span className="text-[#9a8e7a] dark:text-[#7f745e]">·</span>
                <span
                  data-testid={`annual-study-count-${code}`}
                  className="font-semibold text-[#1e1b14] tabular-nums dark:text-[#f5dc8e]"
                >
                  {monthStudies.length}{' '}
                  {monthStudies.length === 1 ? 'encontro' : 'encontros'}
                </span>
                {activeFrequencyLabel && (
                  <>
                    <span className="text-[#9a8e7a] dark:text-[#7f745e]">·</span>
                    <span className="font-medium text-[#6b6050] dark:text-[#a89e8a]">
                      {activeFrequencyLabel}
                    </span>
                  </>
                )}
              </div>

              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                Salvo e protegido
              </span>
            </div>

            <div className="space-y-2.5" data-testid={`annual-studies-list-${code}`}>
              {visibleStudies.map((studyItem) => {
                const orderLabel = String(studyItem.order).padStart(2, '0');
                const activityType = normalizeAnnualItemActivityType(studyItem.activityType);
                const typeMeta =
                  ANNUAL_ACTIVITY_TYPE_OPTIONS.find((o) => o.id === activityType) ??
                  ANNUAL_ACTIVITY_TYPE_OPTIONS[0];
                const formattedDate = formatIsoDateBr(studyItem.scheduledDate);
                const birthdayScope = studyItem.birthdayScope ?? 'mensal';
                const birthdayMonths =
                  activityType === 'birthday'
                    ? getBirthdayCelebrationMonthsForScope(
                        month,
                        birthdayScope,
                        studyItem.birthdayMonths
                      )
                    : [];
                const matchingBirthdays =
                  activityType === 'birthday'
                    ? birthdays.filter((b) => birthdayMonths.includes(b.month))
                    : [];
                const devotionalDup =
                  activityType === 'study' && studyItem.title.trim()
                    ? findDuplicateDevotionalUsage(
                        annualPlanning,
                        planningYear,
                        month,
                        studyItem.id,
                        {
                          title: studyItem.title,
                          suggestionId: studyItem.suggestionId,
                        }
                      )
                    : null;

                const rowAccentClass =
                  activityType === 'birthday'
                    ? 'border-amber-500/40 bg-amber-50/35 dark:border-amber-600/35 dark:bg-[#191308]'
                    : activityType === 'fellowship'
                      ? 'border-emerald-600/35 bg-emerald-50/25 dark:border-emerald-700/35 dark:bg-[#0b1610]'
                      : activityType === 'other'
                        ? 'border-sky-600/35 bg-sky-50/25 dark:border-sky-700/35 dark:bg-[#0b1219]'
                        : 'border-[#e6dcc6] bg-white dark:border-[#2c2310] dark:bg-[#141109]';

                return (
                  <div
                    key={studyItem.id}
                    data-testid={`annual-study-row-${code}-${studyItem.order}`}
                    className={`rounded-xl border px-3.5 py-3 ${rowAccentClass}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#9a6f18] tabular-nums dark:text-[#d9b24c]">
                          {activityType === 'birthday' && (
                            <Cake className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          {activityType === 'fellowship' && (
                            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          {typeMeta.itemPrefix} {orderLabel}
                        </span>
                        <span className="text-[11px] font-medium text-[#7c705c] dark:text-[#a89e8a]">
                          {typeMeta.label}
                        </span>
                      </div>

                      {formattedDate && (
                        <span className="font-mono text-[11px] font-semibold text-[#5a5143] tabular-nums dark:text-[#d8cfb9]">
                          {formattedDate}
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-sm font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                      {studyItem.title.trim() || (
                        <span className="font-normal italic text-[#8c7f6a] dark:text-[#8c826e]">
                          Sem título definido
                        </span>
                      )}
                    </p>

                    {devotionalDup && devotionalDup.length > 0 && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          Devocional repetido em{' '}
                          {devotionalDup
                            .map((c) => `${c.monthName} (Encontro ${String(c.order).padStart(2, '0')})`)
                            .join(', ')}
                        </span>
                      </p>
                    )}

                    {studyItem.bibleRef.trim() && (
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-[#7a540e] dark:text-[#d9b24c]">
                        <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{studyItem.bibleRef}</span>
                      </p>
                    )}

                    {activityType === 'birthday' && matchingBirthdays.length > 0 && (
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#7a540e] dark:text-[#e5c97b]">
                        <Cake className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {matchingBirthdays
                            .slice(0, 4)
                            .map(
                              (b) =>
                                `${b.name} (${String(b.day).padStart(2, '0')}/${String(
                                  b.month
                                ).padStart(2, '0')})`
                            )
                            .join(', ')}
                          {matchingBirthdays.length > 4
                            ? ` e +${matchingBirthdays.length - 4}`
                            : ''}
                        </span>
                      </p>
                    )}

                    {(studyItem.description.trim() || studyItem.objective.trim()) && (
                      <div className="mt-1.5 space-y-0.5 text-[11px] text-[#5a5143] dark:text-[#bdb39c]">
                        {studyItem.description.trim() && <p>{studyItem.description}</p>}
                        {studyItem.objective.trim() && (
                          <p>
                            <strong className="font-semibold text-[#7a540e] dark:text-[#d9b24c]">
                              Objetivo:
                            </strong>{' '}
                            {studyItem.objective}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {isLongList && (
              <button
                type="button"
                onClick={() =>
                  setExpandedLongMonths((prev) => ({
                    ...prev,
                    [month]: !isMonthListExpanded,
                  }))
                }
                data-testid={`annual-expand-all-studies-${code}`}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#d6c8aa] bg-[#faf7f0]/60 px-3 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-[#faf7f0] dark:border-[#3e3115] dark:bg-[#141109] dark:text-[#d9b24c]"
              >
                {isMonthListExpanded ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Recolher lista de {name}</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    <span>
                      Mostrar todos os {monthStudies.length} encontros de {name} (+
                      {monthStudies.length - COLLAPSED_STUDIES_PREVIEW} ocultos)
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      );
    }

    // ACTIVE EDITING VIEW (unsaved month or unlocked via "Editar mês")
    return (
      <div
        key={month}
        data-testid={`annual-plan-month-row-${code}`}
        data-month-saved="false"
        className="grid grid-cols-1 gap-4 p-4 transition-colors sm:p-5 lg:grid-cols-12 lg:gap-0"
      >
        {/* COLUMN 1: 1. TEMA DO MÊS (single principal theme per month) */}
        <div className="space-y-3 lg:col-span-4 lg:pr-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-xs font-bold text-[#9a6f18] tabular-nums dark:text-[#d9b24c]">
                {code}
              </span>
              <span className="font-serif text-lg font-bold text-[#1e1b14] dark:text-[#f5dc8e]">
                {name}
              </span>
            </div>
            <span className="rounded-md bg-[#faf7f0] px-2 py-0.5 text-[11px] font-semibold text-[#9a6f18] dark:bg-[#1a150a] dark:text-[#d9b24c]">
              Em edição
            </span>
          </div>

          <div className="space-y-2 rounded-xl border border-[#e6dcc6] bg-[#faf7f0]/50 p-3 dark:border-[#2c2310] dark:bg-[#141109]/60">
            <label
              htmlFor={`month-theme-select-${code}`}
              className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#8a6012] dark:text-[#d9b24c]"
            >
              1. Tema do Mês
            </label>
            <select
              id={`month-theme-select-${code}`}
              data-testid={`annual-theme-select-${code}`}
              value={selectedTheme?.id ?? ''}
              onChange={(e) => handleSelectMonthTheme(month, e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-2 text-sm font-medium text-[#1e1b14] transition-colors focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e] dark:focus:border-[#d9b24c]"
            >
              {annualPlanning.themes.map((theme) => (
                <option
                  key={theme.id}
                  value={theme.id}
                  className="bg-white text-[#1e1b14] dark:bg-black dark:text-[#f5dc8e]"
                >
                  {theme.number}. {theme.title}
                </option>
              ))}
            </select>

            {monthThemeDup.length > 0 && (
              <div
                data-testid={`annual-theme-dup-notice-${code}`}
                className="flex items-start gap-1.5 rounded-lg border border-amber-500/45 bg-amber-50/90 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-600/45 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  Tema já utilizado em{' '}
                  <strong>{monthThemeDup.map((c) => c.monthName).join(', ')}</strong>.
                </span>
              </div>
            )}

            {/* Optional month-specific display title override */}
            {isEditingThemeName ? (
              <div className="flex flex-col gap-2 rounded-lg border border-[#dfd2b5] bg-white p-2.5 dark:border-[#3e3115] dark:bg-black">
                <label className="text-[11px] font-semibold text-[#7a540e] dark:text-[#d9b24c]">
                  Título exibido apenas em {name} ({planningYear})
                </label>
                <input
                  type="text"
                  value={monthThemeTitleDraft}
                  onChange={(e) => setMonthThemeTitleDraft(e.target.value)}
                  className="min-h-[36px] w-full rounded-md border border-[#cbb78c] bg-white px-2.5 py-1.5 text-xs font-medium text-[#14110c] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveMonthThemeTitle(month)}
                    className="inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-md bg-[#9a6f18] px-3 py-1 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                  >
                    <Save className="h-3 w-3" />
                    Aplicar
                  </button>
                  {hasCustomThemeTitle && (
                    <button
                      type="button"
                      onClick={() => handleResetMonthThemeTitle(month)}
                      className="inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-md border border-[#dfd2b5] px-2.5 py-1 text-xs font-medium text-[#5a5143] hover:bg-[#f2ead9] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Usar padrão
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingMonthTheme(null)}
                    className="inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs text-[#6b6050] hover:text-[#1e1b14] dark:text-[#a89e8a]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                <span className="text-[#6b6050] dark:text-[#a89e8a]">
                  {hasCustomThemeTitle ? (
                    <>
                      Personalizado:{' '}
                      <strong className="font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                        {resolved.themeTitle}
                      </strong>
                    </>
                  ) : (
                    <>
                      Tema nº {selectedTheme?.number} · {selectedTheme?.studies.length ?? 0}{' '}
                      sugestões
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => handleStartEditMonthThemeTitle(month, resolved.themeTitle)}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#8a6012] hover:underline dark:text-[#d9b24c]"
                >
                  <Edit3 className="h-3 w-3 shrink-0" />
                  <span>Personalizar</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* COLUMN 2: 2. ENCONTROS E COMEMORAÇÕES (frequency checkboxes + dynamic multi-study list) */}
        <div className="space-y-3 border-t border-[#ece2cc] pt-3.5 lg:col-span-8 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0 dark:border-[#2c2310]">
          {/* Section Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
              <span className="font-bold uppercase tracking-wider text-[#7a540e] dark:text-[#d9b24c]">
                2. Encontros e Comemorações
              </span>
              <span className="text-[#9a8e7a] dark:text-[#7f745e]">·</span>
              <span
                data-testid={`annual-study-count-${code}`}
                className="font-semibold text-[#1e1b14] tabular-nums dark:text-[#f5dc8e]"
              >
                {monthStudies.length}{' '}
                {monthStudies.length === 1 ? 'encontro' : 'encontros'}
              </span>
              <span className="text-[#6b6050] tabular-nums dark:text-[#a89e8a]">
                ({resolved.filledStudiesCount}{' '}
                {resolved.filledStudiesCount === 1 ? 'preenchido' : 'preenchidos'})
              </span>
            </div>

            {selectedTheme && (
              <button
                type="button"
                onClick={() => handleOpenManageTheme(selectedTheme)}
                data-testid={`manage-theme-studies-${code}`}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-2.5 py-1 text-[11px] font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>Sugestões do tema</span>
              </button>
            )}
          </div>

          {/* Frequency Selector Panel */}
          <div className="rounded-xl border border-[#e6dcc6] bg-[#faf7f0]/75 p-3 dark:border-[#2c2310] dark:bg-[#141109]/80">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3.5 sm:gap-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6b6050] dark:text-[#a89e8a]">
                Frequência:
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-1.5">
                {MONTHLY_STUDY_FREQUENCY_OPTIONS.map((opt) => {
                  const isChecked = activeFrequency === opt.id;
                  return (
                    <label
                      key={opt.id}
                      title={opt.helper}
                      className={`inline-flex min-h-[34px] cursor-pointer select-none items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors sm:min-h-0 sm:border-transparent sm:px-1.5 sm:py-0.5 ${
                        isChecked
                          ? 'border-[#9a6f18]/45 bg-white font-semibold text-[#7a540e] sm:bg-transparent dark:border-[#d9b24c]/45 dark:bg-black dark:text-[#f5dc8e] dark:sm:bg-transparent'
                          : 'border-[#e6dcc6]/80 bg-white/60 font-medium text-[#5a5143] hover:text-[#1e1b14] sm:bg-transparent dark:border-[#2c2310] dark:bg-black/40 dark:text-[#bdb39c] dark:hover:text-[#f5dc8e] dark:sm:bg-transparent'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        data-testid={`annual-freq-${code}-${opt.id}`}
                        onChange={() => handleSelectFrequency(month, opt.id)}
                        className="h-3.5 w-3.5 rounded border-[#bfa878] text-[#9a6f18] accent-[#9a6f18] focus:ring-[#9a6f18] dark:border-[#5e4a1f] dark:accent-[#d9b24c]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>

              {activeFrequency === 'personalizado' && (
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5a5143] sm:ml-auto dark:text-[#d8cfb9]">
                  <span>Qtd:</span>
                  <input
                    type="number"
                    min={1}
                    max={daysInMonth}
                    value={monthStudies.length}
                    data-testid={`annual-custom-count-${code}`}
                    aria-label={`Quantidade personalizada de encontros em ${name}`}
                    onChange={(e) => handleChangeCustomCount(month, e.target.value)}
                    className="min-h-[34px] w-16 rounded-md border border-[#d6c8aa] bg-white px-2 py-0.5 text-center text-xs font-semibold text-[#1e1b14] tabular-nums focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                  />
                </label>
              )}
            </div>

            {activeFrequency && (
              <p className="mt-2 text-[11px] text-[#6b6050] dark:text-[#a89e8a]">
                {activeFrequency === 'diario' &&
                  `Diário · ${monthStudies.length} dias reais em ${name}/${planningYear}.`}
                {activeFrequency === 'semanal' &&
                  `Semanal (${weekdayPluralLabel}) · ${monthStudies.length} ocorrências em ${name}/${planningYear}.`}
                {activeFrequency === 'quinzenal' &&
                  `Quinzenal (${weekdayPluralLabel}) · ${monthStudies.length} encontros a cada 15 dias em ${name}/${planningYear}.`}
                {activeFrequency === 'trimestral' &&
                  `Trimestral · 1 encontro principal de referência em ${name}/${planningYear}.`}
                {activeFrequency === 'personalizado' &&
                  `Personalizado · ${monthStudies.length} ${
                    monthStudies.length === 1 ? 'encontro configurado' : 'encontros configurados'
                  } para ${name}/${planningYear}.`}
              </p>
            )}
          </div>

          {/* Dynamic List of Studies, Celebrations & Activities */}
          <div className="space-y-2.5" data-testid={`annual-studies-list-${code}`}>
            {visibleStudies.map((studyItem, idx) => {
              const orderLabel = String(studyItem.order).padStart(2, '0');
              const detailKey = `${month}:${studyItem.id}`;
              const isItemExpanded = expandedStudyKey === detailKey;
              const activityType = normalizeAnnualItemActivityType(studyItem.activityType);
              const typeMeta =
                ANNUAL_ACTIVITY_TYPE_OPTIONS.find((o) => o.id === activityType) ??
                ANNUAL_ACTIVITY_TYPE_OPTIONS[0];
              const birthdayScope = studyItem.birthdayScope ?? 'mensal';
              const birthdayMonths =
                activityType === 'birthday'
                  ? getBirthdayCelebrationMonthsForScope(
                      month,
                      birthdayScope,
                      studyItem.birthdayMonths
                    )
                  : [];
              const matchingBirthdays =
                activityType === 'birthday'
                  ? birthdays.filter((b) => birthdayMonths.includes(b.month))
                  : [];
              const devotionalDup =
                activityType === 'study' && studyItem.title.trim()
                  ? findDuplicateDevotionalUsage(
                      annualPlanning,
                      planningYear,
                      month,
                      studyItem.id,
                      {
                        title: studyItem.title,
                        suggestionId: studyItem.suggestionId,
                      }
                    )
                  : null;

              const rowAccentClass =
                activityType === 'birthday'
                  ? 'border-amber-500/45 bg-amber-50/40 dark:border-amber-600/40 dark:bg-[#191308]'
                  : activityType === 'fellowship'
                    ? 'border-emerald-600/35 bg-emerald-50/30 dark:border-emerald-700/40 dark:bg-[#0b1610]'
                    : activityType === 'other'
                      ? 'border-sky-600/35 bg-sky-50/30 dark:border-sky-700/40 dark:bg-[#0b1219]'
                      : 'border-[#e6dcc6] bg-white dark:border-[#2c2310] dark:bg-[#110f0a]';

              return (
                <div
                  key={studyItem.id}
                  data-testid={`annual-study-row-${code}-${studyItem.order}`}
                  className={`rounded-xl border p-3 transition-colors focus-within:border-[#9a6f18]/70 dark:focus-within:border-[#d9b24c]/70 ${rowAccentClass}`}
                >
                  {/* Row 1: Encontro Badge + Quick Actions */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold uppercase tracking-wider text-[#9a6f18] tabular-nums dark:text-[#d9b24c]">
                        {activityType === 'birthday' && (
                          <Cake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {activityType === 'fellowship' && (
                          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {typeMeta.itemPrefix} {orderLabel}
                      </span>

                      {devotionalDup && devotionalDup.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                          Repetido
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleReorderStudyItem(month, studyItem.id, 'up')}
                        title="Mover para cima"
                        aria-label={`Mover item ${orderLabel} de ${name} para cima`}
                        data-testid={`annual-study-up-${code}-${studyItem.order}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-[#6b6050] transition-colors hover:border-[#dfd2b5] hover:bg-[#faf7f0] hover:text-[#1e1b14] disabled:opacity-30 dark:text-[#a89e8a] dark:hover:border-[#3e3115] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === monthStudies.length - 1}
                        onClick={() => handleReorderStudyItem(month, studyItem.id, 'down')}
                        title="Mover para baixo"
                        aria-label={`Mover item ${orderLabel} de ${name} para baixo`}
                        data-testid={`annual-study-down-${code}-${studyItem.order}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-[#6b6050] transition-colors hover:border-[#dfd2b5] hover:bg-[#faf7f0] hover:text-[#1e1b14] disabled:opacity-30 dark:text-[#a89e8a] dark:hover:border-[#3e3115] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedStudyKey(isItemExpanded ? null : detailKey)}
                        data-testid={`annual-study-details-btn-${code}-${studyItem.order}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-transparent px-2 text-[11px] font-semibold text-[#5a5143] transition-colors hover:border-[#dfd2b5] hover:bg-[#faf7f0] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:border-[#3e3115] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]"
                      >
                        {isItemExpanded ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden sm:inline">Fechar</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden sm:inline">Detalhes</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveStudyItem(month, studyItem.id)}
                        title={
                          monthStudies.length > 1
                            ? 'Remover este item'
                            : 'Limpar campos deste item'
                        }
                        aria-label={`Remover item ${orderLabel} de ${name}`}
                        data-testid={`annual-study-remove-${code}-${studyItem.order}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-[#7c6d56] transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:text-[#a89e8a] dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Type + Date (2 clear labeled columns) */}
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#7c705c] dark:text-[#a89e8a]">
                        Tipo de programação
                      </label>
                      <select
                        aria-label={`Tipo de programação do dia ${orderLabel} de ${name}`}
                        data-testid={`annual-item-type-${code}-${studyItem.order}`}
                        value={activityType}
                        onChange={(e) =>
                          handleChangeItemActivityType(
                            month,
                            studyItem.id,
                            e.target.value as AnnualItemActivityType
                          )
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#cbb78c] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#14110c] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
                      >
                        {ANNUAL_ACTIVITY_TYPE_OPTIONS.map((opt) => (
                          <option
                            key={opt.id}
                            value={opt.id}
                            className="bg-white text-[#1e1b14] dark:bg-black dark:text-[#f5dc8e]"
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#7c705c] dark:text-[#a89e8a]">
                        Data prevista
                      </label>
                      <input
                        type="date"
                        value={studyItem.scheduledDate ?? ''}
                        onChange={(e) =>
                          handleUpdateStudyItemField(month, studyItem.id, {
                            scheduledDate: e.target.value,
                          })
                        }
                        aria-label={`Data prevista do item ${orderLabel} de ${name}`}
                        data-testid={`annual-study-date-${code}-${studyItem.order}`}
                        className="min-h-[38px] w-full rounded-lg border border-[#cbb78c] bg-white px-2.5 py-1.5 text-xs font-medium text-[#14110c] tabular-nums focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
                      />
                    </div>
                  </div>

                  {/* Row 3: Title Input + Contextual Selector by Activity Type */}
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-7">
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#7c705c] dark:text-[#a89e8a]">
                        {activityType === 'study' ? 'Tema do devocional' : 'Título da atividade'}
                      </label>
                      <input
                        type="text"
                        value={studyItem.title}
                        onChange={(e) =>
                          handleUpdateStudyItemField(month, studyItem.id, {
                            title: e.target.value,
                          })
                        }
                        onBlur={() =>
                          handleBlurDevotionalTitle(
                            month,
                            studyItem.id,
                            studyItem.title,
                            activityType
                          )
                        }
                        placeholder={
                          activityType === 'birthday'
                            ? 'Ex.: Comemoração dos Aniversariantes...'
                            : activityType === 'fellowship'
                              ? 'Ex.: Jantar Especial dos Casais, Confraternização...'
                              : activityType === 'other'
                                ? 'Ex.: Vigília de Oração, Visita Pastoral, Retiro...'
                                : `Tema do Encontro ${orderLabel} (opcional)...`
                        }
                        aria-label={`Título do item ${orderLabel} de ${name}`}
                        data-testid={`annual-study-title-${code}-${studyItem.order}`}
                        className="min-h-[38px] w-full rounded-lg border border-[#d6c8aa] bg-white px-2.5 py-1.5 text-sm text-[#1e1b14] placeholder:text-[#9c907b] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e] dark:placeholder:text-[#6f6552] dark:focus:border-[#d9b24c]"
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#7c705c] dark:text-[#a89e8a]">
                        {activityType === 'study'
                          ? 'Sugestão do tema'
                          : activityType === 'birthday'
                            ? 'Período celebrado'
                            : activityType === 'fellowship'
                              ? 'Modelo rápido'
                              : 'Categoria'}
                      </label>
                      {activityType === 'study' && (
                        <select
                          aria-label={`Escolher sugestão bíblica para Encontro ${orderLabel} de ${name}`}
                          data-testid={`annual-study-pick-${code}-${studyItem.order}`}
                          value={studyItem.suggestionId ?? ''}
                          onChange={(e) =>
                            handlePickStudySuggestion(month, studyItem.id, e.target.value)
                          }
                          className="min-h-[38px] w-full rounded-lg border border-[#cbb78c] bg-white px-2.5 py-1.5 text-xs font-medium text-[#14110c] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
                        >
                          <option value="">Escolher sugestão...</option>
                          {(selectedTheme?.studies ?? []).map((suggestion, sIdx) => (
                            <option
                              key={suggestion.id}
                              value={suggestion.id}
                              className="bg-white text-[#1e1b14] dark:bg-black dark:text-[#f5dc8e]"
                            >
                              {sIdx + 1}. {suggestion.title}
                            </option>
                          ))}
                        </select>
                      )}

                      {activityType === 'birthday' && (
                        <select
                          aria-label={`Período dos aniversariantes comemorados no item ${orderLabel} de ${name}`}
                          data-testid={`annual-birthday-scope-${code}-${studyItem.order}`}
                          value={birthdayScope}
                          onChange={(e) =>
                            handleChangeBirthdayScope(
                              month,
                              studyItem.id,
                              e.target.value as AnnualBirthdayCelebrationScope
                            )
                          }
                          className="min-h-[38px] w-full rounded-lg border border-amber-500/45 bg-white px-2.5 py-1.5 text-xs font-medium text-[#7a540e] focus:border-[#9a6f18] focus:outline-none dark:border-amber-600/45 dark:bg-black dark:text-[#f5dc8e]"
                        >
                          {ANNUAL_BIRTHDAY_SCOPE_OPTIONS.map((scopeOpt) => (
                            <option
                              key={scopeOpt.id}
                              value={scopeOpt.id}
                              className="bg-white text-[#1e1b14] dark:bg-black dark:text-[#f5dc8e]"
                            >
                              {scopeOpt.label}
                            </option>
                          ))}
                        </select>
                      )}

                      {activityType === 'fellowship' && (
                        <select
                          aria-label={`Sugestão de comemoração para item ${orderLabel} de ${name}`}
                          data-testid={`annual-fellowship-pick-${code}-${studyItem.order}`}
                          value={
                            ANNUAL_FELLOWSHIP_PRESETS.includes(studyItem.title)
                              ? studyItem.title
                              : ''
                          }
                          onChange={(e) => {
                            if (!e.target.value) return;
                            handleUpdateStudyItemField(month, studyItem.id, {
                              title: e.target.value,
                            });
                          }}
                          className="min-h-[38px] w-full rounded-lg border border-emerald-600/35 bg-white px-2.5 py-1.5 text-xs text-[#2d4a37] focus:border-emerald-700 focus:outline-none dark:border-emerald-700/45 dark:bg-black dark:text-emerald-200"
                        >
                          <option value="">Escolher modelo...</option>
                          {ANNUAL_FELLOWSHIP_PRESETS.map((preset) => (
                            <option
                              key={preset}
                              value={preset}
                              className="bg-white text-[#1e1b14] dark:bg-black dark:text-[#f5dc8e]"
                            >
                              {preset}
                            </option>
                          ))}
                        </select>
                      )}

                      {activityType === 'other' && (
                        <select
                          aria-label={`Categoria da atividade para item ${orderLabel} de ${name}`}
                          data-testid={`annual-other-category-${code}-${studyItem.order}`}
                          value={studyItem.customCategoryId ?? ''}
                          onChange={(e) => {
                            const cat = selectableCategories.find((c) => c.id === e.target.value);
                            handleUpdateStudyItemField(month, studyItem.id, {
                              customCategoryId: e.target.value || undefined,
                              customActivityLabel: cat?.name || undefined,
                            });
                          }}
                          className="min-h-[38px] w-full rounded-lg border border-sky-600/35 bg-white px-2.5 py-1.5 text-xs text-[#1f3d56] focus:border-sky-700 focus:outline-none dark:border-sky-700/45 dark:bg-black dark:text-sky-200"
                        >
                          <option value="">Escolher categoria...</option>
                          {selectableCategories.map((cat) => (
                            <option
                              key={cat.id}
                              value={cat.id}
                              className="bg-white text-[#1e1b14] dark:bg-black dark:text-[#f5dc8e]"
                            >
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {/* Inline Duplicate Devotional Notice */}
                  {devotionalDup && devotionalDup.length > 0 && (
                    <div
                      data-testid={`annual-study-dup-notice-${code}-${studyItem.order}`}
                      className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-500/45 bg-amber-50/90 px-2.5 py-1.5 text-[11px] text-amber-900 dark:border-amber-600/45 dark:bg-amber-950/35 dark:text-amber-200"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>
                        Devocional repetido em{' '}
                        <strong>
                          {devotionalDup
                            .map((c) => `${c.monthName} (Encontro ${String(c.order).padStart(2, '0')})`)
                            .join(', ')}
                        </strong>
                        .
                      </span>
                    </div>
                  )}

                  {/* Custom months picker when Aniversariantes -> Personalizado */}
                  {activityType === 'birthday' && birthdayScope === 'personalizado' && (
                    <div
                      data-testid={`annual-birthday-custom-months-${code}-${studyItem.order}`}
                      className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-500/30 bg-white/80 px-2.5 py-2 dark:border-amber-700/35 dark:bg-black/60"
                    >
                      <span className="mr-1 text-[11px] font-semibold text-[#7a540e] dark:text-[#d9b24c]">
                        Meses celebrados:
                      </span>
                      {SHORT_MONTHS.map((label, mIdx) => {
                        const mNum = mIdx + 1;
                        const selected = birthdayMonths.includes(mNum);
                        return (
                          <label
                            key={label}
                            className={`inline-flex cursor-pointer select-none items-center gap-1 rounded px-1.5 py-0.5 text-[11px] transition-colors ${
                              selected
                                ? 'bg-[#9a6f18]/15 font-semibold text-[#7a540e] dark:bg-[#d9b24c]/20 dark:text-[#f5dc8e]'
                                : 'text-[#6b6050] hover:text-[#1e1b14] dark:text-[#a89e8a]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() =>
                                handleToggleCustomBirthdayMonth(
                                  month,
                                  studyItem.id,
                                  birthdayMonths,
                                  mNum
                                )
                              }
                              className="h-3 w-3 accent-[#9a6f18] dark:accent-[#d9b24c]"
                            />
                            <span>{label}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* Live Birthday Celebrants Preview */}
                  {activityType === 'birthday' && (
                    <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-[#7a540e] dark:text-[#e5c97b]">
                      <Cake className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        {matchingBirthdays.length > 0 ? (
                          <>
                            <strong className="tabular-nums">{matchingBirthdays.length}</strong>{' '}
                            {matchingBirthdays.length === 1
                              ? 'aniversariante no período:'
                              : 'aniversariantes no período:'}{' '}
                            {matchingBirthdays
                              .slice(0, 4)
                              .map(
                                (b) =>
                                  `${b.name} (${String(b.day).padStart(2, '0')}/${String(
                                    b.month
                                  ).padStart(2, '0')})`
                              )
                              .join(', ')}
                            {matchingBirthdays.length > 4
                              ? ` e +${matchingBirthdays.length - 4}`
                              : ''}
                          </>
                        ) : (
                          'Nenhum aniversariante cadastrado nos meses selecionados.'
                        )}
                      </span>
                    </div>
                  )}

                  {/* Compact Bible Reference preview (for study items) */}
                  {!isItemExpanded && activityType === 'study' && studyItem.bibleRef.trim() && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#7a540e] dark:text-[#d9b24c]">
                      <BookOpen className="h-3 w-3 shrink-0" />
                      <span className="truncate">{studyItem.bibleRef}</span>
                    </div>
                  )}

                  {/* Expandable Study Details */}
                  {isItemExpanded && (
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 rounded-lg border border-[#e6dcc6] bg-[#faf7f0] p-3 sm:grid-cols-2 dark:border-[#332912] dark:bg-black">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#7a540e] dark:text-[#d9b24c]">
                          Referência Bíblica
                        </label>
                        <input
                          type="text"
                          value={studyItem.bibleRef}
                          onChange={(e) =>
                            handleUpdateStudyItemField(month, studyItem.id, {
                              bibleRef: e.target.value,
                            })
                          }
                          placeholder="Ex.: Salmos 127:1; Efésios 5:21-33"
                          className="w-full rounded-md border border-[#d6c8aa] bg-white px-2.5 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#f5dc8e]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#7a540e] dark:text-[#d9b24c]">
                          Descrição Breve
                        </label>
                        <textarea
                          rows={2}
                          value={studyItem.description}
                          onChange={(e) =>
                            handleUpdateStudyItemField(month, studyItem.id, {
                              description: e.target.value,
                            })
                          }
                          placeholder="Resumo ou direcionamento deste encontro..."
                          className="w-full rounded-md border border-[#d6c8aa] bg-white px-2.5 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#f5dc8e]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#7a540e] dark:text-[#d9b24c]">
                          Objetivo Espiritual
                        </label>
                        <textarea
                          rows={2}
                          value={studyItem.objective}
                          onChange={(e) =>
                            handleUpdateStudyItemField(month, studyItem.id, {
                              objective: e.target.value,
                            })
                          }
                          placeholder="Aplicação prática para os casais..."
                          className="w-full rounded-md border border-[#d6c8aa] bg-white px-2.5 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#f5dc8e]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Expand/Collapse toggle for long lists (e.g. Diário with 28-31 studies) */}
          {isLongList && (
            <button
              type="button"
              onClick={() =>
                setExpandedLongMonths((prev) => ({
                  ...prev,
                  [month]: !isMonthListExpanded,
                }))
              }
              data-testid={`annual-expand-all-studies-${code}`}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#d6c8aa] bg-[#faf7f0]/60 px-3 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-[#faf7f0] dark:border-[#3e3115] dark:bg-[#141109] dark:text-[#d9b24c]"
            >
              {isMonthListExpanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span>Recolher lista de encontros de {name}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>
                    Mostrar todos os {monthStudies.length} encontros de {name} (+
                    {monthStudies.length - COLLAPSED_STUDIES_PREVIEW} ocultos)
                  </span>
                </>
              )}
            </button>
          )}

          {/* Footer Action: + Adicionar encontro ou atividade | Salvar mês (+ Cancelar edição) */}
          <div className="flex flex-col gap-2 border-t border-[#ece2cc]/70 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-[#2c2310]/80">
            <button
              type="button"
              onClick={() => handleAddStudyItem(month)}
              disabled={monthStudies.length >= daysInMonth}
              data-testid={`annual-add-study-${code}`}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3.5 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-[#f2ead9] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto dark:border-[#3e3115] dark:bg-[#141109] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Adicionar encontro ou atividade</span>
            </button>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              {hasCancelSnapshot && (
                <button
                  type="button"
                  onClick={() => handleCancelEditMonth(month)}
                  data-testid={`annual-cancel-edit-month-${code}`}
                  aria-label={`Cancelar edição de ${name}`}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#5a5143] transition-colors hover:bg-[#f2ead9] sm:flex-none dark:border-[#3e3115] dark:bg-black dark:text-[#c8bfa8] dark:hover:bg-[#1a150a]"
                >
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Cancelar</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleSaveMonth(month)}
                data-testid={`annual-save-month-${code}`}
                aria-label={`Salvar mês ${name}`}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#7a540e] sm:flex-none dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Salvar mês</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const selectedMonthMeta =
    ANNUAL_MONTH_NAMES.find((item) => item.month === selectedMonth) ?? ANNUAL_MONTH_NAMES[0];

  return (
    <section
      aria-label="Planejamento Anual – Temas, Estudos e Comemorações"
      data-testid="guide-annual-plan-section"
      className="space-y-3"
    >
      {/* Compact Direct Year & Library Utility Row */}
      <div className="flex flex-col gap-2.5 px-0.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
          <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-white px-2.5 py-1 text-xs font-medium text-[#5a5143] dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#d8cfb9]">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
            <span>Ano:</span>
            <select
              aria-label="Selecionar ano de planejamento"
              data-testid="annual-plan-year-select"
              value={planningYear}
              onChange={(e) => onChangePlanningYear(Number(e.target.value))}
              className="bg-transparent font-bold text-[#1e1b14] tabular-nums focus:outline-none dark:text-[#f5dc8e]"
            >
              {availableYears.map((yr) => (
                <option
                  key={yr}
                  value={yr}
                  className="bg-white text-[#1e1b14] dark:bg-black dark:text-[#f5dc8e]"
                >
                  {yr}
                  {yr === activeCalendarYear ? ' (Ativo)' : ''}
                </option>
              ))}
            </select>
          </label>

          <span className="tabular-nums">
            <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
              {savedMonthsCount}/12
            </strong>{' '}
            salvos ·{' '}
            <strong className="font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
              {totalPlannedYearStudies.totalFilled}
            </strong>
            /{totalPlannedYearStudies.totalSlots} encontros
          </span>

          {yearDuplicates.totalConflicts > 0 && (
            <button
              type="button"
              onClick={() => {
                if (yearDuplicates.firstConflictMonth) {
                  handleOpenMonthDirectly(yearDuplicates.firstConflictMonth);
                }
              }}
              data-testid="annual-duplicates-summary-btn"
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-amber-500/60 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-600/60 dark:bg-amber-950/45 dark:text-amber-200 dark:hover:bg-amber-950/70"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                {yearDuplicates.totalConflicts}{' '}
                {yearDuplicates.totalConflicts === 1 ? 'repetido' : 'repetidos'} · Revisar
              </span>
            </button>
          )}

          {!isCurrentCalendarYear && (
            <button
              type="button"
              onClick={() => {
                onActivateYearOnCalendar(planningYear);
                announce(`Calendário principal atualizado para ${planningYear}.`);
              }}
              data-testid="annual-plan-activate-year-btn"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#9a6f18] bg-[#faf7f0] px-2.5 text-xs font-semibold text-[#7a540e] hover:bg-[#f2ead9] dark:border-[#d9b24c] dark:bg-[#1a150a] dark:text-[#f5dc8e]"
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>Ativar {planningYear}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={handleOpenNewYearModal}
            data-testid="annual-plan-new-year-btn"
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#f5dc8e]"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Novo ano</span>
          </button>

          <button
            type="button"
            onClick={() => setNewThemeModalOpen(true)}
            data-testid="annual-plan-new-theme-btn"
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-[#faf7f0] px-3 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-[#141109] dark:text-[#f5dc8e]"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Novo tema</span>
          </button>
        </div>
      </div>

      {/* Suspended / Expandable Form Mode Selector (Mês por mês | Anual) */}
      <div
        data-testid="annual-form-mode-bar"
        className="flex flex-col gap-3 rounded-2xl border border-[#dfd2b5] bg-white px-4 py-3.5 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-[#3e3115] dark:bg-[#0d0d0d]"
      >
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7a540e] dark:text-[#d9b24c]">
            Planejamento de Temas e Encontros
          </p>
          <p className="mt-0.5 text-xs text-[#6b6050] dark:text-[#a89e8a]">
            {formMode === 'none'
              ? 'Formulário suspenso — escolha Mês por mês ou Anual para editar.'
              : formMode === 'monthly'
                ? `Editando ${selectedMonthMeta.name} de ${planningYear}.`
                : `Exibindo todos os 12 meses de ${planningYear}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex min-h-[40px] flex-1 cursor-pointer select-none items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-none ${
              formMode === 'monthly'
                ? 'border-[#9a6f18] bg-[#faf7f0] text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1a150a] dark:text-[#f5dc8e]'
                : 'border-[#dfd2b5] bg-white text-[#5a5143] hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-black dark:text-[#d8cfb9] dark:hover:border-[#d9b24c]'
            }`}
          >
            <input
              type="checkbox"
              checked={formMode === 'monthly'}
              onChange={() => handleToggleFormMode('monthly')}
              data-testid="annual-form-mode-monthly"
              className="h-4 w-4 rounded border-[#bfa878] accent-[#9a6f18] focus:ring-[#9a6f18] dark:border-[#5e4a1f] dark:accent-[#d9b24c]"
            />
            <span>Mês por mês</span>
          </label>

          <label
            className={`inline-flex min-h-[40px] flex-1 cursor-pointer select-none items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-none ${
              formMode === 'annual'
                ? 'border-[#9a6f18] bg-[#faf7f0] text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1a150a] dark:text-[#f5dc8e]'
                : 'border-[#dfd2b5] bg-white text-[#5a5143] hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-black dark:text-[#d8cfb9] dark:hover:border-[#d9b24c]'
            }`}
          >
            <input
              type="checkbox"
              checked={formMode === 'annual'}
              onChange={() => handleToggleFormMode('annual')}
              data-testid="annual-form-mode-annual"
              className="h-4 w-4 rounded border-[#bfa878] accent-[#9a6f18] focus:ring-[#9a6f18] dark:border-[#5e4a1f] dark:accent-[#d9b24c]"
            />
            <span>Anual (12 meses)</span>
          </label>

          {formMode !== 'none' && (
            <button
              type="button"
              onClick={() => setFormMode('none')}
              data-testid="annual-form-collapse-btn"
              className="inline-flex min-h-[40px] items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 py-1.5 text-xs font-semibold text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#141109] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
            >
              <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Recolher</span>
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {statusMessage}
        </div>
      )}

      {/* SUSPENDED OVERVIEW: Compact 12-Month Summary Grid */}
      {formMode === 'none' && (
        <div
          data-testid="annual-form-suspended-overview"
          className="rounded-2xl border border-[#dfd2b5] bg-white p-3.5 shadow-xs sm:p-4 dark:border-[#3e3115] dark:bg-[#0d0d0d]"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7a540e] dark:text-[#d9b24c]">
              Resumo dos 12 Meses ({planningYear})
            </span>
            <span className="text-[11px] text-[#6b6050] dark:text-[#a89e8a]">
              Toque em um mês para editar
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {ANNUAL_MONTH_NAMES.map(({ month, code, name }) => {
              const resolved = resolveAnnualMonthDisplay(annualPlanning, planningYear, month);
              const hasThemeConflict = yearDuplicates.duplicateThemes.some((d) =>
                d.months.some((m) => m.month === month)
              );
              const hasDevConflict = yearDuplicates.duplicateDevotionals.some((d) =>
                d.occurrences.some((o) => o.month === month)
              );
              const hasConflict = hasThemeConflict || hasDevConflict;

              return (
                <button
                  key={month}
                  type="button"
                  onClick={() => handleOpenMonthDirectly(month)}
                  data-testid={`annual-overview-month-card-${code}`}
                  className={`flex min-h-[82px] flex-col items-start justify-between rounded-xl border p-3 text-left transition-colors ${
                    hasConflict
                      ? 'border-amber-500/60 bg-amber-50/50 hover:border-amber-600 dark:border-amber-600/50 dark:bg-amber-950/20'
                      : resolved.isSaved
                        ? 'border-emerald-600/35 bg-emerald-50/35 hover:border-emerald-600 dark:border-emerald-800/50 dark:bg-emerald-950/20 dark:hover:border-emerald-600'
                        : 'border-[#e6dcc6] bg-[#faf7f0]/60 hover:border-[#9a6f18] dark:border-[#2c2310] dark:bg-[#141109] dark:hover:border-[#d9b24c]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <span className="font-serif text-sm font-bold text-[#1e1b14] dark:text-[#f5dc8e]">
                      <span className="mr-1.5 font-mono text-[11px] text-[#9a6f18] dark:text-[#d9b24c]">
                        {code}
                      </span>
                      {name}
                    </span>
                    {hasConflict ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        Repetido
                      </span>
                    ) : resolved.isSaved ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        Salvo
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-[#8c7f6a] dark:text-[#8c826e]">
                        A salvar
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-1 w-full text-xs font-medium text-[#4a4134] dark:text-[#d8cfb9]">
                    {resolved.themeTitle}
                  </p>
                  <span className="mt-1 text-[11px] text-[#7c705c] tabular-nums dark:text-[#9c917c]">
                    {resolved.filledStudiesCount}/{resolved.studies.length}{' '}
                    {resolved.studies.length === 1 ? 'encontro' : 'encontros'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MONTH-BY-MONTH FORM VIEW */}
      {formMode === 'monthly' && (
        <div className="space-y-3" data-testid="annual-form-monthly-view">
          {/* 12-Month Picker Strip (horizontal scroll on mobile, centered on sm+) */}
          <div className="flex items-center gap-1.5 rounded-xl border border-[#dfd2b5] bg-[#faf7f0] p-2 dark:border-[#3e3115] dark:bg-[#141109]">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => (m <= 1 ? 12 : m - 1))}
              aria-label="Mês anterior"
              data-testid="annual-monthly-prev-btn"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b5] bg-white text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3e3115] dark:bg-black dark:text-[#d8cfb9] dark:hover:border-[#d9b24c]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="no-scrollbar flex flex-1 flex-nowrap items-center gap-1 overflow-x-auto py-0.5 sm:flex-wrap sm:justify-center">
              {ANNUAL_MONTH_NAMES.map(({ month, code, name }) => {
                const isSelected = selectedMonth === month;
                const isSaved = resolveAnnualMonthDisplay(annualPlanning, planningYear, month).isSaved;
                const hasConflict =
                  yearDuplicates.duplicateThemes.some((d) =>
                    d.months.some((m) => m.month === month)
                  ) ||
                  yearDuplicates.duplicateDevotionals.some((d) =>
                    d.occurrences.some((o) => o.month === month)
                  );
                return (
                  <button
                    key={month}
                    type="button"
                    onClick={() => setSelectedMonth(month)}
                    data-testid={`annual-monthly-tab-${code}`}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`inline-flex min-h-[38px] min-w-[48px] shrink-0 items-center justify-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors sm:min-h-[34px] ${
                      isSelected
                        ? 'bg-[#9a6f18] text-white shadow-xs dark:bg-[#d9b24c] dark:text-black'
                        : hasConflict
                          ? 'border border-amber-500/50 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-600/50 dark:bg-amber-950/40 dark:text-amber-200'
                          : 'bg-white/85 text-[#5a5143] hover:bg-[#f2ead9] hover:text-[#1e1b14] dark:bg-black/70 dark:text-[#c8bfa8] dark:hover:bg-[#1f1a0d] dark:hover:text-[#f5dc8e]'
                    }`}
                    title={name}
                  >
                    <span>{SHORT_MONTHS[month - 1]}</span>
                    {hasConflict ? (
                      <AlertTriangle
                        className={`h-3 w-3 shrink-0 ${
                          isSelected
                            ? 'text-white dark:text-black'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                        aria-label="Possui repetição"
                      />
                    ) : (
                      isSaved && (
                        <Check
                          className={`h-3 w-3 shrink-0 ${
                            isSelected
                              ? 'text-white dark:text-black'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                          aria-label="Mês salvo"
                        />
                      )
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSelectedMonth((m) => (m >= 12 ? 1 : m + 1))}
              aria-label="Próximo mês"
              data-testid="annual-monthly-next-btn"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b5] bg-white text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3e3115] dark:bg-black dark:text-[#d8cfb9] dark:hover:border-[#d9b24c]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Single-Month Card (clean 2-step layout without redundant table header) */}
          <div className="overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-sm dark:border-[#3e3115] dark:bg-[#0d0d0d]">
            {renderMonthRow(selectedMonthMeta)}
          </div>
        </div>
      )}

      {/* FULL ANNUAL (12 MONTHS) FORM VIEW */}
      {formMode === 'annual' && (
        <div
          data-testid="annual-form-annual-view"
          className="overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-sm dark:border-[#3e3115] dark:bg-[#0d0d0d]"
        >
          <div className="divide-y divide-[#ece2cc] dark:divide-[#261f10]">
            {ANNUAL_MONTH_NAMES.map((monthMeta) => renderMonthRow(monthMeta))}
          </div>
        </div>
      )}

      {/* MODAL: Create New Year */}
      {newYearModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-year-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#dfd2b5] bg-white p-5 shadow-xl dark:border-[#3e3115] dark:bg-[#0d0d0d]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#9a6f18] dark:text-[#d9b24c]">
                  Planejamento Multi-Ano
                </p>
                <h3
                  id="new-year-modal-title"
                  className="mt-1 font-serif text-lg font-bold text-[#1e1b14] dark:text-[#f5dc8e]"
                >
                  Criar planejamento para novo ano
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewYearModalOpen(false)}
                className="rounded-lg p-1.5 text-[#6b6050] hover:bg-[#f2ead9] dark:text-[#a89e8a] dark:hover:bg-[#1a150a]"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateYear} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                  Ano do planejamento
                </label>
                <input
                  type="number"
                  min={2024}
                  max={2060}
                  required
                  data-testid="new-year-input"
                  value={newYearValue}
                  onChange={(e) => setNewYearValue(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#cbb78c] bg-white px-3 py-2 text-sm font-semibold text-[#14110c] tabular-nums focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                  Base inicial dos 12 meses
                </p>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#dfd2b5] p-2.5 text-xs dark:border-[#3e3115]">
                  <input
                    type="radio"
                    name="new-year-mode"
                    checked={newYearMode === 'default'}
                    onChange={() => setNewYearMode('default')}
                    className="mt-0.5 accent-[#9a6f18]"
                  />
                  <span>
                    <strong className="block font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                      Sequência bíblica padrão (12 temas iniciais)
                    </strong>
                    <span className="text-[#6b6050] dark:text-[#a89e8a]">
                      Cria o novo ano independente, preservando intactos os anos anteriores.
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#dfd2b5] p-2.5 text-xs dark:border-[#3e3115]">
                  <input
                    type="radio"
                    name="new-year-mode"
                    checked={newYearMode === 'clone'}
                    onChange={() => setNewYearMode('clone')}
                    className="mt-0.5 accent-[#9a6f18]"
                  />
                  <span>
                    <strong className="block font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                      Copiar estrutura de {planningYear}
                    </strong>
                    <span className="text-[#6b6050] dark:text-[#a89e8a]">
                      Duplica as escolhas de {planningYear} para personalizar no novo ano.
                    </span>
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewYearModalOpen(false)}
                  className="rounded-lg border border-[#dfd2b5] px-3.5 py-2 text-xs font-medium text-[#5a5143] hover:bg-[#f2ead9] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="confirm-new-year-btn"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Criar planejamento</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add New Principal Theme */}
      {newThemeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-theme-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#dfd2b5] bg-white p-5 shadow-xl dark:border-[#3e3115] dark:bg-[#0d0d0d]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#9a6f18] dark:text-[#d9b24c]">
                  Biblioteca de Temas Principais
                </p>
                <h3
                  id="new-theme-modal-title"
                  className="mt-1 font-serif text-lg font-bold text-[#1e1b14] dark:text-[#f5dc8e]"
                >
                  Adicionar novo tema principal
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewThemeModalOpen(false)}
                className="rounded-lg p-1.5 text-[#6b6050] hover:bg-[#f2ead9] dark:text-[#a89e8a] dark:hover:bg-[#1a150a]"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewTheme} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                  Nome do Tema Principal *
                </label>
                <input
                  type="text"
                  required
                  value={newThemeTitle}
                  onChange={(e) => setNewThemeTitle(e.target.value)}
                  placeholder="Ex.: Fidelidade e aliança no lar cristão."
                  className="w-full rounded-lg border border-[#cbb78c] bg-white px-3 py-2 text-sm font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                  Primeira Sugestão de Estudo (opcional)
                </label>
                <input
                  type="text"
                  value={newThemeStudyTitle}
                  onChange={(e) => setNewThemeStudyTitle(e.target.value)}
                  placeholder="Ex.: Aliança de fidelidade diante de Deus."
                  className="w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-2 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                  Referência Bíblica (opcional)
                </label>
                <input
                  type="text"
                  value={newThemeBibleRef}
                  onChange={(e) => setNewThemeBibleRef(e.target.value)}
                  placeholder="Ex.: Malaquias 2:14-15; Hebreus 13:4"
                  className="w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-2 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                    Descrição breve
                  </label>
                  <textarea
                    rows={2}
                    value={newThemeDescription}
                    onChange={(e) => setNewThemeDescription(e.target.value)}
                    className="w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                    Objetivo espiritual
                  </label>
                  <textarea
                    rows={2}
                    value={newThemeObjective}
                    onChange={(e) => setNewThemeObjective(e.target.value)}
                    className="w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewThemeModalOpen(false)}
                  className="rounded-lg border border-[#dfd2b5] px-3.5 py-2 text-xs font-medium text-[#5a5143] hover:bg-[#f2ead9] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Salvar tema</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Manage Theme & Study Suggestions */}
      {managedTheme && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-theme-modal-title"
        >
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-2xl dark:border-[#3e3115] dark:bg-[#0d0d0d]">
            <div className="flex items-start justify-between gap-3 border-b border-[#ece2cc] px-5 py-4 dark:border-[#2c2310]">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#9a6f18] dark:text-[#d9b24c]">
                  Gerenciar Tema nº {managedTheme.number} &amp; Sugestões de Estudo
                </p>
                <h3
                  id="manage-theme-modal-title"
                  className="mt-1 font-serif text-lg font-bold text-[#1e1b14] dark:text-[#f5dc8e]"
                >
                  {managedTheme.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setManageThemeId(null)}
                className="rounded-lg p-1.5 text-[#6b6050] hover:bg-[#f2ead9] dark:text-[#a89e8a] dark:hover:bg-[#1a150a]"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Theme Title Editor */}
              <div className="rounded-xl border border-[#dfd2b5] bg-[#faf7f0] p-3.5 dark:border-[#3e3115] dark:bg-black">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#7a540e] dark:text-[#d9b24c]">
                  Título do Tema Principal na Biblioteca
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={themeTitleEditDraft}
                    onChange={(e) => setThemeTitleEditDraft(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-[#d6c8aa] bg-white px-3 py-1.5 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#f5dc8e]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveManagedThemeTitle}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Atualizar nome</span>
                  </button>
                  {managedTheme.isCustom && (
                    <button
                      type="button"
                      onClick={handleDeleteManagedTheme}
                      disabled={isThemeUsedInAnyYear(annualPlanning, managedTheme.id)}
                      title={
                        isThemeUsedInAnyYear(annualPlanning, managedTheme.id)
                          ? 'Em uso em um mês do planejamento'
                          : 'Excluir tema personalizado'
                      }
                      className="inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-red-900/50 dark:text-red-300 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Excluir tema</span>
                    </button>
                  )}
                </div>
              </div>

              {manageError && (
                <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                  {manageError}
                </div>
              )}

              {/* Add Study Action */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#7a540e] dark:text-[#d9b24c]">
                  Sugestões de Estudo ({managedTheme.studies.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setNewStudyOpen((prev) => !prev)}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 py-1.5 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{newStudyOpen ? 'Fechar formulário' : 'Adicionar estudo'}</span>
                </button>
              </div>

              {newStudyOpen && (
                <form
                  onSubmit={handleAddStudyToManagedTheme}
                  className="space-y-3 rounded-xl border border-[#d9b24c]/50 bg-[#faf7f0] p-4 dark:bg-[#141109]"
                >
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                      Título da Nova Sugestão de Estudo *
                    </label>
                    <input
                      type="text"
                      required
                      value={newStudyDraft.title}
                      onChange={(e) =>
                        setNewStudyDraft((prev) => ({ ...prev, title: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-1.5 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                      Referência Bíblica
                    </label>
                    <input
                      type="text"
                      value={newStudyDraft.bibleRef}
                      onChange={(e) =>
                        setNewStudyDraft((prev) => ({ ...prev, bibleRef: e.target.value }))
                      }
                      placeholder="Ex.: Efésios 5:21-33"
                      className="w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-1.5 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                        Descrição breve
                      </label>
                      <textarea
                        rows={2}
                        value={newStudyDraft.description}
                        onChange={(e) =>
                          setNewStudyDraft((prev) => ({ ...prev, description: e.target.value }))
                        }
                        className="w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                        Objetivo espiritual
                      </label>
                      <textarea
                        rows={2}
                        value={newStudyDraft.objective}
                        onChange={(e) =>
                          setNewStudyDraft((prev) => ({ ...prev, objective: e.target.value }))
                        }
                        className="w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setNewStudyOpen(false)}
                      className="rounded-lg border border-[#dfd2b5] px-3 py-1.5 text-xs text-[#5a5143] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Adicionar estudo</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Studies List */}
              <div className="space-y-2.5">
                {managedTheme.studies.map((study, idx) => {
                  const inUse = isStudyUsedInAnyYear(annualPlanning, managedTheme.id, study.id);
                  const isEditingThis = editingStudyId === study.id;

                  return (
                    <div
                      key={study.id}
                      className="rounded-xl border border-[#e6dcc6] bg-white p-3.5 dark:border-[#2c2310] dark:bg-[#12100a]"
                    >
                      {isEditingThis ? (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            value={studyEditDraft.title}
                            onChange={(e) =>
                              setStudyEditDraft((prev) => ({ ...prev, title: e.target.value }))
                            }
                            className="w-full rounded-lg border border-[#d6c8aa] bg-[#faf7f0] px-3 py-1.5 text-sm font-medium text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                          />
                          <input
                            type="text"
                            value={studyEditDraft.bibleRef}
                            onChange={(e) =>
                              setStudyEditDraft((prev) => ({ ...prev, bibleRef: e.target.value }))
                            }
                            placeholder="Referência bíblica"
                            className="w-full rounded-lg border border-[#d6c8aa] bg-white px-3 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                          />
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <textarea
                              rows={2}
                              value={studyEditDraft.description}
                              onChange={(e) =>
                                setStudyEditDraft((prev) => ({
                                  ...prev,
                                  description: e.target.value,
                                }))
                              }
                              placeholder="Descrição breve"
                              className="w-full rounded-lg border border-[#d6c8aa] bg-white px-2.5 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                            />
                            <textarea
                              rows={2}
                              value={studyEditDraft.objective}
                              onChange={(e) =>
                                setStudyEditDraft((prev) => ({
                                  ...prev,
                                  objective: e.target.value,
                                }))
                              }
                              placeholder="Objetivo espiritual"
                              className="w-full rounded-lg border border-[#d6c8aa] bg-white px-2.5 py-1.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e]"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingStudyId(null)}
                              className="rounded-md border border-[#dfd2b5] px-2.5 py-1 text-xs text-[#5a5143] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditStudy(study.id)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#9a6f18] px-3 py-1 text-xs font-semibold text-white dark:bg-[#d9b24c] dark:text-black"
                            >
                              <Save className="h-3 w-3" />
                              Salvar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                              <span className="mr-1.5 font-mono text-xs text-[#9a6f18] tabular-nums dark:text-[#d9b24c]">
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              {study.title}
                            </p>
                            {study.bibleRef && (
                              <p className="text-xs font-medium text-[#7a540e] dark:text-[#d9b24c]">
                                {study.bibleRef}
                              </p>
                            )}
                            {study.description && (
                              <p className="text-xs text-[#5a5143] dark:text-[#bdb39c]">
                                {study.description}
                              </p>
                            )}
                            {study.objective && (
                              <p className="text-[11px] text-[#6b6050] dark:text-[#9c917c]">
                                <strong className="font-semibold">Objetivo:</strong>{' '}
                                {study.objective}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleReorderStudy(study.id, 'up')}
                              disabled={idx === 0}
                              aria-label="Mover para cima"
                              className="rounded-md border border-[#e6dcc6] p-1.5 text-[#5a5143] hover:bg-[#faf7f0] disabled:opacity-35 dark:border-[#2c2310] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a]"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReorderStudy(study.id, 'down')}
                              disabled={idx === managedTheme.studies.length - 1}
                              aria-label="Mover para baixo"
                              className="rounded-md border border-[#e6dcc6] p-1.5 text-[#5a5143] hover:bg-[#faf7f0] disabled:opacity-35 dark:border-[#2c2310] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a]"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEditStudy(study)}
                              aria-label="Editar estudo"
                              className="rounded-md border border-[#e6dcc6] p-1.5 text-[#7a540e] hover:bg-[#faf7f0] dark:border-[#2c2310] dark:text-[#d9b24c] dark:hover:bg-[#1a150a]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStudy(study.id)}
                              disabled={inUse || managedTheme.studies.length <= 1}
                              title={
                                inUse
                                  ? 'Em uso em algum mês do planejamento'
                                  : managedTheme.studies.length <= 1
                                    ? 'Mantenha ao menos 1 estudo'
                                    : 'Excluir sugestão de estudo'
                              }
                              aria-label="Excluir estudo"
                              className="rounded-md border border-[#e6dcc6] p-1.5 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#2c2310] dark:text-red-400 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end border-t border-[#ece2cc] px-5 py-3 dark:border-[#2c2310]">
              <button
                type="button"
                onClick={() => setManageThemeId(null)}
                className="rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Duplicate Theme / Devotional Confirmation Guard */}
      <DuplicateGuardModal
        isOpen={Boolean(duplicatePrompt)}
        title={duplicatePrompt?.title ?? ''}
        description={duplicatePrompt?.description ?? ''}
        items={duplicatePrompt?.items ?? []}
        changeLabel={duplicatePrompt?.changeLabel}
        keepLabel={duplicatePrompt?.keepLabel}
        onChooseChange={() => {
          const cb = duplicatePrompt?.onChangeChoice;
          setDuplicatePrompt(null);
          cb?.();
        }}
        onChooseKeep={() => {
          const cb = duplicatePrompt?.onKeepChoice;
          setDuplicatePrompt(null);
          cb?.();
        }}
      />
    </section>
  );
}

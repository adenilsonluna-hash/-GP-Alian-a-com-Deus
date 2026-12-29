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
  Search,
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
  getAvailableSuggestionsForStudyItem,
  getAvailableThemesForMonth,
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

const SHORT_MONTHS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const FIELD_INPUT_CLASS =
  'min-h-[38px] w-full rounded-lg border border-[#cbb78c] bg-white px-3 py-1.5 text-sm font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25';

const FIELD_SELECT_CLASS =
  'min-h-[38px] w-full rounded-lg border border-[#cbb78c] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#14110c] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25';

const DETAIL_FIELD_CLASS =
  'w-full rounded-lg border border-[#cbb78c] bg-white px-3 py-2 text-xs font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25';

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
  const [editingMonthTheme, setEditingMonthTheme] = useState<number | null>(null);
  const [monthThemeTitleDraft, setMonthThemeTitleDraft] = useState('');
  const [monthThemeEditScope, setMonthThemeEditScope] = useState<'library' | 'month'>('library');
  const [confirmDeleteThemeKey, setConfirmDeleteThemeKey] = useState<string | null>(null);
  const [confirmDeleteStudyKey, setConfirmDeleteStudyKey] = useState<string | null>(null);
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

  // Modal: New Year
  const [newYearModalOpen, setNewYearModalOpen] = useState(false);
  const [newYearValue, setNewYearValue] = useState<number>(() => planningYear + 1);
  const [newYearMode, setNewYearMode] = useState<'default' | 'clone'>('default');

  // Modal: New Principal Theme
  const [newThemeModalOpen, setNewThemeModalOpen] = useState(false);
  const [newThemeTargetMonth, setNewThemeTargetMonth] = useState<number | null>(null);
  const [newThemeTitle, setNewThemeTitle] = useState('');
  const [newThemeStudyTitle, setNewThemeStudyTitle] = useState('');
  const [newThemeBibleRef, setNewThemeBibleRef] = useState('');
  const [newThemeDescription, setNewThemeDescription] = useState('');
  const [newThemeObjective, setNewThemeObjective] = useState('');

  // Modal: Manage All Monthly Themes Library
  const [manageAllThemesOpen, setManageAllThemesOpen] = useState(false);
  const [themeLibrarySearch, setThemeLibrarySearch] = useState('');
  const [editingLibraryThemeId, setEditingLibraryThemeId] = useState<string | null>(null);
  const [editingLibraryThemeDraft, setEditingLibraryThemeDraft] = useState('');

  // Modal: Manage Theme & Studies
  const [manageThemeId, setManageThemeId] = useState<string | null>(null);
  const [editingThemeHeaderTitle, setEditingThemeHeaderTitle] = useState('');
  const [isEditingThemeHeader, setIsEditingThemeHeader] = useState(false);
  const [showAddStudyForm, setShowAddStudyForm] = useState(false);
  const [newStudyDraft, setNewStudyDraft] = useState({
    title: '',
    bibleRef: '',
    description: '',
    objective: '',
  });
  const [editingStudyId, setEditingStudyId] = useState<string | null>(null);
  const [editStudyDraft, setEditStudyDraft] = useState({
    title: '',
    bibleRef: '',
    description: '',
    objective: '',
  });
  const [modalFeedback, setModalFeedback] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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

  useEffect(() => {
    if (!newYearModalOpen && !newThemeModalOpen && !manageThemeId && !manageAllThemesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (manageThemeId) {
          setManageThemeId(null);
          setIsEditingThemeHeader(false);
          setShowAddStudyForm(false);
          setEditingStudyId(null);
          setConfirmDeleteThemeKey(null);
          setConfirmDeleteStudyKey(null);
          setModalFeedback(null);
        } else if (newThemeModalOpen) {
          setNewThemeModalOpen(false);
          setNewThemeTargetMonth(null);
        } else if (manageAllThemesOpen) {
          setManageAllThemesOpen(false);
          setEditingLibraryThemeId(null);
          setConfirmDeleteThemeKey(null);
        } else if (newYearModalOpen) {
          setNewYearModalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [newYearModalOpen, newThemeModalOpen, manageThemeId, manageAllThemesOpen]);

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
    }, 4200);
  };

  const handleToggleFormMode = (target: 'monthly' | 'annual') => {
    setFormMode((prev) => (prev === target ? 'none' : target));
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

  const handleOpenNewThemeModal = (targetMonth: number | null = null) => {
    setNewThemeTargetMonth(targetMonth);
    setNewThemeModalOpen(true);
  };

  const handleCreateTheme = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = newThemeTitle.trim();
    if (!cleanTitle) return;
    const { state: withNewTheme, createdTheme } = addAnnualTheme(annualPlanning, cleanTitle, {
      title: newThemeStudyTitle.trim(),
      bibleRef: newThemeBibleRef.trim(),
      description: newThemeDescription.trim(),
      objective: newThemeObjective.trim(),
    });
    if (!createdTheme) return;
    const finalState =
      newThemeTargetMonth !== null
        ? selectAnnualMonthTheme(withNewTheme, planningYear, newThemeTargetMonth, createdTheme.id, {
            avoidUsedSuggestions: true,
          })
        : withNewTheme;
    onUpdateAnnualPlanning(finalState);
    setNewThemeTitle('');
    setNewThemeStudyTitle('');
    setNewThemeBibleRef('');
    setNewThemeDescription('');
    setNewThemeObjective('');
    setNewThemeModalOpen(false);
    const assignedMonthName =
      newThemeTargetMonth !== null ? ANNUAL_MONTH_NAMES[newThemeTargetMonth - 1]?.name : null;
    setNewThemeTargetMonth(null);
    announce(
      assignedMonthName
        ? `Tema "${createdTheme.number}. ${createdTheme.title}" criado e aplicado em ${assignedMonthName}.`
        : `Tema "${createdTheme.number}. ${createdTheme.title}" adicionado à biblioteca.`
    );
  };

  const handleOpenManageTheme = (
    theme: AnnualThemeLibraryItem,
    options?: { openAddForm?: boolean; editStudyId?: string }
  ) => {
    setManageThemeId(theme.id);
    setEditingThemeHeaderTitle(theme.title);
    setIsEditingThemeHeader(false);
    setShowAddStudyForm(Boolean(options?.openAddForm));
    if (options?.editStudyId) {
      const targetStudy = theme.studies.find((s) => s.id === options.editStudyId);
      if (targetStudy) {
        setEditingStudyId(targetStudy.id);
        setEditStudyDraft({
          title: targetStudy.title,
          bibleRef: targetStudy.bibleRef,
          description: targetStudy.description,
          objective: targetStudy.objective,
        });
      } else {
        setEditingStudyId(null);
      }
    } else {
      setEditingStudyId(null);
    }
    setConfirmDeleteThemeKey(null);
    setConfirmDeleteStudyKey(null);
    setModalFeedback(null);
    setNewStudyDraft({ title: '', bibleRef: '', description: '', objective: '' });
  };

  const handleCloseManageTheme = () => {
    setManageThemeId(null);
    setIsEditingThemeHeader(false);
    setShowAddStudyForm(false);
    setEditingStudyId(null);
    setConfirmDeleteThemeKey(null);
    setConfirmDeleteStudyKey(null);
    setModalFeedback(null);
  };

  const handleSaveThemeHeaderTitle = () => {
    if (!managedTheme) return;
    const clean = editingThemeHeaderTitle.trim();
    if (!clean) return;
    const nextState = updateAnnualThemeTitle(annualPlanning, managedTheme.id, clean);
    onUpdateAnnualPlanning(nextState);
    setIsEditingThemeHeader(false);
    setModalFeedback('Nome do tema atualizado na biblioteca.');
    announce('Nome do tema atualizado na biblioteca.');
  };

  const handleDeleteThemeById = (themeId: string, closeManagedModal = false) => {
    const result = deleteAnnualTheme(annualPlanning, themeId, { allowDeleteInUse: true });
    if (!result.deleted) {
      setModalFeedback(result.reason ?? 'Não foi possível excluir este tema.');
      announce(result.reason ?? 'Não foi possível excluir este tema.');
      return;
    }
    onUpdateAnnualPlanning(result.state);
    setConfirmDeleteThemeKey(null);
    if (closeManagedModal || manageThemeId === themeId) {
      handleCloseManageTheme();
    }
    announce('Tema do mês excluído da biblioteca.');
  };

  const handleSaveLibraryThemeTitle = (themeId: string) => {
    const clean = editingLibraryThemeDraft.trim();
    if (!clean) return;
    const nextState = updateAnnualThemeTitle(annualPlanning, themeId, clean);
    onUpdateAnnualPlanning(nextState);
    setEditingLibraryThemeId(null);
    announce('Tema do mês atualizado na biblioteca.');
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
    setShowAddStudyForm(false);
    setModalFeedback('Nova sugestão de encontro adicionada ao tema.');
    announce('Nova sugestão de encontro adicionada ao tema.');
  };

  const handleStartEditStudy = (study: AnnualStudySuggestion) => {
    setEditingStudyId(study.id);
    setEditStudyDraft({
      title: study.title,
      bibleRef: study.bibleRef,
      description: study.description,
      objective: study.objective,
    });
    setModalFeedback(null);
  };

  const handleSaveEditedStudy = (studyId: string) => {
    if (!managedTheme || !editStudyDraft.title.trim()) return;
    const nextState = updateStudyInAnnualTheme(
      annualPlanning,
      managedTheme.id,
      studyId,
      editStudyDraft
    );
    onUpdateAnnualPlanning(nextState);
    setEditingStudyId(null);
    setModalFeedback('Sugestão de encontro atualizada.');
    announce('Sugestão de encontro atualizada.');
  };

  const handleDeleteStudyFromThemeById = (themeId: string, studyId: string) => {
    const result = deleteStudyFromAnnualTheme(annualPlanning, themeId, studyId, {
      allowDeleteInUse: true,
    });
    if (!result.deleted) {
      setModalFeedback(result.reason ?? 'Não foi possível excluir este subtema.');
      announce(result.reason ?? 'Não foi possível excluir este subtema.');
      return;
    }
    onUpdateAnnualPlanning(result.state);
    setConfirmDeleteStudyKey(null);
    setModalFeedback('Subtema / sugestão de encontro excluído.');
    announce('Subtema / sugestão de encontro excluído.');
  };

  const handleReorderThemeStudy = (studyId: string, direction: 'up' | 'down') => {
    if (!managedTheme) return;
    const nextState = reorderAnnualThemeStudies(
      annualPlanning,
      managedTheme.id,
      studyId,
      direction
    );
    onUpdateAnnualPlanning(nextState);
  };

  const applyMonthThemeSelection = (month: number, nextThemeId: string) => {
    const nextState = selectAnnualMonthTheme(annualPlanning, planningYear, month, nextThemeId, {
      avoidUsedSuggestions: true,
    });
    onUpdateAnnualPlanning(nextState);
    setEditingMonthTheme(null);
    setConfirmDeleteThemeKey(null);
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
      customCount,
      { autoFillFromTheme: true }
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
      clamped,
      { autoFillFromTheme: true }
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

  const handleStartEditMonthThemeTitle = (
    month: number,
    currentTitle: string,
    scope: 'library' | 'month' = 'library'
  ) => {
    setEditingMonthTheme(month);
    setMonthThemeEditScope(scope);
    setMonthThemeTitleDraft(currentTitle);
    setConfirmDeleteThemeKey(null);
  };

  const applyMonthThemeTitle = (month: number, cleanTitle: string, selectedThemeId?: string) => {
    let nextState = annualPlanning;
    if (monthThemeEditScope === 'library' && selectedThemeId) {
      nextState = updateAnnualThemeTitle(nextState, selectedThemeId, cleanTitle);
      nextState = updateAnnualMonthAssignment(nextState, planningYear, month, {
        customThemeTitle: '',
      });
    } else {
      nextState = updateAnnualMonthAssignment(nextState, planningYear, month, {
        customThemeTitle: cleanTitle,
      });
    }
    onUpdateAnnualPlanning(nextState);
    setEditingMonthTheme(null);
    const monthName = ANNUAL_MONTH_NAMES[month - 1]?.name ?? `Mês ${month}`;
    announce(`Tema do mês de ${monthName} (${planningYear}) atualizado.`);
  };

  const handleSaveMonthThemeTitle = (month: number, selectedThemeId?: string) => {
    const cleanTitle = monthThemeTitleDraft.trim();
    if (!cleanTitle) return;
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
          applyMonthThemeTitle(month, cleanTitle, selectedThemeId);
        },
      });
      return;
    }
    applyMonthThemeTitle(month, cleanTitle, selectedThemeId);
  };

  const handleResetMonthThemeTitle = (month: number) => {
    const nextState = updateAnnualMonthAssignment(annualPlanning, planningYear, month, {
      customThemeTitle: '',
    });
    onUpdateAnnualPlanning(nextState);
    setEditingMonthTheme(null);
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
    const visibleStudies = monthStudies;
    const availableMonthThemes = getAvailableThemesForMonth(annualPlanning, planningYear, month);

    const monthThemeDup = findDuplicateMonthThemeUsage(annualPlanning, planningYear, month, {
      themeId: resolved.themeId,
      themeTitle: resolved.themeTitle,
    });

    // PROTECTED READ-ONLY VIEW
    if (isMonthSaved) {
      return (
        <div
          key={month}
          data-testid={`annual-plan-month-row-${code}`}
          data-month-saved="true"
          className="grid grid-cols-1 gap-4 bg-[#fcfaf4]/70 p-4 transition-colors sm:p-5 lg:grid-cols-12 lg:gap-0 dark:bg-[#0f0e0a]"
        >
          {/* COLUMN 1: 1. TEMA DO MÊS (Read-Only) */}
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

          {/* COLUMN 2: 2. ENCONTROS E COMEMORAÇÕES (Read-Only) */}
          <div className="space-y-3 border-t border-[#ece2cc] pt-4 lg:col-span-8 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0 dark:border-[#2c2310]">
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
                            .map(
                              (c) =>
                                `${c.monthName} (Encontro ${String(c.order).padStart(2, '0')})`
                            )
                            .join(', ')}
                        </span>
                      </p>
                    )}

                    {studyItem.bibleRef.trim() && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#7a540e] dark:text-[#d9b24c]">
                        <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                      <div className="mt-1.5 space-y-1 text-xs leading-relaxed text-[#5a5143] dark:text-[#bdb39c]">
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
          </div>
        </div>
      );
    }

    // ACTIVE EDITING VIEW
    return (
      <div
        key={month}
        data-testid={`annual-plan-month-row-${code}`}
        data-month-saved="false"
        className="grid grid-cols-1 gap-4 p-4 transition-colors sm:p-5 lg:grid-cols-12 lg:gap-0"
      >
        {/* COLUMN 1: 1. TEMA DO MÊS */}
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
            <span className="rounded-md border border-[#d9b24c]/45 bg-[#faf7f0] px-2 py-0.5 text-[11px] font-semibold text-[#8a6012] dark:border-[#5a4619] dark:bg-[#1a150a] dark:text-[#f5dc8e]">
              Em edição
            </span>
          </div>

          <div className="space-y-2.5 rounded-xl border border-[#e3d7bd] bg-[#faf7f0]/75 p-3.5 dark:border-[#2c2310] dark:bg-[#141109]/85">
            <div>
              <label
                htmlFor={`month-theme-select-${code}`}
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-[#7a540e] dark:text-[#d9b24c]"
              >
                1. Tema do Mês
              </label>
              <select
                id={`month-theme-select-${code}`}
                data-testid={`annual-theme-select-${code}`}
                value={selectedTheme?.id ?? ''}
                onChange={(e) => handleSelectMonthTheme(month, e.target.value)}
                className={FIELD_INPUT_CLASS}
              >
                {availableMonthThemes.map((theme) => (
                  <option
                    key={theme.id}
                    value={theme.id}
                    className="bg-white text-[#1e1b14] dark:bg-black dark:text-[#f5dc8e]"
                  >
                    {theme.number}. {theme.title}
                  </option>
                ))}
              </select>
            </div>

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

            {/* Inline Edit / Add / Delete controls for Tema do Mês */}
            {isEditingThemeName ? (
              <div className="flex flex-col gap-2 rounded-lg border border-[#dfd2b5] bg-white p-2.5 dark:border-[#3e3115] dark:bg-black">
                <label className="text-[11px] font-semibold text-[#7a540e] dark:text-[#d9b24c]">
                  {monthThemeEditScope === 'library'
                    ? `Editar tema nº ${selectedTheme?.number ?? ''} na biblioteca`
                    : `Título exibido apenas em ${name} (${planningYear})`}
                </label>
                <input
                  type="text"
                  data-testid={`annual-edit-theme-input-${code}`}
                  value={monthThemeTitleDraft}
                  onChange={(e) => setMonthThemeTitleDraft(e.target.value)}
                  className={DETAIL_FIELD_CLASS}
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#5a5143] dark:text-[#c8bfa8]">
                  <input
                    type="checkbox"
                    checked={monthThemeEditScope === 'month'}
                    onChange={(e) =>
                      setMonthThemeEditScope(e.target.checked ? 'month' : 'library')
                    }
                    className="h-3.5 w-3.5 accent-[#9a6f18] dark:accent-[#d9b24c]"
                  />
                  <span>Personalizar somente em {name}</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid={`annual-save-theme-edit-${code}`}
                    onClick={() => handleSaveMonthThemeTitle(month, selectedTheme?.id)}
                    className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md bg-[#9a6f18] px-3 py-1 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                  >
                    <Save className="h-3 w-3" />
                    Salvar
                  </button>
                  {hasCustomThemeTitle && (
                    <button
                      type="button"
                      onClick={() => handleResetMonthThemeTitle(month)}
                      className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-[#dfd2b5] px-2.5 py-1 text-xs font-medium text-[#5a5143] hover:bg-[#f2ead9] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Usar padrão
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingMonthTheme(null)}
                    className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs text-[#6b6050] hover:text-[#1e1b14] dark:text-[#a89e8a]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 pt-0.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                        {selectedTheme?.studies.length === 1 ? 'sugestão' : 'sugestões'}
                      </>
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <button
                    type="button"
                    data-testid={`annual-edit-theme-btn-${code}`}
                    onClick={() =>
                      handleStartEditMonthThemeTitle(
                        month,
                        resolved.themeTitle,
                        hasCustomThemeTitle ? 'month' : 'library'
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#8a6012] hover:underline dark:text-[#d9b24c]"
                  >
                    <Edit3 className="h-3 w-3 shrink-0" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    data-testid={`annual-add-theme-inline-btn-${code}`}
                    onClick={() => handleOpenNewThemeModal(month)}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#8a6012] hover:underline dark:text-[#d9b24c]"
                  >
                    <Plus className="h-3 w-3 shrink-0" />
                    <span>Adicionar</span>
                  </button>
                  {selectedTheme && annualPlanning.themes.length > 1 && (
                    <button
                      type="button"
                      data-testid={`annual-delete-theme-inline-btn-${code}`}
                      onClick={() =>
                        setConfirmDeleteThemeKey(
                          confirmDeleteThemeKey === `month:${code}:${selectedTheme.id}`
                            ? null
                            : `month:${code}:${selectedTheme.id}`
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-red-700 hover:underline dark:text-red-400"
                    >
                      <Trash2 className="h-3 w-3 shrink-0" />
                      <span>Excluir</span>
                    </button>
                  )}
                </div>

                {selectedTheme &&
                  confirmDeleteThemeKey === `month:${code}:${selectedTheme.id}` && (
                    <div
                      data-testid={`annual-delete-theme-confirm-${code}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-300 bg-red-50/90 px-2.5 py-2 text-[11px] text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200"
                    >
                      <span>Excluir este tema do mês da biblioteca?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`annual-confirm-delete-theme-btn-${code}`}
                          onClick={() => handleDeleteThemeById(selectedTheme.id)}
                          className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteThemeKey(null)}
                          className="rounded-md border border-red-300 px-2 py-1 text-[11px] font-medium text-red-800 hover:bg-red-100 dark:border-red-800 dark:text-red-200 dark:hover:bg-red-950/60"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>

        {/* COLUMN 2: 2. ENCONTROS E COMEMORAÇÕES */}
        <div className="space-y-3 border-t border-[#ece2cc] pt-4 lg:col-span-8 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0 dark:border-[#2c2310]">
          {/* Section Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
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
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-2.5 py-1 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>Sugestões do tema</span>
              </button>
            )}
          </div>

          {/* Frequency Selector Panel (Checkboxes) */}
          <div className="rounded-xl border border-[#e3d7bd] bg-[#faf7f0]/75 p-3 dark:border-[#2c2310] dark:bg-[#141109]/85">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6b6050] dark:text-[#a89e8a]">
                  Frequência:
                </span>
                {MONTHLY_STUDY_FREQUENCY_OPTIONS.map((opt) => {
                  const isSelected = activeFrequency === opt.id;
                  return (
                    <label
                      key={opt.id}
                      title={opt.helper}
                      className={`inline-flex min-h-[32px] cursor-pointer select-none items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'border-[#9a6f18] bg-[#9a6f18]/12 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#d9b24c]/18 dark:text-[#f5dc8e]'
                          : 'border-[#dfd2b5] bg-white text-[#5a5143] hover:border-[#9a6f18] hover:text-[#1e1b14] dark:border-[#332912] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        data-testid={`annual-freq-${code}-${opt.id}`}
                        onChange={() => handleSelectFrequency(month, opt.id)}
                        className="h-3.5 w-3.5 accent-[#9a6f18] dark:accent-[#d9b24c]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>

              {activeFrequency === 'personalizado' && (
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]">
                  <span>Qtd:</span>
                  <input
                    type="number"
                    min={1}
                    max={daysInMonth}
                    value={monthStudies.length}
                    data-testid={`annual-custom-count-${code}`}
                    aria-label={`Quantidade personalizada de encontros em ${name}`}
                    onChange={(e) => handleChangeCustomCount(month, e.target.value)}
                    className="min-h-[32px] w-16 rounded-lg border border-[#cbb78c] bg-white px-2 py-0.5 text-center text-xs font-semibold text-[#14110c] tabular-nums focus:border-[#9a6f18] focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7]"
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
                      : 'border-[#e3d7bd] bg-white dark:border-[#2c2310] dark:bg-[#110f0a]';

              return (
                <div
                  key={studyItem.id}
                  data-testid={`annual-study-row-${code}-${studyItem.order}`}
                  className={`rounded-xl border p-3 transition-colors focus-within:border-[#9a6f18]/75 dark:focus-within:border-[#d9b24c]/75 ${rowAccentClass}`}
                >
                  {/* Row 1: Encontro Header + Reorder/Details/Remove Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#9a6f18] tabular-nums dark:text-[#d9b24c]">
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
                        aria-expanded={isItemExpanded}
                        className={`inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-colors ${
                          isItemExpanded
                            ? 'border-[#9a6f18]/50 bg-[#faf7f0] text-[#7a540e] dark:border-[#d9b24c]/50 dark:bg-[#1a150a] dark:text-[#f5dc8e]'
                            : 'border-transparent text-[#5a5143] hover:border-[#dfd2b5] hover:bg-[#faf7f0] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:border-[#3e3115] dark:hover:bg-[#1a150a] dark:hover:text-[#f5dc8e]'
                        }`}
                      >
                        {isItemExpanded ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                            <span>Fechar</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                            <span>Detalhes</span>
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

                  {/* Row 2: Type + Date */}
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`item-type-${code}-${studyItem.id}`}
                        className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]"
                      >
                        Tipo de programação
                      </label>
                      <select
                        id={`item-type-${code}-${studyItem.id}`}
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
                        className={FIELD_SELECT_CLASS}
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
                      <label
                        htmlFor={`item-date-${code}-${studyItem.id}`}
                        className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]"
                      >
                        Data prevista
                      </label>
                      <input
                        id={`item-date-${code}-${studyItem.id}`}
                        type="date"
                        value={studyItem.scheduledDate ?? ''}
                        onChange={(e) =>
                          handleUpdateStudyItemField(month, studyItem.id, {
                            scheduledDate: e.target.value,
                          })
                        }
                        aria-label={`Data prevista do item ${orderLabel} de ${name}`}
                        data-testid={`annual-study-date-${code}-${studyItem.order}`}
                        className={`${FIELD_SELECT_CLASS} font-medium tabular-nums`}
                      />
                    </div>
                  </div>

                  {/* Row 3: Title Input + Contextual Selector */}
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-7">
                      <label
                        htmlFor={`item-title-${code}-${studyItem.id}`}
                        className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]"
                      >
                        {activityType === 'study' ? 'Tema do devocional' : 'Título da atividade'}
                      </label>
                      <input
                        id={`item-title-${code}-${studyItem.id}`}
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
                                : `Tema do Devocional ${orderLabel}...`
                        }
                        aria-label={`Título do item ${orderLabel} de ${name}`}
                        data-testid={`annual-study-title-${code}-${studyItem.order}`}
                        className={FIELD_INPUT_CLASS}
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <div className="mb-1 flex items-center justify-between gap-1.5">
                        <label
                          htmlFor={`item-pick-${code}-${studyItem.id}`}
                          className="block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]"
                        >
                          {activityType === 'study'
                            ? 'Sugestão do tema'
                            : activityType === 'birthday'
                              ? 'Período celebrado'
                              : activityType === 'fellowship'
                                ? 'Modelo rápido'
                                : 'Categoria'}
                        </label>
                        {activityType === 'study' && selectedTheme && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              title="Adicionar subtema ao tema do mês"
                              aria-label={`Adicionar subtema para ${selectedTheme.title}`}
                              data-testid={`annual-subtheme-add-${code}-${studyItem.order}`}
                              onClick={() =>
                                handleOpenManageTheme(selectedTheme, { openAddForm: true })
                              }
                              className="inline-flex h-5 items-center gap-0.5 rounded px-1 text-[10px] font-semibold text-[#8a6012] hover:bg-[#faf7f0] hover:underline dark:text-[#d9b24c] dark:hover:bg-[#1a150a]"
                            >
                              <Plus className="h-2.5 w-2.5" />
                              <span>Novo</span>
                            </button>
                            <button
                              type="button"
                              title="Editar subtema"
                              aria-label={`Editar subtema do encontro ${orderLabel}`}
                              data-testid={`annual-subtheme-edit-${code}-${studyItem.order}`}
                              onClick={() =>
                                handleOpenManageTheme(selectedTheme, {
                                  editStudyId: studyItem.suggestionId,
                                })
                              }
                              className="inline-flex h-5 items-center gap-0.5 rounded px-1 text-[10px] font-semibold text-[#8a6012] hover:bg-[#faf7f0] hover:underline dark:text-[#d9b24c] dark:hover:bg-[#1a150a]"
                            >
                              <Edit3 className="h-2.5 w-2.5" />
                              <span>Editar</span>
                            </button>
                            {studyItem.suggestionId &&
                              selectedTheme.studies.some(
                                (s) => s.id === studyItem.suggestionId
                              ) && (
                                <button
                                  type="button"
                                  title="Excluir este subtema da lista de sugestões"
                                  aria-label={`Excluir subtema selecionado do encontro ${orderLabel}`}
                                  data-testid={`annual-subtheme-delete-${code}-${studyItem.order}`}
                                  onClick={() =>
                                    setConfirmDeleteStudyKey(
                                      confirmDeleteStudyKey ===
                                        `inline:${code}:${studyItem.id}:${studyItem.suggestionId}`
                                        ? null
                                        : `inline:${code}:${studyItem.id}:${studyItem.suggestionId}`
                                    )
                                  }
                                  className="inline-flex h-5 items-center gap-0.5 rounded px-1 text-[10px] font-semibold text-red-700 hover:bg-red-50 hover:underline dark:text-red-400 dark:hover:bg-red-950/40"
                                >
                                  <Trash2 className="h-2.5 w-2.5" />
                                </button>
                              )}
                          </div>
                        )}
                      </div>
                      {activityType === 'study' &&
                        (() => {
                          const availableSuggestions = getAvailableSuggestionsForStudyItem(
                            annualPlanning,
                            planningYear,
                            month,
                            studyItem.id,
                            selectedTheme?.id
                          );
                          return (
                            <>
                              <select
                                id={`item-pick-${code}-${studyItem.id}`}
                                aria-label={`Escolher sugestão bíblica para Encontro ${orderLabel} de ${name}`}
                                data-testid={`annual-study-pick-${code}-${studyItem.order}`}
                                value={studyItem.suggestionId ?? ''}
                                onChange={(e) =>
                                  handlePickStudySuggestion(month, studyItem.id, e.target.value)
                                }
                                className={FIELD_SELECT_CLASS}
                              >
                                <option value="">
                                  {availableSuggestions.length > 0
                                    ? 'Escolher sugestão...'
                                    : 'Sem sugestões livres neste tema'}
                                </option>
                                {availableSuggestions.map((suggestion, sIdx) => (
                                  <option
                                    key={suggestion.id}
                                    value={suggestion.id}
                                    className="bg-white text-[#1e1b14] dark:bg-black dark:text-[#f5dc8e]"
                                  >
                                    {sIdx + 1}. {suggestion.title}
                                  </option>
                                ))}
                              </select>
                              {selectedTheme &&
                                studyItem.suggestionId &&
                                confirmDeleteStudyKey ===
                                  `inline:${code}:${studyItem.id}:${studyItem.suggestionId}` && (
                                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-red-300 bg-red-50/90 px-2 py-1.5 text-[11px] text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200">
                                    <span>Excluir subtema da lista?</span>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteStudyFromThemeById(
                                            selectedTheme.id,
                                            studyItem.suggestionId!
                                          )
                                        }
                                        className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-red-700"
                                      >
                                        Confirmar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteStudyKey(null)}
                                        className="rounded border border-red-300 px-1.5 py-0.5 text-[10px] font-medium text-red-800 dark:border-red-800 dark:text-red-200"
                                      >
                                        Não
                                      </button>
                                    </div>
                                  </div>
                                )}
                            </>
                          );
                        })()}

                      {activityType === 'birthday' && (
                        <select
                          id={`item-pick-${code}-${studyItem.id}`}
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
                          className={FIELD_SELECT_CLASS}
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
                          id={`item-pick-${code}-${studyItem.id}`}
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
                          className={FIELD_SELECT_CLASS}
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
                          id={`item-pick-${code}-${studyItem.id}`}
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
                          className={FIELD_SELECT_CLASS}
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
                      className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-500/45 bg-amber-50/90 px-2.5 py-1.5 text-[11px] text-amber-900 dark:border-amber-600/45 dark:bg-amber-950/35 dark:text-amber-200"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>
                        Devocional repetido em{' '}
                        <strong>
                          {devotionalDup
                            .map(
                              (c) =>
                                `${c.monthName} (Encontro ${String(c.order).padStart(2, '0')})`
                            )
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
                      className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-500/30 bg-white/80 px-2.5 py-2 dark:border-amber-700/35 dark:bg-black/60"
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
                    <div className="mt-2 flex items-start gap-1.5 text-[11px] text-[#7a540e] dark:text-[#e5c97b]">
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

                  {/* Compact Bible Reference preview when collapsed */}
                  {!isItemExpanded && activityType === 'study' && studyItem.bibleRef.trim() && (
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[#7a540e] dark:text-[#d9b24c]">
                      <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{studyItem.bibleRef}</span>
                    </p>
                  )}

                  {/* Expandable Study Details (Referência Bíblica, Descrição Breve, Objetivo Espiritual) */}
                  {isItemExpanded && (
                    <div
                      data-testid={`annual-study-details-panel-${code}-${studyItem.order}`}
                      className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-[#dfd2b5] bg-[#faf7f0] p-3 sm:grid-cols-2 dark:border-[#332912] dark:bg-black"
                    >
                      <div className="sm:col-span-2">
                        <label
                          htmlFor={`item-bibleref-${code}-${studyItem.id}`}
                          className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]"
                        >
                          Referência Bíblica
                        </label>
                        <input
                          id={`item-bibleref-${code}-${studyItem.id}`}
                          type="text"
                          value={studyItem.bibleRef}
                          onChange={(e) =>
                            handleUpdateStudyItemField(month, studyItem.id, {
                              bibleRef: e.target.value,
                            })
                          }
                          placeholder="Ex.: Efésios 5:21-33; Salmos 127:1"
                          className={DETAIL_FIELD_CLASS}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`item-desc-${code}-${studyItem.id}`}
                          className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]"
                        >
                          Descrição Breve
                        </label>
                        <textarea
                          id={`item-desc-${code}-${studyItem.id}`}
                          rows={2}
                          value={studyItem.description}
                          onChange={(e) =>
                            handleUpdateStudyItemField(month, studyItem.id, {
                              description: e.target.value,
                            })
                          }
                          placeholder="Resumo prático do que será ministrado no encontro..."
                          className={DETAIL_FIELD_CLASS}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`item-obj-${code}-${studyItem.id}`}
                          className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]"
                        >
                          Objetivo Espiritual
                        </label>
                        <textarea
                          id={`item-obj-${code}-${studyItem.id}`}
                          rows={2}
                          value={studyItem.objective}
                          onChange={(e) =>
                            handleUpdateStudyItemField(month, studyItem.id, {
                              objective: e.target.value,
                            })
                          }
                          placeholder="Fruto esperado na vida dos casais e famílias..."
                          className={DETAIL_FIELD_CLASS}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer Action: + Adicionar encontro | Salvar mês (+ Cancelar edição) */}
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

  const isManagedThemeUsed = managedTheme
    ? isThemeUsedInAnyYear(annualPlanning, managedTheme.id)
    : false;

  return (
    <section
      aria-label="Planejamento Anual – Temas, Estudos e Comemorações"
      data-testid="guide-annual-plan-section"
      className="space-y-3"
    >
      {/* Compact Direct Year & Library Utility Row */}
      <div className="flex flex-col gap-2.5 px-0.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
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

          <span className="text-xs tabular-nums">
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
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#9a6f18] bg-[#faf7f0] px-2.5 text-xs font-semibold text-[#7a540e] hover:bg-[#f2ead9] dark:border-[#d9b24c] dark:bg-[#1a150a] dark:text-[#f5dc8e]"
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>Ativar {planningYear}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenNewYearModal}
            data-testid="annual-plan-new-year-btn"
            className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs font-semibold text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#d8cfb9] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Novo ano</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenNewThemeModal(null)}
            data-testid="annual-plan-new-theme-btn"
            className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs font-semibold text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#d8cfb9] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Novo tema</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setManageAllThemesOpen(true);
              setThemeLibrarySearch('');
              setEditingLibraryThemeId(null);
              setConfirmDeleteThemeKey(null);
            }}
            data-testid="annual-plan-manage-themes-btn"
            className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs font-semibold text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#d8cfb9] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span>Temas ({annualPlanning.themes.length})</span>
          </button>
        </div>
      </div>

      {/* Suspended / Expandable Form Mode Selector */}
      <div
        data-testid="annual-form-mode-bar"
        className="flex flex-col gap-2.5 rounded-2xl border border-[#dfd2b5] bg-white px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-[#3e3115] dark:bg-[#0d0d0d]"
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
            className={`inline-flex min-h-[36px] cursor-pointer select-none items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              formMode === 'monthly'
                ? 'border-[#9a6f18] bg-[#9a6f18]/12 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#d9b24c]/18 dark:text-[#f5dc8e]'
                : 'border-[#dfd2b5] bg-[#faf7f0] text-[#5a5143] hover:border-[#9a6f18] dark:border-[#332912] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
            }`}
          >
            <input
              type="checkbox"
              checked={formMode === 'monthly'}
              data-testid="annual-form-mode-monthly"
              onChange={() => handleToggleFormMode('monthly')}
              className="h-3.5 w-3.5 accent-[#9a6f18] dark:accent-[#d9b24c]"
            />
            <span>Mês por mês</span>
          </label>

          <label
            className={`inline-flex min-h-[36px] cursor-pointer select-none items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              formMode === 'annual'
                ? 'border-[#9a6f18] bg-[#9a6f18]/12 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#d9b24c]/18 dark:text-[#f5dc8e]'
                : 'border-[#dfd2b5] bg-[#faf7f0] text-[#5a5143] hover:border-[#9a6f18] dark:border-[#332912] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
            }`}
          >
            <input
              type="checkbox"
              checked={formMode === 'annual'}
              data-testid="annual-form-mode-annual"
              onChange={() => handleToggleFormMode('annual')}
              className="h-3.5 w-3.5 accent-[#9a6f18] dark:accent-[#d9b24c]"
            />
            <span>Anual (12 meses)</span>
          </label>

          {formMode !== 'none' && (
            <button
              type="button"
              data-testid="annual-form-collapse-btn"
              onClick={() => setFormMode('none')}
              className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#6b6050] transition-colors hover:border-[#9a6f18] hover:text-[#1e1b14] dark:border-[#3e3115] dark:bg-black dark:text-[#a89e8a] dark:hover:text-[#f5dc8e]"
            >
              <ChevronUp className="h-3.5 w-3.5 shrink-0" />
              <span>Recolher</span>
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/35 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {statusMessage}
        </div>
      )}

      {/* SUSPENDED OVERVIEW: 12-Month Summary Grid */}
      {formMode === 'none' && (
        <div
          data-testid="annual-form-suspended-overview"
          className="rounded-2xl border border-[#dfd2b5] bg-white p-4 dark:border-[#3e3115] dark:bg-[#0d0d0d]"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7a540e] dark:text-[#d9b24c]">
              Resumo dos 12 Meses ({planningYear})
            </span>
            <span className="text-xs text-[#6b6050] dark:text-[#a89e8a]">
              Toque em um mês para abrir direto no modo Mês por mês
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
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
                        : 'border-[#e6dcc6] bg-[#faf7f0]/65 hover:border-[#9a6f18] hover:bg-[#faf7f0] dark:border-[#2c2310] dark:bg-[#141109] dark:hover:border-[#d9b24c] dark:hover:bg-[#1a150a]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <span className="font-serif text-sm font-bold text-[#1e1b14] dark:text-[#f5dc8e]">
                      <span className="mr-1 font-mono text-[11px] text-[#9a6f18] dark:text-[#d9b24c]">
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
          {/* 12-Month Picker Strip */}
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

          {/* Single-Month Editor Card */}
          <div className="overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-xs dark:border-[#3e3115] dark:bg-[#0d0d0d]">
            {renderMonthRow(selectedMonthMeta)}
          </div>
        </div>
      )}

      {/* FULL ANNUAL (12 MONTHS) FORM VIEW */}
      {formMode === 'annual' && (
        <div
          data-testid="annual-form-annual-view"
          className="overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-xs dark:border-[#3e3115] dark:bg-[#0d0d0d]"
        >
          <div className="divide-y divide-[#ece2cc] dark:divide-[#261f10]">
            {ANNUAL_MONTH_NAMES.map((monthMeta) => renderMonthRow(monthMeta))}
          </div>
        </div>
      )}

      {/* MODAL 1: Create New Year */}
      {newYearModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-year-modal-title"
          onClick={() => setNewYearModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#dfd2b5] bg-white p-5 shadow-2xl dark:border-[#3e3115] dark:bg-[#0d0d0d]"
            onClick={(e) => e.stopPropagation()}
          >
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
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6b6050] hover:bg-[#f2ead9] dark:text-[#a89e8a] dark:hover:bg-[#1a150a]"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateYear} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="new-year-input-field"
                  className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]"
                >
                  Ano do planejamento
                </label>
                <input
                  id="new-year-input-field"
                  type="number"
                  min={2024}
                  max={2060}
                  required
                  data-testid="new-year-input"
                  value={newYearValue}
                  onChange={(e) => setNewYearValue(Number(e.target.value))}
                  className={`${FIELD_INPUT_CLASS} tabular-nums`}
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
                  className="min-h-[38px] rounded-lg border border-[#dfd2b5] px-3.5 py-2 text-xs font-medium text-[#5a5143] hover:bg-[#f2ead9] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="confirm-new-year-btn"
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Criar planejamento</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Add New Principal Theme */}
      {newThemeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-theme-modal-title"
          onClick={() => setNewThemeModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#dfd2b5] bg-white p-5 shadow-2xl dark:border-[#3e3115] dark:bg-[#0d0d0d]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#9a6f18] dark:text-[#d9b24c]">
                  Biblioteca de Temas
                </p>
                <h3
                  id="new-theme-modal-title"
                  className="mt-1 font-serif text-lg font-bold text-[#1e1b14] dark:text-[#f5dc8e]"
                >
                  Adicionar Novo Tema Principal
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewThemeModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6b6050] hover:bg-[#f2ead9] dark:text-[#a89e8a] dark:hover:bg-[#1a150a]"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTheme} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="new-theme-title-input"
                  className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]"
                >
                  Nome do Tema Principal *
                </label>
                <input
                  id="new-theme-title-input"
                  type="text"
                  required
                  data-testid="new-theme-title-input"
                  value={newThemeTitle}
                  onChange={(e) => setNewThemeTitle(e.target.value)}
                  placeholder="Ex.: O poder da gratidão no lar cristão"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="new-theme-study-title-input"
                  className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]"
                >
                  Primeira Sugestão de Estudo (opcional)
                </label>
                <input
                  id="new-theme-study-title-input"
                  type="text"
                  data-testid="new-theme-study-title-input"
                  value={newThemeStudyTitle}
                  onChange={(e) => setNewThemeStudyTitle(e.target.value)}
                  placeholder="Ex.: Cultivando um coração grato em todas as estações"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="new-theme-bibleref-input"
                  className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]"
                >
                  Referência Bíblica (opcional)
                </label>
                <input
                  id="new-theme-bibleref-input"
                  type="text"
                  value={newThemeBibleRef}
                  onChange={(e) => setNewThemeBibleRef(e.target.value)}
                  placeholder="Ex.: 1 Tessalonicenses 5:18"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="new-theme-desc-input"
                    className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]"
                  >
                    Descrição breve
                  </label>
                  <textarea
                    id="new-theme-desc-input"
                    rows={2}
                    value={newThemeDescription}
                    onChange={(e) => setNewThemeDescription(e.target.value)}
                    placeholder="Resumo do devocional..."
                    className={DETAIL_FIELD_CLASS}
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-theme-obj-input"
                    className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#d8cfb9]"
                  >
                    Objetivo espiritual
                  </label>
                  <textarea
                    id="new-theme-obj-input"
                    rows={2}
                    value={newThemeObjective}
                    onChange={(e) => setNewThemeObjective(e.target.value)}
                    placeholder="Aplicação prática para os casais..."
                    className={DETAIL_FIELD_CLASS}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewThemeModalOpen(false)}
                  className="min-h-[38px] rounded-lg border border-[#dfd2b5] px-3.5 py-2 text-xs font-medium text-[#5a5143] hover:bg-[#f2ead9] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="confirm-new-theme-btn"
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Salvar tema</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Manage Theme & Studies */}
      {managedTheme && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-theme-modal-title"
          onClick={handleCloseManageTheme}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-2xl dark:border-[#3e3115] dark:bg-[#0d0d0d]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="border-b border-[#ece2cc] px-5 py-4 dark:border-[#2c2310]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#9a6f18] dark:text-[#d9b24c]">
                    Tema nº {managedTheme.number} · {managedTheme.studies.length}{' '}
                    {managedTheme.studies.length === 1 ? 'sugestão' : 'sugestões'}
                  </p>
                  {isEditingThemeHeader ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editingThemeHeaderTitle}
                        onChange={(e) => setEditingThemeHeaderTitle(e.target.value)}
                        aria-label="Editar título do tema"
                        className={`${FIELD_INPUT_CLASS} flex-1`}
                      />
                      <button
                        type="button"
                        onClick={handleSaveThemeHeaderTitle}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#9a6f18] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Salvar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditingThemeHeader(false);
                          setEditingThemeHeaderTitle(managedTheme.title);
                        }}
                        className="min-h-[38px] rounded-lg border border-[#dfd2b5] px-2.5 py-1.5 text-xs font-medium text-[#5a5143] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <h3
                        id="manage-theme-modal-title"
                        className="font-serif text-lg font-bold text-[#1e1b14] dark:text-[#f5dc8e]"
                      >
                        {managedTheme.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingThemeHeaderTitle(managedTheme.title);
                          setIsEditingThemeHeader(true);
                        }}
                        aria-label="Renomear tema"
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#8a6012] hover:bg-[#faf7f0] dark:text-[#d9b24c] dark:hover:bg-[#1a150a]"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Renomear</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCloseManageTheme}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6b6050] hover:bg-[#f2ead9] dark:text-[#a89e8a] dark:hover:bg-[#1a150a]"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddStudyForm((prev) => !prev);
                    setModalFeedback(null);
                  }}
                  data-testid="toggle-add-theme-study-btn"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{showAddStudyForm ? 'Ocultar formulário' : 'Adicionar estudo'}</span>
                </button>

                {annualPlanning.themes.length > 1 && (
                  <button
                    type="button"
                    data-testid="manage-theme-delete-btn"
                    onClick={() =>
                      setConfirmDeleteThemeKey(
                        confirmDeleteThemeKey === `modal:${managedTheme.id}`
                          ? null
                          : `modal:${managedTheme.id}`
                      )
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Excluir tema</span>
                  </button>
                )}
              </div>

              {confirmDeleteThemeKey === `modal:${managedTheme.id}` && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200">
                  <span>
                    {isManagedThemeUsed
                      ? 'Este tema está em uso em um mês. Ao excluir, o mês será reatribuído automaticamente.'
                      : 'Confirmar exclusão deste tema do mês da biblioteca?'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="confirm-delete-managed-theme-btn"
                      onClick={() => handleDeleteThemeById(managedTheme.id, true)}
                      className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      Confirmar exclusão
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteThemeKey(null)}
                      className="rounded-md border border-red-300 px-2.5 py-1 text-xs font-medium text-red-800 dark:border-red-800 dark:text-red-200"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {modalFeedback && (
                <div className="rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 py-2 text-xs font-medium text-[#7a540e] dark:border-[#3e3115] dark:bg-[#1a150a] dark:text-[#f5dc8e]">
                  {modalFeedback}
                </div>
              )}

              {showAddStudyForm && (
                <form
                  onSubmit={handleAddStudyToManagedTheme}
                  className="space-y-3 rounded-xl border border-[#dfd2b5] bg-[#faf7f0] p-3.5 dark:border-[#3e3115] dark:bg-[#141109]"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#7a540e] dark:text-[#d9b24c]">
                    Nova Sugestão de Estudo
                  </p>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                      Título do estudo *
                    </label>
                    <input
                      type="text"
                      required
                      data-testid="add-theme-study-title-input"
                      value={newStudyDraft.title}
                      onChange={(e) =>
                        setNewStudyDraft((prev) => ({ ...prev, title: e.target.value }))
                      }
                      placeholder="Ex.: O perdão que restaura a aliança"
                      className={FIELD_INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                      Referência Bíblica
                    </label>
                    <input
                      type="text"
                      value={newStudyDraft.bibleRef}
                      onChange={(e) =>
                        setNewStudyDraft((prev) => ({ ...prev, bibleRef: e.target.value }))
                      }
                      placeholder="Ex.: Colossenses 3:13"
                      className={FIELD_INPUT_CLASS}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                        Descrição breve
                      </label>
                      <textarea
                        rows={2}
                        value={newStudyDraft.description}
                        onChange={(e) =>
                          setNewStudyDraft((prev) => ({ ...prev, description: e.target.value }))
                        }
                        className={DETAIL_FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                        Objetivo espiritual
                      </label>
                      <textarea
                        rows={2}
                        value={newStudyDraft.objective}
                        onChange={(e) =>
                          setNewStudyDraft((prev) => ({ ...prev, objective: e.target.value }))
                        }
                        className={DETAIL_FIELD_CLASS}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddStudyForm(false)}
                      className="min-h-[34px] rounded-lg border border-[#dfd2b5] px-3 py-1 text-xs font-medium text-[#5a5143] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      data-testid="confirm-add-theme-study-btn"
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#9a6f18] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Salvar estudo</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2.5">
                {managedTheme.studies.map((study, idx) => {
                  const isEditingThis = editingStudyId === study.id;
                  const isUsed = isStudyUsedInAnyYear(annualPlanning, managedTheme.id, study.id);
                  const deleteConfirmId = `modal-study:${managedTheme.id}:${study.id}`;

                  return (
                    <div
                      key={study.id}
                      className="rounded-xl border border-[#e3d7bd] bg-white p-3.5 dark:border-[#2c2310] dark:bg-[#141109]"
                    >
                      {isEditingThis ? (
                        <div className="space-y-2.5">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                              Título *
                            </label>
                            <input
                              type="text"
                              value={editStudyDraft.title}
                              onChange={(e) =>
                                setEditStudyDraft((prev) => ({ ...prev, title: e.target.value }))
                              }
                              className={FIELD_INPUT_CLASS}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                              Referência Bíblica
                            </label>
                            <input
                              type="text"
                              value={editStudyDraft.bibleRef}
                              onChange={(e) =>
                                setEditStudyDraft((prev) => ({
                                  ...prev,
                                  bibleRef: e.target.value,
                                }))
                              }
                              className={FIELD_INPUT_CLASS}
                            />
                          </div>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                                Descrição breve
                              </label>
                              <textarea
                                rows={2}
                                value={editStudyDraft.description}
                                onChange={(e) =>
                                  setEditStudyDraft((prev) => ({
                                    ...prev,
                                    description: e.target.value,
                                  }))
                                }
                                className={DETAIL_FIELD_CLASS}
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                                Objetivo espiritual
                              </label>
                              <textarea
                                rows={2}
                                value={editStudyDraft.objective}
                                onChange={(e) =>
                                  setEditStudyDraft((prev) => ({
                                    ...prev,
                                    objective: e.target.value,
                                  }))
                                }
                                className={DETAIL_FIELD_CLASS}
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingStudyId(null)}
                              className="min-h-[34px] rounded-lg border border-[#dfd2b5] px-3 py-1 text-xs font-medium text-[#5a5143] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditedStudy(study.id)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#9a6f18] px-3 py-1 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                            >
                              <Save className="h-3.5 w-3.5" />
                              <span>Salvar alterações</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                                <span className="mr-1.5 font-mono text-xs text-[#9a6f18] dark:text-[#d9b24c]">
                                  {idx + 1}.
                                </span>
                                {study.title}
                              </p>
                              {study.bibleRef && (
                                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#7a540e] dark:text-[#d9b24c]">
                                  <BookOpen className="h-3.5 w-3.5 shrink-0" />
                                  <span>{study.bibleRef}</span>
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleReorderThemeStudy(study.id, 'up')}
                                aria-label={`Mover estudo ${idx + 1} para cima`}
                                className="flex h-7 w-7 items-center justify-center rounded-md text-[#6b6050] hover:bg-[#faf7f0] disabled:opacity-30 dark:text-[#a89e8a] dark:hover:bg-[#1a150a]"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === managedTheme.studies.length - 1}
                                onClick={() => handleReorderThemeStudy(study.id, 'down')}
                                aria-label={`Mover estudo ${idx + 1} para baixo`}
                                className="flex h-7 w-7 items-center justify-center rounded-md text-[#6b6050] hover:bg-[#faf7f0] disabled:opacity-30 dark:text-[#a89e8a] dark:hover:bg-[#1a150a]"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEditStudy(study)}
                                aria-label={`Editar estudo ${idx + 1}`}
                                data-testid={`manage-study-edit-btn-${idx + 1}`}
                                className="flex h-7 w-7 items-center justify-center rounded-md text-[#7a540e] hover:bg-[#faf7f0] dark:text-[#d9b24c] dark:hover:bg-[#1a150a]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isUsed) {
                                    setConfirmDeleteStudyKey(
                                      confirmDeleteStudyKey === deleteConfirmId
                                        ? null
                                        : deleteConfirmId
                                    );
                                  } else {
                                    handleDeleteStudyFromThemeById(managedTheme.id, study.id);
                                  }
                                }}
                                title="Excluir sugestão de encontro"
                                aria-label={`Excluir estudo ${idx + 1}`}
                                data-testid={`manage-study-delete-btn-${idx + 1}`}
                                className="flex h-7 w-7 items-center justify-center rounded-md text-[#7c6d56] hover:bg-red-50 hover:text-red-700 dark:text-[#a89e8a] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {confirmDeleteStudyKey === deleteConfirmId && (
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200">
                              <span>
                                Este subtema está vinculado a um encontro. Excluir da biblioteca?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteStudyFromThemeById(managedTheme.id, study.id)
                                  }
                                  className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-700"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteStudyKey(null)}
                                  className="rounded border border-red-300 px-2 py-0.5 text-[11px] font-medium text-red-800 dark:border-red-800 dark:text-red-200"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          )}

                          {(study.description || study.objective) && (
                            <div className="mt-2 space-y-1 text-xs leading-relaxed text-[#5a5143] dark:text-[#bdb39c]">
                              {study.description && <p>{study.description}</p>}
                              {study.objective && (
                                <p>
                                  <strong className="font-semibold text-[#7a540e] dark:text-[#d9b24c]">
                                    Objetivo:
                                  </strong>{' '}
                                  {study.objective}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Manage All Monthly Themes Library */}
      {manageAllThemesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-all-themes-modal-title"
          onClick={() => {
            setManageAllThemesOpen(false);
            setEditingLibraryThemeId(null);
            setConfirmDeleteThemeKey(null);
          }}
        >
          <div
            data-testid="manage-all-themes-modal"
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-2xl dark:border-[#3e3115] dark:bg-[#0d0d0d]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-[#ece2cc] px-5 py-4 dark:border-[#2c2310]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#9a6f18] dark:text-[#d9b24c]">
                    Biblioteca de Temas do Mês ({annualPlanning.themes.length})
                  </p>
                  <h3
                    id="manage-all-themes-modal-title"
                    className="mt-1 font-serif text-lg font-bold text-[#1e1b14] dark:text-[#f5dc8e]"
                  >
                    Editar, adicionar ou excluir temas do mês
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setManageAllThemesOpen(false);
                    setEditingLibraryThemeId(null);
                    setConfirmDeleteThemeKey(null);
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6b6050] hover:bg-[#f2ead9] dark:text-[#a89e8a] dark:hover:bg-[#1a150a]"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#786b56] dark:text-[#9c917c]" />
                  <input
                    type="text"
                    value={themeLibrarySearch}
                    onChange={(e) => setThemeLibrarySearch(e.target.value)}
                    placeholder="Buscar entre os temas do mês..."
                    data-testid="manage-all-themes-search"
                    className={`${FIELD_INPUT_CLASS} pl-9`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenNewThemeModal(null)}
                  data-testid="manage-all-themes-add-btn"
                  className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Adicionar tema</span>
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-5">
              {annualPlanning.themes
                .filter((theme) => {
                  const q = normalizeDuplicateTextKey(themeLibrarySearch);
                  if (!q) return true;
                  return (
                    normalizeDuplicateTextKey(theme.title).includes(q) ||
                    String(theme.number).includes(q)
                  );
                })
                .map((theme) => {
                  const isEditingThis = editingLibraryThemeId === theme.id;
                  const inUse = isThemeUsedInAnyYear(annualPlanning, theme.id);
                  const confirmKey = `all-modal:${theme.id}`;

                  return (
                    <div
                      key={theme.id}
                      data-testid={`library-theme-row-${theme.number}`}
                      className="rounded-xl border border-[#e3d7bd] bg-white p-3 dark:border-[#2c2310] dark:bg-[#141109]"
                    >
                      {isEditingThis ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            data-testid={`library-theme-edit-input-${theme.number}`}
                            value={editingLibraryThemeDraft}
                            onChange={(e) => setEditingLibraryThemeDraft(e.target.value)}
                            className={`${FIELD_INPUT_CLASS} flex-1`}
                          />
                          <button
                            type="button"
                            data-testid={`library-theme-save-btn-${theme.number}`}
                            onClick={() => handleSaveLibraryThemeTitle(theme.id)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#9a6f18] px-3 py-1 text-xs font-semibold text-white hover:bg-[#7d5912] dark:bg-[#d9b24c] dark:text-black"
                          >
                            <Save className="h-3.5 w-3.5" />
                            <span>Salvar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingLibraryThemeId(null)}
                            className="min-h-[36px] rounded-lg border border-[#dfd2b5] px-2.5 py-1 text-xs font-medium text-[#5a5143] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                              <span className="mr-1.5 font-mono text-xs text-[#9a6f18] dark:text-[#d9b24c]">
                                {theme.number}.
                              </span>
                              {theme.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#6b6050] dark:text-[#a89e8a]">
                              {theme.studies.length}{' '}
                              {theme.studies.length === 1
                                ? 'sugestão de devocional'
                                : 'sugestões de devocional'}
                              {inUse ? ' · Em uso no planejamento' : ''}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setManageAllThemesOpen(false);
                                handleOpenManageTheme(theme);
                              }}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#dfd2b5] px-2 text-[11px] font-semibold text-[#7a540e] hover:bg-[#faf7f0] dark:border-[#3e3115] dark:text-[#d9b24c] dark:hover:bg-[#1a150a]"
                            >
                              <Layers className="h-3 w-3" />
                              <span>Subtemas</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLibraryThemeId(theme.id);
                                setEditingLibraryThemeDraft(theme.title);
                              }}
                              aria-label={`Editar tema ${theme.number}`}
                              data-testid={`library-theme-edit-btn-${theme.number}`}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-[#7a540e] hover:bg-[#faf7f0] dark:text-[#d9b24c] dark:hover:bg-[#1a150a]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            {annualPlanning.themes.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteThemeKey(
                                    confirmDeleteThemeKey === confirmKey ? null : confirmKey
                                  )
                                }
                                aria-label={`Excluir tema ${theme.number}`}
                                data-testid={`library-theme-delete-btn-${theme.number}`}
                                className="flex h-7 w-7 items-center justify-center rounded-md text-[#7c6d56] hover:bg-red-50 hover:text-red-700 dark:text-[#a89e8a] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {confirmDeleteThemeKey === confirmKey && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200">
                          <span>
                            {inUse
                              ? 'Tema em uso em algum mês. Confirmar exclusão e reatribuição?'
                              : 'Confirmar exclusão deste tema do mês?'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`library-theme-confirm-delete-${theme.number}`}
                              onClick={() => handleDeleteThemeById(theme.id)}
                              className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-700"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteThemeKey(null)}
                              className="rounded border border-red-300 px-2 py-0.5 text-[11px] font-medium text-red-800 dark:border-red-800 dark:text-red-200"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Duplicate Theme / Devotional Confirmation Guard */}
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

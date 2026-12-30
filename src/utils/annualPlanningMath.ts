import { DEFAULT_ANNUAL_THEME_LIBRARY } from '../data/annualThemeLibrary';
import {
  AnnualBirthdayCelebrationScope,
  AnnualItemActivityType,
  AnnualMonthAssignment,
  AnnualMonthStudyItem,
  AnnualPlanningState,
  AnnualStudySuggestion,
  AnnualThemeLibraryItem,
  AnnualYearPlan,
  CalendarCategoryConfig,
  CalendarEvent,
  MonthlyStudyFrequency,
} from '../types/calendar';
import {
  clampCalendarYear,
  formatIsoDateYmd,
  getWeekdaysInMonth,
} from './calendarYearMath';
import { normalizeStudyWeekday } from './studyScheduleMath';

export const ANNUAL_ACTIVITY_TYPE_OPTIONS: ReadonlyArray<{
  id: AnnualItemActivityType;
  label: string;
  shortLabel: string;
  itemPrefix: string;
}> = [
  { id: 'study', label: 'Devocional', shortLabel: 'Devocional', itemPrefix: 'Encontro' },
  {
    id: 'birthday',
    label: 'Aniversariantes',
    shortLabel: 'Aniversariantes',
    itemPrefix: 'Aniversariantes',
  },
  {
    id: 'fellowship',
    label: 'Comemoração / Confraternização',
    shortLabel: 'Comemoração',
    itemPrefix: 'Comemoração',
  },
  { id: 'other', label: 'Outra Atividade', shortLabel: 'Atividade', itemPrefix: 'Atividade' },
];

export const ANNUAL_BIRTHDAY_SCOPE_OPTIONS: ReadonlyArray<{
  id: AnnualBirthdayCelebrationScope;
  label: string;
}> = [
  { id: 'mensal', label: 'Aniversariantes do mês' },
  { id: 'bimestral', label: 'Aniversariantes do bimestre' },
  { id: 'trimestral', label: 'Aniversariantes do trimestre' },
  { id: 'personalizado', label: 'Personalizado' },
];

export const ANNUAL_FELLOWSHIP_PRESETS: ReadonlyArray<string> = [
  'Comemoração e Confraternização do Grupo',
  'Jantar Especial dos Casais',
  'Noite de Comunhão e Louvor',
  'Encontro das Famílias',
  'Culto de Ação de Graças do GP',
];

const SHORT_MONTH_LABELS = [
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
] as const;

const VALID_ACTIVITY_TYPES = new Set<AnnualItemActivityType>([
  'study',
  'birthday',
  'fellowship',
  'other',
]);

const VALID_BIRTHDAY_SCOPES = new Set<AnnualBirthdayCelebrationScope>([
  'mensal',
  'bimestral',
  'trimestral',
  'personalizado',
]);

export function normalizeAnnualItemActivityType(value: unknown): AnnualItemActivityType {
  if (typeof value === 'string' && VALID_ACTIVITY_TYPES.has(value as AnnualItemActivityType)) {
    return value as AnnualItemActivityType;
  }
  return 'study';
}

export function normalizeAnnualBirthdayScope(
  value: unknown
): AnnualBirthdayCelebrationScope | undefined {
  if (
    typeof value === 'string' &&
    VALID_BIRTHDAY_SCOPES.has(value as AnnualBirthdayCelebrationScope)
  ) {
    return value as AnnualBirthdayCelebrationScope;
  }
  return undefined;
}

export function getBirthdayCelebrationMonthsForScope(
  month: number,
  scope: AnnualBirthdayCelebrationScope = 'mensal',
  customMonths?: number[]
): number[] {
  const safeMonth = Math.max(1, Math.min(12, Math.round(month)));
  if (scope === 'mensal') {
    return [safeMonth];
  }
  if (scope === 'bimestral') {
    const start = Math.floor((safeMonth - 1) / 2) * 2 + 1;
    return [start, Math.min(12, start + 1)];
  }
  if (scope === 'trimestral') {
    const start = Math.floor((safeMonth - 1) / 3) * 3 + 1;
    return [start, Math.min(12, start + 1), Math.min(12, start + 2)];
  }
  const unique = Array.from(
    new Set(
      (customMonths ?? [])
        .map((m) => Math.round(m))
        .filter((m) => Number.isFinite(m) && m >= 1 && m <= 12)
    )
  ).sort((a, b) => a - b);
  return unique.length > 0 ? unique : [safeMonth];
}

export function buildDefaultCelebrationTitle(
  month: number,
  activityType: AnnualItemActivityType,
  birthdayScope: AnnualBirthdayCelebrationScope = 'mensal',
  customMonths?: number[],
  customActivityLabel?: string
): string {
  const safeMonth = Math.max(1, Math.min(12, Math.round(month)));
  const monthName = ANNUAL_MONTH_NAMES[safeMonth - 1]?.name ?? `Mês ${safeMonth}`;

  if (activityType === 'birthday') {
    const months = getBirthdayCelebrationMonthsForScope(safeMonth, birthdayScope, customMonths);
    if (birthdayScope === 'mensal') {
      return `Comemoração dos Aniversariantes de ${monthName}`;
    }
    if (birthdayScope === 'bimestral') {
      const range = months.map((m) => SHORT_MONTH_LABELS[m - 1]).join(' e ');
      return `Comemoração dos Aniversariantes do Bimestre (${range})`;
    }
    if (birthdayScope === 'trimestral') {
      const quarter = Math.floor((safeMonth - 1) / 3) + 1;
      const range = `${SHORT_MONTH_LABELS[months[0] - 1]}–${SHORT_MONTH_LABELS[months[months.length - 1] - 1]}`;
      return `Comemoração dos Aniversariantes do ${quarter}º Trimestre (${range})`;
    }
    const list = months.map((m) => SHORT_MONTH_LABELS[m - 1]).join(', ');
    return `Comemoração dos Aniversariantes (${list})`;
  }

  if (activityType === 'fellowship') {
    return 'Comemoração e Confraternização do Grupo';
  }

  if (activityType === 'other') {
    return customActivityLabel?.trim() || '';
  }

  return '';
}

function isAutoGeneratedCelebrationTitle(title: string): boolean {
  const clean = title.trim();
  if (!clean) return true;
  return (
    clean.startsWith('Comemoração dos Aniversariantes') ||
    clean === 'Comemoração e Confraternização do Grupo'
  );
}

export const MONTHLY_STUDY_FREQUENCY_OPTIONS: ReadonlyArray<{
  id: MonthlyStudyFrequency;
  label: string;
  shortLabel: string;
  helper: string;
}> = [
  {
    id: 'diario',
    label: 'Diário',
    shortLabel: 'Diário',
    helper: 'Todos os dias do mês (28 a 31 encontros)',
  },
  {
    id: 'semanal',
    label: 'Semanal',
    shortLabel: 'Semanal',
    helper: 'Todas as ocorrências semanais do mês (4 ou 5)',
  },
  {
    id: 'quinzenal',
    label: 'Quinzenal',
    shortLabel: 'Quinzenal',
    helper: 'A cada 15 dias no mês (2 ou 3 encontros)',
  },
  {
    id: 'trimestral',
    label: 'Trimestral',
    shortLabel: 'Trimestral',
    helper: '1 encontro de referência para o trimestre/mês',
  },
  {
    id: 'personalizado',
    label: 'Personalizado',
    shortLabel: 'Personalizado',
    helper: 'Quantidade livre definida pelo Guia',
  },
];

const VALID_FREQUENCIES = new Set<MonthlyStudyFrequency>([
  'diario',
  'semanal',
  'quinzenal',
  'trimestral',
  'personalizado',
]);

export function normalizeMonthlyStudyFrequency(
  value: unknown
): MonthlyStudyFrequency | undefined {
  if (typeof value === 'string' && VALID_FREQUENCIES.has(value as MonthlyStudyFrequency)) {
    return value as MonthlyStudyFrequency;
  }
  return undefined;
}

/**
 * Calculates real calendar ISO dates (YYYY-MM-DD) for a month according to the chosen
 * frequency and the group's meeting weekday (0=Dom .. 6=Sáb, default 5=Sexta).
 */
export function calculateMonthlyStudyOccurrences(
  year: number,
  month: number,
  frequency: MonthlyStudyFrequency,
  studyWeekday: number = 5,
  customCount?: number
): string[] {
  const safeYear = clampCalendarYear(year);
  const safeMonth = Math.max(1, Math.min(12, Math.round(month)));
  const safeWeekday = normalizeStudyWeekday(studyWeekday);
  const daysInMonth = new Date(safeYear, safeMonth, 0).getDate();
  const weekdayDays = getWeekdaysInMonth(safeYear, safeMonth, safeWeekday);

  if (frequency === 'diario') {
    const dates: string[] = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
      dates.push(formatIsoDateYmd(safeYear, safeMonth, day));
    }
    return dates;
  }

  if (frequency === 'semanal') {
    return weekdayDays.map((day) => formatIsoDateYmd(safeYear, safeMonth, day));
  }

  if (frequency === 'quinzenal') {
    const biweeklyDays = weekdayDays.filter((_, idx) => idx % 2 === 0);
    return biweeklyDays.map((day) => formatIsoDateYmd(safeYear, safeMonth, day));
  }

  if (frequency === 'trimestral') {
    const firstDay = weekdayDays[0] ?? 1;
    return [formatIsoDateYmd(safeYear, safeMonth, firstDay)];
  }

  // Personalizado: manual count 1..daysInMonth (clamped 1..31)
  const targetCount = Math.max(
    1,
    Math.min(daysInMonth, Math.round(typeof customCount === 'number' && Number.isFinite(customCount) ? customCount : 1))
  );

  if (targetCount <= weekdayDays.length) {
    return weekdayDays
      .slice(0, targetCount)
      .map((day) => formatIsoDateYmd(safeYear, safeMonth, day));
  }

  const pickedDays = new Set<number>(weekdayDays);
  const remainingNeeded = targetCount - pickedDays.size;
  const availableDays: number[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    if (!pickedDays.has(d)) availableDays.push(d);
  }
  const step = availableDays.length / Math.max(1, remainingNeeded);
  for (let i = 0; i < remainingNeeded; i += 1) {
    const idx = Math.min(availableDays.length - 1, Math.floor(i * step));
    const chosen = availableDays[idx];
    if (chosen !== undefined) pickedDays.add(chosen);
  }
  for (let d = 1; d <= daysInMonth && pickedDays.size < targetCount; d += 1) {
    pickedDays.add(d);
  }

  return Array.from(pickedDays)
    .sort((a, b) => a - b)
    .slice(0, targetCount)
    .map((day) => formatIsoDateYmd(safeYear, safeMonth, day));
}

function makeStudyItemId(month: number, seed?: string): string {
  const suffix =
    seed || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return `m${String(month).padStart(2, '0')}-study-${suffix}`;
}

function buildLegacySingleStudyItem(
  assignment: Pick<
    AnnualMonthAssignment,
    'month' | 'studyId' | 'studyTitle' | 'bibleRef' | 'description' | 'objective'
  >,
  fallbackStudy?: AnnualStudySuggestion
): AnnualMonthStudyItem {
  return {
    id: makeStudyItemId(assignment.month, '01'),
    order: 1,
    suggestionId: assignment.studyId || fallbackStudy?.id || undefined,
    title: assignment.studyTitle?.trim() || fallbackStudy?.title || '',
    bibleRef: assignment.bibleRef?.trim() || fallbackStudy?.bibleRef || '',
    description: assignment.description?.trim() || fallbackStudy?.description || '',
    objective: assignment.objective?.trim() || fallbackStudy?.objective || '',
  };
}

function sanitizeStudyItemsList(
  rawList: unknown,
  month: number
): AnnualMonthStudyItem[] {
  if (!Array.isArray(rawList)) return [];
  const usedIds = new Set<string>();
  const cleaned: AnnualMonthStudyItem[] = [];

  rawList.forEach((rawItem, idx) => {
    if (!rawItem || typeof rawItem !== 'object') return;
    const item = rawItem as Partial<AnnualMonthStudyItem>;
    let id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : makeStudyItemId(month, String(idx + 1).padStart(2, '0'));
    while (usedIds.has(id)) {
      id = `${id}-${idx + 1}`;
    }
    usedIds.add(id);

    const activityType = normalizeAnnualItemActivityType(item.activityType);
    const birthdayScope = normalizeAnnualBirthdayScope(item.birthdayScope);
    const birthdayMonths = Array.isArray(item.birthdayMonths)
      ? Array.from(
          new Set(
            item.birthdayMonths
              .map((m) => Math.round(Number(m)))
              .filter((m) => Number.isFinite(m) && m >= 1 && m <= 12)
          )
        ).sort((a, b) => a - b)
      : undefined;

    cleaned.push({
      id,
      order: cleaned.length + 1,
      ...(activityType !== 'study' ? { activityType } : {}),
      ...(activityType === 'birthday' && birthdayScope ? { birthdayScope } : {}),
      ...(activityType === 'birthday' && birthdayMonths && birthdayMonths.length > 0
        ? { birthdayMonths }
        : {}),
      ...(typeof item.customCategoryId === 'string' && item.customCategoryId.trim()
        ? { customCategoryId: item.customCategoryId.trim() }
        : {}),
      ...(typeof item.customActivityLabel === 'string' && item.customActivityLabel.trim()
        ? { customActivityLabel: item.customActivityLabel.trim() }
        : {}),
      ...(typeof item.suggestionId === 'string' && item.suggestionId.trim()
        ? { suggestionId: item.suggestionId.trim() }
        : {}),
      title: typeof item.title === 'string' ? item.title : '',
      bibleRef: typeof item.bibleRef === 'string' ? item.bibleRef : '',
      description: typeof item.description === 'string' ? item.description : '',
      objective: typeof item.objective === 'string' ? item.objective : '',
      ...(typeof item.scheduledDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.scheduledDate)
        ? { scheduledDate: item.scheduledDate }
        : {}),
    });
  });

  return cleaned;
}

function syncAssignmentWithStudies(
  assignment: AnnualMonthAssignment,
  studies: AnnualMonthStudyItem[],
  now: string
): AnnualMonthAssignment {
  const reindexed = studies.map((item, idx) => ({
    ...item,
    order: idx + 1,
  }));
  const primary = reindexed.find((s) => s.title.trim().length > 0) ?? reindexed[0];

  return {
    ...assignment,
    studyId: primary?.suggestionId ?? assignment.studyId ?? '',
    studyTitle: primary?.title.trim() ?? '',
    bibleRef: primary?.bibleRef.trim() ?? '',
    description: primary?.description.trim() ?? '',
    objective: primary?.objective.trim() ?? '',
    studies: reindexed,
    updatedAt: now,
  };
}

function isIsoDateInYearMonth(iso: string | undefined, year: number, month: number): boolean {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const prefix = `${clampCalendarYear(year)}-${String(month).padStart(2, '0')}-`;
  return iso.startsWith(prefix);
}

export const ANNUAL_MONTH_NAMES: ReadonlyArray<{ month: number; code: string; name: string }> = [
  { month: 1, code: '01', name: 'Janeiro' },
  { month: 2, code: '02', name: 'Fevereiro' },
  { month: 3, code: '03', name: 'Março' },
  { month: 4, code: '04', name: 'Abril' },
  { month: 5, code: '05', name: 'Maio' },
  { month: 6, code: '06', name: 'Junho' },
  { month: 7, code: '07', name: 'Julho' },
  { month: 8, code: '08', name: 'Agosto' },
  { month: 9, code: '09', name: 'Setembro' },
  { month: 10, code: '10', name: 'Outubro' },
  { month: 11, code: '11', name: 'Novembro' },
  { month: 12, code: '12', name: 'Dezembro' },
];

export function cloneDefaultAnnualThemeLibrary(): AnnualThemeLibraryItem[] {
  return DEFAULT_ANNUAL_THEME_LIBRARY.map((theme) => ({
    ...theme,
    studies: theme.studies.map((study) => ({ ...study })),
  }));
}

function buildAssignmentFromTheme(
  month: number,
  theme: AnnualThemeLibraryItem,
  studyIndex = 0,
  customThemeTitle?: string
): AnnualMonthAssignment {
  const study = theme.studies[studyIndex] ?? theme.studies[0];
  const now = new Date().toISOString();
  const initialStudyItem: AnnualMonthStudyItem = {
    id: makeStudyItemId(month, '01'),
    order: 1,
    suggestionId: study?.id || undefined,
    title: study?.title ?? '',
    bibleRef: study?.bibleRef ?? '',
    description: study?.description ?? '',
    objective: study?.objective ?? '',
  };
  return {
    month,
    themeId: theme.id,
    ...(customThemeTitle ? { customThemeTitle } : {}),
    studyId: study?.id ?? '',
    studyTitle: study?.title ?? '',
    bibleRef: study?.bibleRef ?? '',
    description: study?.description ?? '',
    objective: study?.objective ?? '',
    studies: [initialStudyItem],
    updatedAt: now,
  };
}

export function buildDefaultYearPlan(
  year: number,
  themes: AnnualThemeLibraryItem[],
  customMonthThemes?: Record<number, string>
): AnnualYearPlan {
  const safeThemes = themes.length > 0 ? themes : cloneDefaultAnnualThemeLibrary();
  const now = new Date().toISOString();
  const months: Record<number, AnnualMonthAssignment> = {};

  for (let month = 1; month <= 12; month += 1) {
    const theme = safeThemes[(month - 1) % safeThemes.length];
    const overrideTitle = customMonthThemes?.[month]?.trim();
    months[month] = buildAssignmentFromTheme(
      month,
      theme,
      0,
      overrideTitle && overrideTitle !== theme.title ? overrideTitle : undefined
    );
  }

  return {
    year,
    months,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultAnnualPlanningState(
  initialYear: number = 2027,
  customMonthThemes?: Record<number, string>
): AnnualPlanningState {
  const themes = cloneDefaultAnnualThemeLibrary();
  const yearPlan = buildDefaultYearPlan(initialYear, themes, customMonthThemes);
  return {
    version: 3,
    themes,
    years: {
      [String(initialYear)]: yearPlan,
    },
  };
}

export function normalizeAnnualPlanningState(
  raw: unknown,
  fallbackYear: number = 2027,
  customMonthThemes?: Record<number, string>
): AnnualPlanningState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultAnnualPlanningState(fallbackYear, customMonthThemes);
  }

  const candidate = raw as Partial<AnnualPlanningState>;
  const defaultThemes = cloneDefaultAnnualThemeLibrary();
  const isV3 = candidate.version === 3;
  const isV2 = candidate.version === 2;

  const sanitizeStudies = (rawStudies: unknown): AnnualStudySuggestion[] =>
    Array.isArray(rawStudies)
      ? rawStudies
          .filter(
            (s): s is AnnualStudySuggestion =>
              Boolean(s && typeof s === 'object' && typeof s.id === 'string' && typeof s.title === 'string')
          )
          .map((s) => ({
            id: s.id,
            title: s.title.trim(),
            bibleRef: typeof s.bibleRef === 'string' ? s.bibleRef.trim() : '',
            description: typeof s.description === 'string' ? s.description.trim() : '',
            objective: typeof s.objective === 'string' ? s.objective.trim() : '',
            isCustom: Boolean(s.isCustom),
          }))
          .filter((s) => s.title.length > 0)
      : [];

  let themes: AnnualThemeLibraryItem[];
  if (Array.isArray(candidate.themes) && candidate.themes.length > 0) {
    if (isV3) {
      // Version 3 treats the saved library as authoritative so user deletions/edits of any theme or subtheme persist
      const cleaned: AnnualThemeLibraryItem[] = [];
      const seenIds = new Set<string>();
      for (const item of candidate.themes) {
        if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) {
          continue;
        }
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        cleaned.push({
          id: item.id,
          number:
            typeof item.number === 'number' && Number.isFinite(item.number)
              ? item.number
              : cleaned.length + 1,
          title:
            typeof item.title === 'string' && item.title.trim()
              ? item.title.trim()
              : 'Tema do Mês',
          isCustom: Boolean(item.isCustom),
          studies: sanitizeStudies(item.studies),
        });
      }
      themes = cleaned.length > 0 ? cleaned : defaultThemes;
    } else {
      // Migrate v1/v2 -> v3 (60 themes x 20 subthemes = 1,200 devotionals)
      // while preserving custom themes, custom studies, edited default theme titles, and v2 edits.
      const candidateById = new Map<string, AnnualThemeLibraryItem>();
      const customThemes: AnnualThemeLibraryItem[] = [];
      const defaultIds = new Set(defaultThemes.map((d) => d.id));

      for (const item of candidate.themes) {
        if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) {
          continue;
        }
        if (defaultIds.has(item.id)) {
          candidateById.set(item.id, item);
        } else {
          customThemes.push({
            id: item.id,
            number:
              typeof item.number === 'number' && Number.isFinite(item.number)
                ? item.number
                : 60 + customThemes.length + 1,
            title:
              typeof item.title === 'string' && item.title.trim()
                ? item.title.trim()
                : 'Tema do Mês',
            isCustom: true,
            studies: sanitizeStudies(item.studies),
          });
        }
      }

      const upgradedDefaults = defaultThemes.map((def) => {
        const prev = candidateById.get(def.id);
        if (!prev) return def;
        const prevStudies = sanitizeStudies(prev.studies);
        const prevStudyById = new Map(prevStudies.map((s) => [s.id, s]));
        const existingStudyIds = new Set(def.studies.map((s) => s.id));
        const mergedDefaults = def.studies.map((s) => {
          if (isV2) {
            const edited = prevStudyById.get(s.id);
            if (edited) {
              return {
                ...s,
                title: edited.title || s.title,
                bibleRef: edited.bibleRef || s.bibleRef,
                description: edited.description || s.description,
                objective: edited.objective || s.objective,
              };
            }
          }
          return { ...s };
        });
        const extraStudies = prevStudies.filter(
          (s) => s.isCustom && !existingStudyIds.has(s.id)
        );
        return {
          ...def,
          title:
            typeof prev.title === 'string' && prev.title.trim() ? prev.title.trim() : def.title,
          studies: [...mergedDefaults, ...extraStudies],
        };
      });

      const renumberedCustom = customThemes.map((ct, idx) => ({
        ...ct,
        number: Math.max(upgradedDefaults.length + idx + 1, ct.number),
      }));

      themes = [...upgradedDefaults, ...renumberedCustom];
    }
  } else {
    themes = defaultThemes;
  }

  const normalizedYears: Record<string, AnnualYearPlan> = {};
  if (candidate.years && typeof candidate.years === 'object') {
    for (const [yearKey, yearPlan] of Object.entries(candidate.years)) {
      const parsedYear = Number(yearKey);
      if (!Number.isFinite(parsedYear) || parsedYear < 2020 || parsedYear > 2100 || !yearPlan || typeof yearPlan !== 'object') {
        continue;
      }
      const fallbackPlan = buildDefaultYearPlan(parsedYear, themes);
      const normalizedMonths: Record<number, AnnualMonthAssignment> = {};
      for (let month = 1; month <= 12; month += 1) {
        const rawMonth = yearPlan.months?.[month] ?? (yearPlan.months as Record<string, AnnualMonthAssignment> | undefined)?.[String(month)];
        if (rawMonth && typeof rawMonth === 'object' && typeof rawMonth.themeId === 'string') {
          const matchedTheme = themes.find((t) => t.id === rawMonth.themeId) ?? themes[(month - 1) % themes.length];
          const matchedStudy =
            matchedTheme.studies.find((s) => s.id === rawMonth.studyId) ?? matchedTheme.studies[0];
          const baseAssignment: AnnualMonthAssignment = {
            month,
            themeId: matchedTheme.id,
            ...(typeof rawMonth.customThemeTitle === 'string' && rawMonth.customThemeTitle.trim()
              ? { customThemeTitle: rawMonth.customThemeTitle.trim() }
              : {}),
            studyId: matchedStudy?.id ?? rawMonth.studyId ?? '',
            studyTitle:
              typeof rawMonth.studyTitle === 'string' && rawMonth.studyTitle.trim()
                ? rawMonth.studyTitle.trim()
                : matchedStudy?.title ?? '',
            bibleRef:
              typeof rawMonth.bibleRef === 'string'
                ? rawMonth.bibleRef.trim()
                : matchedStudy?.bibleRef ?? '',
            description:
              typeof rawMonth.description === 'string'
                ? rawMonth.description.trim()
                : matchedStudy?.description ?? '',
            objective:
              typeof rawMonth.objective === 'string'
                ? rawMonth.objective.trim()
                : matchedStudy?.objective ?? '',
            updatedAt: typeof rawMonth.updatedAt === 'string' ? rawMonth.updatedAt : fallbackPlan.updatedAt,
          };

          const parsedFrequency = normalizeMonthlyStudyFrequency(rawMonth.studyFrequency);
          const parsedStudies = sanitizeStudyItemsList(rawMonth.studies, month);
          const parsedPreserved = sanitizeStudyItemsList(rawMonth.preservedStudies, month);
          const resolvedStudies =
            parsedStudies.length > 0
              ? parsedStudies
              : [buildLegacySingleStudyItem(baseAssignment, matchedStudy)];

          const primaryStudy =
            resolvedStudies.find((s) => s.title.trim().length > 0) ?? resolvedStudies[0];

          normalizedMonths[month] = {
            ...baseAssignment,
            studyId: primaryStudy?.suggestionId ?? baseAssignment.studyId,
            studyTitle:
              parsedStudies.length > 0
                ? primaryStudy?.title.trim() ?? ''
                : baseAssignment.studyTitle,
            bibleRef:
              parsedStudies.length > 0
                ? primaryStudy?.bibleRef.trim() ?? ''
                : baseAssignment.bibleRef,
            description:
              parsedStudies.length > 0
                ? primaryStudy?.description.trim() ?? ''
                : baseAssignment.description,
            objective:
              parsedStudies.length > 0
                ? primaryStudy?.objective.trim() ?? ''
                : baseAssignment.objective,
            ...(parsedFrequency ? { studyFrequency: parsedFrequency } : {}),
            ...(typeof rawMonth.customStudyCount === 'number' &&
            Number.isFinite(rawMonth.customStudyCount) &&
            rawMonth.customStudyCount >= 1
              ? { customStudyCount: Math.min(31, Math.round(rawMonth.customStudyCount)) }
              : {}),
            studies: resolvedStudies,
            ...(parsedPreserved.length > 0 ? { preservedStudies: parsedPreserved } : {}),
            ...(rawMonth.isSaved === true ? { isSaved: true } : {}),
            ...(rawMonth.isSaved === true && typeof rawMonth.savedAt === 'string' && rawMonth.savedAt.trim()
              ? { savedAt: rawMonth.savedAt }
              : {}),
          };
        } else {
          normalizedMonths[month] = fallbackPlan.months[month];
        }
      }
      normalizedYears[String(parsedYear)] = {
        year: parsedYear,
        months: normalizedMonths,
        createdAt: typeof yearPlan.createdAt === 'string' ? yearPlan.createdAt : fallbackPlan.createdAt,
        updatedAt: typeof yearPlan.updatedAt === 'string' ? yearPlan.updatedAt : fallbackPlan.updatedAt,
      };
    }
  }

  const baseState: AnnualPlanningState = {
    version: 3,
    themes,
    years: normalizedYears,
  };

  return ensureAnnualYearPlan(baseState, fallbackYear);
}

export function ensureAnnualYearPlan(
  state: AnnualPlanningState,
  year: number,
  cloneFromYear?: number
): AnnualPlanningState {
  const key = String(year);
  if (state.years[key]) {
    return state;
  }

  const now = new Date().toISOString();
  const sourcePlan = cloneFromYear !== undefined ? state.years[String(cloneFromYear)] : undefined;

  let nextYearPlan: AnnualYearPlan;
  if (sourcePlan) {
    const clonedMonths: Record<number, AnnualMonthAssignment> = {};
    for (let month = 1; month <= 12; month += 1) {
      const existing = sourcePlan.months[month];
      if (existing) {
        const clonedStudies = existing.studies?.map((item) => ({
          ...item,
          scheduledDate: undefined,
        }));
        clonedMonths[month] = {
          ...existing,
          month,
          ...(clonedStudies ? { studies: clonedStudies } : {}),
          preservedStudies: undefined,
          isSaved: undefined,
          savedAt: undefined,
          updatedAt: now,
        };
      } else {
        clonedMonths[month] = buildAssignmentFromTheme(
          month,
          state.themes[(month - 1) % state.themes.length]
        );
      }
    }
    nextYearPlan = {
      year,
      months: clonedMonths,
      createdAt: now,
      updatedAt: now,
    };
  } else {
    nextYearPlan = buildDefaultYearPlan(year, state.themes);
  }

  return {
    ...state,
    years: {
      ...state.years,
      [key]: nextYearPlan,
    },
  };
}

export function getAvailablePlanningYears(
  state: AnnualPlanningState,
  activeYear?: number
): number[] {
  const set = new Set<number>();
  for (const key of Object.keys(state.years)) {
    const parsed = Number(key);
    if (Number.isFinite(parsed)) set.add(parsed);
  }
  if (typeof activeYear === 'number' && Number.isFinite(activeYear)) {
    set.add(activeYear);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function selectAnnualMonthTheme(
  state: AnnualPlanningState,
  year: number,
  month: number,
  themeId: string,
  options?: { avoidUsedSuggestions?: boolean }
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  const theme = ensured.themes.find((t) => t.id === themeId);
  if (!theme || month < 1 || month > 12) return ensured;

  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  const now = new Date().toISOString();

  const existingStudies =
    currentMonth?.studies && currentMonth.studies.length > 0
      ? currentMonth.studies
      : currentMonth
        ? [buildLegacySingleStudyItem(currentMonth)]
        : [];

  let nextAssignment: AnnualMonthAssignment;

  if (options?.avoidUsedSuggestions) {
    // Collect devotionals already used in OTHER months of the same year
    const usedIds = new Set<string>();
    const usedTitleKeys = new Set<string>();
    for (let m = 1; m <= 12; m += 1) {
      if (m === month) continue;
      const otherResolved = resolveAnnualMonthDisplay(ensured, year, m);
      for (const s of otherResolved.studies) {
        if (normalizeAnnualItemActivityType(s.activityType) !== 'study') continue;
        if (s.suggestionId) usedIds.add(s.suggestionId);
        const key = normalizeDuplicateTextKey(s.title);
        if (key.length >= 3) usedTitleKeys.add(key);
      }
    }

    const pickNextUnusedSuggestion = (): AnnualStudySuggestion | undefined => {
      const found = theme.studies.find(
        (s) =>
          !usedIds.has(s.id) &&
          !(normalizeDuplicateTextKey(s.title).length >= 3 && usedTitleKeys.has(normalizeDuplicateTextKey(s.title)))
      );
      if (found) {
        usedIds.add(found.id);
        const key = normalizeDuplicateTextKey(found.title);
        if (key.length >= 3) usedTitleKeys.add(key);
      }
      return found;
    };

    const baseList =
      existingStudies.length > 0
        ? existingStudies
        : [
            {
              id: makeStudyItemId(month, '01'),
              order: 1,
              title: '',
              bibleRef: '',
              description: '',
              objective: '',
            },
          ];

    // Preserve non-study items and manually typed custom devotionals (no suggestionId)
    for (const item of baseList) {
      if (
        normalizeAnnualItemActivityType(item.activityType) === 'study' &&
        !item.suggestionId &&
        item.title.trim().length > 0
      ) {
        const key = normalizeDuplicateTextKey(item.title);
        if (key.length >= 3) usedTitleKeys.add(key);
      }
    }

    const refreshedStudies = baseList.map((item, idx) => {
      const activityType = normalizeAnnualItemActivityType(item.activityType);
      if (activityType !== 'study') {
        return { ...item, order: idx + 1 };
      }
      const isCustomManual = !item.suggestionId && item.title.trim().length > 0;
      if (isCustomManual) {
        return { ...item, order: idx + 1 };
      }
      const suggestion = pickNextUnusedSuggestion();
      if (suggestion) {
        return {
          ...item,
          order: idx + 1,
          suggestionId: suggestion.id,
          title: suggestion.title,
          bibleRef: suggestion.bibleRef,
          description: suggestion.description,
          objective: suggestion.objective,
        };
      }
      return {
        ...item,
        order: idx + 1,
        suggestionId: undefined,
        title: '',
        bibleRef: '',
        description: '',
        objective: '',
      };
    });

    nextAssignment = syncAssignmentWithStudies(
      {
        ...(currentMonth ?? buildAssignmentFromTheme(month, theme, 0)),
        themeId: theme.id,
        customThemeTitle: undefined,
        preservedStudies: undefined,
      },
      refreshedStudies,
      now
    );
  } else if (currentMonth && existingStudies.length > 1) {
    nextAssignment = {
      ...currentMonth,
      themeId: theme.id,
      customThemeTitle: undefined,
      preservedStudies: undefined,
      updatedAt: now,
    };
  } else {
    nextAssignment = buildAssignmentFromTheme(month, theme, 0);
    if (currentMonth?.studyFrequency) {
      nextAssignment.studyFrequency = currentMonth.studyFrequency;
    }
    if (currentMonth?.customStudyCount) {
      nextAssignment.customStudyCount = currentMonth.customStudyCount;
    }
    if (existingStudies[0]?.scheduledDate && nextAssignment.studies?.[0]) {
      nextAssignment.studies[0].scheduledDate = existingStudies[0].scheduledDate;
    }
  }

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: nextAssignment,
        },
      },
    },
  };
}

export function selectAnnualMonthStudy(
  state: AnnualPlanningState,
  year: number,
  month: number,
  studyId: string
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return ensured;

  const theme = ensured.themes.find((t) => t.id === currentMonth.themeId);
  const study = theme?.studies.find((s) => s.id === studyId);
  if (!study) return ensured;

  const now = new Date().toISOString();
  const existingStudies =
    currentMonth.studies && currentMonth.studies.length > 0
      ? [...currentMonth.studies]
      : [buildLegacySingleStudyItem(currentMonth, study)];

  existingStudies[0] = {
    ...existingStudies[0],
    order: 1,
    suggestionId: study.id,
    title: study.title,
    bibleRef: study.bibleRef,
    description: study.description,
    objective: study.objective,
  };

  const nextMonth = syncAssignmentWithStudies(currentMonth, existingStudies, now);

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: nextMonth,
        },
      },
    },
  };
}

export function updateAnnualMonthAssignment(
  state: AnnualPlanningState,
  year: number,
  month: number,
  patch: Partial<
    Pick<
      AnnualMonthAssignment,
      'customThemeTitle' | 'studyTitle' | 'bibleRef' | 'description' | 'objective'
    >
  >
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return ensured;

  const now = new Date().toISOString();
  const existingStudies =
    currentMonth.studies && currentMonth.studies.length > 0
      ? currentMonth.studies.map((item) => ({ ...item }))
      : [buildLegacySingleStudyItem(currentMonth)];

  const touchesPrimaryStudy =
    patch.studyTitle !== undefined ||
    patch.bibleRef !== undefined ||
    patch.description !== undefined ||
    patch.objective !== undefined;

  if (touchesPrimaryStudy && existingStudies[0]) {
    existingStudies[0] = {
      ...existingStudies[0],
      ...(patch.studyTitle !== undefined ? { title: patch.studyTitle } : {}),
      ...(patch.bibleRef !== undefined ? { bibleRef: patch.bibleRef } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.objective !== undefined ? { objective: patch.objective } : {}),
    };
  }

  let nextMonth: AnnualMonthAssignment = {
    ...currentMonth,
    ...patch,
    studies: existingStudies,
    updatedAt: now,
  };
  if (patch.customThemeTitle !== undefined && !patch.customThemeTitle.trim()) {
    delete nextMonth.customThemeTitle;
  }
  if (touchesPrimaryStudy) {
    nextMonth = syncAssignmentWithStudies(nextMonth, existingStudies, now);
  }

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: nextMonth,
        },
      },
    },
  };
}

export function getAnnualMonthStudies(
  state: AnnualPlanningState,
  year: number,
  month: number
): AnnualMonthStudyItem[] {
  const yearPlan = state.years[String(year)];
  const assignment = yearPlan?.months[month];
  if (!assignment) return [];
  if (assignment.studies && assignment.studies.length > 0) {
    return assignment.studies.map((item, idx) => ({ ...item, order: idx + 1 }));
  }
  const theme = state.themes.find((t) => t.id === assignment.themeId);
  const fallbackStudy =
    theme?.studies.find((s) => s.id === assignment.studyId) ?? theme?.studies[0];
  return [buildLegacySingleStudyItem(assignment, fallbackStudy)];
}

/**
 * Configures a month's study frequency and automatically adjusts the number of study
 * slots based on real calendar occurrences, preserving already-filled studies safely.
 */
export function setAnnualMonthFrequency(
  state: AnnualPlanningState,
  year: number,
  month: number,
  frequency: MonthlyStudyFrequency,
  studyWeekday: number = 5,
  customCount?: number,
  options?: { autoFillFromTheme?: boolean }
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  if (month < 1 || month > 12) return ensured;

  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return ensured;

  const currentStudies = getAnnualMonthStudies(ensured, year, month);
  const resolvedCustomCount =
    frequency === 'personalizado'
      ? Math.max(
          1,
          Math.min(
            31,
            Math.round(
              customCount ??
                currentMonth.customStudyCount ??
                Math.max(1, currentStudies.length)
            )
          )
        )
      : undefined;

  const occurrences = calculateMonthlyStudyOccurrences(
    year,
    month,
    frequency,
    studyWeekday,
    resolvedCustomCount
  );

  // Merge active studies + previously preserved studies without duplicate IDs
  const pool: AnnualMonthStudyItem[] = [];
  const seenIds = new Set<string>();
  for (const item of [...currentStudies, ...(currentMonth.preservedStudies ?? [])]) {
    if (!seenIds.has(item.id)) {
      seenIds.add(item.id);
      pool.push({ ...item });
    }
  }

  let nextStudies: AnnualMonthStudyItem[] = occurrences.map((isoDate, idx) => {
    const existing = pool[idx];
    if (existing) {
      const keepCustomDate =
        frequency === 'personalizado' &&
        isIsoDateInYearMonth(existing.scheduledDate, year, month);
      return {
        ...existing,
        order: idx + 1,
        scheduledDate: keepCustomDate ? existing.scheduledDate : isoDate,
      };
    }
    return {
      id: makeStudyItemId(month, `${String(idx + 1).padStart(2, '0')}-${Math.random().toString(36).slice(2, 5)}`),
      order: idx + 1,
      title: '',
      bibleRef: '',
      description: '',
      objective: '',
      scheduledDate: isoDate,
    };
  });

  if (options?.autoFillFromTheme) {
    const theme = ensured.themes.find((t) => t.id === currentMonth.themeId);
    if (theme && theme.studies.length > 0) {
      const usedIds = new Set<string>();
      const usedTitleKeys = new Set<string>();
      for (let m = 1; m <= 12; m += 1) {
        if (m === month) continue;
        const otherResolved = resolveAnnualMonthDisplay(ensured, year, m);
        for (const s of otherResolved.studies) {
          if (normalizeAnnualItemActivityType(s.activityType) !== 'study') continue;
          if (s.suggestionId) usedIds.add(s.suggestionId);
          const key = normalizeDuplicateTextKey(s.title);
          if (key.length >= 3) usedTitleKeys.add(key);
        }
      }
      for (const s of nextStudies) {
        if (normalizeAnnualItemActivityType(s.activityType) !== 'study') continue;
        if (s.suggestionId) usedIds.add(s.suggestionId);
        const key = normalizeDuplicateTextKey(s.title);
        if (key.length >= 3) usedTitleKeys.add(key);
      }

      nextStudies = nextStudies.map((item) => {
        if (
          normalizeAnnualItemActivityType(item.activityType) !== 'study' ||
          item.title.trim().length > 0
        ) {
          return item;
        }
        const suggestion = theme.studies.find(
          (s) =>
            !usedIds.has(s.id) &&
            !(
              normalizeDuplicateTextKey(s.title).length >= 3 &&
              usedTitleKeys.has(normalizeDuplicateTextKey(s.title))
            )
        );
        if (!suggestion) return item;
        usedIds.add(suggestion.id);
        const key = normalizeDuplicateTextKey(suggestion.title);
        if (key.length >= 3) usedTitleKeys.add(key);
        return {
          ...item,
          suggestionId: suggestion.id,
          title: suggestion.title,
          bibleRef: suggestion.bibleRef,
          description: suggestion.description,
          objective: suggestion.objective,
        };
      });
    }
  }

  // Preserve any filled studies that fall beyond the selected smaller frequency
  const overflowPreserved = pool
    .slice(occurrences.length)
    .filter((item) => item.title.trim().length > 0 || item.bibleRef.trim().length > 0);

  const now = new Date().toISOString();
  const nextMonth = syncAssignmentWithStudies(
    {
      ...currentMonth,
      studyFrequency: frequency,
      ...(frequency === 'personalizado'
        ? { customStudyCount: nextStudies.length }
        : { customStudyCount: undefined }),
      preservedStudies: overflowPreserved.length > 0 ? overflowPreserved : undefined,
    },
    nextStudies,
    now
  );

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: nextMonth,
        },
      },
    },
  };
}

export function updateAnnualMonthStudyItem(
  state: AnnualPlanningState,
  year: number,
  month: number,
  itemId: string,
  patch: Partial<
    Pick<
      AnnualMonthStudyItem,
      | 'activityType'
      | 'birthdayScope'
      | 'birthdayMonths'
      | 'customCategoryId'
      | 'customActivityLabel'
      | 'title'
      | 'bibleRef'
      | 'description'
      | 'objective'
      | 'scheduledDate'
      | 'suggestionId'
    >
  >
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return ensured;

  const currentStudies = getAnnualMonthStudies(ensured, year, month);
  let changed = false;
  const nextStudies = currentStudies.map((item) => {
    if (item.id !== itemId) return item;
    changed = true;
    const nextScheduledDate =
      patch.scheduledDate !== undefined
        ? /^\d{4}-\d{2}-\d{2}$/.test(patch.scheduledDate)
          ? patch.scheduledDate
          : undefined
        : item.scheduledDate;
    return {
      ...item,
      ...patch,
      scheduledDate: nextScheduledDate,
    };
  });

  if (!changed) return ensured;

  const now = new Date().toISOString();
  const nextMonth = syncAssignmentWithStudies(currentMonth, nextStudies, now);

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: nextMonth,
        },
      },
    },
  };
}

/**
 * Changes a month item's activity type (Estudo, Aniversariantes, Comemoração, Outra Atividade)
 * and smartly fills a default celebration title when appropriate without clobbering custom text.
 */
export function setAnnualMonthStudyItemActivityType(
  state: AnnualPlanningState,
  year: number,
  month: number,
  itemId: string,
  activityType: AnnualItemActivityType,
  options?: {
    birthdayScope?: AnnualBirthdayCelebrationScope;
    birthdayMonths?: number[];
    customCategoryId?: string;
    customActivityLabel?: string;
  }
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  const currentStudies = getAnnualMonthStudies(ensured, year, month);
  const target = currentStudies.find((s) => s.id === itemId);
  if (!target) return ensured;

  const nextScope: AnnualBirthdayCelebrationScope | undefined =
    activityType === 'birthday'
      ? options?.birthdayScope ?? target.birthdayScope ?? 'mensal'
      : undefined;
  const nextMonths: number[] | undefined =
    activityType === 'birthday' && nextScope === 'personalizado'
      ? getBirthdayCelebrationMonthsForScope(
          month,
          'personalizado',
          options?.birthdayMonths ?? target.birthdayMonths
        )
      : undefined;

  const prevType = normalizeAnnualItemActivityType(target.activityType);
  const shouldAutoTitle =
    activityType !== 'study' &&
    (isAutoGeneratedCelebrationTitle(target.title) ||
      (prevType === 'study' && Boolean(target.suggestionId)));

  const suggestedTitle = buildDefaultCelebrationTitle(
    month,
    activityType,
    nextScope,
    nextMonths,
    options?.customActivityLabel ?? target.customActivityLabel
  );

  const nextTitle =
    activityType === 'study'
      ? isAutoGeneratedCelebrationTitle(target.title)
        ? ''
        : target.title
      : shouldAutoTitle && suggestedTitle
        ? suggestedTitle
        : target.title;

  return updateAnnualMonthStudyItem(ensured, year, month, itemId, {
    activityType: activityType === 'study' ? undefined : activityType,
    birthdayScope: nextScope,
    birthdayMonths: nextMonths,
    customCategoryId:
      activityType === 'other'
        ? options?.customCategoryId ?? target.customCategoryId
        : undefined,
    customActivityLabel:
      activityType === 'other'
        ? options?.customActivityLabel ?? target.customActivityLabel
        : undefined,
    suggestionId: activityType === 'study' ? target.suggestionId : undefined,
    title: nextTitle,
  });
}

export function applySuggestionToMonthStudyItem(
  state: AnnualPlanningState,
  year: number,
  month: number,
  itemId: string,
  suggestionId: string
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return ensured;

  const theme = ensured.themes.find((t) => t.id === currentMonth.themeId);
  const suggestion = theme?.studies.find((s) => s.id === suggestionId);
  if (!suggestion) return ensured;

  return updateAnnualMonthStudyItem(ensured, year, month, itemId, {
    suggestionId: suggestion.id,
    title: suggestion.title,
    bibleRef: suggestion.bibleRef,
    description: suggestion.description,
    objective: suggestion.objective,
  });
}

export function addAnnualMonthStudyItem(
  state: AnnualPlanningState,
  year: number,
  month: number,
  studyWeekday: number = 5
): { state: AnnualPlanningState; createdItem: AnnualMonthStudyItem | null } {
  const ensured = ensureAnnualYearPlan(state, year);
  if (month < 1 || month > 12) return { state: ensured, createdItem: null };

  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return { state: ensured, createdItem: null };

  const currentStudies = getAnnualMonthStudies(ensured, year, month);
  const daysInMonth = new Date(clampCalendarYear(year), month, 0).getDate();
  if (currentStudies.length >= daysInMonth) {
    return { state: ensured, createdItem: null };
  }

  const candidateDates = calculateMonthlyStudyOccurrences(
    year,
    month,
    'personalizado',
    studyWeekday,
    currentStudies.length + 1
  );
  const usedDates = new Set(
    currentStudies.map((item) => item.scheduledDate).filter(Boolean) as string[]
  );
  const suggestedDate =
    candidateDates.find((d) => !usedDates.has(d)) ?? candidateDates[candidateDates.length - 1];

  const createdItem: AnnualMonthStudyItem = {
    id: makeStudyItemId(
      month,
      `${String(currentStudies.length + 1).padStart(2, '0')}-${Math.random().toString(36).slice(2, 6)}`
    ),
    order: currentStudies.length + 1,
    title: '',
    bibleRef: '',
    description: '',
    objective: '',
    scheduledDate: suggestedDate,
  };

  const nextStudies = [...currentStudies, createdItem];
  const now = new Date().toISOString();
  const nextMonth = syncAssignmentWithStudies(
    {
      ...currentMonth,
      studyFrequency: 'personalizado',
      customStudyCount: nextStudies.length,
    },
    nextStudies,
    now
  );

  return {
    state: {
      ...ensured,
      years: {
        ...ensured.years,
        [yearKey]: {
          ...currentYearPlan,
          updatedAt: now,
          months: {
            ...currentYearPlan.months,
            [month]: nextMonth,
          },
        },
      },
    },
    createdItem,
  };
}

export function removeAnnualMonthStudyItem(
  state: AnnualPlanningState,
  year: number,
  month: number,
  itemId: string
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return ensured;

  const currentStudies = getAnnualMonthStudies(ensured, year, month);
  if (!currentStudies.some((s) => s.id === itemId)) return ensured;

  let nextStudies: AnnualMonthStudyItem[];
  if (currentStudies.length <= 1) {
    // Keep 1 clean blank slot so the month always remains editable
    nextStudies = [
      {
        ...currentStudies[0],
        order: 1,
        suggestionId: undefined,
        title: '',
        bibleRef: '',
        description: '',
        objective: '',
      },
    ];
  } else {
    nextStudies = currentStudies
      .filter((s) => s.id !== itemId)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
  }

  const now = new Date().toISOString();
  const nextMonth = syncAssignmentWithStudies(
    {
      ...currentMonth,
      studyFrequency: 'personalizado',
      customStudyCount: nextStudies.length,
    },
    nextStudies,
    now
  );

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: nextMonth,
        },
      },
    },
  };
}

export function reorderAnnualMonthStudyItem(
  state: AnnualPlanningState,
  year: number,
  month: number,
  itemId: string,
  direction: 'up' | 'down'
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return ensured;

  const currentStudies = getAnnualMonthStudies(ensured, year, month);
  const idx = currentStudies.findIndex((s) => s.id === itemId);
  if (idx === -1) return ensured;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= currentStudies.length) return ensured;

  const nextStudies = currentStudies.map((s) => ({ ...s }));
  const temp = nextStudies[idx];
  nextStudies[idx] = nextStudies[swapIdx];
  nextStudies[swapIdx] = temp;

  const now = new Date().toISOString();
  const nextMonth = syncAssignmentWithStudies(currentMonth, nextStudies, now);

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: nextMonth,
        },
      },
    },
  };
}

export function addAnnualTheme(
  state: AnnualPlanningState,
  title: string,
  starterStudy?: Partial<Omit<AnnualStudySuggestion, 'id'>>
): { state: AnnualPlanningState; createdTheme: AnnualThemeLibraryItem | null } {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    return { state, createdTheme: null };
  }

  const maxNumber = state.themes.reduce((acc, item) => Math.max(acc, item.number), 0);
  const nextNumber = maxNumber + 1;
  const themeId = `theme-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const initialStudy: AnnualStudySuggestion = {
    id: `${themeId}-study-01`,
    title: starterStudy?.title?.trim() || `Fundamentos bíblicos sobre: ${cleanTitle.replace(/\.$/, '')}.`,
    bibleRef: starterStudy?.bibleRef?.trim() || 'Salmos 127:1; Efésios 5:21-33',
    description:
      starterStudy?.description?.trim() ||
      'Devocional prático voltado para o fortalecimento espiritual e relacional dos casais.',
    objective:
      starterStudy?.objective?.trim() ||
      'Aplicar os princípios da Palavra de Deus no cotidiano do casamento e da família.',
    isCustom: true,
  };

  const createdTheme: AnnualThemeLibraryItem = {
    id: themeId,
    number: nextNumber,
    title: cleanTitle,
    isCustom: true,
    studies: [initialStudy],
  };

  return {
    state: {
      ...state,
      themes: [...state.themes, createdTheme],
    },
    createdTheme,
  };
}

export function updateAnnualThemeTitle(
  state: AnnualPlanningState,
  themeId: string,
  title: string
): AnnualPlanningState {
  const cleanTitle = title.trim();
  if (!cleanTitle) return state;

  return {
    ...state,
    themes: state.themes.map((theme) =>
      theme.id === themeId ? { ...theme, title: cleanTitle } : theme
    ),
  };
}

export function isThemeUsedInAnyYear(state: AnnualPlanningState, themeId: string): boolean {
  return Object.values(state.years).some((yearPlan) =>
    Object.values(yearPlan.months).some((m) => m.themeId === themeId)
  );
}

export function isStudyUsedInAnyYear(
  state: AnnualPlanningState,
  themeId: string,
  studyId: string
): boolean {
  return Object.values(state.years).some((yearPlan) =>
    Object.values(yearPlan.months).some(
      (m) =>
        m.themeId === themeId &&
        (m.studyId === studyId ||
          Boolean(m.studies?.some((s) => s.suggestionId === studyId)))
    )
  );
}

export function deleteAnnualTheme(
  state: AnnualPlanningState,
  themeId: string,
  options?: { allowDeleteInUse?: boolean }
): { state: AnnualPlanningState; deleted: boolean; reason?: string } {
  const target = state.themes.find((t) => t.id === themeId);
  if (!target) return { state, deleted: false, reason: 'Tema não encontrado.' };
  if (state.themes.length <= 1) {
    return { state, deleted: false, reason: 'É necessário manter pelo menos 1 tema do mês na biblioteca.' };
  }
  const inUse = isThemeUsedInAnyYear(state, themeId);
  if (inUse && !options?.allowDeleteInUse) {
    return {
      state,
      deleted: false,
      reason: 'Este tema está vinculado a pelo menos um mês no planejamento anual.',
    };
  }

  const remainingThemes = state.themes.filter((t) => t.id !== themeId);
  const now = new Date().toISOString();
  const nextYears: Record<string, AnnualYearPlan> = {};

  for (const [yearKey, yearPlan] of Object.entries(state.years)) {
    const usedIdsInYear = new Set<string>(
      Object.values(yearPlan.months)
        .map((m) => m.themeId)
        .filter((id) => id !== themeId)
    );
    let yearChanged = false;
    const nextMonths: Record<number, AnnualMonthAssignment> = { ...yearPlan.months };

    for (let m = 1; m <= 12; m += 1) {
      const assignment = nextMonths[m];
      if (!assignment || assignment.themeId !== themeId) continue;
      yearChanged = true;
      const replacement =
        remainingThemes.find((t) => !usedIdsInYear.has(t.id)) ?? remainingThemes[0];
      usedIdsInYear.add(replacement.id);
      nextMonths[m] = {
        ...assignment,
        themeId: replacement.id,
        updatedAt: now,
      };
    }

    nextYears[yearKey] = yearChanged
      ? { ...yearPlan, months: nextMonths, updatedAt: now }
      : yearPlan;
  }

  return {
    state: {
      ...state,
      themes: remainingThemes,
      years: nextYears,
    },
    deleted: true,
  };
}

export function addStudyToAnnualTheme(
  state: AnnualPlanningState,
  themeId: string,
  studyInput: Omit<AnnualStudySuggestion, 'id' | 'isCustom'>
): { state: AnnualPlanningState; createdStudy: AnnualStudySuggestion | null } {
  const cleanTitle = studyInput.title.trim();
  if (!cleanTitle) return { state, createdStudy: null };
  const target = state.themes.find((t) => t.id === themeId);
  if (!target) return { state, createdStudy: null };

  const createdStudy: AnnualStudySuggestion = {
    id: `${themeId}-study-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    bibleRef: studyInput.bibleRef.trim(),
    description: studyInput.description.trim(),
    objective: studyInput.objective.trim(),
    isCustom: true,
  };

  return {
    state: {
      ...state,
      themes: state.themes.map((t) =>
        t.id === themeId ? { ...t, studies: [...t.studies, createdStudy] } : t
      ),
    },
    createdStudy,
  };
}

export function updateStudyInAnnualTheme(
  state: AnnualPlanningState,
  themeId: string,
  studyId: string,
  patch: Partial<Omit<AnnualStudySuggestion, 'id'>>
): AnnualPlanningState {
  return {
    ...state,
    themes: state.themes.map((theme) => {
      if (theme.id !== themeId) return theme;
      return {
        ...theme,
        studies: theme.studies.map((study) =>
          study.id === studyId
            ? {
                ...study,
                title: patch.title !== undefined ? patch.title.trim() || study.title : study.title,
                bibleRef: patch.bibleRef !== undefined ? patch.bibleRef.trim() : study.bibleRef,
                description:
                  patch.description !== undefined ? patch.description.trim() : study.description,
                objective: patch.objective !== undefined ? patch.objective.trim() : study.objective,
              }
            : study
        ),
      };
    }),
  };
}

export function deleteStudyFromAnnualTheme(
  state: AnnualPlanningState,
  themeId: string,
  studyId: string,
  options?: { allowDeleteInUse?: boolean }
): { state: AnnualPlanningState; deleted: boolean; reason?: string } {
  const theme = state.themes.find((t) => t.id === themeId);
  if (!theme) return { state, deleted: false, reason: 'Tema não encontrado.' };
  if (!theme.studies.some((s) => s.id === studyId)) {
    return { state, deleted: false, reason: 'Sugestão de encontro não encontrada.' };
  }
  const inUse = isStudyUsedInAnyYear(state, themeId, studyId);
  if (inUse && !options?.allowDeleteInUse) {
    return {
      state,
      deleted: false,
      reason: 'Este estudo está selecionado em um mês do planejamento anual.',
    };
  }

  const now = new Date().toISOString();
  const nextYears: Record<string, AnnualYearPlan> = {};
  for (const [yearKey, yearPlan] of Object.entries(state.years)) {
    let yearChanged = false;
    const nextMonths: Record<number, AnnualMonthAssignment> = { ...yearPlan.months };
    for (let m = 1; m <= 12; m += 1) {
      const assignment = nextMonths[m];
      if (!assignment || assignment.themeId !== themeId) continue;
      const hasLinkedStudy =
        assignment.studyId === studyId ||
        Boolean(assignment.studies?.some((s) => s.suggestionId === studyId));
      if (!hasLinkedStudy) continue;
      yearChanged = true;
      const nextStudies = assignment.studies?.map((s) =>
        s.suggestionId === studyId ? { ...s, suggestionId: undefined } : s
      );
      nextMonths[m] = {
        ...assignment,
        studyId: assignment.studyId === studyId ? '' : assignment.studyId,
        ...(nextStudies ? { studies: nextStudies } : {}),
        updatedAt: now,
      };
    }
    nextYears[yearKey] = yearChanged
      ? { ...yearPlan, months: nextMonths, updatedAt: now }
      : yearPlan;
  }

  return {
    state: {
      ...state,
      themes: state.themes.map((t) =>
        t.id === themeId ? { ...t, studies: t.studies.filter((s) => s.id !== studyId) } : t
      ),
      years: nextYears,
    },
    deleted: true,
  };
}

export function reorderAnnualThemeStudies(
  state: AnnualPlanningState,
  themeId: string,
  studyId: string,
  direction: 'up' | 'down'
): AnnualPlanningState {
  return {
    ...state,
    themes: state.themes.map((theme) => {
      if (theme.id !== themeId) return theme;
      const idx = theme.studies.findIndex((s) => s.id === studyId);
      if (idx === -1) return theme;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= theme.studies.length) return theme;
      const nextStudies = [...theme.studies];
      const temp = nextStudies[idx];
      nextStudies[idx] = nextStudies[swapIdx];
      nextStudies[swapIdx] = temp;
      return {
        ...theme,
        studies: nextStudies,
      };
    }),
  };
}

export interface ResolvedAnnualMonthDisplay {
  month: number;
  themeId: string;
  themeNumber: number;
  themeTitle: string;
  studyId: string;
  studyTitle: string;
  bibleRef: string;
  description: string;
  objective: string;
  studyFrequency?: MonthlyStudyFrequency;
  customStudyCount?: number;
  studies: AnnualMonthStudyItem[];
  filledStudiesCount: number;
  isSaved: boolean;
  savedAt?: string;
}

export function resolveAnnualMonthDisplay(
  state: AnnualPlanningState,
  year: number,
  month: number,
  fallbackTheme?: string
): ResolvedAnnualMonthDisplay {
  const yearPlan = state.years[String(year)];
  const assignment = yearPlan?.months[month];
  const theme =
    (assignment ? state.themes.find((t) => t.id === assignment.themeId) : undefined) ??
    state.themes[(month - 1) % state.themes.length];
  const study =
    (assignment && theme ? theme.studies.find((s) => s.id === assignment.studyId) : undefined) ??
    theme?.studies[0];

  const themeTitle =
    assignment?.customThemeTitle?.trim() ||
    theme?.title ||
    fallbackTheme ||
    'Deus no centro do casamento.';

  const studies: AnnualMonthStudyItem[] =
    assignment?.studies && assignment.studies.length > 0
      ? assignment.studies.map((item, idx) => ({ ...item, order: idx + 1 }))
      : assignment
        ? [buildLegacySingleStudyItem(assignment, study)]
        : study
          ? [
              {
                id: makeStudyItemId(month, '01'),
                order: 1,
                suggestionId: study.id,
                title: study.title,
                bibleRef: study.bibleRef,
                description: study.description,
                objective: study.objective,
              },
            ]
          : [];

  const filledStudies = studies.filter((s) => s.title.trim().length > 0);
  const primary = filledStudies[0] ?? studies[0];

  return {
    month,
    themeId: theme?.id ?? '',
    themeNumber: theme?.number ?? month,
    themeTitle,
    studyId: primary?.suggestionId || assignment?.studyId || study?.id || '',
    studyTitle: primary?.title.trim() || assignment?.studyTitle?.trim() || study?.title || '',
    bibleRef: primary?.bibleRef.trim() || assignment?.bibleRef?.trim() || study?.bibleRef || '',
    description:
      primary?.description.trim() || assignment?.description?.trim() || study?.description || '',
    objective:
      primary?.objective.trim() || assignment?.objective?.trim() || study?.objective || '',
    studyFrequency: assignment?.studyFrequency,
    customStudyCount: assignment?.customStudyCount,
    studies,
    filledStudiesCount: filledStudies.length,
    isSaved: Boolean(assignment?.isSaved),
    savedAt: assignment?.isSaved ? assignment?.savedAt : undefined,
  };
}

export function isAnnualMonthSaved(assignment?: AnnualMonthAssignment | null): boolean {
  return Boolean(assignment?.isSaved);
}

export function countSavedAnnualMonths(state: AnnualPlanningState, year: number): number {
  const yearPlan = state.years[String(year)];
  if (!yearPlan) return 0;
  let count = 0;
  for (let month = 1; month <= 12; month += 1) {
    if (yearPlan.months[month]?.isSaved) {
      count += 1;
    }
  }
  return count;
}

export function saveAnnualMonthAssignment(
  state: AnnualPlanningState,
  year: number,
  month: number
): AnnualPlanningState {
  if (month < 1 || month > 12) return state;
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return ensured;
  const now = new Date().toISOString();

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: {
            ...currentMonth,
            isSaved: true,
            savedAt: now,
            updatedAt: now,
          },
        },
      },
    },
  };
}

export function unlockAnnualMonthAssignment(
  state: AnnualPlanningState,
  year: number,
  month: number
): AnnualPlanningState {
  if (month < 1 || month > 12) return state;
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const currentMonth = currentYearPlan.months[month];
  if (!currentMonth) return ensured;
  const now = new Date().toISOString();

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: {
            ...currentMonth,
            isSaved: false,
            savedAt: undefined,
            updatedAt: now,
          },
        },
      },
    },
  };
}

export function restoreAnnualMonthAssignment(
  state: AnnualPlanningState,
  year: number,
  month: number,
  snapshot: AnnualMonthAssignment
): AnnualPlanningState {
  if (month < 1 || month > 12) return state;
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const now = new Date().toISOString();

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: {
          ...currentYearPlan.months,
          [month]: {
            ...snapshot,
            month,
            studies: snapshot.studies?.map((item) => ({ ...item })),
            preservedStudies: snapshot.preservedStudies?.map((item) => ({ ...item })),
          },
        },
      },
    },
  };
}

export function saveAllAnnualYearMonths(
  state: AnnualPlanningState,
  year: number
): AnnualPlanningState {
  const ensured = ensureAnnualYearPlan(state, year);
  const yearKey = String(year);
  const currentYearPlan = ensured.years[yearKey];
  const now = new Date().toISOString();
  const nextMonths: Record<number, AnnualMonthAssignment> = {};

  for (let month = 1; month <= 12; month += 1) {
    const existing = currentYearPlan.months[month];
    if (!existing) continue;
    nextMonths[month] = {
      ...existing,
      isSaved: true,
      savedAt: existing.isSaved && existing.savedAt ? existing.savedAt : now,
      updatedAt: existing.updatedAt ?? now,
    };
  }

  return {
    ...ensured,
    years: {
      ...ensured.years,
      [yearKey]: {
        ...currentYearPlan,
        updatedAt: now,
        months: nextMonths,
      },
    },
  };
}

export function extractMonthThemesMapForYear(
  state: AnnualPlanningState,
  year: number
): Record<number, string> {
  const map: Record<number, string> = {};
  for (let month = 1; month <= 12; month += 1) {
    map[month] = resolveAnnualMonthDisplay(state, year, month).themeTitle;
  }
  return map;
}

export interface DistributeAnnualStudiesParams {
  annualPlanning: AnnualPlanningState;
  year: number;
  /** Optional single month (1..12). If omitted, distributes all 12 months. */
  month?: number;
  draftEvents: CalendarEvent[];
  defaultStudyTime?: string;
  defaultLocation?: string;
  studyWeekday?: number;
  calendarCategories?: CalendarCategoryConfig[];
  /** When true, removes uncompleted annual-plan events whose study item was removed or emptied */
  pruneRemovedAnnualEvents?: boolean;
  /**
   * When true, treats the Annual Plan as the single source of truth for the target year/months:
   * adopts matching legacy/unlinked events in-place (preserving operational details) and removes
   * stale uncompleted events for that year so sending to the Calendar never duplicates entries.
   */
  replaceYearWithAnnualPlan?: boolean;
  /** Optional attendance map to protect completed meetings from being modified or pruned */
  attendance?: Record<string, { completed?: boolean; presentCoupleIds?: string[] }>;
}

export interface DistributeAnnualStudiesResult {
  nextDraftEvents: CalendarEvent[];
  addedCount: number;
  updatedCount: number;
  removedCount: number;
  skippedEmptyCount: number;
  skippedDuplicateCount: number;
}

function isProtectedAnnualEvent(
  evt: CalendarEvent,
  attendance?: Record<string, { completed?: boolean; presentCoupleIds?: string[] }>
): boolean {
  if (evt.status === 'realizada') return true;
  const rec = attendance?.[evt.id];
  if (!rec) return false;
  return Boolean(rec.completed) || (rec.presentCoupleIds?.length ?? 0) > 0;
}

function parseEventYearAndMonth(dateIso: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
  };
}

function resolveCalendarEventCategoryAndLabel(
  studyItem: AnnualMonthStudyItem,
  calendarCategories?: CalendarCategoryConfig[]
): { category: CalendarEvent['category']; label: string } {
  const activityType = normalizeAnnualItemActivityType(studyItem.activityType);
  if (activityType === 'birthday') {
    return { category: 'birthday', label: 'Aniversariantes' };
  }
  if (activityType === 'fellowship') {
    return { category: 'fellowship', label: 'Confraternização' };
  }
  if (activityType === 'other') {
    const matchedCat = studyItem.customCategoryId
      ? calendarCategories?.find((c) => c.id === studyItem.customCategoryId)
      : undefined;
    const category = matchedCat?.id || studyItem.customCategoryId || 'fellowship';
    const label =
      studyItem.customActivityLabel?.trim() || matchedCat?.name || 'Atividade';
    return { category, label };
  }
  return { category: 'study', label: 'Devocional' };
}

/**
 * Distributes filled annual-plan studies, birthday celebrations, and custom activities
 * into the existing Calendar event list.
 *
 * Strict guarantees:
 * - Never overwrites or deletes completed meetings with attendance.
 * - Idempotent: running multiple times never creates duplicate events.
 * - Updating an item's title, date, or activity type cleanly updates its linked event in-place.
 * - When replaceYearWithAnnualPlan is true, the Annual Plan is the single source of truth for
 *   the target year/months: legacy/unlinked events are adopted or pruned without duplication.
 */
export function distributeAnnualStudiesToCalendarDraft({
  annualPlanning,
  year,
  month,
  draftEvents,
  defaultStudyTime = '19:30',
  defaultLocation = 'A definir pelo grupo',
  studyWeekday = 5,
  calendarCategories,
  pruneRemovedAnnualEvents = false,
  replaceYearWithAnnualPlan = false,
  attendance,
}: DistributeAnnualStudiesParams): DistributeAnnualStudiesResult {
  const safeYear = clampCalendarYear(year);
  const safeTime = defaultStudyTime.trim() || '19:30';
  const safeLocation = defaultLocation.trim() || 'A definir pelo grupo';
  const targetMonths =
    typeof month === 'number' && month >= 1 && month <= 12
      ? [Math.round(month)]
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const targetMonthSet = new Set(targetMonths);

  let nextEvents: CalendarEvent[] = draftEvents.map((evt) => ({
    ...evt,
    checklist: evt.checklist.map((c) => ({ ...c })),
  }));

  let addedCount = 0;
  let updatedCount = 0;
  let removedCount = 0;
  let skippedEmptyCount = 0;
  let skippedDuplicateCount = 0;

  const activeFilledStudyKeys = new Set<string>();
  const claimedEventIds = new Set<string>();

  for (const m of targetMonths) {
    const resolved = resolveAnnualMonthDisplay(annualPlanning, safeYear, m);
    const freq = resolved.studyFrequency ?? 'personalizado';
    const fallbackDates = calculateMonthlyStudyOccurrences(
      safeYear,
      m,
      freq,
      studyWeekday,
      Math.max(1, resolved.studies.length)
    );
    const mm = String(m).padStart(2, '0');

    resolved.studies.forEach((studyItem, idx) => {
      const cleanTitle = studyItem.title.trim();
      if (!cleanTitle) {
        skippedEmptyCount += 1;
        return;
      }

      activeFilledStudyKeys.add(`${safeYear}|${m}|${studyItem.id}`);

      const { category: targetCategory, label: targetLabel } =
        resolveCalendarEventCategoryAndLabel(studyItem, calendarCategories);
      const activityType = normalizeAnnualItemActivityType(studyItem.activityType);

      const targetDate =
        studyItem.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(studyItem.scheduledDate)
          ? studyItem.scheduledDate
          : fallbackDates[idx] ??
            formatIsoDateYmd(
              safeYear,
              m,
              Math.min(idx + 1, new Date(safeYear, m, 0).getDate())
            );

      const cleanBibleRef = studyItem.bibleRef.trim();
      const defaultFallbackDescription =
        activityType === 'birthday'
          ? `Celebração dos aniversariantes integrada ao tema "${resolved.themeTitle}".`
          : activityType === 'fellowship'
            ? `Momento de comemoração e comunhão do grupo (${resolved.themeTitle}).`
            : activityType === 'other'
              ? `Atividade especial programada no mês de ${ANNUAL_MONTH_NAMES[m - 1]?.name ?? m}.`
              : `Encontro ${String(studyItem.order).padStart(2, '0')} do tema "${resolved.themeTitle}".`;
      const cleanDescription = studyItem.description.trim() || defaultFallbackDescription;
      const cleanObjectiveNote = studyItem.objective.trim()
        ? `Objetivo espiritual: ${studyItem.objective.trim()}`
        : '';
      const normalizedTitleKey = normalizeDuplicateTextKey(cleanTitle);

      // 1. Check for existing linked event (idempotent update)
      let matchedIdx = nextEvents.findIndex(
        (evt) =>
          !claimedEventIds.has(evt.id) &&
          evt.annualPlanStudyId === studyItem.id &&
          evt.annualPlanYear === safeYear &&
          evt.annualPlanMonth === m
      );

      // 2. In authoritative Annual Plan mode, adopt an unclaimed legacy/unlinked event
      //    matching the same date + category, or same month + category + normalized title.
      if (matchedIdx === -1 && replaceYearWithAnnualPlan) {
        matchedIdx = nextEvents.findIndex((evt) => {
          if (claimedEventIds.has(evt.id) || evt.annualPlanStudyId) return false;
          return evt.date === targetDate && evt.category === targetCategory;
        });

        if (matchedIdx === -1 && normalizedTitleKey.length >= 3) {
          matchedIdx = nextEvents.findIndex((evt) => {
            if (claimedEventIds.has(evt.id) || evt.annualPlanStudyId) return false;
            if (isProtectedAnnualEvent(evt, attendance)) return false;
            const parsed = parseEventYearAndMonth(evt.date);
            if (!parsed || parsed.year !== safeYear || parsed.month !== m) return false;
            return (
              evt.category === targetCategory &&
              normalizeDuplicateTextKey(evt.title) === normalizedTitleKey
            );
          });
        }
      }

      if (matchedIdx !== -1) {
        const existing = nextEvents[matchedIdx];
        claimedEventIds.add(existing.id);

        if (isProtectedAnnualEvent(existing, attendance)) {
          skippedDuplicateCount += 1;
          return;
        }
        const nextVerseRef = cleanBibleRef || existing.verseRef;
        const wasUnlinked =
          existing.annualPlanStudyId !== studyItem.id ||
          existing.annualPlanYear !== safeYear ||
          existing.annualPlanMonth !== m;
        const hasDiff =
          wasUnlinked ||
          existing.title !== cleanTitle ||
          existing.date !== targetDate ||
          existing.category !== targetCategory ||
          existing.label !== targetLabel ||
          (existing.verseRef ?? '') !== (nextVerseRef ?? '') ||
          (existing.description ?? '') !== cleanDescription;

        if (hasDiff) {
          nextEvents[matchedIdx] = {
            ...existing,
            category: targetCategory,
            label: targetLabel,
            title: cleanTitle,
            date: targetDate,
            verseRef: nextVerseRef,
            description: cleanDescription,
            notes: existing.notes?.trim() ? existing.notes : cleanObjectiveNote,
            annualPlanStudyId: studyItem.id,
            annualPlanYear: safeYear,
            annualPlanMonth: m,
            recurrenceTag: resolved.studyFrequency
              ? `annual-plan:${resolved.studyFrequency}`
              : 'annual-plan',
            isModified: true,
          };
          updatedCount += 1;
        } else {
          skippedDuplicateCount += 1;
        }
        return;
      }

      // 3. Check for an existing event on the same date with the same category & normalized title (prevent duplicates)
      const duplicateSameDate = nextEvents.find(
        (evt) =>
          !claimedEventIds.has(evt.id) &&
          evt.category === targetCategory &&
          evt.date === targetDate &&
          normalizeDuplicateTextKey(evt.title) === normalizedTitleKey
      );

      if (duplicateSameDate) {
        claimedEventIds.add(duplicateSameDate.id);
        skippedDuplicateCount += 1;
        return;
      }

      // 4. Append a new linked event
      const newEventId = `evt-annual-${safeYear}-${mm}-${studyItem.id}`;
      const uniqueId = nextEvents.some((e) => e.id === newEventId)
        ? `${newEventId}-${Date.now().toString(36)}`
        : newEventId;

      const defaultChecklist =
        activityType === 'birthday'
          ? [
              { id: 'c1', text: 'Confirmar lista de aniversariantes do período', done: false },
              { id: 'c2', text: 'Organizar bolo e momento de oração', done: false },
            ]
          : [{ id: 'c1', text: 'Confirmar casa anfitriã', done: false }];

      nextEvents.push({
        id: uniqueId,
        date: targetDate,
        category: targetCategory,
        label: targetLabel,
        title: cleanTitle,
        description: cleanDescription,
        time: safeTime,
        location: safeLocation,
        host: '',
        verseRef: cleanBibleRef || undefined,
        notes: cleanObjectiveNote,
        checklist: defaultChecklist,
        annualPlanStudyId: studyItem.id,
        annualPlanYear: safeYear,
        annualPlanMonth: m,
        recurrenceTag: resolved.studyFrequency
          ? `annual-plan:${resolved.studyFrequency}`
          : 'annual-plan',
        isCustom: true,
      });
      claimedEventIds.add(uniqueId);
      addedCount += 1;
    });
  }

  if (replaceYearWithAnnualPlan) {
    const beforeLen = nextEvents.length;
    nextEvents = nextEvents.filter((evt) => {
      const parsed = parseEventYearAndMonth(evt.date);
      const evtYear = evt.annualPlanYear ?? parsed?.year;
      const evtMonth = evt.annualPlanMonth ?? parsed?.month;
      if (evtYear !== safeYear || typeof evtMonth !== 'number' || !targetMonthSet.has(evtMonth)) {
        return true;
      }
      if (isProtectedAnnualEvent(evt, attendance)) {
        return true;
      }
      return claimedEventIds.has(evt.id);
    });
    removedCount = Math.max(0, beforeLen - nextEvents.length);
  } else if (pruneRemovedAnnualEvents) {
    const beforeLen = nextEvents.length;
    nextEvents = nextEvents.filter((evt) => {
      if (
        evt.annualPlanYear !== safeYear ||
        typeof evt.annualPlanMonth !== 'number' ||
        !targetMonthSet.has(evt.annualPlanMonth) ||
        !evt.annualPlanStudyId
      ) {
        return true;
      }
      if (isProtectedAnnualEvent(evt, attendance)) {
        return true;
      }
      return activeFilledStudyKeys.has(
        `${evt.annualPlanYear}|${evt.annualPlanMonth}|${evt.annualPlanStudyId}`
      );
    });
    removedCount = Math.max(0, beforeLen - nextEvents.length);
  }

  nextEvents.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  return {
    nextDraftEvents: nextEvents,
    addedCount,
    updatedCount,
    removedCount,
    skippedEmptyCount,
    skippedDuplicateCount,
  };
}

/**
 * Syncs the full Annual Plan directly into the official Calendar event list.
 * The Annual Plan is the single source of truth for the target year:
 * legacy/stale uncompleted events for that year are reconciled or removed
 * so updating the Calendar never creates duplicates, while completed meetings
 * with attendance and events from other years are preserved.
 */
export function buildCalendarSyncFromAnnualPlan(params: {
  annualPlanning: AnnualPlanningState;
  year: number;
  currentEvents: CalendarEvent[];
  defaultStudyTime?: string;
  defaultLocation?: string;
  studyWeekday?: number;
  calendarCategories?: CalendarCategoryConfig[];
  attendance?: Record<string, { completed?: boolean; presentCoupleIds?: string[] }>;
}): {
  nextEvents: CalendarEvent[];
  addedCount: number;
  updatedCount: number;
  removedCount: number;
  totalInYear: number;
} {
  const result = distributeAnnualStudiesToCalendarDraft({
    annualPlanning: params.annualPlanning,
    year: params.year,
    draftEvents: params.currentEvents,
    defaultStudyTime: params.defaultStudyTime,
    defaultLocation: params.defaultLocation,
    studyWeekday: params.studyWeekday,
    calendarCategories: params.calendarCategories,
    pruneRemovedAnnualEvents: true,
    replaceYearWithAnnualPlan: true,
    attendance: params.attendance,
  });

  const yearPrefix = `${clampCalendarYear(params.year)}-`;
  const totalInYear = result.nextDraftEvents.filter((e) => e.date.startsWith(yearPrefix)).length;

  return {
    nextEvents: result.nextDraftEvents,
    addedCount: result.addedCount,
    updatedCount: result.updatedCount,
    removedCount: result.removedCount,
    totalInYear,
  };
}

/** Returns an explicitly cleared 12-month themes map (all empty strings). */
export function buildEmptyMonthThemesMap(): Record<number, string> {
  const empty: Record<number, string> = {};
  for (let m = 1; m <= 12; m += 1) {
    empty[m] = '';
  }
  return empty;
}

/** Counts how many months (1..12) currently have a non-empty published theme. */
export function countPublishedMonthThemes(
  monthThemes: Record<number, string> | undefined
): number {
  if (!monthThemes) return 0;
  let count = 0;
  for (let m = 1; m <= 12; m += 1) {
    if (typeof monthThemes[m] === 'string' && monthThemes[m].trim().length > 0) {
      count += 1;
    }
  }
  return count;
}

/**
 * Resets a single year's Annual Plan to blank unlocked months (optional user choice when clearing).
 */
export function clearAnnualPlanningYear(
  state: AnnualPlanningState,
  year: number
): AnnualPlanningState {
  const safeYear = clampCalendarYear(year);
  const now = new Date().toISOString();
  const months: Record<number, AnnualMonthAssignment> = {};
  for (let m = 1; m <= 12; m += 1) {
    const emptyStudyId = `st-${String(m).padStart(2, '0')}-01`;
    months[m] = {
      month: m,
      themeId: '',
      customThemeTitle: '',
      studyId: '',
      studyTitle: '',
      bibleRef: '',
      description: '',
      objective: '',
      studies: [
        {
          id: emptyStudyId,
          order: 1,
          title: '',
          bibleRef: '',
          description: '',
          objective: '',
        },
      ],
      updatedAt: now,
    };
  }
  return {
    ...state,
    years: {
      ...state.years,
      [String(safeYear)]: {
        year: safeYear,
        months,
        createdAt: state.years[String(safeYear)]?.createdAt ?? now,
        updatedAt: now,
      },
    },
  };
}

export interface AnnualPlanCalendarDiffSummary {
  hasChanges: boolean;
  themesChangedCount: number;
  eventsToAdd: number;
  eventsToUpdate: number;
  eventsToRemove: number;
  plannedEventsCount: number;
}

/**
 * Compares the Annual Plan for `year` against the currently published Calendar events and
 * month themes to determine whether sending to the Calendar will apply any updates.
 */
export function hasAnnualPlanPendingCalendarChanges(params: {
  annualPlanning: AnnualPlanningState;
  year: number;
  publishedEvents: CalendarEvent[];
  publishedMonthThemes: Record<number, string>;
  defaultStudyTime?: string;
  defaultLocation?: string;
  studyWeekday?: number;
  calendarCategories?: CalendarCategoryConfig[];
  attendance?: Record<string, { completed?: boolean; presentCoupleIds?: string[] }>;
}): AnnualPlanCalendarDiffSummary {
  const safeYear = clampCalendarYear(params.year);
  const plannedThemes = extractMonthThemesMapForYear(params.annualPlanning, safeYear);
  let themesChangedCount = 0;
  for (let m = 1; m <= 12; m += 1) {
    const planned = (plannedThemes[m] ?? '').trim();
    const published = (params.publishedMonthThemes[m] ?? '').trim();
    if (planned !== published) {
      themesChangedCount += 1;
    }
  }

  const previewSync = buildCalendarSyncFromAnnualPlan({
    annualPlanning: params.annualPlanning,
    year: safeYear,
    currentEvents: params.publishedEvents,
    defaultStudyTime: params.defaultStudyTime,
    defaultLocation: params.defaultLocation,
    studyWeekday: params.studyWeekday,
    calendarCategories: params.calendarCategories,
    attendance: params.attendance,
  });

  const hasChanges =
    themesChangedCount > 0 ||
    previewSync.addedCount > 0 ||
    previewSync.updatedCount > 0 ||
    previewSync.removedCount > 0;

  return {
    hasChanges,
    themesChangedCount,
    eventsToAdd: previewSync.addedCount,
    eventsToUpdate: previewSync.updatedCount,
    eventsToRemove: previewSync.removedCount,
    plannedEventsCount: previewSync.totalInYear,
  };
}

export interface DuplicateThemeMatch {
  month: number;
  code: string;
  monthName: string;
  themeTitle: string;
}

export interface DuplicateDevotionalMatch {
  month: number;
  code: string;
  monthName: string;
  itemId: string;
  order: number;
  title: string;
  scheduledDate?: string;
}

export interface YearDuplicateThemeGroup {
  key: string;
  title: string;
  months: Array<{ month: number; code: string; monthName: string }>;
}

export interface YearDuplicateDevotionalGroup {
  key: string;
  title: string;
  occurrences: Array<{
    month: number;
    code: string;
    monthName: string;
    order: number;
    scheduledDate?: string;
  }>;
}

export interface YearPlanningDuplicatesReport {
  duplicateThemes: YearDuplicateThemeGroup[];
  duplicateDevotionals: YearDuplicateDevotionalGroup[];
  totalConflicts: number;
  firstConflictMonth: number | null;
}

/**
 * Normalizes a theme or devotional title for accent- and punctuation-insensitive duplicate checks.
 */
export function normalizeDuplicateTextKey(value: string | undefined | null): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.,;:!?'"`´~()[\]{}–—-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a candidate month theme (by themeId or title) is already assigned
 * to another month in the same planning year.
 */
export function findDuplicateMonthThemeUsage(
  state: AnnualPlanningState,
  year: number,
  targetMonth: number,
  candidate: { themeId?: string; themeTitle?: string }
): DuplicateThemeMatch[] {
  const safeYear = clampCalendarYear(year);
  const resolvedCandidateTitle =
    candidate.themeTitle?.trim() ||
    state.themes.find((t) => t.id === candidate.themeId)?.title?.trim() ||
    '';
  const candidateKey = normalizeDuplicateTextKey(resolvedCandidateTitle);
  if (!candidateKey && !candidate.themeId) return [];

  const matches: DuplicateThemeMatch[] = [];
  for (let m = 1; m <= 12; m += 1) {
    if (m === targetMonth) continue;
    const resolved = resolveAnnualMonthDisplay(state, safeYear, m);
    const existingKey = normalizeDuplicateTextKey(resolved.themeTitle);
    const titleMatches = candidateKey.length >= 2 && existingKey === candidateKey;
    const sameThemeIdWithoutCustomDiff =
      Boolean(candidate.themeId) &&
      resolved.themeId === candidate.themeId &&
      (!candidateKey || existingKey === candidateKey);

    if (titleMatches || sameThemeIdWithoutCustomDiff) {
      const meta = ANNUAL_MONTH_NAMES[m - 1];
      matches.push({
        month: m,
        code: meta?.code ?? String(m).padStart(2, '0'),
        monthName: meta?.name ?? `Mês ${m}`,
        themeTitle: resolved.themeTitle,
      });
    }
  }
  return matches;
}

/**
 * Checks whether a candidate devotional (by title or suggestionId) is already planned
 * in another Encontro of the same month or in any other month of the same planning year.
 */
export function findDuplicateDevotionalUsage(
  state: AnnualPlanningState,
  year: number,
  targetMonth: number,
  targetItemId: string,
  candidate: { title?: string; suggestionId?: string }
): DuplicateDevotionalMatch[] {
  const safeYear = clampCalendarYear(year);
  let resolvedTitle = candidate.title?.trim() ?? '';
  if (!resolvedTitle && candidate.suggestionId) {
    for (const theme of state.themes) {
      const found = theme.studies.find((s) => s.id === candidate.suggestionId);
      if (found) {
        resolvedTitle = found.title.trim();
        break;
      }
    }
  }
  const candidateKey = normalizeDuplicateTextKey(resolvedTitle);
  if (candidateKey.length < 3 && !candidate.suggestionId) return [];

  const matches: DuplicateDevotionalMatch[] = [];
  for (let m = 1; m <= 12; m += 1) {
    const resolved = resolveAnnualMonthDisplay(state, safeYear, m);
    const meta = ANNUAL_MONTH_NAMES[m - 1];
    for (const studyItem of resolved.studies) {
      if (m === targetMonth && studyItem.id === targetItemId) continue;
      if (normalizeAnnualItemActivityType(studyItem.activityType) !== 'study') continue;
      const existingKey = normalizeDuplicateTextKey(studyItem.title);
      const sameSuggestion =
        Boolean(candidate.suggestionId) &&
        Boolean(studyItem.suggestionId) &&
        studyItem.suggestionId === candidate.suggestionId;
      const sameTitle = candidateKey.length >= 3 && existingKey === candidateKey;

      if (sameSuggestion || sameTitle) {
        matches.push({
          month: m,
          code: meta?.code ?? String(m).padStart(2, '0'),
          monthName: meta?.name ?? `Mês ${m}`,
          itemId: studyItem.id,
          order: studyItem.order,
          title: studyItem.title.trim() || resolvedTitle,
          scheduledDate: studyItem.scheduledDate,
        });
      }
    }
  }
  return matches;
}

/**
 * Scans all 12 months of a planning year to detect every repeated Month Theme
 * and every repeated Devotional across the year (before saving or publishing to Calendar).
 */
export function findAllYearPlanningDuplicates(
  state: AnnualPlanningState,
  year: number
): YearPlanningDuplicatesReport {
  const safeYear = clampCalendarYear(year);
  const themeGroups = new Map<
    string,
    { title: string; months: Array<{ month: number; code: string; monthName: string }> }
  >();
  const devotionalGroups = new Map<
    string,
    {
      title: string;
      occurrences: Array<{
        month: number;
        code: string;
        monthName: string;
        order: number;
        scheduledDate?: string;
      }>;
    }
  >();

  for (let m = 1; m <= 12; m += 1) {
    const resolved = resolveAnnualMonthDisplay(state, safeYear, m);
    const meta = ANNUAL_MONTH_NAMES[m - 1];
    const code = meta?.code ?? String(m).padStart(2, '0');
    const monthName = meta?.name ?? `Mês ${m}`;

    const themeKey = normalizeDuplicateTextKey(resolved.themeTitle);
    if (themeKey.length >= 2) {
      const existing = themeGroups.get(themeKey);
      if (existing) {
        existing.months.push({ month: m, code, monthName });
      } else {
        themeGroups.set(themeKey, {
          title: resolved.themeTitle,
          months: [{ month: m, code, monthName }],
        });
      }
    }

    for (const studyItem of resolved.studies) {
      if (normalizeAnnualItemActivityType(studyItem.activityType) !== 'study') continue;
      const titleKey = normalizeDuplicateTextKey(studyItem.title);
      if (titleKey.length < 3) continue;
      const existing = devotionalGroups.get(titleKey);
      const entry = {
        month: m,
        code,
        monthName,
        order: studyItem.order,
        scheduledDate: studyItem.scheduledDate,
      };
      if (existing) {
        existing.occurrences.push(entry);
      } else {
        devotionalGroups.set(titleKey, {
          title: studyItem.title.trim(),
          occurrences: [entry],
        });
      }
    }
  }

  const duplicateThemes: YearDuplicateThemeGroup[] = [];
  for (const [key, group] of themeGroups.entries()) {
    if (group.months.length > 1) {
      duplicateThemes.push({ key, title: group.title, months: group.months });
    }
  }

  const duplicateDevotionals: YearDuplicateDevotionalGroup[] = [];
  for (const [key, group] of devotionalGroups.entries()) {
    if (group.occurrences.length > 1) {
      duplicateDevotionals.push({
        key,
        title: group.title,
        occurrences: group.occurrences,
      });
    }
  }

  const allMonths: number[] = [
    ...duplicateThemes.flatMap((g) => g.months.slice(1).map((m) => m.month)),
    ...duplicateDevotionals.flatMap((g) => g.occurrences.slice(1).map((o) => o.month)),
  ];
  const firstConflictMonth = allMonths.length > 0 ? Math.min(...allMonths) : null;

  return {
    duplicateThemes,
    duplicateDevotionals,
    totalConflicts: duplicateThemes.length + duplicateDevotionals.length,
    firstConflictMonth,
  };
}

/**
 * Checks whether a devotional / study event title already exists in the official Calendar
 * for the given year (excluding a specific event id when editing).
 */
export function findDuplicateCalendarDevotionalEvents(
  events: CalendarEvent[],
  year: number,
  candidateTitle: string,
  excludeEventId?: string
): CalendarEvent[] {
  const key = normalizeDuplicateTextKey(candidateTitle);
  if (key.length < 3) return [];
  const yearPrefix = `${clampCalendarYear(year)}-`;
  return events.filter(
    (evt) =>
      evt.id !== excludeEventId &&
      evt.date.startsWith(yearPrefix) &&
      evt.category === 'study' &&
      evt.status !== 'cancelada' &&
      normalizeDuplicateTextKey(evt.title) === key
  );
}

/**
 * Returns monthly themes available for selection in `targetMonth` of `year`.
 * Any theme already selected in another month of the same year is excluded
 * so no monthly theme repeats across months (always preserving `targetMonth`'s own theme).
 */
export function getAvailableThemesForMonth(
  state: AnnualPlanningState,
  year: number,
  targetMonth: number
): AnnualThemeLibraryItem[] {
  const safeYear = clampCalendarYear(year);
  const currentResolved = resolveAnnualMonthDisplay(state, safeYear, targetMonth);
  const usedThemeIds = new Set<string>();
  const usedThemeKeys = new Set<string>();

  for (let m = 1; m <= 12; m += 1) {
    if (m === targetMonth) continue;
    const resolved = resolveAnnualMonthDisplay(state, safeYear, m);
    if (resolved.themeId) usedThemeIds.add(resolved.themeId);
    const titleKey = normalizeDuplicateTextKey(resolved.themeTitle);
    if (titleKey.length >= 2) usedThemeKeys.add(titleKey);
  }

  return state.themes.filter((theme) => {
    if (theme.id === currentResolved.themeId) return true;
    if (usedThemeIds.has(theme.id)) return false;
    const key = normalizeDuplicateTextKey(theme.title);
    if (key.length >= 2 && usedThemeKeys.has(key)) return false;
    return true;
  });
}

/**
 * Returns devotional suggestions linked to `targetMonth`'s chosen monthly theme
 * that are NOT already used in any other encontro of the same month or any other month
 * of `year` (always keeping the suggestion currently assigned to `targetItemId`).
 */
export function getAvailableSuggestionsForStudyItem(
  state: AnnualPlanningState,
  year: number,
  targetMonth: number,
  targetItemId: string,
  explicitThemeId?: string
): AnnualStudySuggestion[] {
  const safeYear = clampCalendarYear(year);
  const currentResolved = resolveAnnualMonthDisplay(state, safeYear, targetMonth);
  const themeId = explicitThemeId || currentResolved.themeId;
  const theme = state.themes.find((t) => t.id === themeId);
  if (!theme) return [];

  const currentItem = currentResolved.studies.find((s) => s.id === targetItemId);
  const currentSuggestionId = currentItem?.suggestionId;
  const currentItemTitleKey = normalizeDuplicateTextKey(currentItem?.title);

  const usedSuggestionIds = new Set<string>();
  const usedTitleKeys = new Set<string>();

  for (let m = 1; m <= 12; m += 1) {
    const resolved = resolveAnnualMonthDisplay(state, safeYear, m);
    for (const studyItem of resolved.studies) {
      if (m === targetMonth && studyItem.id === targetItemId) continue;
      if (normalizeAnnualItemActivityType(studyItem.activityType) !== 'study') continue;
      if (studyItem.suggestionId) usedSuggestionIds.add(studyItem.suggestionId);
      const key = normalizeDuplicateTextKey(studyItem.title);
      if (key.length >= 3) usedTitleKeys.add(key);
    }
  }

  return theme.studies.filter((suggestion) => {
    const suggestionKey = normalizeDuplicateTextKey(suggestion.title);
    if (
      (currentSuggestionId && suggestion.id === currentSuggestionId) ||
      (currentItemTitleKey.length >= 3 && suggestionKey === currentItemTitleKey)
    ) {
      return true;
    }
    if (usedSuggestionIds.has(suggestion.id)) return false;
    if (suggestionKey.length >= 3 && usedTitleKeys.has(suggestionKey)) return false;
    return true;
  });
}



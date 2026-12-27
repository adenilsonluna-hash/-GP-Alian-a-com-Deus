import {
  BirthdayMember,
  CalendarAdminFilterConfig,
  CalendarCategoryConfig,
  CalendarDisplayMode,
  CalendarEvent,
  CalendarFilterState,
  CategoryIconId,
  CategoryIndicatorStyle,
  EventCategory,
  FilterCategory,
  QuarterFilter,
} from '../types/calendar';
import { getDaysInMonth, parseIsoDate, toIsoDate } from './calendarMath';

export const CATEGORY_ICON_OPTIONS: { id: CategoryIconId; label: string }[] = [
  { id: 'users', label: 'Casais / Grupo' },
  { id: 'cake', label: 'Aniversário' },
  { id: 'church', label: 'Igreja / Culto' },
  { id: 'book-open', label: 'Devocional' },
  { id: 'heart', label: 'Acolhimento' },
  { id: 'flame', label: 'Oração / Avivamento' },
  { id: 'sparkles', label: 'Especial' },
  { id: 'music', label: 'Louvor' },
  { id: 'coffee', label: 'Comunhão' },
  { id: 'home', label: 'Lar / Visita' },
  { id: 'calendar', label: 'Agenda' },
  { id: 'star', label: 'Destaque' },
  { id: 'handshake', label: 'Integração' },
  { id: 'sun', label: 'Retiro / Dia' },
  { id: 'award', label: 'Homenagem' },
  { id: 'bell', label: 'Aviso' },
];

export const CATEGORY_COLOR_PRESETS: { hex: string; label: string }[] = [
  { hex: '#ff9a1f', label: 'Âmbar Dourado' },
  { hex: '#1e7f46', label: 'Verde Igreja' },
  { hex: '#d9b24c', label: 'Ouro Aliança' },
  { hex: '#2563eb', label: 'Azul Real' },
  { hex: '#7c3aed', label: 'Violeta' },
  { hex: '#db2777', label: 'Rosa' },
  { hex: '#0d9488', label: 'Turquesa' },
  { hex: '#dc2626', label: 'Carmesim' },
  { hex: '#ea580c', label: 'Terracota' },
  { hex: '#0284c7', label: 'Azul Celeste' },
];

export const DEFAULT_CALENDAR_CATEGORIES: CalendarCategoryConfig[] = [
  {
    id: 'study',
    name: 'Reunião de Casais',
    subtitle: 'Encontros do grupo',
    icon: 'users',
    color: '#ff9a1f',
    indicatorStyle: 'solid',
    active: true,
    isSystem: true,
    isVirtual: false,
    order: 0,
  },
  {
    id: 'birthday',
    name: 'Aniversariantes',
    subtitle: 'Celebrações e datas',
    icon: 'cake',
    color: '#ff9a1f',
    indicatorStyle: 'ring',
    active: true,
    isSystem: true,
    isVirtual: false,
    order: 1,
  },
  {
    id: 'church',
    name: 'Culto na Igreja',
    subtitle: 'Quartas e domingos',
    icon: 'church',
    color: '#1e7f46',
    indicatorStyle: 'outline',
    active: true,
    isSystem: true,
    isVirtual: true,
    order: 2,
  },
];

const VALID_ICON_IDS = new Set<CategoryIconId>(CATEGORY_ICON_OPTIONS.map((o) => o.id));
const VALID_INDICATOR_STYLES = new Set<CategoryIndicatorStyle>(['solid', 'outline', 'ring']);
const HEX_COLOR_RE = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

export function cloneDefaultCalendarCategories(): CalendarCategoryConfig[] {
  return DEFAULT_CALENDAR_CATEGORIES.map((c) => ({ ...c }));
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && HEX_COLOR_RE.test(value.trim())) {
    const clean = value.trim();
    if (clean.length === 4) {
      return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`.toLowerCase();
    }
    return clean.toLowerCase();
  }
  return fallback;
}

function sanitizeIcon(value: unknown, fallback: CategoryIconId): CategoryIconId {
  if (typeof value === 'string' && VALID_ICON_IDS.has(value as CategoryIconId)) {
    return value as CategoryIconId;
  }
  return fallback;
}

function sanitizeIndicatorStyle(
  value: unknown,
  fallback: CategoryIndicatorStyle
): CategoryIndicatorStyle {
  if (typeof value === 'string' && VALID_INDICATOR_STYLES.has(value as CategoryIndicatorStyle)) {
    return value as CategoryIndicatorStyle;
  }
  return fallback;
}

/**
 * Normalizes stored categories:
 * - Always guarantees the 3 core categories ('study', 'birthday', 'church') exist.
 * - Explicitly removes deprecated 'fellowship' (Confraternização) from legend definitions
 *   while legacy events remain untouched in storage.
 * - Migrates old "Estudo de Casais" default name to "Reunião de Casais" automatically.
 */
export function normalizeCalendarCategories(raw: unknown): CalendarCategoryConfig[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return cloneDefaultCalendarCategories();
  }

  const defaultById = new Map(DEFAULT_CALENDAR_CATEGORIES.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const cleaned: CalendarCategoryConfig[] = [];

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as Partial<CalendarCategoryConfig> | null;
    if (!item || typeof item !== 'object') continue;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id || id === 'fellowship' || seen.has(id)) continue;
    seen.add(id);

    const def = defaultById.get(id);
    let rawName = typeof item.name === 'string' && item.name.trim() ? item.name.trim() : def?.name ?? '';
    if (!rawName) continue;

    // Auto-migrate legacy default label for 'study'
    if (id === 'study' && /^estudo\s+de\s+casais$/i.test(rawName)) {
      rawName = 'Reunião de Casais';
    }

    cleaned.push({
      id,
      name: rawName,
      subtitle:
        typeof item.subtitle === 'string'
          ? item.subtitle.trim()
          : def?.subtitle ?? '',
      icon: sanitizeIcon(item.icon, def?.icon ?? 'sparkles'),
      color: sanitizeHexColor(item.color, def?.color ?? '#d9b24c'),
      indicatorStyle: sanitizeIndicatorStyle(
        item.indicatorStyle,
        def?.indicatorStyle ?? 'solid'
      ),
      active: typeof item.active === 'boolean' ? item.active : true,
      isSystem: def ? true : Boolean(item.isSystem),
      isVirtual: def ? Boolean(def.isVirtual) : Boolean(item.isVirtual),
      order: typeof item.order === 'number' && Number.isFinite(item.order) ? item.order : i,
    });
  }

  for (const def of DEFAULT_CALENDAR_CATEGORIES) {
    if (!seen.has(def.id)) {
      cleaned.push({ ...def });
    }
  }

  return cleaned
    .sort((a, b) => a.order - b.order)
    .map((cat, idx) => ({ ...cat, order: idx }));
}

export function getActiveLegendCategories(
  categories?: CalendarCategoryConfig[]
): CalendarCategoryConfig[] {
  const list = normalizeCalendarCategories(categories);
  return list.filter((c) => c.active);
}

/**
 * Categories selectable when creating or editing GP events (excludes virtual categories like Church Services
 * and never includes removed 'fellowship').
 */
export function getSelectableEventCategories(
  categories?: CalendarCategoryConfig[]
): CalendarCategoryConfig[] {
  const list = normalizeCalendarCategories(categories);
  const activeSelectable = list.filter((c) => c.active && !c.isVirtual);
  if (activeSelectable.length > 0) return activeSelectable;
  return list.filter((c) => !c.isVirtual);
}

/**
 * Resolves any event/marker category ID (including legacy 'fellowship' or custom IDs)
 * to a concrete CalendarCategoryConfig so rendering never breaks.
 */
export function resolveCategoryConfig(
  categoryId: EventCategory | 'church' | string,
  categories?: CalendarCategoryConfig[]
): CalendarCategoryConfig {
  const list = normalizeCalendarCategories(categories);
  const exact = list.find((c) => c.id === categoryId);
  if (exact) return exact;

  // Legacy 'fellowship' events gracefully inherit the 'study' (Reunião de Casais) category style
  const studyFallback = list.find((c) => c.id === 'study') ?? DEFAULT_CALENDAR_CATEGORIES[0];
  return studyFallback;
}

export function countEventsByCategory(
  events: CalendarEvent[],
  categoryId: string
): number {
  return events.filter((e) => e.category === categoryId).length;
}

export interface CategoryMutationResult {
  ok: boolean;
  categories: CalendarCategoryConfig[];
  created?: CalendarCategoryConfig;
  error?: string;
}

function slugifyCategoryName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

export function addCalendarCategory(
  categories: CalendarCategoryConfig[],
  input: {
    name: string;
    subtitle?: string;
    icon: CategoryIconId;
    color: string;
    indicatorStyle: CategoryIndicatorStyle;
  }
): CategoryMutationResult {
  const list = normalizeCalendarCategories(categories);
  const name = input.name.trim();
  if (!name) {
    return { ok: false, categories: list, error: 'Informe o nome da categoria.' };
  }
  if (name.length > 42) {
    return { ok: false, categories: list, error: 'Use um nome com até 42 caracteres.' };
  }
  const normalizedTarget = name.toLowerCase();
  if (list.some((c) => c.name.trim().toLowerCase() === normalizedTarget)) {
    return { ok: false, categories: list, error: 'Já existe uma categoria com este nome.' };
  }

  const slug = slugifyCategoryName(name) || 'custom';
  let id = `cat-${slug}`;
  let suffix = 2;
  while (list.some((c) => c.id === id) || id === 'fellowship' || id === 'all') {
    id = `cat-${slug}-${suffix++}`;
  }

  const created: CalendarCategoryConfig = {
    id,
    name,
    subtitle: (input.subtitle ?? '').trim().slice(0, 48),
    icon: sanitizeIcon(input.icon, 'sparkles'),
    color: sanitizeHexColor(input.color, '#2563eb'),
    indicatorStyle: sanitizeIndicatorStyle(input.indicatorStyle, 'solid'),
    active: true,
    isSystem: false,
    isVirtual: false,
    order: list.length,
  };

  return {
    ok: true,
    categories: [...list, created],
    created,
  };
}

export function updateCalendarCategory(
  categories: CalendarCategoryConfig[],
  categoryId: string,
  patch: Partial<Pick<CalendarCategoryConfig, 'name' | 'subtitle' | 'icon' | 'color' | 'indicatorStyle' | 'active'>>
): CategoryMutationResult {
  const list = normalizeCalendarCategories(categories);
  const existing = list.find((c) => c.id === categoryId);
  if (!existing) {
    return { ok: false, categories: list, error: 'Categoria não encontrada.' };
  }

  const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
  if (!nextName) {
    return { ok: false, categories: list, error: 'O nome da categoria não pode ficar vazio.' };
  }
  if (nextName.length > 42) {
    return { ok: false, categories: list, error: 'Use um nome com até 42 caracteres.' };
  }
  if (
    list.some(
      (c) => c.id !== categoryId && c.name.trim().toLowerCase() === nextName.toLowerCase()
    )
  ) {
    return { ok: false, categories: list, error: 'Já existe outra categoria com este nome.' };
  }

  const nextActive = patch.active !== undefined ? patch.active : existing.active;
  if (!nextActive && !existing.isVirtual) {
    const remainingActiveSelectable = list.filter(
      (c) => c.id !== categoryId && c.active && !c.isVirtual
    );
    if (remainingActiveSelectable.length === 0) {
      return {
        ok: false,
        categories: list,
        error: 'Mantenha pelo menos uma categoria de evento ativa no calendário.',
      };
    }
  }

  const nextList = list.map((c) =>
    c.id === categoryId
      ? {
          ...c,
          name: nextName,
          subtitle:
            patch.subtitle !== undefined ? patch.subtitle.trim().slice(0, 48) : c.subtitle,
          icon: patch.icon !== undefined ? sanitizeIcon(patch.icon, c.icon) : c.icon,
          color: patch.color !== undefined ? sanitizeHexColor(patch.color, c.color) : c.color,
          indicatorStyle:
            patch.indicatorStyle !== undefined
              ? sanitizeIndicatorStyle(patch.indicatorStyle, c.indicatorStyle)
              : c.indicatorStyle,
          active: nextActive,
        }
      : c
  );

  return { ok: true, categories: nextList };
}

export function toggleCalendarCategoryActive(
  categories: CalendarCategoryConfig[],
  categoryId: string
): CategoryMutationResult {
  const list = normalizeCalendarCategories(categories);
  const target = list.find((c) => c.id === categoryId);
  if (!target) {
    return { ok: false, categories: list, error: 'Categoria não encontrada.' };
  }
  return updateCalendarCategory(list, categoryId, { active: !target.active });
}

export interface DeleteCategoryResult {
  ok: boolean;
  requiresReassignment?: boolean;
  linkedCount: number;
  categories: CalendarCategoryConfig[];
  events: CalendarEvent[];
  reassignedCount: number;
  error?: string;
}

export function deleteCalendarCategory(
  categories: CalendarCategoryConfig[],
  events: CalendarEvent[],
  categoryId: string,
  reassignToCategoryId?: string
): DeleteCategoryResult {
  const list = normalizeCalendarCategories(categories);
  const target = list.find((c) => c.id === categoryId);

  if (!target) {
    return {
      ok: false,
      linkedCount: 0,
      categories: list,
      events,
      reassignedCount: 0,
      error: 'Categoria não encontrada.',
    };
  }

  if (target.isSystem) {
    return {
      ok: false,
      linkedCount: countEventsByCategory(events, categoryId),
      categories: list,
      events,
      reassignedCount: 0,
      error: 'Categorias principais do sistema podem ser editadas ou desativadas, mas não excluídas.',
    };
  }

  const linkedCount = countEventsByCategory(events, categoryId);
  if (linkedCount > 0) {
    const destination = reassignToCategoryId
      ? list.find((c) => c.id === reassignToCategoryId && c.id !== categoryId && !c.isVirtual)
      : undefined;

    if (!destination) {
      return {
        ok: false,
        requiresReassignment: true,
        linkedCount,
        categories: list,
        events,
        reassignedCount: 0,
        error: `Existem ${linkedCount} evento(s) vinculados. Escolha uma categoria de destino antes de excluir.`,
      };
    }

    const updatedEvents = events.map((evt) =>
      evt.category === categoryId
        ? {
            ...evt,
            category: destination.id as EventCategory,
            isModified: true,
          }
        : evt
    );

    const nextCategories = list
      .filter((c) => c.id !== categoryId)
      .map((c, idx) => ({ ...c, order: idx }));

    return {
      ok: true,
      linkedCount,
      categories: nextCategories,
      events: updatedEvents,
      reassignedCount: linkedCount,
    };
  }

  const nextCategories = list
    .filter((c) => c.id !== categoryId)
    .map((c, idx) => ({ ...c, order: idx }));

  return {
    ok: true,
    linkedCount: 0,
    categories: nextCategories,
    events,
    reassignedCount: 0,
  };
}

/** Computes readable contrast foreground (#000000 or #ffffff) for a hex background color */
export function getReadableTextColor(hexColor: string): '#000000' | '#ffffff' {
  const clean = sanitizeHexColor(hexColor, '#ff9a1f').slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance perception
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#000000' : '#ffffff';
}

/** Converts hex color to an RGB tuple [r, g, b] for PDF/Canvas renderers */
export function hexToRgbTuple(hexColor: string): [number, number, number] {
  const clean = sanitizeHexColor(hexColor, '#d9b24c').slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/** Converts hex color to rgba string with alpha */
export function hexToRgba(hexColor: string, alpha: number): string {
  const [r, g, b] = hexToRgbTuple(hexColor);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Canonical sample day number shown inside each legend badge across all views and exports */
export function getLegendSampleDay(cat: CalendarCategoryConfig, index: number): string {
  if (cat.id === 'study') return '15';
  if (cat.id === 'birthday') return '20';
  if (cat.id === 'church') return '07';
  return String(10 + ((index * 3) % 18)).padStart(2, '0');
}

/**
 * Pure date helpers for Monthly, Weekly, and Daily calendar views.
 */
export function stepIsoDateByDays(isoDate: string, deltaDays: number): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + deltaDays));
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Returns the 7 ISO dates (Sunday through Saturday) for the week containing `isoDate`. */
export function getWeekDatesForIso(isoDate: string): string[] {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return [];
  const startOfWeek = stepIsoDateByDays(isoDate, -parsed.dayOfWeek);
  return Array.from({ length: 7 }, (_, i) => stepIsoDateByDays(startOfWeek, i));
}

export function clampIsoDateToYear(isoDate: string, targetYear: number): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return toIsoDate(targetYear, 1, 1);
  const maxDay = getDaysInMonth(targetYear, parsed.month);
  return toIsoDate(targetYear, parsed.month, Math.min(parsed.day, maxDay));
}

export function getEventsOnIsoDate(events: CalendarEvent[], isoDate: string): CalendarEvent[] {
  return events
    .filter((e) => e.date === isoDate)
    .sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title));
}

export function getBirthdaysOnMonthDay(
  birthdays: BirthdayMember[],
  month: number,
  day: number
): BirthdayMember[] {
  return birthdays
    .filter((b) => b.month === month && b.day === day)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function isChurchServiceIsoDate(isoDate: string): boolean {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return false;
  return parsed.dayOfWeek === 0 || parsed.dayOfWeek === 3;
}

const VALID_DISPLAY_MODES = new Set<CalendarDisplayMode>(['annual', 'monthly', 'weekly', 'daily']);

export function createDefaultCalendarAdminFilter(): CalendarAdminFilterConfig {
  return {
    enabled: false,
    search: '',
    category: 'all',
    quarter: 'all',
    month: 1,
    displayMode: 'annual',
  };
}

export function normalizeCalendarAdminFilter(raw: unknown): CalendarAdminFilterConfig {
  const defaults = createDefaultCalendarAdminFilter();
  if (!raw || typeof raw !== 'object') return defaults;
  const candidate = raw as Partial<CalendarAdminFilterConfig>;

  const quarter: QuarterFilter =
    candidate.quarter === 'all' ||
    candidate.quarter === 'monthly' ||
    candidate.quarter === 1 ||
    candidate.quarter === 2 ||
    candidate.quarter === 3 ||
    candidate.quarter === 4
      ? candidate.quarter
      : 'all';

  const month =
    typeof candidate.month === 'number' &&
    Number.isInteger(candidate.month) &&
    candidate.month >= 1 &&
    candidate.month <= 12
      ? candidate.month
      : 1;

  const category: FilterCategory =
    typeof candidate.category === 'string' && candidate.category.trim().length > 0
      ? (candidate.category.trim() as FilterCategory)
      : 'all';

  const displayMode: CalendarDisplayMode =
    typeof candidate.displayMode === 'string' &&
    VALID_DISPLAY_MODES.has(candidate.displayMode as CalendarDisplayMode)
      ? (candidate.displayMode as CalendarDisplayMode)
      : 'annual';

  return {
    enabled: Boolean(candidate.enabled),
    search: typeof candidate.search === 'string' ? candidate.search : '',
    category,
    quarter,
    month,
    displayMode,
  };
}

/**
 * Resolves the effective filter applied to the public Calendário tab.
 * When administrative filters are disabled (default), all authorized events are always displayed.
 */
export function resolveEffectiveCalendarFilter(
  config?: CalendarAdminFilterConfig
): CalendarFilterState {
  if (!config || !config.enabled) {
    return {
      search: '',
      category: 'all',
      quarter: 'all',
      month: 1,
    };
  }
  return {
    search: config.search,
    category: config.category,
    quarter: config.quarter,
    month: config.month ?? 1,
  };
}

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Church,
  Compass,
  LayoutGrid,
  Link2,
  List,
  MoreHorizontal,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { MONTHS_2027 } from '../data/calendar2027';
import {
  CalendarCategoryConfig,
  CalendarDisplayMode,
  CalendarFilterState,
  FilterCategory,
  QuarterFilter,
  ViewMode,
} from '../types/calendar';
import { getActiveLegendCategories } from '../utils/calendarCategories';
import { CategoryDot } from './CategoryIcon';

export type CalendarSubView = Extract<ViewMode, 'grid' | 'agenda' | 'church'>;

interface FilterToolbarProps {
  activeSubView: CalendarSubView;
  onChangeSubView: (view: CalendarSubView) => void;
  displayMode: CalendarDisplayMode;
  onChangeDisplayMode: (mode: CalendarDisplayMode) => void;
  activeYear: number;
  onChangeYear?: (year: number) => void;
  onJumpToToday: () => void;
  categories: CalendarCategoryConfig[];
  filter: CalendarFilterState;
  onChangeFilter: (next: CalendarFilterState) => void;
  onOpenNewEvent?: () => void;
  onOpenLegendConfig?: () => void;
  onShareSelectedMonths?: () => void;
  onCopyShareLink?: () => void;
  visibleMonthCount?: number;
  onOpenGuidePlanner?: () => void;
  totalVisibleEvents: number;
}

const DISPLAY_MODES: {
  id: CalendarDisplayMode;
  label: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: 'annual', label: 'Anual', icon: LayoutGrid },
  { id: 'monthly', label: 'Mensal', icon: Calendar },
  { id: 'weekly', label: 'Semanal', icon: CalendarRange },
  { id: 'daily', label: 'Diária', icon: CalendarDays },
];

export function FilterToolbar({
  activeSubView,
  onChangeSubView,
  displayMode,
  onChangeDisplayMode,
  activeYear,
  onChangeYear,
  onJumpToToday,
  categories,
  filter,
  onChangeFilter,
  onOpenNewEvent,
  onOpenLegendConfig,
  onShareSelectedMonths,
  onCopyShareLink,
  visibleMonthCount = 12,
  onOpenGuidePlanner,
  totalVisibleEvents,
}: FilterToolbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const activeLegendCategories = useMemo(
    () => getActiveLegendCategories(categories),
    [categories]
  );

  const activeMonth = filter.month ?? 1;
  const showEventFilters = activeSubView === 'grid' || activeSubView === 'agenda';
  const showAnnualPeriodControls = activeSubView === 'grid' && displayMode === 'annual';
  const hasActiveFilter =
    filter.search.trim() !== '' || filter.category !== 'all' || filter.quarter !== 'all';

  const handlePeriodSelectChange = (raw: string) => {
    if (raw === 'all') {
      onChangeFilter({ ...filter, quarter: 'all' });
    } else if (raw === 'monthly') {
      onChangeFilter({ ...filter, quarter: 'monthly', month: filter.month ?? 1 });
    } else {
      const q = Number(raw) as QuarterFilter;
      onChangeFilter({ ...filter, quarter: q });
    }
  };

  const handleStepMonth = (delta: -1 | 1) => {
    const next = activeMonth + delta;
    const wrapped = next < 1 ? 12 : next > 12 ? 1 : next;
    onChangeFilter({ ...filter, quarter: 'monthly', month: wrapped });
  };

  return (
    <section
      aria-label="Filtros e navegação do calendário"
      data-testid="calendar-filter-toolbar"
      className="no-print mx-auto max-w-[1200px] px-4 pb-4 sm:px-6"
    >
      <div className="flex flex-col gap-3 border-b border-[#dfd2b5] pb-4 dark:border-[#261e0c]">
        {/* Row 1: View Mode Switcher + Year Navigation + Today + Primary Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {activeSubView !== 'grid' ? (
              <button
                type="button"
                onClick={() => onChangeSubView('grid')}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#d6c39a] bg-white px-3.5 py-2 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#8a6212] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Voltar ao Calendário</span>
              </button>
            ) : (
              <div
                role="tablist"
                aria-label="Modo de visualização do calendário"
                data-testid="calendar-view-mode-switcher"
                className="inline-flex flex-wrap items-center rounded-xl border border-[#d6c39a] bg-[#faf6ee] p-0.5 dark:border-[#3a2d10] dark:bg-black"
              >
                {DISPLAY_MODES.map(({ id, label, icon: Icon }) => {
                  const selected = displayMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-testid={`calendar-mode-${id}`}
                      onClick={() => onChangeDisplayMode(id)}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-[#d9b24c] text-black shadow-xs'
                          : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Year Switcher */}
            {onChangeYear && (
              <div
                aria-label="Selecionar ano do calendário"
                className="inline-flex items-center gap-0.5 rounded-xl border border-[#d6c39a] bg-white p-0.5 dark:border-[#3a2d10] dark:bg-black"
              >
                <button
                  type="button"
                  aria-label="Ano anterior"
                  onClick={() => onChangeYear(Math.max(2024, activeYear - 1))}
                  className="flex h-8 w-7 items-center justify-center rounded-lg text-[#5a5143] transition-colors hover:bg-[#faf6ee] hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:bg-[#111111] dark:hover:text-[#f5dc8e]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span
                  data-testid="calendar-active-year"
                  className="px-2 text-xs font-bold tabular-nums text-[#7a540e] dark:text-[#f5dc8e]"
                >
                  {activeYear}
                </span>
                <button
                  type="button"
                  aria-label="Próximo ano"
                  onClick={() => onChangeYear(Math.min(2035, activeYear + 1))}
                  className="flex h-8 w-7 items-center justify-center rounded-lg text-[#5a5143] transition-colors hover:bg-[#faf6ee] hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:bg-[#111111] dark:hover:text-[#f5dc8e]"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Today quick-jump */}
            {activeSubView === 'grid' && (
              <button
                type="button"
                onClick={onJumpToToday}
                data-testid="calendar-today-btn"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#d6c39a] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#8a6212] hover:bg-[#faf6ee] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
              >
                <span className="h-2 w-2 rounded-full bg-[#d9b24c]" aria-hidden="true" />
                <span>Hoje</span>
              </button>
            )}
          </div>

          {/* Right Primary Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {onOpenNewEvent && showEventFilters && (
              <button
                type="button"
                onClick={onOpenNewEvent}
                data-testid="calendar-new-event-btn"
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f5dc8e] sm:text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Novo evento</span>
              </button>
            )}

            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#d6c39a] bg-white px-3.5 py-2 text-xs font-medium text-[#1c1812] transition-colors hover:border-[#8a6212] hover:text-[#7a540e] sm:text-sm dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <MoreHorizontal className="h-4 w-4 text-[#8a6212] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Opções</span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Ações e visualizações do calendário"
                  className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl border border-[#d6c39a] bg-white p-1.5 shadow-2xl dark:border-[#4a3a14] dark:bg-black"
                >
                  {onOpenLegendConfig && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenLegendConfig();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-[#1c1812] transition-colors hover:bg-[#faf6ee] hover:text-[#7a540e] dark:text-[#f5efe0] dark:hover:bg-[#0d0d0d] dark:hover:text-[#f5dc8e]"
                    >
                      <SlidersHorizontal
                        className="h-3.5 w-3.5 shrink-0 text-[#8a6212] dark:text-[#d9b24c]"
                        aria-hidden="true"
                      />
                      <span>Personalizar legenda e categorias</span>
                    </button>
                  )}

                  {onShareSelectedMonths && visibleMonthCount > 0 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onShareSelectedMonths();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-[#1c1812] transition-colors hover:bg-[#faf6ee] hover:text-[#7a540e] dark:text-[#f5efe0] dark:hover:bg-[#0d0d0d] dark:hover:text-[#f5dc8e]"
                    >
                      <Share2
                        className="h-3.5 w-3.5 shrink-0 text-[#8a6212] dark:text-[#d9b24c]"
                        aria-hidden="true"
                      />
                      <span>
                        {visibleMonthCount < 12
                          ? `Compartilhar imagem (${visibleMonthCount} ${
                              visibleMonthCount === 1 ? 'mês' : 'meses'
                            })`
                          : 'Compartilhar imagem no WhatsApp'}
                      </span>
                    </button>
                  )}

                  {onCopyShareLink && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onCopyShareLink();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-[#1c1812] transition-colors hover:bg-[#faf6ee] hover:text-[#7a540e] dark:text-[#f5efe0] dark:hover:bg-[#0d0d0d] dark:hover:text-[#f5dc8e]"
                    >
                      <Link2
                        className="h-3.5 w-3.5 shrink-0 text-[#8a6212] dark:text-[#d9b24c]"
                        aria-hidden="true"
                      />
                      <span>Copiar link público do calendário</span>
                    </button>
                  )}

                  <div className="my-1 border-t border-[#e5d9bc] dark:border-[#261e0c]" />
                  <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#6d6250] dark:text-[#a69d88]">
                    Outras visões
                  </p>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onChangeSubView('grid');
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-[#faf6ee] dark:hover:bg-[#0d0d0d] ${
                      activeSubView === 'grid'
                        ? 'text-[#7a540e] dark:text-[#f5dc8e]'
                        : 'text-[#5a5143] dark:text-[#c8bfa8]'
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-[#8a6212] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span>Calendário interativo</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onChangeSubView('agenda');
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-[#faf6ee] dark:hover:bg-[#0d0d0d] ${
                      activeSubView === 'agenda'
                        ? 'text-[#7a540e] dark:text-[#f5dc8e]'
                        : 'text-[#5a5143] dark:text-[#c8bfa8]'
                    }`}
                  >
                    <List className="h-3.5 w-3.5 shrink-0 text-[#8a6212] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span>Lista cronológica (Agenda)</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onChangeSubView('church');
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-[#faf6ee] dark:hover:bg-[#0d0d0d] ${
                      activeSubView === 'church'
                        ? 'text-[#7a540e] dark:text-[#f5dc8e]'
                        : 'text-[#5a5143] dark:text-[#c8bfa8]'
                    }`}
                  >
                    <Church className="h-3.5 w-3.5 shrink-0 text-[#1e7f46] dark:text-[#72e0a1]" aria-hidden="true" />
                    <span>Escala de cultos na igreja</span>
                  </button>

                  {onOpenGuidePlanner && (
                    <>
                      <div className="my-1 border-t border-[#e5d9bc] dark:border-[#261e0c]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenGuidePlanner();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-[#7a540e] transition-colors hover:bg-[#faf6ee] dark:text-[#f5dc8e] dark:hover:bg-[#0d0d0d]"
                      >
                        <Compass className="h-3.5 w-3.5 shrink-0 text-[#8a6212] dark:text-[#d9b24c]" aria-hidden="true" />
                        <span>Planejar no Painel do Guia</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Search + Dynamic Category Filters + Annual Period / Month Controls */}
        {showEventFilters && (
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2 lg:flex-1">
              <div className="relative w-full min-w-0 sm:w-64 lg:w-72">
                <label htmlFor="calendar-search" className="sr-only">
                  Buscar por mês, tema, reunião ou local
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6d6250] dark:text-[#a69d88]"
                  aria-hidden="true"
                />
                <input
                  id="calendar-search"
                  type="search"
                  value={filter.search}
                  onChange={(e) => onChangeFilter({ ...filter, search: e.target.value })}
                  placeholder="Buscar tema, reunião ou local..."
                  className="min-h-[38px] w-full rounded-xl border border-[#d6c39a] bg-white py-1.5 pl-9 pr-8 text-xs text-[#1c1812] placeholder:text-[#7c715f] focus:border-[#8a6212] focus:outline-none sm:text-sm dark:border-[#2f2510] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#a69d88] dark:focus:border-[#d9b24c]"
                />
                {filter.search && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={() => onChangeFilter({ ...filter, search: '' })}
                    className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Dynamic Category Filters from Active Legend */}
              <div
                role="group"
                aria-label="Filtrar por categoria"
                data-testid="calendar-category-filters"
                className="flex flex-wrap items-center gap-1"
              >
                <button
                  type="button"
                  aria-pressed={filter.category === 'all'}
                  onClick={() => onChangeFilter({ ...filter, category: 'all' })}
                  className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                    filter.category === 'all'
                      ? 'border-[#8a6212] bg-[#faf6ee] font-semibold text-[#7a540e] dark:border-[#d9b24c]/75 dark:bg-[#111111] dark:text-[#f5dc8e]'
                      : 'border-transparent text-[#5a5143] hover:border-[#d6c39a] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:border-[#2c220d] dark:hover:text-[#f5efe0]'
                  }`}
                >
                  Todos
                </button>
                {activeLegendCategories.map((cat) => {
                  const active = filter.category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onChangeFilter({ ...filter, category: cat.id as FilterCategory })
                      }
                      className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#8a6212] bg-[#faf6ee] font-semibold text-[#7a540e] dark:border-[#d9b24c]/75 dark:bg-[#111111] dark:text-[#f5dc8e]'
                          : 'border-transparent text-[#5a5143] hover:border-[#d6c39a] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:border-[#2c220d] dark:hover:text-[#f5efe0]'
                      }`}
                    >
                      <CategoryDot category={cat} size="sm" />
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Annual Period + Quick Month Picker */}
            <div className="flex flex-wrap items-center gap-2">
              {showAnnualPeriodControls && (
                <>
                  <div className="inline-flex flex-1 items-center justify-between gap-1.5 rounded-xl border border-[#d6c39a] bg-white px-2.5 py-1 sm:flex-none dark:border-[#2f2510] dark:bg-black">
                    <label
                      htmlFor="calendar-period-select"
                      className="text-[11px] text-[#6d6250] dark:text-[#a69d88]"
                    >
                      Período:
                    </label>
                    <select
                      id="calendar-period-select"
                      value={String(filter.quarter)}
                      onChange={(e) => handlePeriodSelectChange(e.target.value)}
                      className="min-h-[30px] bg-transparent pr-1 text-xs font-medium text-[#7a540e] focus:outline-none dark:text-[#f5dc8e]"
                    >
                      <option value="all" className="bg-white text-[#1c1812] dark:bg-black dark:text-[#f5efe0]">
                        Ano inteiro (12 meses)
                      </option>
                      <option value="monthly" className="bg-white text-[#1c1812] dark:bg-black dark:text-[#f5efe0]">
                        Mês específico
                      </option>
                      <option value="1" className="bg-white text-[#1c1812] dark:bg-black dark:text-[#f5efe0]">
                        1º Trimestre (Jan–Mar)
                      </option>
                      <option value="2" className="bg-white text-[#1c1812] dark:bg-black dark:text-[#f5efe0]">
                        2º Trimestre (Abr–Jun)
                      </option>
                      <option value="3" className="bg-white text-[#1c1812] dark:bg-black dark:text-[#f5efe0]">
                        3º Trimestre (Jul–Set)
                      </option>
                      <option value="4" className="bg-white text-[#1c1812] dark:bg-black dark:text-[#f5efe0]">
                        4º Trimestre (Out–Dez)
                      </option>
                    </select>
                  </div>

                  <div className="inline-flex flex-1 items-center justify-between gap-0.5 rounded-xl border border-[#d6c39a] bg-white p-0.5 sm:flex-none dark:border-[#3a2d10] dark:bg-black">
                    <button
                      type="button"
                      aria-label="Mês anterior"
                      onClick={() => handleStepMonth(-1)}
                      className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-[#5a5143] transition-colors hover:bg-[#faf6ee] hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:bg-[#0d0d0d] dark:hover:text-[#f5dc8e]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <label htmlFor="calendar-month-select" className="sr-only">
                      Ir para o mês
                    </label>
                    <select
                      id="calendar-month-select"
                      value={filter.quarter === 'monthly' ? activeMonth : ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) {
                          onChangeFilter({ ...filter, quarter: 'all' });
                        } else {
                          onChangeFilter({
                            ...filter,
                            quarter: 'monthly',
                            month: Number(val),
                          });
                        }
                      }}
                      className="min-h-[30px] bg-transparent px-1.5 text-center text-xs font-medium text-[#1c1812] focus:outline-none sm:text-left dark:text-[#f5efe0]"
                    >
                      <option value="" className="bg-white text-[#5a5143] dark:bg-black dark:text-[#c8bfa8]">
                        Ir para mês...
                      </option>
                      {MONTHS_2027.map((m) => (
                        <option
                          key={m.month}
                          value={m.month}
                          className="bg-white text-[#1c1812] dark:bg-black dark:text-[#f5efe0]"
                        >
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label="Próximo mês"
                      onClick={() => handleStepMonth(1)}
                      className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-[#5a5143] transition-colors hover:bg-[#faf6ee] hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:bg-[#0d0d0d] dark:hover:text-[#f5dc8e]"
                    >
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </>
              )}

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeFilter({ search: '', category: 'all', quarter: 'all', month: 1 })
                  }
                  className="shrink-0 whitespace-nowrap text-xs font-medium text-[#8a6212] underline-offset-4 hover:underline dark:text-[#d9b24c]"
                >
                  Limpar ({totalVisibleEvents})
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

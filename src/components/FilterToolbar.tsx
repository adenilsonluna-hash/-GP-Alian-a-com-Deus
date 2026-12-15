import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Church,
  Link2,
  List,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { MONTHS_2027 } from '../data/calendar2027';
import {
  CalendarFilterState,
  FilterCategory,
  QuarterFilter,
  ViewMode,
} from '../types/calendar';

export type CalendarSubView = Extract<ViewMode, 'grid' | 'agenda' | 'church'>;

interface FilterToolbarProps {
  activeSubView: CalendarSubView;
  onChangeSubView: (view: CalendarSubView) => void;
  filter: CalendarFilterState;
  onChangeFilter: (next: CalendarFilterState) => void;
  onOpenNewEvent?: () => void;
  onShareSelectedMonths?: () => void;
  onCopyShareLink?: () => void;
  visibleMonthCount?: number;
  hasCustomizations: boolean;
  onResetDefaults?: () => void;
  totalVisibleEvents: number;
}

const CATEGORY_OPTIONS: { value: FilterCategory; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'study', label: 'Estudos' },
  { value: 'fellowship', label: 'Confraternizações' },
  { value: 'birthday', label: 'Aniversariantes' },
];

export function FilterToolbar({
  activeSubView,
  onChangeSubView,
  filter,
  onChangeFilter,
  onOpenNewEvent,
  onShareSelectedMonths,
  onCopyShareLink,
  visibleMonthCount = 12,
  hasCustomizations,
  onResetDefaults,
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

  const activeMonth = filter.month ?? 1;
  const showEventFilters = activeSubView === 'grid' || activeSubView === 'agenda';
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
      aria-label="Filtros e ações do calendário"
      data-testid="calendar-filter-toolbar"
      className="no-print mx-auto max-w-[1200px] px-4 pb-4 sm:px-6"
    >
      <div className="flex flex-col gap-2.5 border-b border-[#261e0c] pb-4">
        {/* Clean Top Row: Search + Category Filter + Actions (no Meses/Agenda/Cultos header tabs) */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 lg:flex-1">
            {activeSubView !== 'grid' && (
              <button
                type="button"
                onClick={() => onChangeSubView('grid')}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#4a3a14] bg-black px-3.5 py-2 text-xs font-medium text-[#f5dc8e] transition-colors hover:border-[#d9b24c] hover:bg-[#0d0d0d]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Voltar ao Calendário</span>
              </button>
            )}

            {showEventFilters && (
              <div className="relative w-full min-w-0 sm:w-64 lg:w-72">
                <label htmlFor="calendar-search" className="sr-only">
                  Buscar por mês, tema, estudo ou local
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#a69d88]"
                  aria-hidden="true"
                />
                <input
                  id="calendar-search"
                  type="search"
                  value={filter.search}
                  onChange={(e) => onChangeFilter({ ...filter, search: e.target.value })}
                  placeholder="Buscar tema, estudo ou local..."
                  className="min-h-[40px] w-full rounded-xl border border-[#2f2510] bg-black py-2 pl-9 pr-8 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none sm:text-sm"
                />
                {filter.search && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={() => onChangeFilter({ ...filter, search: '' })}
                    className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#c8bfa8] hover:text-[#f5dc8e]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {showEventFilters && (
              <div
                role="group"
                aria-label="Filtrar por tipo de encontro"
                className="flex flex-wrap items-center gap-1"
              >
                {CATEGORY_OPTIONS.map((opt) => {
                  const active = filter.category === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeFilter({ ...filter, category: opt.value })}
                      className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#d9b24c]/75 bg-[#111111] text-[#f5dc8e]'
                          : 'border-transparent text-[#c8bfa8] hover:border-[#2c220d] hover:text-[#f5efe0]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right side: Period + Month Stepper + Primary CTA + Discreet Options Menu */}
          <div className="flex flex-wrap items-center gap-2">
            {showEventFilters && (
              <>
                <div className="inline-flex flex-1 items-center justify-between gap-1.5 rounded-xl border border-[#2f2510] bg-black px-2.5 py-1 sm:flex-none">
                  <label htmlFor="calendar-period-select" className="text-[11px] text-[#a69d88]">
                    Período:
                  </label>
                  <select
                    id="calendar-period-select"
                    value={String(filter.quarter)}
                    onChange={(e) => handlePeriodSelectChange(e.target.value)}
                    className="min-h-[30px] bg-transparent pr-1 text-xs font-medium text-[#f5dc8e] focus:outline-none"
                  >
                    <option value="all" className="bg-black text-[#f5efe0]">
                      Ano inteiro (12 meses)
                    </option>
                    <option value="monthly" className="bg-black text-[#f5efe0]">
                      Mês específico
                    </option>
                    <option value="1" className="bg-black text-[#f5efe0]">
                      1º Trimestre (Jan–Mar)
                    </option>
                    <option value="2" className="bg-black text-[#f5efe0]">
                      2º Trimestre (Abr–Jun)
                    </option>
                    <option value="3" className="bg-black text-[#f5efe0]">
                      3º Trimestre (Jul–Set)
                    </option>
                    <option value="4" className="bg-black text-[#f5efe0]">
                      4º Trimestre (Out–Dez)
                    </option>
                  </select>
                </div>

                <div className="inline-flex flex-1 items-center justify-between gap-0.5 rounded-xl border border-[#3a2d10] bg-black p-0.5 sm:flex-none">
                  <button
                    type="button"
                    aria-label="Mês anterior"
                    onClick={() => handleStepMonth(-1)}
                    className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-[#c8bfa8] transition-colors hover:bg-[#0d0d0d] hover:text-[#f5dc8e]"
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
                    className="min-h-[30px] bg-transparent px-1.5 text-center text-xs font-medium text-[#f5efe0] focus:outline-none sm:text-left"
                  >
                    <option value="" className="bg-black text-[#c8bfa8]">
                      Ir para mês...
                    </option>
                    {MONTHS_2027.map((m) => (
                      <option key={m.month} value={m.month} className="bg-black text-[#f5efe0]">
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label="Próximo mês"
                    onClick={() => handleStepMonth(1)}
                    className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-[#c8bfa8] transition-colors hover:bg-[#0d0d0d] hover:text-[#f5dc8e]"
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeFilter({ search: '', category: 'all', quarter: 'all', month: 1 })
                    }
                    className="shrink-0 whitespace-nowrap text-xs font-medium text-[#d9b24c] underline-offset-4 hover:underline"
                  >
                    Limpar ({totalVisibleEvents})
                  </button>
                )}
              </>
            )}

            {onOpenNewEvent && showEventFilters && (
              <button
                type="button"
                onClick={onOpenNewEvent}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f5dc8e] sm:text-sm"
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
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#3a2d10] bg-black px-3.5 py-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e] sm:text-sm"
              >
                <MoreHorizontal className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
                <span>Opções</span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Ações e visualizações do calendário"
                  className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl border border-[#4a3a14] bg-black p-1.5 shadow-2xl"
                >
                  {onShareSelectedMonths && visibleMonthCount > 0 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onShareSelectedMonths();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-[#f5efe0] transition-colors hover:bg-[#0d0d0d] hover:text-[#f5dc8e]"
                    >
                      <Share2 className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" aria-hidden="true" />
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
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-[#f5efe0] transition-colors hover:bg-[#0d0d0d] hover:text-[#f5dc8e]"
                    >
                      <Link2 className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                      <span>Copiar link público do calendário</span>
                    </button>
                  )}

                  <div className="my-1 border-t border-[#261e0c]" />
                  <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#a69d88]">
                    Modo de exibição
                  </p>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onChangeSubView('grid');
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-[#0d0d0d] ${
                      activeSubView === 'grid' ? 'text-[#f5dc8e]' : 'text-[#c8bfa8]'
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                    <span>Grade anual de meses</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onChangeSubView('agenda');
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-[#0d0d0d] ${
                      activeSubView === 'agenda' ? 'text-[#f5dc8e]' : 'text-[#c8bfa8]'
                    }`}
                  >
                    <List className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                    <span>Lista cronológica (Agenda)</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onChangeSubView('church');
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-[#0d0d0d] ${
                      activeSubView === 'church' ? 'text-[#f5dc8e]' : 'text-[#c8bfa8]'
                    }`}
                  >
                    <Church className="h-3.5 w-3.5 shrink-0 text-[#72e0a1]" aria-hidden="true" />
                    <span>Escala de cultos na igreja</span>
                  </button>

                  {onResetDefaults && hasCustomizations && (
                    <>
                      <div className="my-1 border-t border-[#261e0c]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onResetDefaults();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-[#c8bfa8] transition-colors hover:bg-[#0d0d0d] hover:text-[#ffc069]"
                      >
                        <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Restaurar programação padrão</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

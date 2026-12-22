import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CalendarCategoryConfig,
  CalendarEvent,
  CategoryIconId,
  CategoryIndicatorStyle,
} from '../types/calendar';
import {
  CATEGORY_COLOR_PRESETS,
  CATEGORY_ICON_OPTIONS,
  addCalendarCategory,
  cloneDefaultCalendarCategories,
  countEventsByCategory,
  deleteCalendarCategory,
  normalizeCalendarCategories,
  toggleCalendarCategoryActive,
  updateCalendarCategory,
} from '../utils/calendarCategories';
import { CategoryDayBadge, CategoryIcon } from './CategoryIcon';

interface LegendConfigModalProps {
  isOpen: boolean;
  categories: CalendarCategoryConfig[];
  events: CalendarEvent[];
  onClose: () => void;
  onSaveCategories: (
    nextCategories: CalendarCategoryConfig[],
    updatedEvents?: CalendarEvent[],
    notice?: string
  ) => void;
}

const INDICATOR_OPTIONS: {
  id: CategoryIndicatorStyle;
  label: string;
  desc: string;
}[] = [
  { id: 'solid', label: 'Preenchido', desc: 'Círculo colorido' },
  { id: 'outline', label: 'Contorno', desc: 'Borda colorida, interior limpo' },
  { id: 'ring', label: 'Anel claro', desc: 'Centro branco com borda' },
];

export function LegendConfigModal({
  isOpen,
  categories,
  events,
  onClose,
  onSaveCategories,
}: LegendConfigModalProps) {
  const normalizedList = useMemo(
    () => normalizeCalendarCategories(categories),
    [categories]
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [formName, setFormName] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formIcon, setFormIcon] = useState<CategoryIconId>('sparkles');
  const [formColor, setFormColor] = useState('#2563eb');
  const [formStyle, setFormStyle] = useState<CategoryIndicatorStyle>('solid');
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>('study');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setEditingId(null);
    setCreating(false);
    setFormError(null);
    setDeleteTargetId(null);
    setConfirmReset(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const startCreate = () => {
    setDeleteTargetId(null);
    setConfirmReset(false);
    setEditingId(null);
    setCreating(true);
    setFormName('');
    setFormSubtitle('');
    setFormIcon('flame');
    setFormColor('#7c3aed');
    setFormStyle('solid');
    setFormError(null);
  };

  const startEdit = (cat: CalendarCategoryConfig) => {
    setDeleteTargetId(null);
    setConfirmReset(false);
    setCreating(false);
    setEditingId(cat.id);
    setFormName(cat.name);
    setFormSubtitle(cat.subtitle ?? '');
    setFormIcon(cat.icon);
    setFormColor(cat.color);
    setFormStyle(cat.indicatorStyle);
    setFormError(null);
  };

  const cancelForm = () => {
    setCreating(false);
    setEditingId(null);
    setFormError(null);
  };

  const handleSubmitForm = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (creating) {
      const res = addCalendarCategory(normalizedList, {
        name: formName,
        subtitle: formSubtitle,
        icon: formIcon,
        color: formColor,
        indicatorStyle: formStyle,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Não foi possível criar a categoria.');
        return;
      }
      onSaveCategories(
        res.categories,
        undefined,
        `Categoria "${res.created?.name}" adicionada à legenda e ao calendário.`
      );
      setCreating(false);
      return;
    }

    if (editingId) {
      const res = updateCalendarCategory(normalizedList, editingId, {
        name: formName,
        subtitle: formSubtitle,
        icon: formIcon,
        color: formColor,
        indicatorStyle: formStyle,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Não foi possível atualizar a categoria.');
        return;
      }
      onSaveCategories(
        res.categories,
        undefined,
        `Categoria "${formName.trim()}" atualizada em todo o calendário.`
      );
      setEditingId(null);
    }
  };

  const handleToggleActive = (cat: CalendarCategoryConfig) => {
    setFormError(null);
    const res = toggleCalendarCategoryActive(normalizedList, cat.id);
    if (!res.ok) {
      setFormError(res.error ?? 'Não foi possível alterar o status da categoria.');
      return;
    }
    onSaveCategories(
      res.categories,
      undefined,
      cat.active
        ? `Categoria "${cat.name}" ocultada da legenda.`
        : `Categoria "${cat.name}" reativada na legenda.`
    );
  };

  const requestDelete = (cat: CalendarCategoryConfig) => {
    setCreating(false);
    setEditingId(null);
    setFormError(null);
    setConfirmReset(false);
    setDeleteTargetId(cat.id);
    const firstFallback = normalizedList.find((c) => c.id !== cat.id && !c.isVirtual);
    setReassignTargetId(firstFallback?.id ?? 'study');
  };

  const confirmDelete = () => {
    if (!deleteTargetId) return;
    const target = normalizedList.find((c) => c.id === deleteTargetId);
    const linked = countEventsByCategory(events, deleteTargetId);
    const res = deleteCalendarCategory(
      normalizedList,
      events,
      deleteTargetId,
      linked > 0 ? reassignTargetId : undefined
    );
    if (!res.ok) {
      setFormError(res.error ?? 'Não foi possível excluir a categoria.');
      return;
    }
    const destName = normalizedList.find((c) => c.id === reassignTargetId)?.name ?? 'Reunião de Casais';
    const msg =
      res.reassignedCount > 0
        ? `Categoria "${target?.name}" excluída. ${res.reassignedCount} evento(s) movido(s) para "${destName}".`
        : `Categoria "${target?.name}" removida da legenda.`;
    onSaveCategories(res.categories, res.reassignedCount > 0 ? res.events : undefined, msg);
    setDeleteTargetId(null);
  };

  const handleResetDefaults = () => {
    const fresh = cloneDefaultCalendarCategories();
    onSaveCategories(fresh, undefined, 'Legenda restaurada para a configuração padrão.');
    setConfirmReset(false);
    setCreating(false);
    setEditingId(null);
    setDeleteTargetId(null);
  };

  const previewCategory: CalendarCategoryConfig = {
    id: editingId ?? 'preview',
    name: formName.trim() || 'Nova categoria',
    subtitle: formSubtitle.trim(),
    icon: formIcon,
    color: formColor,
    indicatorStyle: formStyle,
    active: true,
    order: 99,
  };

  const deleteTarget = deleteTargetId
    ? normalizedList.find((c) => c.id === deleteTargetId) ?? null
    : null;
  const deleteLinkedCount = deleteTargetId ? countEventsByCategory(events, deleteTargetId) : 0;
  const reassignmentOptions = normalizedList.filter(
    (c) => c.id !== deleteTargetId && !c.isVirtual
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legend-config-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#d6c39a] bg-white text-[#1c1812] shadow-2xl dark:border-[#6e551a] dark:bg-[#080808] dark:text-[#f5efe0]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#e5d9bc] px-5 py-4 dark:border-[#2e240e]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8a6212] dark:text-[#d9b24c]">
              Personalização do calendário
            </p>
            <h2
              id="legend-config-title"
              className="font-serif-display mt-0.5 text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]"
            >
              Legenda e Categorias de Eventos
            </h2>
            <p className="mt-1 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
              Qualquer alteração atualiza automaticamente a legenda, os filtros e os eventos em
              todas as visualizações.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configuração da legenda"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] transition-colors hover:border-[#8a6212] hover:text-[#1c1812] dark:border-[#3e3115] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-400/50 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-800/70 dark:bg-red-950/40 dark:text-red-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Create / Edit Form */}
          {(creating || editingId) && (
            <form
              onSubmit={handleSubmitForm}
              className="space-y-4 rounded-xl border border-[#d6c39a] bg-[#faf6ee] p-4 dark:border-[#4a3a14] dark:bg-[#100e09]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  {creating ? 'Nova categoria personalizada' : `Editar: ${formName || 'categoria'}`}
                </h3>
                <div className="inline-flex items-center gap-2 rounded-lg border border-[#dfd2b5] bg-white px-2.5 py-1 text-xs dark:border-[#3e3115] dark:bg-black">
                  <CategoryDayBadge category={previewCategory} label="15" size="sm" />
                  <CategoryIcon
                    icon={previewCategory.icon}
                    className="h-3.5 w-3.5"
                    style={{ color: previewCategory.color }}
                  />
                  <span className="font-medium">{previewCategory.name}</span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cat-name-input"
                    className="mb-1 block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]"
                  >
                    Nome da categoria *
                  </label>
                  <input
                    id="cat-name-input"
                    type="text"
                    required
                    maxLength={42}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Ex: Oração das Famílias"
                    className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1c1812] focus:border-[#8a6212] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cat-subtitle-input"
                    className="mb-1 block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]"
                  >
                    Subtítulo curto (opcional)
                  </label>
                  <input
                    id="cat-subtitle-input"
                    type="text"
                    maxLength={48}
                    value={formSubtitle}
                    onChange={(e) => setFormSubtitle(e.target.value)}
                    placeholder="Ex: Encontros especiais"
                    className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1c1812] focus:border-[#8a6212] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                  />
                </div>
              </div>

              {/* Indicator Style */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                  Estilo do marcador no calendário
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {INDICATOR_OPTIONS.map((opt) => {
                    const selected = formStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormStyle(opt.id)}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors ${
                          selected
                            ? 'border-[#8a6212] bg-[#fff7e6] dark:border-[#d9b24c] dark:bg-[#1e1708]'
                            : 'border-[#dfd2b5] bg-white hover:border-[#b38a35] dark:border-[#322710] dark:bg-black dark:hover:border-[#6e551a]'
                        }`}
                      >
                        <CategoryDayBadge
                          category={{ ...previewCategory, indicatorStyle: opt.id }}
                          label="07"
                          size="xs"
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold">{opt.label}</span>
                          <span className="block truncate text-[10.5px] text-[#6d6250] dark:text-[#a69d88]">
                            {opt.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Swatches + Custom Color */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                  Cor principal
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {CATEGORY_COLOR_PRESETS.map((preset) => {
                    const active = formColor.toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => setFormColor(preset.hex)}
                        aria-label={`Cor ${preset.label}`}
                        title={preset.label}
                        style={{ backgroundColor: preset.hex }}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 ${
                          active
                            ? 'border-[#1c1812] ring-2 ring-[#d9b24c] dark:border-white'
                            : 'border-white/70 dark:border-black/60'
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5 text-white drop-shadow" aria-hidden="true" />}
                      </button>
                    );
                  })}
                  <label className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-white px-2.5 py-1 text-xs dark:border-[#3e3115] dark:bg-black">
                    <input
                      type="color"
                      aria-label="Escolher cor personalizada"
                      value={formColor}
                      onChange={(e) => setFormColor(e.target.value)}
                      className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-[11px] uppercase tabular-nums">
                      {formColor}
                    </span>
                  </label>
                </div>
              </div>

              {/* Icon Picker */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                  Ícone da categoria
                </span>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                  {CATEGORY_ICON_OPTIONS.map((opt) => {
                    const selected = formIcon === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormIcon(opt.id)}
                        title={opt.label}
                        aria-label={`Ícone ${opt.label}`}
                        className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-[10px] transition-colors ${
                          selected
                            ? 'border-[#8a6212] bg-[#fff7e6] font-semibold text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1e1708] dark:text-[#f5dc8e]'
                            : 'border-[#dfd2b5] bg-white text-[#5a5143] hover:border-[#b38a35] dark:border-[#2e240e] dark:bg-black dark:text-[#c8bfa8]'
                        }`}
                      >
                        <CategoryIcon
                          icon={opt.id}
                          className="h-4 w-4"
                          style={selected ? { color: formColor } : undefined}
                        />
                        <span className="w-full truncate text-center leading-tight">
                          {opt.label.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={cancelForm}
                  className="inline-flex min-h-[36px] items-center rounded-lg border border-[#dfd2b5] px-3.5 py-1.5 text-xs font-medium text-[#5a5143] hover:border-[#8a6212] dark:border-[#3e3115] dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#d9b24c] px-4 py-1.5 text-xs font-semibold text-black hover:bg-[#f2d98c]"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{creating ? 'Criar categoria' : 'Salvar alterações'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Delete Confirmation with Reassignment */}
          {deleteTarget && (
            <div className="space-y-3 rounded-xl border border-red-400/60 bg-red-50/90 p-4 dark:border-red-800/70 dark:bg-red-950/30">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-semibold text-red-900 dark:text-red-200">
                    Excluir categoria &ldquo;{deleteTarget.name}&rdquo;?
                  </p>
                  {deleteLinkedCount > 0 ? (
                    <>
                      <p className="mt-1 text-red-800/90 dark:text-red-200/80">
                        Existem <strong>{deleteLinkedCount}</strong>{' '}
                        {deleteLinkedCount === 1 ? 'evento vinculado' : 'eventos vinculados'} a
                        esta categoria. Nenhum evento será perdido — escolha para qual categoria
                        eles devem ser transferidos:
                      </p>
                      <div className="mt-2.5">
                        <label
                          htmlFor="reassign-category-select"
                          className="mb-1 block text-[11px] font-semibold text-red-900 dark:text-red-200"
                        >
                          Mover eventos vinculados para:
                        </label>
                        <select
                          id="reassign-category-select"
                          value={reassignTargetId}
                          onChange={(e) => setReassignTargetId(e.target.value)}
                          className="min-h-[36px] w-full rounded-lg border border-red-300 bg-white px-2.5 text-xs text-[#1c1812] dark:border-red-800 dark:bg-black dark:text-[#f5efe0]"
                        >
                          {reassignmentOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  ) : (
                    <p className="mt-1 text-red-800/90 dark:text-red-200/80">
                      Nenhum evento está vinculado a esta categoria. Ela será removida da legenda
                      imediatamente.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTargetId(null)}
                  className="rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs font-medium text-[#5a5143] dark:border-[#3e3115] dark:bg-black dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {deleteLinkedCount > 0 ? 'Transferir eventos e excluir' : 'Confirmar exclusão'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Category List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6d6250] dark:text-[#a69d88]">
                Categorias configuradas ({normalizedList.length})
              </h3>
              {!creating && (
                <button
                  type="button"
                  onClick={startCreate}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#d9b24c] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[#f2d98c]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Nova categoria</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-[#efe6d2] overflow-hidden rounded-xl border border-[#dfd2b5] dark:divide-[#241c0c] dark:border-[#322710]">
              {normalizedList.map((cat) => {
                const count = cat.isVirtual
                  ? null
                  : countEventsByCategory(events, cat.id);
                const sampleDay =
                  cat.id === 'study' ? '15' : cat.id === 'birthday' ? '20' : cat.id === 'church' ? '07' : '12';
                return (
                  <div
                    key={cat.id}
                    className={`flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 transition-colors ${
                      cat.active
                        ? 'bg-white dark:bg-[#0d0d0d]'
                        : 'bg-[#f6f2e9]/70 opacity-70 dark:bg-[#090909]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <CategoryDayBadge category={cat} label={sampleDay} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CategoryIcon
                            icon={cat.icon}
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: cat.color }}
                          />
                          <span className="truncate text-sm font-semibold">{cat.name}</span>
                          {!cat.active && (
                            <span className="rounded bg-black/10 px-1.5 py-0.5 text-[10px] font-medium text-[#5a5143] dark:bg-white/10 dark:text-[#c8bfa8]">
                              Inativa
                            </span>
                          )}
                          {cat.isSystem && (
                            <span className="rounded border border-[#d6c39a] px-1.5 py-0.5 text-[10px] text-[#7a540e] dark:border-[#4a3a14] dark:text-[#d9b24c]">
                              Padrão
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#6d6250] dark:text-[#a69d88]">
                          {cat.subtitle || (cat.isVirtual ? 'Agenda automática da igreja' : 'Categoria personalizada')}
                          {count !== null && (
                            <span className="ml-1.5 tabular-nums">
                              · {count} {count === 1 ? 'evento' : 'eventos'}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(cat)}
                        aria-label={
                          cat.active
                            ? `Desativar categoria ${cat.name}`
                            : `Ativar categoria ${cat.name}`
                        }
                        title={cat.active ? 'Ocultar da legenda' : 'Mostrar na legenda'}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] transition-colors hover:border-[#8a6212] hover:text-[#1c1812] dark:border-[#3a2e14] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                      >
                        {cat.active ? (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        aria-label={`Editar categoria ${cat.name}`}
                        title="Editar nome, cor e ícone"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] transition-colors hover:border-[#8a6212] hover:text-[#1c1812] dark:border-[#3a2e14] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      {!cat.isSystem && (
                        <button
                          type="button"
                          onClick={() => requestDelete(cat)}
                          aria-label={`Excluir categoria ${cat.name}`}
                          title="Excluir categoria"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-300/70 text-red-600 transition-colors hover:border-red-500 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5d9bc] bg-[#faf6ee] px-5 py-3 dark:border-[#2e240e] dark:bg-black">
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#7a540e] dark:text-[#f5dc8e]">
                Restaurar cores e nomes padrão?
              </span>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="rounded-md bg-[#d9b24c] px-2.5 py-1 font-semibold text-black hover:bg-[#f2d98c]"
              >
                Sim, restaurar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md border border-[#dfd2b5] px-2.5 py-1 text-[#5a5143] dark:border-[#3e3115] dark:text-[#c8bfa8]"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6d6250] hover:text-[#7a540e] dark:text-[#a69d88] dark:hover:text-[#f5dc8e]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Restaurar padrão</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[36px] items-center rounded-lg border border-[#d6c39a] bg-white px-4 py-1.5 text-xs font-semibold text-[#1c1812] hover:border-[#8a6212] dark:border-[#4a3a14] dark:bg-[#121212] dark:text-[#f5efe0] dark:hover:border-[#d9b24c]"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}

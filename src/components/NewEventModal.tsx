import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Repeat, X } from 'lucide-react';
import {
  CalendarCategoryConfig,
  CalendarEvent,
  EventCategory,
  EventRecurrence,
  GroupCouple,
  LeadershipConfig,
} from '../types/calendar';
import { findDuplicateCalendarDevotionalEvents } from '../utils/annualPlanningMath';
import { getSelectableEventCategories } from '../utils/calendarCategories';
import { formatShortDate, validateEventInput } from '../utils/calendarMath';
import {
  buildMemberDirectoryOptions,
  resolveCoupleHostDefaults,
} from '../utils/memberSync';
import {
  RECURRENCE_LABELS,
  buildGeneratedCalendarEvents,
  generateRecurrentEventDates,
  getCurrentLeaders,
} from '../utils/pastoralMath';

interface NewEventModalProps {
  isOpen: boolean;
  calendarYear: number;
  initialDate?: string | null;
  defaultTime?: string;
  defaultLocation?: string;
  existingEvents?: CalendarEvent[];
  categories?: CalendarCategoryConfig[];
  couples?: GroupCouple[];
  leadership?: LeadershipConfig;
  onClose: () => void;
  onCreateEvents: (events: CalendarEvent[]) => void;
}

export function NewEventModal({
  isOpen,
  calendarYear,
  initialDate,
  defaultTime = '20:00',
  defaultLocation = '',
  existingEvents = [],
  categories,
  couples = [],
  leadership,
  onClose,
  onCreateEvents,
}: NewEventModalProps) {
  const selectableCategories = useMemo(
    () => getSelectableEventCategories(categories),
    [categories]
  );
  const firstCategory = selectableCategories[0];
  const defaultDateForYear = `${calendarYear}-01-15`;
  const [date, setDate] = useState(defaultDateForYear);
  const [time, setTime] = useState(defaultTime);
  const [category, setCategory] = useState<EventCategory>(firstCategory?.id ?? 'study');
  const [recurrence, setRecurrence] = useState<EventRecurrence>('once');
  const [label, setLabel] = useState(firstCategory?.name ?? 'Reunião de Casais');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState(defaultLocation);
  const [host, setHost] = useState('');
  const [hostCoupleId, setHostCoupleId] = useState('');
  const [hostAddress, setHostAddress] = useState('');
  const [lastAutoLocation, setLastAutoLocation] = useState('');
  const [minister, setMinister] = useState('');
  const [verseRef, setVerseRef] = useState('');
  const [snack, setSnack] = useState('');
  const [specialActivity, setSpecialActivity] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [duplicateWarning, setDuplicateWarning] = useState<{
    title: string;
    matches: CalendarEvent[];
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const defaultCat = selectableCategories[0];
    setDate(initialDate || `${calendarYear}-01-15`);
    setTime(defaultTime || '20:00');
    setCategory(defaultCat?.id ?? 'study');
    setRecurrence('once');
    setLabel(defaultCat?.name ?? 'Reunião de Casais');
    setTitle('');
    setLocation(defaultLocation || '');
    setHost('');
    setHostCoupleId('');
    setHostAddress('');
    setLastAutoLocation('');
    setMinister('');
    setVerseRef('');
    setSnack('');
    setSpecialActivity('');
    setNotes('');
    setErrors({});
    setDuplicateWarning(null);
  }, [isOpen, initialDate, defaultTime, defaultLocation, calendarYear, selectableCategories]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const plannedDates = useMemo(
    () => generateRecurrentEventDates(date, recurrence, calendarYear),
    [date, recurrence, calendarYear]
  );

  const memberCatalog = useMemo(() => buildMemberDirectoryOptions(couples), [couples]);

  if (!isOpen) return null;

  const leaders = leadership ? getCurrentLeaders(leadership) : {};

  const handleHostChange = (val: string) => {
    setHost(val);
    const resolved = resolveCoupleHostDefaults(couples, val);
    if (resolved) {
      setHostCoupleId(resolved.coupleId);
      setHostAddress(resolved.suggestedAddress);
      const locNorm = location.trim();
      if (
        !locNorm ||
        locNorm === (defaultLocation || '').trim() ||
        locNorm === 'A definir pelo grupo' ||
        locNorm === lastAutoLocation
      ) {
        setLocation(resolved.suggestedLocation);
        setLastAutoLocation(resolved.suggestedLocation);
      }
    } else {
      setHostCoupleId('');
      setHostAddress('');
    }
  };

  const commitCreateEvents = () => {
    const datesToUse = plannedDates.length > 0 ? plannedDates : [date.trim()];
    const createdList = buildGeneratedCalendarEvents({
      dates: datesToUse,
      category,
      label: label.trim(),
      title: title.trim(),
      time: time.trim() || '19:30',
      location: location.trim() || 'A definir pelo grupo',
      host: host.trim(),
      minister: minister.trim() || undefined,
      guideName: leaders.guia?.name,
      apprenticeName: leaders.aprendiz?.name,
      verseRef: verseRef.trim() || undefined,
      snack: snack.trim() || undefined,
      specialActivity: specialActivity.trim() || undefined,
      notes: notes.trim(),
      recurrenceTag: recurrence !== 'once' ? RECURRENCE_LABELS[recurrence] : undefined,
      existingEvents,
    });

    if (createdList.length === 0) {
      setErrors({ title: 'Já existe um encontro com este título nesta(s) data(s).' });
      return;
    }

    const enrichedList = createdList.map((evt) => ({
      ...evt,
      hostCoupleId: hostCoupleId || undefined,
      address: hostAddress || evt.address,
    }));

    setDuplicateWarning(null);
    onCreateEvents(enrichedList);
    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateEventInput({ title, label, date, time }, calendarYear);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    if (category === 'study') {
      const duplicateMatches = findDuplicateCalendarDevotionalEvents(
        existingEvents,
        calendarYear,
        title.trim()
      );
      if (duplicateMatches.length > 0) {
        setDuplicateWarning({
          title: title.trim(),
          matches: duplicateMatches,
        });
        return;
      }
    }

    commitCreateEvents();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-event-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[16px] border border-[#8f6f22] bg-black p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#4a3a14] pb-4">
          <div>
            <p className="text-xs text-[#c8bfa8]">Programação e Recorrências · {calendarYear}</p>
            <h2
              id="new-event-modal-title"
              className="font-serif-display mt-1 text-2xl font-bold text-[#f5dc8e] sm:text-3xl"
            >
              Novo encontro ou evento
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar formulário de novo encontro"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="new-date" className="mb-1 block text-xs text-[#f5efe0]">
                Data inicial ({calendarYear})
              </label>
              <input
                id="new-date"
                type="date"
                min={`${calendarYear}-01-01`}
                max={`${calendarYear}-12-31`}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
                }}
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] tabular-nums focus:border-[#d9b24c] focus:outline-none"
              />
              {errors.date && (
                <p role="alert" className="mt-1 text-xs text-[#ffc069]">
                  {errors.date}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="new-time" className="mb-1 block text-xs text-[#f5efe0]">
                Horário
              </label>
              <input
                id="new-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] tabular-nums focus:border-[#d9b24c] focus:outline-none"
              />
              {errors.time && (
                <p role="alert" className="mt-1 text-xs text-[#ffc069]">
                  {errors.time}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="new-category" className="mb-1 block text-xs text-[#f5efe0]">
                Categoria
              </label>
              <select
                id="new-category"
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as EventCategory;
                  setCategory(nextCat);
                  setDuplicateWarning(null);
                  const matched = selectableCategories.find((c) => c.id === nextCat);
                  if (matched) setLabel(matched.name);
                }}
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
              >
                {selectableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="new-recurrence" className="mb-1 block text-xs text-[#f5efe0]">
                Recorrência
              </label>
              <select
                id="new-recurrence"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as EventRecurrence)}
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none sm:text-sm"
              >
                {(Object.keys(RECURRENCE_LABELS) as EventRecurrence[]).map((key) => (
                  <option key={key} value={key}>
                    {RECURRENCE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {recurrence !== 'once' && plannedDates.length > 0 && (
            <div className="rounded-lg border border-[#4a3a14] bg-black/70 px-3 py-2.5 text-xs">
              <p className="inline-flex items-center gap-1.5 font-medium text-[#d9b24c]">
                <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {RECURRENCE_LABELS[recurrence]} · {plannedDates.length}{' '}
                  {plannedDates.length === 1 ? 'data' : 'datas'} em {calendarYear}:
                </span>
              </p>
              <p className="mt-1 text-[#c8bfa8] tabular-nums">
                {plannedDates.map((d) => formatShortDate(d)).join(' · ')}
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-label" className="mb-1 block text-xs text-[#f5efe0]">
                Subtítulo
              </label>
              <input
                id="new-label"
                type="text"
                value={label}
                onChange={(e) => {
                  setLabel(e.target.value);
                  if (errors.label) setErrors((prev) => ({ ...prev, label: '' }));
                }}
                placeholder="Ex: Estudo, Oração, Café, Integração"
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
              {errors.label && (
                <p role="alert" className="mt-1 text-xs text-[#ffc069]">
                  {errors.label}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="new-title" className="mb-1 block text-xs text-[#f5efe0]">
                Título / Tema do encontro
              </label>
              <input
                id="new-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDuplicateWarning(null);
                  if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                }}
                placeholder="Ex: Jejum e Oração pelo Lar"
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
              {errors.title && (
                <p role="alert" className="mt-1 text-xs text-[#ffc069]">
                  {errors.title}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="new-location" className="mb-1 block text-xs text-[#f5efe0]">
                Local / Endereço
              </label>
              <input
                id="new-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Igreja ou casa anfitriã"
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="new-host" className="mb-1 block text-xs text-[#f5efe0]">
                Casal anfitrião / Responsável
              </label>
              <input
                id="new-host"
                type="text"
                list="new-event-couples-list"
                value={host}
                onChange={(e) => handleHostChange(e.target.value)}
                placeholder="Ex: Adenilson e Nauara"
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="new-minister" className="mb-1 block text-xs text-[#f5efe0]">
                Ministração (opcional)
              </label>
              <input
                id="new-minister"
                type="text"
                list="new-event-members-list"
                value={minister}
                onChange={(e) => setMinister(e.target.value)}
                placeholder="Responsável pela palavra"
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="new-verse-ref" className="mb-1 block text-xs text-[#f5efe0]">
                Texto bíblico (opcional)
              </label>
              <input
                id="new-verse-ref"
                type="text"
                value={verseRef}
                onChange={(e) => setVerseRef(e.target.value)}
                placeholder="Ex: Salmos 133"
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="new-snack" className="mb-1 block text-xs text-[#f5efe0]">
                Lanche / Comunhão
              </label>
              <input
                id="new-snack"
                type="text"
                value={snack}
                onChange={(e) => setSnack(e.target.value)}
                placeholder="Ex: Café e bolo"
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="new-activity" className="mb-1 block text-xs text-[#f5efe0]">
                Atividade especial
              </label>
              <input
                id="new-activity"
                type="text"
                value={specialActivity}
                onChange={(e) => setSpecialActivity(e.target.value)}
                placeholder="Ex: Integração das famílias"
                className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
          </div>

          <datalist id="new-event-couples-list">
            {memberCatalog.couples.map((opt) => (
              <option key={opt.key} value={opt.label}>
                {opt.code ? `#${opt.code}` : opt.label}
              </option>
            ))}
          </datalist>
          <datalist id="new-event-members-list">
            {memberCatalog.all.map((opt) => (
              <option key={opt.key} value={opt.label}>
                {opt.code ? `#${opt.code}` : opt.label}
              </option>
            ))}
          </datalist>

          <div>
            <label htmlFor="new-notes" className="mb-1 block text-xs text-[#f5efe0]">
              Descrição / Observações (opcional)
            </label>
            <textarea
              id="new-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes adicionais para o grupo"
              className="w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
            />
          </div>

          {duplicateWarning && (
            <div
              role="alertdialog"
              data-testid="new-event-duplicate-guard"
              className="rounded-xl border border-amber-500/70 bg-amber-950/50 p-4 text-xs text-amber-100"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div className="space-y-2">
                  <p className="font-semibold text-amber-200">
                    Devocional repetido no calendário de {calendarYear}
                  </p>
                  <p className="leading-relaxed text-amber-100/90">
                    O tema <strong>“{duplicateWarning.title}”</strong> já está agendado em{' '}
                    <strong>
                      {duplicateWarning.matches.map((m) => formatShortDate(m.date)).join(', ')}
                    </strong>
                    . Deseja alterar o título ou manter repetido mesmo assim?
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="new-event-change-duplicate-btn"
                      onClick={() => {
                        setDuplicateWarning(null);
                        document.getElementById('new-title')?.focus();
                      }}
                      className="min-h-[36px] rounded-lg border border-amber-400/60 bg-black/50 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-black/80"
                    >
                      Alterar tema
                    </button>
                    <button
                      type="button"
                      data-testid="new-event-keep-duplicate-btn"
                      onClick={commitCreateEvents}
                      className="min-h-[36px] rounded-lg bg-[#d9b24c] px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-[#f2d98c]"
                    >
                      Manter repetido e adicionar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-[#4a3a14] pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] whitespace-nowrap rounded-lg border border-[#4a3a14] px-4 py-2 text-sm font-medium text-[#c8bfa8] hover:text-[#f5efe0]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[42px] whitespace-nowrap rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
            >
              {plannedDates.length > 1
                ? `Adicionar ${plannedDates.length} datas`
                : 'Adicionar ao calendário'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

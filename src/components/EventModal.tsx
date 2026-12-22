import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarCategoryConfig,
  CalendarEvent,
  EventCategory,
  GroupCouple,
  LeadershipConfig,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../types/calendar';
import {
  getSelectableEventCategories,
  resolveCategoryConfig,
} from '../utils/calendarCategories';
import { MEETING_STATUS_LABELS, makeMonthThemeKey } from '../utils/guidePlannerMath';
import { CategoryIcon } from './CategoryIcon';
import {
  buildMemberDirectoryOptions,
  resolveCoupleHostDefaults,
} from '../utils/memberSync';
import {
  formatFullDate,
  formatMonthsListPt,
  formatWhatsAppInvite,
  getBirthdayMembersForCelebrationMonth,
  getCategoryDisplayName,
  getCycleMonthsForCelebrationMonth,
  getMonthMeta,
  parseIsoDate,
  validateEventInput,
} from '../utils/calendarMath';
import { formatBirthdayMemberShort } from '../utils/nameFormat';

interface EventModalProps {
  event: CalendarEvent | null;
  calendarYear: number;
  birthdays: BirthdayMember[];
  categories?: CalendarCategoryConfig[];
  birthdayCadence?: BirthdayCadence;
  birthdaySchedule?: BirthdayCelebrationRule[];
  monthlyThemes?: Record<string, MonthlyThemePlan>;
  studies?: MeetingStudyPlan[];
  couples?: GroupCouple[];
  leadership?: LeadershipConfig;
  readOnly?: boolean;
  onClose: () => void;
  onSaveEvent: (updated: CalendarEvent) => void;
  onDeleteEvent: (id: string) => void;
  onExportEventIcs: (event: CalendarEvent) => void;
  onOpenWhatsAppStudio?: (event: CalendarEvent) => void;
  onOpenAttendance?: (event: CalendarEvent) => void;
  onConfigureInGuide?: (event: CalendarEvent) => void;
}

export function EventModal({
  event,
  calendarYear,
  birthdays,
  categories,
  birthdayCadence = 1,
  birthdaySchedule,
  monthlyThemes,
  studies,
  couples = [],
  readOnly = false,
  onClose,
  onSaveEvent,
  onDeleteEvent,
  onExportEventIcs,
  onOpenWhatsAppStudio,
  onOpenAttendance,
  onConfigureInGuide,
}: EventModalProps) {
  const selectableCategories = useMemo(
    () => getSelectableEventCategories(categories),
    [categories]
  );
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [newCheckText, setNewCheckText] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Edit form state
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [category, setCategory] = useState<EventCategory>('study');
  const [label, setLabel] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [address, setAddress] = useState('');
  const [host, setHost] = useState('');
  const [hostCoupleId, setHostCoupleId] = useState('');
  const [lastAutoLocation, setLastAutoLocation] = useState('');
  const [lastAutoAddress, setLastAutoAddress] = useState('');
  const [minister, setMinister] = useState('');
  const [guideName, setGuideName] = useState('');
  const [apprenticeName, setApprenticeName] = useState('');
  const [snack, setSnack] = useState('');
  const [specialActivity, setSpecialActivity] = useState('');
  const [verseRef, setVerseRef] = useState('');
  const [verseText, setVerseText] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!event) return;
    setIsEditing(false);
    setCopied(false);
    setErrors({});
    setNewCheckText('');
    setDate(event.date);
    setTime(event.time);
    setCategory(event.category === 'fellowship' ? (selectableCategories[0]?.id ?? 'study') : event.category);
    setLabel(event.label);
    setTitle(event.title);
    setDescription(event.description ?? '');
    setLocation(event.location);
    setAddress(event.address ?? '');
    setHost(event.host);
    setHostCoupleId(event.hostCoupleId ?? '');
    setLastAutoLocation('');
    setLastAutoAddress('');
    setMinister(event.minister ?? '');
    setGuideName(event.guideName ?? '');
    setApprenticeName(event.apprenticeName ?? '');
    setSnack(event.snack ?? '');
    setSpecialActivity(event.specialActivity ?? '');
    setVerseRef(event.verseRef ?? '');
    setVerseText(event.verseText ?? '');
    setNotes(event.notes);
  }, [event]);

  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, onClose]);

  const memberCatalog = useMemo(() => buildMemberDirectoryOptions(couples), [couples]);

  if (!event) return null;

  const handleHostChange = (val: string) => {
    setHost(val);
    const resolved = resolveCoupleHostDefaults(couples, val);
    if (resolved) {
      setHostCoupleId(resolved.coupleId);
      const locNorm = location.trim();
      if (!locNorm || locNorm === 'A definir pelo grupo' || locNorm === lastAutoLocation) {
        setLocation(resolved.suggestedLocation);
        setLastAutoLocation(resolved.suggestedLocation);
      }
      if (resolved.suggestedAddress && (!address.trim() || address.trim() === lastAutoAddress)) {
        setAddress(resolved.suggestedAddress);
        setLastAutoAddress(resolved.suggestedAddress);
      }
    } else {
      setHostCoupleId('');
    }
  };

  const parsed = parseIsoDate(event.date);
  const monthMeta = parsed ? getMonthMeta(parsed.month) : undefined;
  const linkedMonthlyTheme =
    parsed && monthlyThemes
      ? monthlyThemes[makeMonthThemeKey(parsed.year, parsed.month)] ?? null
      : null;
  const linkedStudy = studies
    ? studies.find(
        (s) => (event.studyId && s.id === event.studyId) || s.eventId === event.id
      ) ?? null
    : null;
  const resolvedMonthThemeTitle = linkedMonthlyTheme?.title || monthMeta?.theme;
  const quarterlyMembers =
    event.category === 'birthday' && parsed
      ? getBirthdayMembersForCelebrationMonth(
          birthdays,
          parsed.month,
          birthdayCadence,
          birthdaySchedule
        )
      : [];
  const cycleMonths =
    event.category === 'birthday' && parsed
      ? getCycleMonthsForCelebrationMonth(parsed.month, birthdayCadence, birthdaySchedule)
      : [];
  const cadencePeriodText =
    cycleMonths.length > 1
      ? `em ${formatMonthsListPt(cycleMonths, true)}`
      : birthdayCadence === 1
        ? 'neste mês'
        : birthdayCadence === 2
          ? 'neste bimestre'
          : 'neste trimestre';

  const handleCopyWhatsApp = async () => {
    const invite = formatWhatsAppInvite(
      event,
      quarterlyMembers.map((m) => formatBirthdayMemberShort(m))
    );
    try {
      await navigator.clipboard.writeText(invite);
    } catch {
      // Fallback when clipboard permission is unavailable
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2600);
  };

  const handleToggleChecklist = (checkId: string) => {
    const nextChecklist = event.checklist.map((item) =>
      item.id === checkId ? { ...item, done: !item.done } : item
    );
    onSaveEvent({ ...event, checklist: nextChecklist });
  };

  const handleAddChecklistItem = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newCheckText.trim();
    if (!trimmed) return;
    const nextChecklist = [
      ...event.checklist,
      { id: `chk-${Date.now()}`, text: trimmed, done: false },
    ];
    onSaveEvent({ ...event, checklist: nextChecklist });
    setNewCheckText('');
  };

  const handleRemoveChecklistItem = (checkId: string) => {
    const nextChecklist = event.checklist.filter((item) => item.id !== checkId);
    onSaveEvent({ ...event, checklist: nextChecklist });
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateEventInput({ title, label, date, time }, calendarYear);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    onSaveEvent({
      ...event,
      date: date.trim(),
      time: time.trim() || '19:30',
      category,
      label: label.trim(),
      title: title.trim(),
      description: description.trim() || undefined,
      location: location.trim(),
      address: address.trim() || undefined,
      host: host.trim(),
      hostCoupleId: hostCoupleId || undefined,
      minister: minister.trim() || undefined,
      guideName: guideName.trim() || undefined,
      apprenticeName: apprenticeName.trim() || undefined,
      snack: snack.trim() || undefined,
      specialActivity: specialActivity.trim() || undefined,
      verseRef: verseRef.trim() || undefined,
      verseText: verseText.trim() || undefined,
      notes: notes.trim(),
      isModified: true,
    });
    setIsEditing(false);
    setErrors({});
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[16px] border border-[#8f6f22] bg-black p-6 shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#4a3a14] pb-4">
          <div className="min-w-0">
            <p className="inline-flex flex-wrap items-center gap-1.5 text-xs text-[#c8bfa8]">
              {(() => {
                const resolvedCat = resolveCategoryConfig(event.category, categories);
                return (
                  <CategoryIcon
                    icon={resolvedCat.icon}
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: resolvedCat.color }}
                  />
                );
              })()}
              <span>
                {getCategoryDisplayName(event.category, categories)}
                {monthMeta
                  ? ` · ${monthMeta.name}${resolvedMonthThemeTitle ? ` (${resolvedMonthThemeTitle})` : ''}`
                  : ''}
                {event.status && event.status !== 'planejada'
                  ? ` · ${MEETING_STATUS_LABELS[event.status]}`
                  : ''}
              </span>
            </p>
            <h2
              id="event-modal-title"
              className={`font-serif-display mt-1 text-2xl font-bold leading-tight sm:text-3xl ${
                event.status === 'cancelada'
                  ? 'text-red-300 line-through'
                  : 'text-[#f5dc8e]'
              }`}
            >
              {isEditing ? 'Editar encontro' : event.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do encontro"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {!isEditing ? (
          <div className="mt-5 space-y-6">
            {/* Key Event Metadata */}
            <dl className="grid gap-3.5 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-[#c8bfa8]">Data</dt>
                  <dd className="font-medium text-[#f5efe0]">{formatFullDate(event.date)}</dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-[#c8bfa8]">Horário</dt>
                  <dd className="font-medium text-[#f5efe0] tabular-nums">
                    {event.time || '19:30'}
                    {event.endTime ? ` às ${event.endTime}` : ''}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-[#c8bfa8]">Local</dt>
                  <dd className="font-medium text-[#f5efe0]">
                    {event.location || 'A definir pelo grupo'}
                    {event.address ? ` · ${event.address}` : ''}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-[#c8bfa8]">Anfitriões / Responsáveis</dt>
                  <dd className="font-medium text-[#f5efe0]">
                    {event.host || 'Ainda não definido'}
                    {event.organizer ? ` · Org.: ${event.organizer}` : ''}
                    {event.conductor ? ` · Cond.: ${event.conductor}` : ''}
                  </dd>
                </div>
              </div>

              {event.minister && (
                <div className="flex items-start gap-2.5">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-[#c8bfa8]">Ministração</dt>
                    <dd className="font-medium text-[#f5efe0]">{event.minister}</dd>
                  </div>
                </div>
              )}

              {(event.guideName || event.apprenticeName) && (
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-[#c8bfa8]">Liderança na reunião</dt>
                    <dd className="font-medium text-[#f5efe0]">
                      {[
                        event.guideName ? `Guia: ${event.guideName}` : null,
                        event.apprenticeName ? `Aprendiz: ${event.apprenticeName}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </dd>
                  </div>
                </div>
              )}

              {event.snack && (
                <div className="flex items-start gap-2.5">
                  <Utensils className="mt-0.5 h-4 w-4 shrink-0 text-[#72e0a1]" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-[#c8bfa8]">Lanche / Comunhão</dt>
                    <dd className="font-medium text-[#f5efe0]">{event.snack}</dd>
                  </div>
                </div>
              )}

              {event.specialActivity && (
                <div className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#ffc069]" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-[#c8bfa8]">Atividade especial</dt>
                    <dd className="font-medium text-[#f5efe0]">{event.specialActivity}</dd>
                  </div>
                </div>
              )}
            </dl>

            {event.description && (
              <p className="text-sm leading-relaxed text-[#f5efe0]/90">{event.description}</p>
            )}

            {/* Scripture Pull-Quote */}
            {event.verseText && (
              <blockquote className="border-y border-[#4a3a14]/80 py-4 text-center">
                <p className="font-serif-display text-xl italic leading-relaxed text-[#f5dc8e]">
                  “{event.verseText}”
                </p>
                {event.verseRef && (
                  <footer className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#c8bfa8]">
                    <BookOpen className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                    <span>{event.verseRef}</span>
                  </footer>
                )}
              </blockquote>
            )}

            {quarterlyMembers.length > 0 && (
              <div className="rounded-lg border border-[#4a3a14] bg-black/50 p-3.5">
                <p className="text-xs font-medium text-[#d9b24c]">
                  Aniversariantes celebrados {cadencePeriodText}
                </p>
                <p className="mt-1 text-sm text-[#f5efe0]">
                  {quarterlyMembers.map((m) => formatBirthdayMemberShort(m)).join(' · ')}
                </p>
              </div>
            )}

            {linkedStudy && (
              <div className="rounded-lg border border-[#4a3a14] bg-black/50 p-3.5 text-sm">
                <p className="text-xs font-semibold text-[#d9b24c]">
                  Estudo vinculado · {linkedStudy.order}º encontro do mês
                  {linkedStudy.mainBibleText ? ` · ${linkedStudy.mainBibleText}` : ''}
                </p>
                {linkedStudy.subtheme && (
                  <p className="mt-1 text-xs italic text-[#f5dc8e]">{linkedStudy.subtheme}</p>
                )}
                {linkedStudy.objective && (
                  <p className="mt-1.5 text-xs text-[#f5efe0]/90">
                    <strong>Objetivo:</strong> {linkedStudy.objective}
                  </p>
                )}
                {linkedStudy.practicalApplication && (
                  <p className="mt-1 text-xs text-[#f5efe0]/90">
                    <strong>Aplicação prática:</strong> {linkedStudy.practicalApplication}
                  </p>
                )}
              </div>
            )}

            {event.program && event.program.length > 0 && (
              <div className="rounded-lg border border-[#4a3a14] bg-black/50 p-3.5">
                <p className="text-xs font-semibold text-[#d9b24c]">Programação do encontro</p>
                <ol className="mt-2 space-y-1 text-xs text-[#f5efe0]">
                  {event.program.map((item, idx) => (
                    <li key={item.id} className="flex items-baseline justify-between gap-2">
                      <span>
                        {idx + 1}. {item.title}
                        {item.responsible ? ` — ${item.responsible}` : ''}
                      </span>
                      {item.durationMin ? (
                        <span className="shrink-0 tabular-nums text-[#a69d88]">
                          {item.durationMin} min
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {event.notes && (
              <div>
                <p className="text-xs text-[#c8bfa8]">Observações do grupo</p>
                <p className="mt-1 text-sm text-[#f5efe0]">{event.notes}</p>
              </div>
            )}

            {/* Interactive Preparation Checklist */}
            <div className="border-t border-[#4a3a14] pt-4">
              <h3 className="text-sm font-medium text-[#f5dc8e]">
                Lista de preparo do encontro
              </h3>

              <ul className="mt-2.5 space-y-2">
                {event.checklist.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-black/40 px-3 py-2"
                  >
                    <label className="flex flex-1 items-center gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        checked={item.done}
                        disabled={readOnly}
                        onChange={() => {
                          if (!readOnly) handleToggleChecklist(item.id);
                        }}
                        className="h-4 w-4 accent-[#d9b24c] disabled:opacity-60"
                      />
                      <span
                        className={
                          item.done ? 'text-[#a69d88] line-through' : 'text-[#f5efe0]'
                        }
                      >
                        {item.text}
                      </span>
                    </label>
                    {!readOnly && (
                      <button
                        type="button"
                        aria-label={`Remover item ${item.text}`}
                        onClick={() => handleRemoveChecklistItem(item.id)}
                        className="flex h-7 w-7 items-center justify-center rounded text-[#a69d88] hover:text-[#ffc069]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              {!readOnly && (
                <form onSubmit={handleAddChecklistItem} className="mt-3 flex gap-2">
                  <label htmlFor="new-checklist-item" className="sr-only">
                    Adicionar tarefa de preparo
                  </label>
                  <input
                    id="new-checklist-item"
                    type="text"
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    placeholder="Adicionar tarefa (ex: levar café ou sobremesa)..."
                    className="min-h-[38px] flex-1 rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] px-3.5 py-1.5 text-xs font-medium text-[#f5dc8e] hover:border-[#d9b24c]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Incluir</span>
                  </button>
                </form>
              )}
            </div>

            {/* Collapsible WhatsApp Message Preview */}
            <details className="rounded-lg border border-[#4a3a14]/70 bg-black/40 px-3.5 py-2.5">
              <summary className="cursor-pointer select-none text-xs font-medium text-[#c8bfa8] hover:text-[#f5dc8e]">
                Pré-visualizar mensagem do convite para WhatsApp
              </summary>
              <pre className="mt-2.5 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#f5efe0]/90">
                {formatWhatsAppInvite(
                  event,
                  quarterlyMembers.map((m) => formatBirthdayMemberShort(m))
                )}
              </pre>
            </details>

            {/* Action Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#4a3a14] pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyWhatsApp}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#d9b24c] px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-[#f2d98c]"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Convite copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copiar convite WhatsApp</span>
                    </>
                  )}
                </button>

                {onOpenWhatsAppStudio && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenWhatsAppStudio(event);
                      onClose();
                    }}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#d9b24c] bg-black px-3.5 py-2 text-sm font-medium text-[#f5dc8e] transition-colors hover:bg-[#d9b24c] hover:text-black"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Card e Mensagem IA</span>
                  </button>
                )}

                {onOpenAttendance && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAttendance(event);
                      onClose();
                    }}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#1e7f46] bg-black px-3.5 py-2 text-sm font-medium text-[#72e0a1] transition-colors hover:bg-[#1e7f46]/20"
                  >
                    <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Marcar frequência</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onExportEventIcs(event)}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#4a3a14] px-3.5 py-2 text-sm font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                >
                  <Download className="h-4 w-4 text-[#c8bfa8]" aria-hidden="true" />
                  <span>Salvar .ics</span>
                </button>
              </div>

              {!readOnly && (
                <div className="flex flex-wrap items-center gap-2">
                  {onConfigureInGuide && (
                    <button
                      type="button"
                      onClick={() => {
                        onConfigureInGuide(event);
                        onClose();
                      }}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d9b24c] bg-black px-3.5 py-2 text-sm font-medium text-[#f5dc8e] transition-colors hover:bg-[#d9b24c] hover:text-black"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Configurar no Painel do Guia</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] px-3.5 py-2 text-sm font-medium text-[#f5dc8e] transition-colors hover:border-[#d9b24c]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edição rápida</span>
                  </button>

                  {event.isCustom && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEvent(event.id);
                        onClose();
                      }}
                      aria-label="Excluir evento personalizado"
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] px-3 py-2 text-sm font-medium text-[#ffc069] transition-colors hover:border-[#ffc069]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Excluir</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveEdit} noValidate className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="edit-date" className="mb-1 block text-xs text-[#f5efe0]">
                  Data ({calendarYear})
                </label>
                <input
                  id="edit-date"
                  type="date"
                  min={`${calendarYear}-01-01`}
                  max={`${calendarYear}-12-31`}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                />
                {errors.date && (
                  <p role="alert" className="mt-1 text-xs text-[#ffc069]">
                    {errors.date}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="edit-time" className="mb-1 block text-xs text-[#f5efe0]">
                  Horário
                </label>
                <input
                  id="edit-time"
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
                <label htmlFor="edit-category" className="mb-1 block text-xs text-[#f5efe0]">
                  Tipo
                </label>
                <select
                  id="edit-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EventCategory)}
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                >
                  {selectableCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-label" className="mb-1 block text-xs text-[#f5efe0]">
                  Subtítulo (ex: Estudo, Churrasco)
                </label>
                <input
                  id="edit-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
                {errors.label && (
                  <p role="alert" className="mt-1 text-xs text-[#ffc069]">
                    {errors.label}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="edit-title" className="mb-1 block text-xs text-[#f5efe0]">
                  Título do encontro
                </label>
                <input
                  id="edit-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
                {errors.title && (
                  <p role="alert" className="mt-1 text-xs text-[#ffc069]">
                    {errors.title}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="edit-host" className="mb-1 block text-xs text-[#f5efe0]">
                  Casal anfitrião / Responsável
                </label>
                <input
                  id="edit-host"
                  list="event-couples-datalist"
                  type="text"
                  value={host}
                  onChange={(e) => handleHostChange(e.target.value)}
                  placeholder="Ex: Pedro e Débora"
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-location" className="mb-1 block text-xs text-[#f5efe0]">
                  Local / Casa anfitriã
                </label>
                <input
                  id="edit-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex: Casa de João e Maria"
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-address" className="mb-1 block text-xs text-[#f5efe0]">
                  Endereço
                </label>
                <input
                  id="edit-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, número, bairro"
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="edit-minister" className="mb-1 block text-xs text-[#f5efe0]">
                  Ministração
                </label>
                <input
                  id="edit-minister"
                  list="event-members-datalist"
                  type="text"
                  value={minister}
                  onChange={(e) => setMinister(e.target.value)}
                  placeholder="Responsável pela palavra"
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="edit-guide" className="mb-1 block text-xs text-[#f5efe0]">
                  Guia
                </label>
                <input
                  id="edit-guide"
                  list="event-members-datalist"
                  type="text"
                  value={guideName}
                  onChange={(e) => setGuideName(e.target.value)}
                  placeholder="Nome do Guia"
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="edit-apprentice" className="mb-1 block text-xs text-[#f5efe0]">
                  Aprendiz
                </label>
                <input
                  id="edit-apprentice"
                  list="event-members-datalist"
                  type="text"
                  value={apprenticeName}
                  onChange={(e) => setApprenticeName(e.target.value)}
                  placeholder="Nome do Aprendiz"
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            </div>

            <datalist id="event-couples-datalist">
              {memberCatalog.couples.map((opt) => (
                <option key={opt.key} value={opt.label}>
                  {opt.code ? `#${opt.code}` : opt.label}
                </option>
              ))}
            </datalist>
            <datalist id="event-members-datalist">
              {memberCatalog.all.map((opt) => (
                <option key={opt.key} value={opt.label}>
                  {opt.code ? `#${opt.code}` : opt.label}
                </option>
              ))}
            </datalist>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-snack" className="mb-1 block text-xs text-[#f5efe0]">
                  Lanche / Comunhão
                </label>
                <input
                  id="edit-snack"
                  type="text"
                  value={snack}
                  onChange={(e) => setSnack(e.target.value)}
                  placeholder="Ex: Café partilhado"
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="edit-activity" className="mb-1 block text-xs text-[#f5efe0]">
                  Atividades especiais
                </label>
                <input
                  id="edit-activity"
                  type="text"
                  value={specialActivity}
                  onChange={(e) => setSpecialActivity(e.target.value)}
                  placeholder="Ex: Dinâmica de casais"
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-description" className="mb-1 block text-xs text-[#f5efe0]">
                Descrição
              </label>
              <textarea
                id="edit-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="edit-verse-ref" className="mb-1 block text-xs text-[#f5efe0]">
                  Versículo (referência)
                </label>
                <input
                  id="edit-verse-ref"
                  type="text"
                  value={verseRef}
                  onChange={(e) => setVerseRef(e.target.value)}
                  placeholder="Ex: Marcos 10:9"
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="edit-verse-text" className="mb-1 block text-xs text-[#f5efe0]">
                  Texto bíblico
                </label>
                <input
                  id="edit-verse-text"
                  type="text"
                  value={verseText}
                  onChange={(e) => setVerseText(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-notes" className="mb-1 block text-xs text-[#f5efe0]">
                Observações do grupo
              </label>
              <textarea
                id="edit-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-2 text-sm text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#4a3a14] pt-4">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setErrors({});
                }}
                className="min-h-[40px] whitespace-nowrap rounded-lg border border-[#4a3a14] px-4 py-2 text-sm font-medium text-[#c8bfa8] hover:text-[#f5efe0]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[40px] whitespace-nowrap rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
              >
                Salvar alterações
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

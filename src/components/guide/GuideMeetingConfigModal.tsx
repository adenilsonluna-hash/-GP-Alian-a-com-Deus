import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  Clock,
  History,
  ListChecks,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { MONTHS_2027 } from '../../data/calendar2027';
import {
  CalendarCategoryConfig,
  CalendarEvent,
  EventCategory,
  GroupCouple,
  MeetingProgramItem,
  MeetingStatus,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../../types/calendar';
import { findDuplicateCalendarDevotionalEvents } from '../../utils/annualPlanningMath';
import { getSelectableEventCategories } from '../../utils/calendarCategories';
import { formatShortDate, parseIsoDate } from '../../utils/calendarMath';
import {
  MEETING_STATUS_LABELS,
  createDefaultProgramItems,
  findMeetingConflicts,
  getWeekdayPtBr,
  makeMonthThemeKey,
} from '../../utils/guidePlannerMath';
import {
  buildMemberDirectoryOptions,
  resolveCoupleHostDefaults,
} from '../../utils/memberSync';

interface GuideMeetingConfigModalProps {
  isOpen: boolean;
  meeting: CalendarEvent | null;
  prefillDate?: string;
  defaultTime: string;
  defaultLocation: string;
  allEvents: CalendarEvent[];
  calendarCategories?: CalendarCategoryConfig[];
  couples: GroupCouple[];
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  onClose: () => void;
  onSaveMeeting: (meeting: CalendarEvent, isNew: boolean) => void;
  onDeleteMeeting?: (eventId: string) => void;
}

export function GuideMeetingConfigModal({
  isOpen,
  meeting,
  prefillDate,
  defaultTime,
  defaultLocation,
  allEvents,
  calendarCategories,
  couples,
  monthlyThemes,
  studies,
  onClose,
  onSaveMeeting,
  onDeleteMeeting,
}: GuideMeetingConfigModalProps) {
  const selectableCategories = useMemo(
    () => getSelectableEventCategories(calendarCategories),
    [calendarCategories]
  );
  const isNew = !meeting;

  // Section 1: General info
  const [date, setDate] = useState('');
  const [time, setTime] = useState(defaultTime || '20:00');
  const [endTime, setEndTime] = useState('22:00');
  const [category, setCategory] = useState<EventCategory>('study');
  const [label, setLabel] = useState('Estudo');
  const [location, setLocation] = useState(defaultLocation || '');
  const [address, setAddress] = useState('');
  const [host, setHost] = useState('');
  const [hostCoupleId, setHostCoupleId] = useState('');
  const [lastAutoLocation, setLastAutoLocation] = useState('');
  const [lastAutoAddress, setLastAutoAddress] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [conductor, setConductor] = useState('');
  const [status, setStatus] = useState<MeetingStatus>('planejada');

  // Section 2: Thematic & Study info
  const [studyId, setStudyId] = useState('');
  const [title, setTitle] = useState('');
  const [verseRef, setVerseRef] = useState('');
  const [minister, setMinister] = useState('');

  // Section 3: Program schedule
  const [program, setProgram] = useState<MeetingProgramItem[]>([]);
  const [newProgTitle, setNewProgTitle] = useState('');
  const [newProgMin, setNewProgMin] = useState('15');
  const [newProgResp, setNewProgResp] = useState('');

  // Section 4: Extra settings
  const [notes, setNotes] = useState('');
  const [materials, setMaterials] = useState('');
  const [announcements, setAnnouncements] = useState('');
  const [activityOwners, setActivityOwners] = useState('');
  const [snack, setSnack] = useState('');
  const [specialActivity, setSpecialActivity] = useState('');

  const [confirmImpactAck, setConfirmImpactAck] = useState(false);
  const [duplicateDevotionalPrompt, setDuplicateDevotionalPrompt] = useState<{
    title: string;
    matches: CalendarEvent[];
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (meeting) {
      setDate(meeting.date);
      setTime(meeting.time || defaultTime || '20:00');
      setEndTime(meeting.endTime || '22:00');
      setCategory(meeting.category);
      setLabel(meeting.label || 'Estudo');
      setLocation(meeting.location || '');
      setAddress(meeting.address || '');
      setHost(meeting.host || '');
      setHostCoupleId(meeting.hostCoupleId ?? '');
      setOrganizer(meeting.organizer || '');
      setConductor(meeting.conductor || '');
      setStatus(meeting.status ?? 'planejada');
      setStudyId(meeting.studyId ?? '');
      setTitle(meeting.title);
      setVerseRef(meeting.verseRef || '');
      setMinister(meeting.minister || '');
      setProgram(
        meeting.program && meeting.program.length > 0
          ? meeting.program
          : createDefaultProgramItems(`prog-${meeting.id}`)
      );
      setNotes(meeting.notes || '');
      setMaterials(meeting.materials || '');
      setAnnouncements(meeting.announcements || '');
      setActivityOwners(meeting.activityOwners || '');
      setSnack(meeting.snack || '');
      setSpecialActivity(meeting.specialActivity || '');
    } else {
      setDate(prefillDate || '');
      setTime(defaultTime || '20:00');
      setEndTime('22:00');
      setCategory('study');
      setLabel('Estudo');
      setLocation(defaultLocation || '');
      setAddress('');
      setHost('');
      setHostCoupleId('');
      setOrganizer('');
      setConductor('');
      setStatus('planejada');
      setStudyId('');
      setTitle('');
      setVerseRef('');
      setMinister('');
      setProgram(createDefaultProgramItems(`prog-${Date.now()}`));
      setNotes('');
      setMaterials('');
      setAnnouncements('');
      setActivityOwners('');
      setSnack('');
      setSpecialActivity('');
    }
    setLastAutoLocation('');
    setLastAutoAddress('');
    setNewProgTitle('');
    setNewProgMin('15');
    setNewProgResp('');
    setConfirmImpactAck(false);
    setDuplicateDevotionalPrompt(null);
    setError('');
  }, [isOpen, meeting, prefillDate, defaultTime, defaultLocation]);

  const parsedDate = useMemo(() => parseIsoDate(date), [date]);
  const weekdayLabel = useMemo(() => (date ? getWeekdayPtBr(date) : '—'), [date]);

  const activeMonthTheme = useMemo(() => {
    if (!parsedDate) return null;
    const key = makeMonthThemeKey(parsedDate.year, parsedDate.month);
    return monthlyThemes[key] ?? null;
  }, [parsedDate, monthlyThemes]);

  const availableStudies = useMemo(() => {
    const sorted = [...studies].sort(
      (a, b) => a.year - b.year || a.month - b.month || a.order - b.order
    );
    if (!parsedDate) return sorted;
    const sameMonth = sorted.filter(
      (s) => s.year === parsedDate.year && s.month === parsedDate.month
    );
    const others = sorted.filter(
      (s) => !(s.year === parsedDate.year && s.month === parsedDate.month)
    );
    return [...sameMonth, ...others];
  }, [studies, parsedDate]);

  const conflictCheck = useMemo(() => {
    if (!date) return { sameDateEvents: [], isExactDuplicate: false };
    return findMeetingConflicts(allEvents, date, time, title || 'Reunião', meeting?.id);
  }, [allEvents, date, time, title, meeting?.id]);

  const movedAcrossMonths = useMemo(() => {
    if (!meeting || !date) return false;
    return meeting.date.slice(0, 7) !== date.slice(0, 7);
  }, [meeting, date]);

  const memberCatalog = useMemo(() => buildMemberDirectoryOptions(couples), [couples]);

  const needsImpactConfirmation =
    status !== 'cancelada' && (conflictCheck.sameDateEvents.length > 0 || movedAcrossMonths);

  if (!isOpen) return null;

  const handleHostChange = (val: string) => {
    setHost(val);
    const resolved = resolveCoupleHostDefaults(couples, val);
    if (resolved) {
      setHostCoupleId(resolved.coupleId);
      const locNorm = location.trim();
      const locLower = locNorm.toLowerCase();
      if (
        !locNorm ||
        locNorm === (defaultLocation || '').trim() ||
        locLower.startsWith('a definir') ||
        locLower.startsWith('casa de ') ||
        locNorm === lastAutoLocation
      ) {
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

  const handleSelectStudy = (nextStudyId: string) => {
    setStudyId(nextStudyId);
    const found = studies.find((s) => s.id === nextStudyId);
    if (found) {
      setTitle(found.title);
      if (found.mainBibleText) setVerseRef(found.mainBibleText);
      if (found.minister) setMinister(found.minister);
    }
  };

  const handleAddProgramItem = () => {
    if (!newProgTitle.trim()) return;
    setProgram((prev) => [
      ...prev,
      {
        id: `prog-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: newProgTitle.trim(),
        durationMin: Math.max(1, Number(newProgMin) || 10),
        responsible: newProgResp.trim() || undefined,
      },
    ]);
    setNewProgTitle('');
    setNewProgMin('15');
    setNewProgResp('');
  };

  const handleMoveProgramItem = (idx: number, dir: 'up' | 'down') => {
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= program.length) return;
    const next = [...program];
    const tmp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = tmp;
    setProgram(next);
  };

  const handleUpdateProgramField = (
    idx: number,
    field: keyof MeetingProgramItem,
    val: string | number
  ) => {
    setProgram((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const commitSaveMeeting = () => {
    const saved: CalendarEvent = {
      ...(meeting ?? {
        id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        checklist: [],
        isCustom: true,
      }),
      date,
      category,
      label: label.trim() || 'Estudo',
      title: title.trim(),
      time: time.trim() || '20:00',
      endTime: endTime.trim() || undefined,
      location: location.trim() || 'A definir pelo grupo',
      address: address.trim() || undefined,
      host: host.trim(),
      hostCoupleId: hostCoupleId || undefined,
      organizer: organizer.trim() || undefined,
      conductor: conductor.trim() || undefined,
      minister: minister.trim() || undefined,
      status,
      studyId: studyId || undefined,
      verseRef: verseRef.trim() || undefined,
      program,
      notes: notes.trim(),
      materials: materials.trim() || undefined,
      announcements: announcements.trim() || undefined,
      activityOwners: activityOwners.trim() || undefined,
      snack: snack.trim() || undefined,
      specialActivity: specialActivity.trim() || undefined,
      isModified: true,
    };

    setDuplicateDevotionalPrompt(null);
    onSaveMeeting(saved, isNew);
    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!date) {
      setError('Selecione a data da reunião.');
      return;
    }
    if (title.trim().length < 2) {
      setError('Informe o título ou estudo da reunião.');
      return;
    }
    if (status !== 'cancelada' && conflictCheck.isExactDuplicate) {
      setError(
        'Já existe uma reunião ativa com o mesmo título, data e horário. Altere um dos campos para evitar duplicidade.'
      );
      return;
    }
    if (needsImpactConfirmation && !confirmImpactAck) {
      setError('Confirme o aviso de alteração de data/conflito abaixo antes de salvar.');
      return;
    }

    if (status !== 'cancelada' && category === 'study') {
      const targetYear = parsedDate?.year ?? Number(date.slice(0, 4)) ?? 2027;
      const duplicateMatches = findDuplicateCalendarDevotionalEvents(
        allEvents,
        targetYear,
        title.trim(),
        meeting?.id
      );
      if (duplicateMatches.length > 0) {
        setError('');
        setDuplicateDevotionalPrompt({
          title: title.trim(),
          matches: duplicateMatches,
        });
        return;
      }
    }

    commitSaveMeeting();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-meeting-config-title"
      data-testid="guide-meeting-config-modal"
    >
      <div className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#d6c39a] bg-white p-5 shadow-2xl sm:p-6 dark:border-[#4a3a14] dark:bg-[#080808]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#efe6d2] pb-3.5 dark:border-[#241c0c]">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <span>
                {isNew ? 'Nova Reunião no Calendário' : 'Configuração Completa da Reunião'}
              </span>
            </div>
            <h2
              id="guide-meeting-config-title"
              className="font-serif-display mt-1 text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]"
            >
              {isNew ? 'Adicionar Encontro Extraordinário' : meeting.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configuração da reunião"
            className="rounded-lg border border-[#d6c39a] p-1.5 text-[#6b5f4d] hover:text-[#1e1b14] dark:border-[#4a3a14] dark:text-[#c8bfa8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Status Actions Bar */}
        {!isNew && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#efe6d2] bg-[#faf7f0] px-3.5 py-2.5 dark:border-[#2b220d] dark:bg-black">
            <span className="text-xs font-medium text-[#4a4235] dark:text-[#c8bfa8]">
              Situação atual:{' '}
              <strong className="text-[#7a540e] dark:text-[#f5dc8e]">
                {MEETING_STATUS_LABELS[status]}
              </strong>
              {meeting.rescheduledFrom && (
                <span className="ml-2 text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                  (Remarcada de {formatShortDate(meeting.rescheduledFrom)})
                </span>
              )}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                data-testid="meeting-status-realizada-btn"
                onClick={() => setStatus('realizada')}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-emerald-600/40 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                <CheckCircle2 className="h-3 w-3" />
                <span>Realizada</span>
              </button>
              <button
                type="button"
                data-testid="meeting-status-adiada-btn"
                onClick={() => setStatus('adiada')}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-amber-600/40 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300"
              >
                <Clock className="h-3 w-3" />
                <span>Adiar</span>
              </button>
              <button
                type="button"
                data-testid="meeting-status-cancelada-btn"
                onClick={() => setStatus('cancelada')}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-red-600/40 bg-red-50 px-2.5 text-[11px] font-semibold text-red-800 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-300"
              >
                <X className="h-3 w-3" />
                <span>Cancelar</span>
              </button>
              {status !== 'planejada' && (
                <button
                  type="button"
                  data-testid="meeting-status-reativar-btn"
                  onClick={() => setStatus('planejada')}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#d6c39a] bg-white px-2.5 text-[11px] font-semibold text-[#7a540e] dark:border-[#4a3a14] dark:bg-[#111111] dark:text-[#f5dc8e]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reativar</span>
                </button>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          {/* SECTION 1: Informações Gerais */}
          <fieldset className="space-y-3 rounded-xl border border-[#efe6d2] p-4 dark:border-[#2b220d]">
            <legend className="px-1.5 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              1. Informações Gerais
            </legend>

            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label
                  htmlFor="cfg-meeting-date"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Data *
                </label>
                <input
                  id="cfg-meeting-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setConfirmImpactAck(false);
                  }}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
                <p
                  data-testid="cfg-meeting-weekday"
                  className="mt-1 text-[11px] font-medium text-[#7a540e] dark:text-[#ffc069]"
                >
                  Dia da semana: {weekdayLabel}
                </p>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="cfg-meeting-time"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Início
                </label>
                <input
                  id="cfg-meeting-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="cfg-meeting-end-time"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Encerramento
                </label>
                <input
                  id="cfg-meeting-end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="cfg-meeting-status"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Situação da reunião
                </label>
                <select
                  id="cfg-meeting-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as MeetingStatus)}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  {(Object.entries(MEETING_STATUS_LABELS) as [MeetingStatus, string][]).map(
                    ([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="cfg-meeting-host"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Casal anfitrião
                </label>
                <input
                  id="cfg-meeting-host"
                  list="guide-couples-datalist"
                  type="text"
                  value={host}
                  onChange={(e) => handleHostChange(e.target.value)}
                  placeholder="Selecione ou digite o casal anfitrião"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
                <datalist id="guide-couples-datalist">
                  {memberCatalog.couples.map((opt) => (
                    <option key={opt.key} value={opt.label}>
                      {opt.code ? `#${opt.code}` : opt.label}
                    </option>
                  ))}
                </datalist>
                <datalist id="guide-members-datalist">
                  {memberCatalog.all.map((opt) => (
                    <option key={opt.key} value={opt.label}>
                      {opt.code ? `#${opt.code}` : opt.label}
                    </option>
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="cfg-meeting-location"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Local
                </label>
                <input
                  id="cfg-meeting-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex.: Casa do casal anfitrião / Salão da Igreja"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="cfg-meeting-address"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Endereço (quando necessário)
                </label>
                <input
                  id="cfg-meeting-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, número, bairro"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
              <div>
                <label
                  htmlFor="cfg-meeting-organizer"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Responsável pela organização
                </label>
                <input
                  id="cfg-meeting-organizer"
                  list="guide-members-datalist"
                  type="text"
                  value={organizer}
                  onChange={(e) => setOrganizer(e.target.value)}
                  placeholder="Nome do responsável"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
              <div>
                <label
                  htmlFor="cfg-meeting-conductor"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Responsável pela condução
                </label>
                <input
                  id="cfg-meeting-conductor"
                  list="guide-members-datalist"
                  type="text"
                  value={conductor}
                  onChange={(e) => setConductor(e.target.value)}
                  placeholder="Nome do condutor"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
            </div>
          </fieldset>

          {/* SECTION 2: Informações Temáticas */}
          <fieldset className="space-y-3 rounded-xl border border-[#efe6d2] p-4 dark:border-[#2b220d]">
            <legend className="px-1.5 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              2. Informações Temáticas e Estudo
            </legend>

            <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0] px-3 py-2 text-xs dark:border-[#2b220d] dark:bg-black">
              <span className="text-[#6b5f4d] dark:text-[#a69d88]">Tema mensal vinculado: </span>
              <strong className="text-[#7a540e] dark:text-[#f5dc8e]">
                {activeMonthTheme?.title || 'Tema ainda não configurado para este mês'}
              </strong>
              {activeMonthTheme?.mainVerse && (
                <span className="ml-2 text-[#6b5f4d] dark:text-[#c8bfa8]">
                  · {activeMonthTheme.mainVerse}
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label
                  htmlFor="cfg-meeting-study-select"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Estudo cadastrado (preenche automaticamente título, texto bíblico e ministração)
                </label>
                <select
                  id="cfg-meeting-study-select"
                  value={studyId}
                  onChange={(e) => handleSelectStudy(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  <option value="">Selecionar estudo cadastrado...</option>
                  {availableStudies.map((s) => {
                    const mShort =
                      MONTHS_2027.find((m) => m.month === s.month)?.shortName ?? `M${s.month}`;
                    return (
                      <option key={s.id} value={s.id}>
                        [{mShort}/{s.year} · {s.order}ª] {s.title}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="cfg-meeting-category"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Tipo de encontro
                </label>
                <select
                  id="cfg-meeting-category"
                  value={
                    category === 'fellowship'
                      ? (selectableCategories[0]?.id ?? 'study')
                      : category
                  }
                  onChange={(e) => {
                    const next = e.target.value as EventCategory;
                    setCategory(next);
                    const matched = selectableCategories.find((c) => c.id === next);
                    if (matched) setLabel(matched.name);
                  }}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                >
                  {selectableCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="cfg-meeting-label"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Etiqueta
                </label>
                <input
                  id="cfg-meeting-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label
                  htmlFor="cfg-meeting-title"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Título da reunião / Estudo *
                </label>
                <input
                  id="cfg-meeting-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setDuplicateDevotionalPrompt(null);
                  }}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="cfg-meeting-verse"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Texto bíblico
                </label>
                <input
                  id="cfg-meeting-verse"
                  type="text"
                  value={verseRef}
                  onChange={(e) => setVerseRef(e.target.value)}
                  placeholder="Ex.: Efésios 5:25"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="cfg-meeting-minister"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Responsável pela ministração
                </label>
                <input
                  id="cfg-meeting-minister"
                  list="guide-members-datalist"
                  type="text"
                  value={minister}
                  onChange={(e) => setMinister(e.target.value)}
                  placeholder="Ministrante"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
            </div>
          </fieldset>

          {/* SECTION 3: Programação */}
          <fieldset className="space-y-3 rounded-xl border border-[#efe6d2] p-4 dark:border-[#2b220d]">
            <legend className="px-1.5 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              3. Programação do Encontro
            </legend>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                <ListChecks className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" />
                <span>Adicione, edite, remova ou reorganize a ordem da reunião.</span>
              </p>
            </div>

            <ul className="space-y-2">
              {program.map((item, idx) => (
                <li
                  key={item.id}
                  className="grid grid-cols-12 items-center gap-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 p-2 dark:border-[#241c0c] dark:bg-black/60"
                >
                  <span className="col-span-1 text-center text-[11px] font-semibold text-[#7a540e] tabular-nums dark:text-[#f5dc8e]">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    aria-label={`Momento ${idx + 1}`}
                    value={item.title}
                    onChange={(e) => handleUpdateProgramField(idx, 'title', e.target.value)}
                    className="col-span-5 min-h-[32px] rounded-md border border-[#d6c39a] bg-white px-2 text-xs text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                  />
                  <input
                    type="text"
                    list="guide-members-datalist"
                    aria-label={`Responsável pelo momento ${idx + 1}`}
                    value={item.responsible ?? ''}
                    onChange={(e) => handleUpdateProgramField(idx, 'responsible', e.target.value)}
                    placeholder="Responsável"
                    className="col-span-3 min-h-[32px] rounded-md border border-[#d6c39a] bg-white px-2 text-xs text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={180}
                    aria-label={`Duração em minutos do momento ${idx + 1}`}
                    value={item.durationMin ?? 15}
                    onChange={(e) =>
                      handleUpdateProgramField(idx, 'durationMin', Number(e.target.value) || 10)
                    }
                    className="col-span-1 min-h-[32px] rounded-md border border-[#d6c39a] bg-white px-1.5 text-center text-xs tabular-nums text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
                  />
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveProgramItem(idx, 'up')}
                      title="Mover para cima"
                      className="rounded border border-[#d6c39a] p-1 text-[#7a540e] disabled:opacity-30 dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === program.length - 1}
                      onClick={() => handleMoveProgramItem(idx, 'down')}
                      title="Mover para baixo"
                      className="rounded border border-[#d6c39a] p-1 text-[#7a540e] disabled:opacity-30 dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setProgram((prev) => prev.filter((_, i) => i !== idx))}
                      title="Remover item"
                      className="rounded border border-red-300 p-1 text-red-700 dark:border-red-900/60 dark:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {/* Add new program item */}
            <div className="grid grid-cols-12 gap-2 pt-1">
              <input
                type="text"
                value={newProgTitle}
                onChange={(e) => setNewProgTitle(e.target.value)}
                placeholder="Novo momento (ex.: Dinâmica de casais)"
                className="col-span-6 min-h-[34px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <input
                type="text"
                list="guide-members-datalist"
                value={newProgResp}
                onChange={(e) => setNewProgResp(e.target.value)}
                placeholder="Responsável"
                className="col-span-3 min-h-[34px] rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <input
                type="number"
                min={1}
                value={newProgMin}
                onChange={(e) => setNewProgMin(e.target.value)}
                placeholder="Min"
                className="col-span-1 min-h-[34px] rounded-lg border border-[#d6c39a] bg-white px-1.5 text-center text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <button
                type="button"
                onClick={handleAddProgramItem}
                className="col-span-2 inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[#9a6f18] text-xs font-semibold text-[#7a540e] hover:bg-[#faf7f0] dark:border-[#d9b24c] dark:text-[#f5dc8e] dark:hover:bg-[#141414]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Incluir</span>
              </button>
            </div>
          </fieldset>

          {/* SECTION 4: Configurações Adicionais & Histórico */}
          <fieldset className="space-y-3 rounded-xl border border-[#efe6d2] p-4 dark:border-[#2b220d]">
            <legend className="px-1.5 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              4. Configurações Adicionais e Avisos
            </legend>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="cfg-meeting-materials"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Materiais necessários
                </label>
                <input
                  id="cfg-meeting-materials"
                  type="text"
                  value={materials}
                  onChange={(e) => setMaterials(e.target.value)}
                  placeholder="Bíblias, violão, projetor, fichas impressas..."
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
              <div>
                <label
                  htmlFor="cfg-meeting-owners"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Responsáveis por atividades específicas
                </label>
                <input
                  id="cfg-meeting-owners"
                  type="text"
                  value={activityOwners}
                  onChange={(e) => setActivityOwners(e.target.value)}
                  placeholder="Ex.: Louvor: Marcos · Lanche: Ana e Paulo"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="cfg-meeting-announcements"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Avisos aos participantes
                </label>
                <textarea
                  id="cfg-meeting-announcements"
                  rows={2}
                  value={announcements}
                  onChange={(e) => setAnnouncements(e.target.value)}
                  placeholder="Avisos importantes para enviar ao grupo..."
                  className="w-full rounded-lg border border-[#d6c39a] bg-white p-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
              <div>
                <label
                  htmlFor="cfg-meeting-notes"
                  className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
                >
                  Observações gerais / Lanche
                </label>
                <textarea
                  id="cfg-meeting-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observações do Guia para este encontro..."
                  className="w-full rounded-lg border border-[#d6c39a] bg-white p-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={snack}
                onChange={(e) => setSnack(e.target.value)}
                placeholder="Lanche / Comunhão (opcional)"
                className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <input
                type="text"
                value={specialActivity}
                onChange={(e) => setSpecialActivity(e.target.value)}
                placeholder="Atividade especial (opcional)"
                className="min-h-[36px] rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>

            {meeting?.changeLog && meeting.changeLog.length > 0 && (
              <div className="rounded-lg border border-[#efe6d2] bg-[#faf7f0] p-3 dark:border-[#241c0c] dark:bg-black">
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#7a540e] dark:text-[#f5dc8e]">
                  <History className="h-3.5 w-3.5" />
                  <span>Histórico de alterações desta reunião</span>
                </p>
                <ul className="space-y-1 text-[11px] text-[#6b5f4d] dark:text-[#c8bfa8]">
                  {meeting.changeLog.slice(0, 5).map((entry) => (
                    <li key={entry.id}>
                      <span className="font-medium tabular-nums">
                        {entry.timestamp.slice(0, 10)}
                      </span>{' '}
                      — {entry.summary}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </fieldset>

          {/* Conflict / Reschedule impact confirmation */}
          {needsImpactConfirmation && (
            <div className="rounded-xl border border-amber-500/60 bg-amber-50 p-3.5 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1.5">
                  <p className="font-semibold">Atenção ao impacto desta alteração:</p>
                  {conflictCheck.sameDateEvents.length > 0 && (
                    <p>
                      Já existe outra reunião ativa nesta data:{' '}
                      <strong>{conflictCheck.sameDateEvents[0].title}</strong>.
                    </p>
                  )}
                  {movedAcrossMonths && (
                    <p>
                      A reunião está sendo movida para outro mês. O estudo vinculado será
                      automaticamente sincronizado com a nova data.
                    </p>
                  )}
                  <label className="mt-1 flex cursor-pointer items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={confirmImpactAck}
                      onChange={(e) => setConfirmImpactAck(e.target.checked)}
                      className="h-4 w-4 accent-amber-600"
                    />
                    <span>Confirmo que desejo aplicar esta alteração no calendário.</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {duplicateDevotionalPrompt && (
            <div
              role="alertdialog"
              data-testid="meeting-config-duplicate-guard"
              className="rounded-xl border border-amber-500/65 bg-amber-50 p-4 text-xs text-amber-950 dark:bg-amber-950/40 dark:text-amber-100"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="space-y-2">
                  <p className="font-semibold">
                    Devocional repetido no calendário
                  </p>
                  <p className="leading-relaxed">
                    O tema <strong>“{duplicateDevotionalPrompt.title}”</strong> já aparece no
                    calendário em{' '}
                    <strong>
                      {duplicateDevotionalPrompt.matches
                        .map((m) => formatShortDate(m.date))
                        .join(', ')}
                    </strong>
                    . Deseja alterar o título ou manter repetido?
                  </p>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <button
                      type="button"
                      data-testid="meeting-config-change-dup-btn"
                      onClick={() => {
                        setDuplicateDevotionalPrompt(null);
                        document.getElementById('cfg-meeting-title')?.focus();
                      }}
                      className="min-h-[36px] rounded-lg border border-amber-600/50 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:bg-black/60 dark:text-amber-200 dark:hover:bg-black"
                    >
                      Alterar título
                    </button>
                    <button
                      type="button"
                      data-testid="meeting-config-keep-dup-btn"
                      onClick={commitSaveMeeting}
                      className="min-h-[36px] rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                    >
                      Manter repetido e salvar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#efe6d2] pt-4 dark:border-[#241c0c]">
            <div>
              {!isNew && onDeleteMeeting && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteMeeting(meeting.id);
                    onClose();
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Excluir reunião</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-lg border border-[#d6c39a] px-4 py-1.5 text-xs font-medium text-[#4a4235] dark:border-[#4a3a14] dark:text-[#c8bfa8]"
              >
                Fechar
              </button>
              <button
                type="submit"
                data-testid="save-meeting-config-btn"
                className="min-h-[38px] rounded-lg bg-[#9a6f18] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                {isNew ? 'Adicionar ao calendário' : 'Salvar alterações no calendário'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

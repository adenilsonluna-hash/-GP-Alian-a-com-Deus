import { MONTHS_2027 } from '../data/calendar2027';
import {
  AttendanceMap,
  CalendarEvent,
  CalendarPublishHistoryEntry,
  CalendarPublishPeriodFilter,
} from '../types/calendar';
import { toIsoDate } from './calendarMath';
import { buildMeetingChangeLogEntry, getEffectiveMeetingStatus } from './guidePlannerMath';

export interface CalendarPublishDateRange {
  startDate: string;
  endDate: string;
  label: string;
}

export interface CalendarModifiedDiffItem {
  id: string;
  before: CalendarEvent;
  after: CalendarEvent;
  changedFields: string[];
  summary: string;
  isCompletedActivity: boolean;
}

export interface CalendarPublishConflictItem {
  date: string;
  events: CalendarEvent[];
  reason: string;
}

export interface CalendarPublishPendingItem {
  eventId: string;
  date: string;
  title: string;
  missingFields: string[];
}

export interface CalendarPublishDiff {
  range: CalendarPublishDateRange;
  totalPlannedInPeriod: number;
  existingOfficialInPeriod: CalendarEvent[];
  added: CalendarEvent[];
  modified: CalendarModifiedDiffItem[];
  removed: CalendarEvent[];
  unchanged: CalendarEvent[];
  /** Completed official events that cannot be deleted during publish */
  protectedCompletedRemovals: CalendarEvent[];
  conflicts: CalendarPublishConflictItem[];
  duplicates: CalendarPublishConflictItem[];
  pendingIssues: CalendarPublishPendingItem[];
  hasChanges: boolean;
}

export interface ApplyCalendarPublishResult {
  nextOfficialEvents: CalendarEvent[];
  nextDraftEvents: CalendarEvent[];
  historyEntry: CalendarPublishHistoryEntry;
  diff: CalendarPublishDiff;
}

export function getPublishPeriodRange(filter: CalendarPublishPeriodFilter): CalendarPublishDateRange {
  const y = filter.year;

  if (filter.periodType === 'month') {
    const m = Math.max(1, Math.min(12, filter.month ?? 1));
    const lastDay = new Date(y, m, 0).getDate();
    const meta = MONTHS_2027.find((item) => item.month === m);
    return {
      startDate: toIsoDate(y, m, 1),
      endDate: toIsoDate(y, m, lastDay),
      label: `${meta?.name ?? `Mês ${m}`} de ${y}`,
    };
  }

  if (filter.periodType === 'quarter') {
    const q = filter.quarter ?? 1;
    const startM = (q - 1) * 3 + 1;
    const endM = startM + 2;
    const lastDay = new Date(y, endM, 0).getDate();
    return {
      startDate: toIsoDate(y, startM, 1),
      endDate: toIsoDate(y, endM, lastDay),
      label: `${q}º Trimestre de ${y}`,
    };
  }

  if (filter.periodType === 'semester') {
    const s = filter.semester ?? 1;
    const startM = s === 1 ? 1 : 7;
    const endM = s === 1 ? 6 : 12;
    const lastDay = new Date(y, endM, 0).getDate();
    return {
      startDate: toIsoDate(y, startM, 1),
      endDate: toIsoDate(y, endM, lastDay),
      label: `${s}º Semestre de ${y}`,
    };
  }

  if (filter.periodType === 'custom' && filter.startDate && filter.endDate) {
    const startDate = filter.startDate <= filter.endDate ? filter.startDate : filter.endDate;
    const endDate = filter.startDate <= filter.endDate ? filter.endDate : filter.startDate;
    return {
      startDate,
      endDate,
      label: `${startDate} a ${endDate}`,
    };
  }

  return {
    startDate: `${y}-01-01`,
    endDate: `${y}-12-31`,
    label: `Ano completo ${y}`,
  };
}

export function isIsoInPublishPeriod(isoDate: string, filter: CalendarPublishPeriodFilter): boolean {
  const range = getPublishPeriodRange(filter);
  return isoDate >= range.startDate && isoDate <= range.endDate;
}

export function isProtectedCompletedActivity(
  event: CalendarEvent,
  attendance: AttendanceMap
): boolean {
  const rec = attendance[event.id];
  if (rec?.completed) return true;
  if (rec && rec.presentCoupleIds.length > 0) return true;
  if (rec?.roletaLedger && Object.keys(rec.roletaLedger).length > 0) return true;
  return getEffectiveMeetingStatus(event, attendance) === 'realizada';
}

function normalizeStr(v?: string): string {
  return (v ?? '').trim();
}

function describeEventDifferences(
  before: CalendarEvent,
  after: CalendarEvent
): { changedFields: string[]; summary: string } {
  const changedFields: string[] = [];
  const parts: string[] = [];

  if (before.date !== after.date) {
    changedFields.push('date');
    parts.push(`Data (${before.date} → ${after.date})`);
  }
  if (normalizeStr(before.time) !== normalizeStr(after.time)) {
    changedFields.push('time');
    parts.push(`Horário (${before.time || '—'} → ${after.time || '—'})`);
  }
  if (normalizeStr(before.endTime) !== normalizeStr(after.endTime)) {
    changedFields.push('endTime');
    parts.push('Horário de término');
  }
  if (before.category !== after.category) {
    changedFields.push('category');
    parts.push(`Categoria (${before.category} → ${after.category})`);
  }
  if (normalizeStr(before.label) !== normalizeStr(after.label)) {
    changedFields.push('label');
    parts.push('Tipo/etiqueta');
  }
  if (normalizeStr(before.title) !== normalizeStr(after.title)) {
    changedFields.push('title');
    parts.push(`Título ("${after.title}")`);
  }
  if (normalizeStr(before.description) !== normalizeStr(after.description)) {
    changedFields.push('description');
    parts.push('Descrição');
  }
  if (normalizeStr(before.location) !== normalizeStr(after.location)) {
    changedFields.push('location');
    parts.push(`Local (${after.location || 'A definir'})`);
  }
  if (normalizeStr(before.address) !== normalizeStr(after.address)) {
    changedFields.push('address');
    parts.push('Endereço');
  }
  if (normalizeStr(before.host) !== normalizeStr(after.host)) {
    changedFields.push('host');
    parts.push(`Anfitrião (${after.host || 'A definir'})`);
  }
  if (normalizeStr(before.minister) !== normalizeStr(after.minister)) {
    changedFields.push('minister');
    parts.push(`Ministração (${after.minister || 'A definir'})`);
  }
  if (normalizeStr(before.organizer) !== normalizeStr(after.organizer)) {
    changedFields.push('organizer');
    parts.push('Responsável');
  }
  if (normalizeStr(before.conductor) !== normalizeStr(after.conductor)) {
    changedFields.push('conductor');
    parts.push('Condução');
  }
  if (normalizeStr(before.guideName) !== normalizeStr(after.guideName)) {
    changedFields.push('guideName');
    parts.push('Guia');
  }
  if (normalizeStr(before.apprenticeName) !== normalizeStr(after.apprenticeName)) {
    changedFields.push('apprenticeName');
    parts.push('Aprendiz');
  }
  if ((before.status ?? 'planejada') !== (after.status ?? 'planejada')) {
    changedFields.push('status');
    parts.push(`Status (${after.status ?? 'planejada'})`);
  }
  if (normalizeStr(before.studyId) !== normalizeStr(after.studyId)) {
    changedFields.push('studyId');
    parts.push('Estudo vinculado');
  }
  if (normalizeStr(before.notes) !== normalizeStr(after.notes)) {
    changedFields.push('notes');
    parts.push('Observações');
  }
  if (normalizeStr(before.specialActivity) !== normalizeStr(after.specialActivity)) {
    changedFields.push('specialActivity');
    parts.push('Atividade especial');
  }
  if (normalizeStr(before.snack) !== normalizeStr(after.snack)) {
    changedFields.push('snack');
    parts.push('Lanche/confraternização');
  }
  if (normalizeStr(before.materials) !== normalizeStr(after.materials)) {
    changedFields.push('materials');
    parts.push('Materiais');
  }
  if (normalizeStr(before.announcements) !== normalizeStr(after.announcements)) {
    changedFields.push('announcements');
    parts.push('Avisos');
  }
  if (JSON.stringify(before.program ?? []) !== JSON.stringify(after.program ?? [])) {
    changedFields.push('program');
    parts.push('Programação');
  }

  return {
    changedFields,
    summary: parts.join(' · '),
  };
}

export function detectEventPendingFields(event: CalendarEvent): string[] {
  const missing: string[] = [];
  if (!normalizeStr(event.title)) missing.push('Título');
  if (!normalizeStr(event.date)) missing.push('Data');
  if (!normalizeStr(event.time)) missing.push('Horário');
  if (event.status !== 'cancelada') {
    if (!normalizeStr(event.host) && !normalizeStr(event.location)) {
      missing.push('Local ou Anfitrião');
    }
    if (event.category === 'study' && !normalizeStr(event.minister) && !normalizeStr(event.conductor)) {
      missing.push('Responsável / Ministração');
    }
  }
  return missing;
}

export function computeCalendarPublishDiff(params: {
  draftEvents: CalendarEvent[];
  officialEvents: CalendarEvent[];
  attendance: AttendanceMap;
  periodFilter: CalendarPublishPeriodFilter;
}): CalendarPublishDiff {
  const range = getPublishPeriodRange(params.periodFilter);

  const draftInPeriod = params.draftEvents
    .filter((e) => e.date >= range.startDate && e.date <= range.endDate)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  const officialInPeriod = params.officialEvents
    .filter((e) => e.date >= range.startDate && e.date <= range.endDate)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  const officialById = new Map(officialInPeriod.map((e) => [e.id, e]));
  const allOfficialById = new Map(params.officialEvents.map((e) => [e.id, e]));
  const draftById = new Map(draftInPeriod.map((e) => [e.id, e]));
  const allDraftById = new Map(params.draftEvents.map((e) => [e.id, e]));

  const added: CalendarEvent[] = [];
  const modified: CalendarModifiedDiffItem[] = [];
  const unchanged: CalendarEvent[] = [];
  const removed: CalendarEvent[] = [];
  const protectedCompletedRemovals: CalendarEvent[] = [];

  for (const draftEvt of draftInPeriod) {
    const existing = officialById.get(draftEvt.id) ?? allOfficialById.get(draftEvt.id);
    if (!existing) {
      added.push(draftEvt);
      continue;
    }
    const diff = describeEventDifferences(existing, draftEvt);
    if (diff.changedFields.length > 0) {
      modified.push({
        id: draftEvt.id,
        before: existing,
        after: draftEvt,
        changedFields: diff.changedFields,
        summary: diff.summary,
        isCompletedActivity: isProtectedCompletedActivity(existing, params.attendance),
      });
    } else {
      unchanged.push(draftEvt);
    }
  }

  for (const officialEvt of officialInPeriod) {
    // If the event still exists in draft (even rescheduled outside this period), it's handled as modified or out-of-range
    if (draftById.has(officialEvt.id) || allDraftById.has(officialEvt.id)) {
      continue;
    }
    if (isProtectedCompletedActivity(officialEvt, params.attendance)) {
      protectedCompletedRemovals.push(officialEvt);
    } else {
      removed.push(officialEvt);
    }
  }

  // Conflicts & duplicates inside the draft plan for this period (ignoring canceled events)
  const activeDraft = draftInPeriod.filter((e) => e.status !== 'cancelada');
  const byDate = new Map<string, CalendarEvent[]>();
  const bySignature = new Map<string, CalendarEvent[]>();

  for (const evt of activeDraft) {
    const dateList = byDate.get(evt.date) ?? [];
    dateList.push(evt);
    byDate.set(evt.date, dateList);

    const sig = `${evt.date}|${normalizeStr(evt.time)}|${normalizeStr(evt.title).toLowerCase()}`;
    const sigList = bySignature.get(sig) ?? [];
    sigList.push(evt);
    bySignature.set(sig, sigList);
  }

  const duplicates: CalendarPublishConflictItem[] = [];
  for (const events of bySignature.values()) {
    if (events.length > 1) {
      duplicates.push({
        date: events[0].date,
        events,
        reason: `Atividade duplicada no mesmo dia e horário ("${events[0].title}")`,
      });
    }
  }

  const conflicts: CalendarPublishConflictItem[] = [];
  for (const [date, events] of byDate.entries()) {
    if (events.length > 1) {
      conflicts.push({
        date,
        events,
        reason: `${events.length} atividades agendadas na mesma data (${date})`,
      });
    }
  }

  const pendingIssues: CalendarPublishPendingItem[] = [];
  for (const evt of activeDraft) {
    const missingFields = detectEventPendingFields(evt);
    if (missingFields.length > 0) {
      pendingIssues.push({
        eventId: evt.id,
        date: evt.date,
        title: evt.title || 'Sem título',
        missingFields,
      });
    }
  }

  const hasChanges = added.length > 0 || modified.length > 0 || removed.length > 0;

  return {
    range,
    totalPlannedInPeriod: draftInPeriod.length,
    existingOfficialInPeriod: officialInPeriod,
    added,
    modified,
    removed,
    unchanged,
    protectedCompletedRemovals,
    conflicts,
    duplicates,
    pendingIssues,
    hasChanges,
  };
}

/**
 * Safely applies ONLY the reviewed draft plan for the selected period onto the official calendar.
 * Rules enforced:
 * - Events outside the selected period remain untouched (except if an event ID moved into the period).
 * - Already-completed activities (attendance/Roleta/realizada) are NEVER deleted or reset.
 * - Administrative edits to completed activities append an audit entry in changeLog and keep status 'realizada'.
 * - Deduplicates by ID to guarantee zero duplicate entries.
 */
export function applyCalendarPublishPlan(params: {
  draftEvents: CalendarEvent[];
  officialEvents: CalendarEvent[];
  attendance: AttendanceMap;
  periodFilter: CalendarPublishPeriodFilter;
  publishedBy: string;
  nowIso?: string;
}): ApplyCalendarPublishResult {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const diff = computeCalendarPublishDiff({
    draftEvents: params.draftEvents,
    officialEvents: params.officialEvents,
    attendance: params.attendance,
    periodFilter: params.periodFilter,
  });

  const { startDate, endDate, label } = diff.range;
  const previousOfficialSnapshot = diff.existingOfficialInPeriod.map((e) => ({
    ...e,
    checklist: e.checklist.map((item) => ({ ...item })),
  }));

  const draftInPeriod = params.draftEvents.filter(
    (e) => e.date >= startDate && e.date <= endDate
  );
  const draftInPeriodIds = new Set(draftInPeriod.map((e) => e.id));
  const officialById = new Map(params.officialEvents.map((e) => [e.id, e]));

  const nextOfficialMap = new Map<string, CalendarEvent>();

  // 1. Preserve official events outside the target period (unless updated inside this period)
  //    AND always preserve completed/protected events even if removed from draft!
  for (const officialEvt of params.officialEvents) {
    const inPeriod = officialEvt.date >= startDate && officialEvt.date <= endDate;
    if (!inPeriod && !draftInPeriodIds.has(officialEvt.id)) {
      nextOfficialMap.set(officialEvt.id, officialEvt);
      continue;
    }
    if (inPeriod && !draftInPeriodIds.has(officialEvt.id)) {
      if (isProtectedCompletedActivity(officialEvt, params.attendance)) {
        nextOfficialMap.set(officialEvt.id, officialEvt);
      }
      // Otherwise it's a planned/uncompleted activity intentionally removed in draft
    }
  }

  // 2. Apply added / modified / unchanged draft events inside the target period
  for (const draftEvt of draftInPeriod) {
    const prev = officialById.get(draftEvt.id);
    if (!prev) {
      nextOfficialMap.set(draftEvt.id, {
        ...draftEvt,
        checklist: draftEvt.checklist.map((item) => ({ ...item })),
      });
      continue;
    }

    const isCompleted = isProtectedCompletedActivity(prev, params.attendance);
    const changeEntry = buildMeetingChangeLogEntry(prev, draftEvt);

    const safeEvent: CalendarEvent = {
      ...draftEvt,
      checklist: draftEvt.checklist.map((item) => ({ ...item })),
      // Preserve completed status so attendance & history are never lost
      status: isCompleted ? 'realizada' : draftEvt.status,
      rescheduledFrom:
        prev.date !== draftEvt.date
          ? prev.rescheduledFrom ?? prev.date
          : draftEvt.rescheduledFrom ?? prev.rescheduledFrom,
      isModified: prev.isModified || Boolean(changeEntry),
      changeLog: changeEntry
        ? [
            {
              ...changeEntry,
              timestamp: nowIso,
              summary: isCompleted
                ? `[Ajuste administrativo após realização por ${params.publishedBy}] ${changeEntry.summary}`
                : `[Publicado por ${params.publishedBy}] ${changeEntry.summary}`,
            },
            ...(prev.changeLog ?? []),
          ].slice(0, 25)
        : prev.changeLog,
    };

    nextOfficialMap.set(safeEvent.id, safeEvent);
  }

  const nextOfficialEvents = Array.from(nextOfficialMap.values()).sort(
    (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
  );

  // Keep draft synchronized with protected events inside the period so user sees accurate post-publish state
  const draftMap = new Map(params.draftEvents.map((e) => [e.id, e]));
  for (const evt of nextOfficialEvents) {
    if (evt.date >= startDate && evt.date <= endDate) {
      draftMap.set(evt.id, evt);
    }
  }
  const nextDraftEvents = Array.from(draftMap.values()).sort(
    (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
  );

  const historyEntry: CalendarPublishHistoryEntry = {
    id: `pub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    publishedAt: nowIso,
    publishedBy: params.publishedBy.trim() || 'Guia',
    periodLabel: label,
    periodFilter: { ...params.periodFilter },
    addedCount: diff.added.length,
    modifiedCount: diff.modified.length,
    removedCount: diff.removed.length,
    unchangedCount: diff.unchanged.length,
    protectedCompletedCount: diff.protectedCompletedRemovals.length,
    previousOfficialSnapshot,
  };

  return {
    nextOfficialEvents,
    nextDraftEvents,
    historyEntry,
    diff,
  };
}

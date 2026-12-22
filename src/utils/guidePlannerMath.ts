import { MONTHS_2027 } from '../data/calendar2027';
import {
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  CoupleGroupStatus,
  EventCategory,
  GroupCouple,
  MeetingChangeLogEntry,
  MeetingFrequency,
  MeetingProgramItem,
  MeetingStatus,
  MeetingStudyPlan,
  MonthlyThemePlan,
  MonthlyThemeStatus,
  PresenceStatus,
} from '../types/calendar';
import { pad2, parseIsoDate, toIsoDate } from './calendarMath';
import { countConfirmedGuests, getExplicitCouplePresenceStatus } from './loyaltyMath';
import { getCoupleSpouseCodes, splitCoupleSpouseNames } from './memberCode';
import { getCoupleFirstNames } from './nameFormat';
import { countMembersAndFamily, generateMeetingDates } from './pastoralMath';

export const MEETING_STATUS_LABELS: Record<MeetingStatus, string> = {
  planejada: 'Planejada',
  realizada: 'Realizada',
  adiada: 'Adiada',
  cancelada: 'Cancelada',
};

export const MONTHLY_THEME_STATUS_LABELS: Record<MonthlyThemeStatus, string> = {
  planejamento: 'Em planejamento',
  publicado: 'Publicado',
  encerrado: 'Encerrado',
};

export const COUPLE_STATUS_LABELS: Record<CoupleGroupStatus, string> = {
  ativo: 'Ativo',
  novo: 'Novo casal',
  visitante: 'Visitante',
  afastado: 'Afastado / Inativo',
};

export const DEFAULT_MEETING_PROGRAM: Omit<MeetingProgramItem, 'id'>[] = [
  { title: 'Recepção e acolhimento', durationMin: 15, responsible: 'Casal anfitrião' },
  { title: 'Oração inicial', durationMin: 5, responsible: 'Guia' },
  { title: 'Louvor e adoração', durationMin: 15, responsible: 'Equipe de louvor' },
  { title: 'Estudo bíblico', durationMin: 35, responsible: 'Ministrante' },
  { title: 'Momento de interação', durationMin: 15, responsible: 'Todos os casais' },
  { title: 'Compartilhamento', durationMin: 15, responsible: 'Guia' },
  { title: 'Oração final', durationMin: 10, responsible: 'Guia' },
  { title: 'Confraternização / Lanche', durationMin: 25, responsible: 'Casal anfitrião' },
];

export function createDefaultProgramItems(prefix = 'prog'): MeetingProgramItem[] {
  return DEFAULT_MEETING_PROGRAM.map((item, idx) => ({
    ...item,
    id: `${prefix}-${idx + 1}`,
  }));
}

export function makeMonthThemeKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

export function getEffectiveMeetingStatus(
  event: CalendarEvent,
  attendance?: AttendanceMap
): MeetingStatus {
  if (event.status) return event.status;
  if (attendance && attendance[event.id]?.completed) return 'realizada';
  return 'planejada';
}

export function getCoupleEffectiveStatus(couple: GroupCouple): CoupleGroupStatus {
  if (couple.groupStatus) return couple.groupStatus;
  if (!couple.active) return 'afastado';
  if (couple.careProfile?.integrationLevel === 'novo-casal') return 'novo';
  return 'ativo';
}

const WEEKDAY_NAMES_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export function getWeekdayPtBr(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return '';
  const dow = new Date(parsed.year, parsed.month - 1, parsed.day).getDay();
  return WEEKDAY_NAMES_PT[dow] ?? '';
}

export function seedMonthlyThemePlans(
  year: number,
  monthThemesOverride?: Record<number, string>,
  existingPlans?: Record<string, MonthlyThemePlan>
): Record<string, MonthlyThemePlan> {
  const result: Record<string, MonthlyThemePlan> = { ...(existingPlans ?? {}) };
  const nowIso = new Date().toISOString();

  for (const m of MONTHS_2027) {
    const key = makeMonthThemeKey(year, m.month);
    const titleFromSettings = monthThemesOverride?.[m.month]?.trim() || m.theme;
    if (!result[key]) {
      result[key] = {
        id: key,
        year,
        month: m.month,
        title: titleFromSettings,
        description: `Ciclo de estudos e comunhão de ${m.name} focado em "${titleFromSettings}".`,
        objective: `Fortalecer o casamento e a fé prática dos casais através do tema ${titleFromSettings}.`,
        mainVerse: '',
        extraVerses: '',
        guidelines: 'Preparar o lar com carinho, acolher visitantes e conduzir a partilha com respeito.',
        status: 'publicado',
        updatedAt: nowIso,
      };
    } else if (
      monthThemesOverride?.[m.month] &&
      monthThemesOverride[m.month].trim() &&
      !result[key].title.trim()
    ) {
      result[key] = {
        ...result[key],
        title: monthThemesOverride[m.month].trim(),
      };
    }
  }

  return result;
}

export interface BatchMonthThemesResult {
  monthThemes: Record<number, string>;
  monthlyThemePlans: Record<string, MonthlyThemePlan>;
  changedCount: number;
}

/**
 * Applies bulk edits to the 12 monthly theme titles for a given calendar year,
 * preserving descriptions, objectives, verses, and images already configured on each month.
 */
export function applyBatchMonthThemes(
  year: number,
  nextTitles: Record<number, string>,
  currentMonthThemes: Record<number, string>,
  existingPlans: Record<string, MonthlyThemePlan>
): BatchMonthThemesResult {
  const nowIso = new Date().toISOString();
  const nextMonthThemes: Record<number, string> = { ...currentMonthThemes };
  const nextPlans: Record<string, MonthlyThemePlan> = { ...existingPlans };
  let changedCount = 0;

  for (const m of MONTHS_2027) {
    const key = makeMonthThemeKey(year, m.month);
    const existingPlan = nextPlans[key];
    const previousTitle = (existingPlan?.title || currentMonthThemes[m.month] || m.theme).trim();
    const cleaned = (nextTitles[m.month] ?? '').trim() || previousTitle || m.theme;

    nextMonthThemes[m.month] = cleaned;

    if (cleaned !== previousTitle) {
      changedCount += 1;
    }

    if (existingPlan) {
      if (existingPlan.title !== cleaned) {
        nextPlans[key] = {
          ...existingPlan,
          title: cleaned,
          updatedAt: nowIso,
        };
      }
    } else {
      nextPlans[key] = {
        id: key,
        year,
        month: m.month,
        title: cleaned,
        description: `Ciclo de estudos e comunhão de ${m.name} focado em "${cleaned}".`,
        objective: `Fortalecer o casamento e a fé prática dos casais através do tema ${cleaned}.`,
        mainVerse: '',
        extraVerses: '',
        guidelines:
          'Preparar o lar com carinho, acolher visitantes e conduzir a partilha com respeito.',
        status: 'publicado',
        updatedAt: nowIso,
      };
    }
  }

  return {
    monthThemes: nextMonthThemes,
    monthlyThemePlans: nextPlans,
    changedCount,
  };
}


export function seedStudyPlansFromEvents(
  events: CalendarEvent[],
  existingStudies?: MeetingStudyPlan[]
): MeetingStudyPlan[] {
  const base = Array.isArray(existingStudies) ? [...existingStudies] : [];
  const linkedEventIds = new Set(base.map((s) => s.eventId).filter(Boolean) as string[]);
  const nowIso = new Date().toISOString();

  // Group study events by YYYY-MM so order is 1..N per month
  const studyEvents = [...events]
    .filter((e) => e.category === 'study')
    .sort((a, b) => a.date.localeCompare(b.date));

  const perMonthCount = new Map<string, number>();
  for (const s of base) {
    const key = makeMonthThemeKey(s.year, s.month);
    perMonthCount.set(key, Math.max(perMonthCount.get(key) ?? 0, s.order));
  }

  for (const evt of studyEvents) {
    if (linkedEventIds.has(evt.id)) continue;
    const parsed = parseIsoDate(evt.date);
    if (!parsed) continue;
    const key = makeMonthThemeKey(parsed.year, parsed.month);
    const nextOrder = (perMonthCount.get(key) ?? 0) + 1;
    perMonthCount.set(key, nextOrder);

    base.push({
      id: `study-${evt.id}`,
      year: parsed.year,
      month: parsed.month,
      order: nextOrder,
      eventId: evt.id,
      date: evt.date,
      title: evt.title,
      subtheme: evt.label || `Encontro ${nextOrder}`,
      objective: evt.description || '',
      mainBibleText: evt.verseRef ? `${evt.verseRef}${evt.verseText ? ` — ${evt.verseText}` : ''}` : evt.verseText || '',
      extraReferences: '',
      introduction: evt.description || '',
      development: '',
      keyTopics: [],
      discussionQuestions: [],
      practicalApplication: '',
      conclusion: '',
      prayerSuggestion: '',
      minister: evt.minister || evt.host || '',
      attachmentNote: '',
      status: 'publicado',
      updatedAt: nowIso,
    });
    linkedEventIds.add(evt.id);
  }

  return base;
}

export function findMeetingConflicts(
  events: CalendarEvent[],
  date: string,
  time: string,
  title: string,
  excludeEventId?: string
): { sameDateEvents: CalendarEvent[]; isExactDuplicate: boolean } {
  const normTitle = title.trim().toLowerCase();
  const normTime = (time || '').trim();
  const sameDateEvents = events.filter(
    (e) => e.date === date && e.id !== excludeEventId && e.status !== 'cancelada'
  );
  const isExactDuplicate = sameDateEvents.some(
    (e) =>
      e.title.trim().toLowerCase() === normTitle &&
      (normTime === '' || (e.time || '').trim() === normTime)
  );
  return { sameDateEvents, isExactDuplicate };
}

export function buildMeetingChangeLogEntry(
  prev: CalendarEvent,
  next: CalendarEvent
): MeetingChangeLogEntry | null {
  const changedFields: string[] = [];
  const parts: string[] = [];

  if (prev.date !== next.date) {
    changedFields.push('date');
    parts.push(`Data alterada de ${prev.date} para ${next.date}`);
  }
  if ((prev.time || '') !== (next.time || '')) {
    changedFields.push('time');
    parts.push(`Horário alterado de ${prev.time || '—'} para ${next.time || '—'}`);
  }
  if ((prev.status ?? 'planejada') !== (next.status ?? 'planejada')) {
    changedFields.push('status');
    parts.push(
      `Situação alterada para ${MEETING_STATUS_LABELS[next.status ?? 'planejada']}`
    );
  }
  if ((prev.host || '') !== (next.host || '')) {
    changedFields.push('host');
    parts.push(`Anfitrião alterado para ${next.host || 'A definir'}`);
  }
  if ((prev.location || '') !== (next.location || '')) {
    changedFields.push('location');
    parts.push(`Local alterado para ${next.location || 'A definir'}`);
  }
  if (prev.title !== next.title || prev.studyId !== next.studyId) {
    changedFields.push('study');
    parts.push(`Estudo/título atualizado para "${next.title}"`);
  }
  if ((prev.minister || '') !== (next.minister || '')) {
    changedFields.push('minister');
    parts.push(`Ministração alterada para ${next.minister || 'A definir'}`);
  }

  if (changedFields.length === 0) return null;
  return {
    id: `chg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    summary: parts.join(' · '),
    changedFields,
  };
}

/**
 * Updates a meeting inside the single CalendarEvent[] source of truth,
 * preserving linked study & monthly theme metadata when rescheduling,
 * logging changes in changeLog, and syncing any linked MeetingStudyPlan's date/month.
 */
export function updateCalendarMeetingWithSync(params: {
  events: CalendarEvent[];
  studies: MeetingStudyPlan[];
  updatedEvent: CalendarEvent;
}): { events: CalendarEvent[]; studies: MeetingStudyPlan[] } {
  const prev = params.events.find((e) => e.id === params.updatedEvent.id);
  const logEntry = prev ? buildMeetingChangeLogEntry(prev, params.updatedEvent) : null;
  const rescheduledFrom =
    prev && prev.date !== params.updatedEvent.date
      ? prev.rescheduledFrom ?? prev.date
      : params.updatedEvent.rescheduledFrom;

  const finalEvent: CalendarEvent = {
    ...params.updatedEvent,
    rescheduledFrom,
    isModified: true,
    changeLog: logEntry
      ? [logEntry, ...(params.updatedEvent.changeLog ?? prev?.changeLog ?? [])].slice(0, 20)
      : params.updatedEvent.changeLog ?? prev?.changeLog,
  };

  const nextEvents = params.events.map((e) => (e.id === finalEvent.id ? finalEvent : e));
  const parsedNext = parseIsoDate(finalEvent.date);

  const nextStudies = params.studies.map((study) => {
    const isLinked =
      (finalEvent.studyId && study.id === finalEvent.studyId) ||
      study.eventId === finalEvent.id;

    if (finalEvent.studyId && study.id !== finalEvent.studyId && study.eventId === finalEvent.id) {
      // Unlink previously attached study if user swapped to another study
      return { ...study, eventId: undefined };
    }
    if (!isLinked) return study;

    return {
      ...study,
      eventId: finalEvent.id,
      date: finalEvent.date,
      year: parsedNext ? parsedNext.year : study.year,
      month: parsedNext ? parsedNext.month : study.month,
      minister: finalEvent.minister || study.minister,
      updatedAt: new Date().toISOString(),
    };
  });

  return { events: nextEvents, studies: nextStudies };
}

/**
 * Reorders studies belonging to a given year/month and normalizes their 1-based order.
 */
export function reorderMonthlyStudies(
  studies: MeetingStudyPlan[],
  year: number,
  month: number,
  studyId: string,
  direction: 'up' | 'down'
): MeetingStudyPlan[] {
  const monthItems = studies
    .filter((s) => s.year === year && s.month === month)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pt-BR'));

  const idx = monthItems.findIndex((s) => s.id === studyId);
  if (idx === -1) return studies;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= monthItems.length) return studies;

  const swapped = [...monthItems];
  const temp = swapped[idx];
  swapped[idx] = swapped[swapIdx];
  swapped[swapIdx] = temp;

  const orderMap = new Map<string, number>();
  swapped.forEach((s, i) => orderMap.set(s.id, i + 1));

  return studies.map((s) => (orderMap.has(s.id) ? { ...s, order: orderMap.get(s.id)! } : s));
}

export function duplicateStudyAsTemplate(
  study: MeetingStudyPlan,
  targetYear: number,
  targetMonth: number,
  nextOrder: number
): MeetingStudyPlan {
  return {
    ...study,
    id: `study-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    year: targetYear,
    month: targetMonth,
    order: nextOrder,
    eventId: undefined,
    date: undefined,
    title: `${study.title} (Cópia)`,
    status: 'rascunho',
    updatedAt: new Date().toISOString(),
  };
}

export function reuseMonthlyThemeTemplate(
  source: MonthlyThemePlan,
  targetYear: number,
  targetMonth: number
): MonthlyThemePlan {
  return {
    ...source,
    id: makeMonthThemeKey(targetYear, targetMonth),
    year: targetYear,
    month: targetMonth,
    status: 'planejamento',
    updatedAt: new Date().toISOString(),
  };
}

export interface PeriodicPreviewItem {
  date: string;
  weekday: string;
  hasConflict: boolean;
  conflictTitle?: string;
  isDuplicate: boolean;
}

export function previewPeriodicMeetings(params: {
  startDate: string;
  frequency: MeetingFrequency;
  customIntervalDays?: number;
  count: number;
  targetYear: number;
  title: string;
  time: string;
  existingEvents: CalendarEvent[];
}): PeriodicPreviewItem[] {
  const dates = generateMeetingDates({
    startDate: params.startDate,
    frequency: params.frequency,
    customIntervalDays: params.customIntervalDays,
    count: params.count,
    targetYear: params.targetYear,
  });

  return dates.map((date) => {
    const check = findMeetingConflicts(params.existingEvents, date, params.time, params.title);
    return {
      date,
      weekday: getWeekdayPtBr(date),
      hasConflict: check.sameDateEvents.length > 0,
      conflictTitle: check.sameDateEvents[0]?.title,
      isDuplicate: check.isExactDuplicate,
    };
  });
}

export type ReportPeriodPreset = 'month' | 'quarter' | 'semester' | 'year' | 'custom';

export interface ReportFilterConfig {
  preset: ReportPeriodPreset;
  year: number;
  month?: number; // 1..12
  quarter?: 1 | 2 | 3 | 4;
  semester?: 1 | 2;
  startDate?: string;
  endDate?: string;
}

export function getReportDateRange(filter: ReportFilterConfig): {
  startDate: string;
  endDate: string;
  label: string;
} {
  const y = filter.year;
  if (filter.preset === 'month') {
    const m = Math.max(1, Math.min(12, filter.month ?? 1));
    const lastDay = new Date(y, m, 0).getDate();
    const meta = MONTHS_2027.find((item) => item.month === m);
    return {
      startDate: toIsoDate(y, m, 1),
      endDate: toIsoDate(y, m, lastDay),
      label: `${meta?.name ?? `Mês ${m}`} de ${y}`,
    };
  }
  if (filter.preset === 'quarter') {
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
  if (filter.preset === 'semester') {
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
  if (filter.preset === 'custom' && filter.startDate && filter.endDate) {
    return {
      startDate: filter.startDate <= filter.endDate ? filter.startDate : filter.endDate,
      endDate: filter.startDate <= filter.endDate ? filter.endDate : filter.startDate,
      label: `${filter.startDate} a ${filter.endDate}`,
    };
  }
  return {
    startDate: `${y}-01-01`,
    endDate: `${y}-12-31`,
    label: `Ano completo ${y}`,
  };
}

export type MemberEngagementStatus =
  | 'regular'
  | 'atencao'
  | 'afastando'
  | 'inativo'
  | 'sem-registro';

export const ENGAGEMENT_STATUS_LABELS: Record<MemberEngagementStatus, string> = {
  regular: 'Regular',
  atencao: 'Em atenção',
  afastando: 'Se afastando',
  inativo: 'Inativo',
  'sem-registro': 'Sem registro',
};

export interface CoupleMeetingHistoryEntry {
  eventId: string;
  date: string;
  title: string;
  category: EventCategory;
  status: PresenceStatus | 'unmarked';
  spouse1Present: boolean;
  spouse2Present: boolean;
  guestsConfirmed: number;
  note?: string;
}

export interface CoupleDetailedParticipation {
  coupleId: string;
  shortName: string;
  fullName: string;
  isLinkedCouple: boolean;
  spouse1Name: string;
  spouse2Name: string;
  spouse1Code: string;
  spouse2Code: string;
  status: CoupleGroupStatus;
  active: boolean;
  joinedDate?: string;
  meetingsEvaluated: number;
  couplePresentCount: number;
  spouse1OnlyCount: number;
  spouse2OnlyCount: number;
  spouse1PresentCount: number;
  spouse2PresentCount: number;
  absentCount: number;
  attendancePct: number;
  spouse1Pct: number;
  spouse2Pct: number;
  consecutiveAbsences: number;
  guestsBroughtCount: number;
  engagementStatus: MemberEngagementStatus;
  needsAttention: boolean;
  attentionReason?: string;
  meetingHistory: CoupleMeetingHistoryEntry[];
}

/**
 * Detailed attendance metrics & meeting-by-meeting history per couple & per individual spouse.
 * Automatically EXCLUDES meetings with status === 'cancelada' and preserves individualization without duplicating records.
 */
export function computeDetailedCoupleParticipation(params: {
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  startDate?: string;
  endDate?: string;
  category?: EventCategory | 'all';
}): CoupleDetailedParticipation[] {
  const eligibleEvents = [...params.events]
    .filter((evt) => {
      if (evt.status === 'cancelada') return false;
      if (params.category && params.category !== 'all' && evt.category !== params.category) {
        return false;
      }
      if (params.startDate && evt.date < params.startDate) return false;
      if (params.endDate && evt.date > params.endDate) return false;
      const rec = params.attendance[evt.id];
      return Boolean(rec?.completed || evt.status === 'realizada');
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  return params.couples.map((couple) => {
    const fallbackNames = splitCoupleSpouseNames(couple.names);
    const { spouse1Code, spouse2Code } = getCoupleSpouseCodes(couple);
    const spouse1Name = couple.spouse1?.name?.trim() || fallbackNames.spouse1Name || couple.names;
    const spouse2Name =
      couple.spouse2?.name?.trim() || (!couple.spouse1 ? fallbackNames.spouse2Name : '');
    const isLinkedCouple = Boolean(spouse1Name && spouse2Name);

    let couplePresentCount = 0;
    let spouse1OnlyCount = 0;
    let spouse2OnlyCount = 0;
    let spouse1PresentCount = 0;
    let spouse2PresentCount = 0;
    let absentCount = 0;
    let consecutiveAbsences = 0;
    let guestsBroughtCount = 0;
    const meetingHistory: CoupleMeetingHistoryEntry[] = [];

    for (const evt of eligibleEvents) {
      const rec = params.attendance[evt.id];
      const ind = rec?.individualPresence?.[couple.id];
      const explicit = getExplicitCouplePresenceStatus(rec, couple.id);
      const guestsConfirmed = (rec?.guests ?? []).filter(
        (g) => g.broughtByCoupleId === couple.id && g.attended === true
      ).length;
      guestsBroughtCount += guestsConfirmed;
      const note = rec?.partialNotes?.[couple.id];

      let entryStatus: PresenceStatus | 'unmarked' = 'unmarked';
      let s1Present = false;
      let s2Present = false;

      if (ind && (ind.spouse1 !== undefined || ind.spouse2 !== undefined)) {
        s1Present = Boolean(ind.spouse1);
        s2Present = isLinkedCouple ? Boolean(ind.spouse2) : false;

        if (!isLinkedCouple) {
          if (s1Present) {
            couplePresentCount++;
            spouse1PresentCount++;
            consecutiveAbsences = 0;
            entryStatus = 'present';
          } else {
            absentCount++;
            consecutiveAbsences++;
            entryStatus = 'absent';
          }
        } else if (s1Present && s2Present) {
          couplePresentCount++;
          spouse1PresentCount++;
          spouse2PresentCount++;
          consecutiveAbsences = 0;
          entryStatus = 'present';
        } else if (s1Present && !s2Present) {
          spouse1OnlyCount++;
          spouse1PresentCount++;
          consecutiveAbsences = 0;
          entryStatus = 'partial';
        } else if (!s1Present && s2Present) {
          spouse2OnlyCount++;
          spouse2PresentCount++;
          consecutiveAbsences = 0;
          entryStatus = 'partial';
        } else {
          absentCount++;
          consecutiveAbsences++;
          entryStatus = 'absent';
        }
      } else if (explicit === 'present') {
        couplePresentCount++;
        spouse1PresentCount++;
        s1Present = true;
        if (isLinkedCouple) {
          spouse2PresentCount++;
          s2Present = true;
        }
        consecutiveAbsences = 0;
        entryStatus = 'present';
      } else if (explicit === 'partial') {
        spouse1OnlyCount++;
        spouse1PresentCount++;
        s1Present = true;
        s2Present = false;
        consecutiveAbsences = 0;
        entryStatus = 'partial';
      } else if (explicit === 'absent') {
        absentCount++;
        consecutiveAbsences++;
        entryStatus = 'absent';
      }

      meetingHistory.push({
        eventId: evt.id,
        date: evt.date,
        title: evt.title,
        category: evt.category,
        status: entryStatus,
        spouse1Present: s1Present,
        spouse2Present: s2Present,
        guestsConfirmed,
        note,
      });
    }

    const attendedAny = couplePresentCount + spouse1OnlyCount + spouse2OnlyCount;
    const marked = attendedAny + absentCount;
    const denom = marked > 0 ? marked : eligibleEvents.length;
    const attendancePct = denom > 0 ? Math.round((attendedAny / denom) * 100) : 0;
    const spouse1Pct = denom > 0 ? Math.round((spouse1PresentCount / denom) * 100) : 0;
    const spouse2Pct =
      isLinkedCouple && denom > 0 ? Math.round((spouse2PresentCount / denom) * 100) : 0;

    const status = getCoupleEffectiveStatus(couple);
    const isEffectivelyActive = couple.active && status !== 'afastado';

    let engagementStatus: MemberEngagementStatus;
    if (!isEffectivelyActive) {
      engagementStatus = 'inativo';
    } else if (marked === 0) {
      engagementStatus = 'sem-registro';
    } else if (consecutiveAbsences >= 2 || (marked >= 2 && attendancePct < 50)) {
      engagementStatus = 'afastando';
    } else if (
      (marked >= 2 && attendancePct < 75) ||
      couple.careProfile?.integrationLevel === 'precisa-cuidado'
    ) {
      engagementStatus = 'atencao';
    } else {
      engagementStatus = 'regular';
    }

    let needsAttention = false;
    let attentionReason: string | undefined;

    if (!isEffectivelyActive) {
      needsAttention = true;
      attentionReason = isLinkedCouple
        ? 'Casal afastado ou inativo'
        : 'Membro afastado ou inativo';
    } else if (couple.careProfile?.integrationLevel === 'precisa-cuidado') {
      needsAttention = true;
      attentionReason = 'Sinalizado para acolhimento pastoral';
    } else if (consecutiveAbsences >= 2) {
      needsAttention = true;
      attentionReason = `${consecutiveAbsences} ausências consecutivas`;
    } else if (marked >= 2 && attendancePct < 60) {
      needsAttention = true;
      attentionReason = `Baixa frequência (${attendancePct}%)`;
    }

    return {
      coupleId: couple.id,
      shortName: getCoupleFirstNames(couple) || couple.names,
      fullName: couple.names,
      isLinkedCouple,
      spouse1Name,
      spouse2Name,
      spouse1Code,
      spouse2Code,
      status,
      active: isEffectivelyActive,
      joinedDate: couple.joinedDate,
      meetingsEvaluated: marked,
      couplePresentCount,
      spouse1OnlyCount,
      spouse2OnlyCount,
      spouse1PresentCount,
      spouse2PresentCount,
      absentCount,
      attendancePct,
      spouse1Pct,
      spouse2Pct,
      consecutiveAbsences,
      guestsBroughtCount,
      engagementStatus,
      needsAttention,
      attentionReason,
      meetingHistory,
    };
  });
}

export interface MonthlyGroupEvolutionPoint {
  month: number;
  monthShort: string;
  monthName: string;
  themeTitle: string;
  plannedMeetings: number;
  completedMeetings: number;
  canceledMeetings: number;
  avgAttendancePct: number;
  avgCouplesPresent: number;
  visitorsCount: number;
  newCouplesCount: number;
  cumulativeCouples: number;
}

function parseJoinedMonthYear(joinedDate?: string): { year: number; month: number } | null {
  if (!joinedDate) return null;
  const trimmed = joinedDate.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (iso) return { year: Number(iso[1]), month: Number(iso[2]) };
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (br) return { year: Number(br[3]), month: Number(br[2]) };
  return null;
}

export function computeMonthlyGroupEvolution(params: {
  year: number;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  monthlyThemes: Record<string, MonthlyThemePlan>;
}): MonthlyGroupEvolutionPoint[] {
  const activeCouples = params.couples.filter((c) => c.active && c.groupStatus !== 'afastado');
  const activeCount = activeCouples.length;
  const activeIds = new Set(activeCouples.map((c) => c.id));

  // Count baseline active couples joined before this year (or without joinedDate)
  let runningCouples = activeCouples.filter((c) => {
    const parsed = parseJoinedMonthYear(c.joinedDate);
    if (!parsed) return true;
    return parsed.year < params.year;
  }).length;

  return MONTHS_2027.map((m) => {
    const key = makeMonthThemeKey(params.year, m.month);
    const themeTitle = params.monthlyThemes[key]?.title || m.theme;
    const monthEvents = params.events.filter((evt) => {
      const p = parseIsoDate(evt.date);
      return p?.year === params.year && p.month === m.month;
    });

    const canceledMeetings = monthEvents.filter((e) => e.status === 'cancelada').length;
    const nonCanceled = monthEvents.filter((e) => e.status !== 'cancelada');
    const completed = nonCanceled.filter(
      (e) => e.status === 'realizada' || Boolean(params.attendance[e.id]?.completed)
    );

    let totalPresent = 0;
    let visitorsCount = 0;
    for (const evt of completed) {
      const rec = params.attendance[evt.id];
      if (!rec) continue;
      totalPresent += rec.presentCoupleIds.filter((id) => activeIds.has(id)).length;
      visitorsCount += countConfirmedGuests(rec);
    }

    const avgCouplesPresent =
      completed.length > 0 ? Math.round((totalPresent / completed.length) * 10) / 10 : 0;
    const avgAttendancePct =
      completed.length > 0 && activeCount > 0
        ? Math.round((totalPresent / (completed.length * activeCount)) * 100)
        : 0;

    const newCouplesCount = activeCouples.filter((c) => {
      const parsed = parseJoinedMonthYear(c.joinedDate);
      return parsed?.year === params.year && parsed.month === m.month;
    }).length;
    runningCouples += newCouplesCount;

    return {
      month: m.month,
      monthShort: m.shortName,
      monthName: m.name,
      themeTitle,
      plannedMeetings: nonCanceled.length,
      completedMeetings: completed.length,
      canceledMeetings,
      avgAttendancePct,
      avgCouplesPresent,
      visitorsCount,
      newCouplesCount,
      cumulativeCouples: Math.max(runningCouples, 0),
    };
  });
}

export interface StrategicNoticeItem {
  id: string;
  date: string;
  title: string;
  detail: string;
  kind: 'aviso' | 'reuniao' | 'aniversario' | 'tema';
  eventId?: string;
}

export interface GuideOverviewMetrics {
  totalCouples: number;
  activeCouples: number;
  activeLinkedCouplesCount: number;
  individualMembersCount: number;
  totalMembersCount: number;
  activeMembersCount: number;
  inactiveMembersCount: number;
  familyMembersCount: number;
  newCouplesCount: number;
  newMembersCount: number;
  visitorCouplesCount: number;
  inactiveCouplesCount: number;
  meetingsThisMonthCompleted: number;
  meetingsThisMonthPlanned: number;
  nextMeeting: CalendarEvent | null;
  upcomingMeetings: CalendarEvent[];
  nextMeetingStudy: MeetingStudyPlan | null;
  averageAttendancePct: number;
  regularCouplesCount: number;
  driftingCouplesCount: number;
  birthdaysThisMonth: BirthdayMember[];
  currentMonth: number;
  currentMonthName: string;
  currentMonthTheme: MonthlyThemePlan | null;
  recentCouples: GroupCouple[];
  attentionCouples: CoupleDetailedParticipation[];
  importantNotices: StrategicNoticeItem[];
}

export function computeGuideOverviewMetrics(params: {
  year: number;
  todayIso: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  birthdays: BirthdayMember[];
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
}): GuideOverviewMetrics {
  const parsedToday = parseIsoDate(params.todayIso);
  const currentMonth = parsedToday?.month ?? 1;
  const monthMeta = MONTHS_2027.find((m) => m.month === currentMonth) ?? MONTHS_2027[0];

  const people = countMembersAndFamily(params.couples);

  const classified = params.couples.map((c) => ({
    couple: c,
    status: getCoupleEffectiveStatus(c),
    isEffectivelyActive: c.active && getCoupleEffectiveStatus(c) !== 'afastado',
  }));

  // Inactive/afastado members are strictly excluded from active counts
  const activeCouples = classified.filter(
    (x) => x.isEffectivelyActive && (x.status === 'ativo' || x.status === 'novo')
  ).length;
  const newEntries = classified.filter((x) => x.isEffectivelyActive && x.status === 'novo');
  const newCouplesCount = newEntries.length;
  const newMembersCount = newEntries.reduce(
    (acc, x) => acc + (x.couple.spouse2?.name?.trim() ? 2 : 1),
    0
  );
  const visitorCouplesCount = classified.filter(
    (x) => x.isEffectivelyActive && x.status === 'visitante'
  ).length;
  const inactiveCouplesCount = classified.filter((x) => !x.isEffectivelyActive).length;

  const nonCanceledEvents = params.events
    .filter((e) => e.status !== 'cancelada')
    .sort((a, b) => a.date.localeCompare(b.date));

  const monthEvents = nonCanceledEvents.filter((e) => {
    const p = parseIsoDate(e.date);
    return p?.year === params.year && p.month === currentMonth;
  });

  const meetingsThisMonthCompleted = monthEvents.filter(
    (e) => e.status === 'realizada' || Boolean(params.attendance[e.id]?.completed)
  ).length;

  const futureUncompleted = nonCanceledEvents.filter(
    (e) => e.date >= params.todayIso && e.status !== 'realizada'
  );
  const fallbackUncompleted = nonCanceledEvents.filter((e) => e.status !== 'realizada');
  const upcomingMeetings = (
    futureUncompleted.length > 0
      ? futureUncompleted
      : fallbackUncompleted.length > 0
        ? fallbackUncompleted
        : nonCanceledEvents
  ).slice(0, 4);

  const nextMeeting = upcomingMeetings[0] ?? null;

  const nextMeetingStudy = nextMeeting
    ? params.studies.find(
        (s) =>
          (nextMeeting.studyId && s.id === nextMeeting.studyId) ||
          s.eventId === nextMeeting.id
      ) ?? null
    : null;

  const detailedCouples = computeDetailedCoupleParticipation({
    couples: params.couples,
    events: params.events,
    attendance: params.attendance,
  });

  // Strictly evaluate attendance averages and engagement using active records only
  const activeDetails = detailedCouples.filter((d) => d.active);
  const evaluated = activeDetails.filter((d) => d.meetingsEvaluated > 0);
  const averageAttendancePct =
    evaluated.length > 0
      ? Math.round(
          evaluated.reduce((acc, item) => acc + item.attendancePct, 0) / evaluated.length
        )
      : 0;

  const regularCouplesCount = activeDetails.filter((d) => d.engagementStatus === 'regular').length;
  const driftingCouplesCount = activeDetails.filter(
    (d) => d.engagementStatus === 'afastando' || d.engagementStatus === 'atencao'
  ).length;

  const birthdaysThisMonth = params.birthdays
    .filter((b) => b.month === currentMonth)
    .sort((a, b) => a.day - b.day || a.name.localeCompare(b.name, 'pt-BR'));

  const currentThemeKey = makeMonthThemeKey(params.year, currentMonth);
  const currentMonthTheme = params.monthlyThemes[currentThemeKey] ?? null;

  const recentCouples = classified
    .filter((x) => x.isEffectivelyActive && (x.status === 'novo' || x.status === 'visitante'))
    .map((x) => x.couple)
    .slice(0, 5);

  // Attention list prioritizes active couples drifting or needing care (excludes already-inactive unless needed)
  const attentionCouples = activeDetails.filter((d) => d.needsAttention).slice(0, 6);

  // Important notices pulled live from existing Calendar meetings, themes, and birthdays
  const importantNotices: StrategicNoticeItem[] = [];
  for (const evt of upcomingMeetings) {
    if (evt.notes?.trim()) {
      importantNotices.push({
        id: `notice-evt-${evt.id}`,
        date: evt.date,
        title: `Aviso · ${evt.title}`,
        detail: evt.notes.trim(),
        kind: 'aviso',
        eventId: evt.id,
      });
    } else if (evt.status === 'adiada') {
      importantNotices.push({
        id: `postponed-evt-${evt.id}`,
        date: evt.date,
        title: `Reunião adiada · ${evt.title}`,
        detail: evt.host ? `Anfitrião: ${evt.host}` : 'Confirmar nova data com o grupo',
        kind: 'reuniao',
        eventId: evt.id,
      });
    }
  }
  if (currentMonthTheme?.guidelines?.trim()) {
    importantNotices.push({
      id: `theme-guide-${currentThemeKey}`,
      date: params.todayIso,
      title: `Direção de ${monthMeta.name}: ${currentMonthTheme.title}`,
      detail: currentMonthTheme.guidelines.trim(),
      kind: 'tema',
    });
  }
  if (birthdaysThisMonth.length > 0) {
    importantNotices.push({
      id: `bday-month-${currentMonth}`,
      date: params.todayIso,
      title: `${birthdaysThisMonth.length} ${
        birthdaysThisMonth.length === 1 ? 'aniversariante' : 'aniversariantes'
      } em ${monthMeta.name}`,
      detail: birthdaysThisMonth
        .slice(0, 4)
        .map((b) => `${pad2(b.day)}/${pad2(b.month)} ${b.name}`)
        .join(' · '),
      kind: 'aniversario',
    });
  }

  return {
    totalCouples: params.couples.length,
    activeCouples,
    activeLinkedCouplesCount: people.activeLinkedCouplesCount,
    individualMembersCount: people.individualMembersCount,
    totalMembersCount: people.spousesCount,
    activeMembersCount: people.activeMembersCount,
    inactiveMembersCount: people.inactiveMembersCount,
    familyMembersCount: people.familyMembersCount,
    newCouplesCount,
    newMembersCount,
    visitorCouplesCount,
    inactiveCouplesCount,
    meetingsThisMonthCompleted,
    meetingsThisMonthPlanned: monthEvents.length,
    nextMeeting,
    upcomingMeetings,
    nextMeetingStudy,
    averageAttendancePct,
    regularCouplesCount,
    driftingCouplesCount,
    birthdaysThisMonth,
    currentMonth,
    currentMonthName: monthMeta.name,
    currentMonthTheme,
    recentCouples,
    attentionCouples,
    importantNotices: importantNotices.slice(0, 5),
  };
}

export interface GuideReportDataset {
  rangeLabel: string;
  startDate: string;
  endDate: string;
  totalCouples: number;
  activeCouples: number;
  inactiveCouples: number;
  newCouplesInPeriod: GroupCouple[];
  meetingsInPeriod: CalendarEvent[];
  completedMeetings: CalendarEvent[];
  canceledMeetings: CalendarEvent[];
  themesWorked: MonthlyThemePlan[];
  studiesConducted: MeetingStudyPlan[];
  birthdaysInPeriod: BirthdayMember[];
  coupleParticipation: CoupleDetailedParticipation[];
  averageAttendancePct: number;
  totalGuestsConfirmed: number;
}

export function computeGuideReportDataset(params: {
  filter: ReportFilterConfig;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  birthdays: BirthdayMember[];
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
}): GuideReportDataset {
  const range = getReportDateRange(params.filter);

  const meetingsInPeriod = params.events
    .filter((e) => e.date >= range.startDate && e.date <= range.endDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  const canceledMeetings = meetingsInPeriod.filter((e) => e.status === 'cancelada');
  const completedMeetings = meetingsInPeriod.filter(
    (e) =>
      e.status !== 'cancelada' &&
      (e.status === 'realizada' || Boolean(params.attendance[e.id]?.completed))
  );

  const startParsed = parseIsoDate(range.startDate) ?? { year: params.filter.year, month: 1, day: 1 };
  const endParsed = parseIsoDate(range.endDate) ?? { year: params.filter.year, month: 12, day: 31 };

  const startMonthKey = startParsed.year * 12 + startParsed.month;
  const endMonthKey = endParsed.year * 12 + endParsed.month;

  const themesWorked = Object.values(params.monthlyThemes)
    .filter((t) => {
      const k = t.year * 12 + t.month;
      return k >= startMonthKey && k <= endMonthKey;
    })
    .sort((a, b) => a.year - b.year || a.month - b.month);

  const studiesConducted = params.studies
    .filter((s) => {
      if (s.date) return s.date >= range.startDate && s.date <= range.endDate;
      const k = s.year * 12 + s.month;
      return k >= startMonthKey && k <= endMonthKey;
    })
    .sort((a, b) => a.year - b.year || a.month - b.month || a.order - b.order);

  const monthsInRange = new Set<number>();
  for (let k = startMonthKey; k <= endMonthKey; k++) {
    const m = ((k - 1) % 12) + 1;
    monthsInRange.add(m);
  }
  const birthdaysInPeriod = params.birthdays
    .filter((b) => monthsInRange.has(b.month))
    .sort((a, b) => a.month - b.month || a.day - b.day);

  const coupleParticipation = computeDetailedCoupleParticipation({
    couples: params.couples,
    events: params.events,
    attendance: params.attendance,
    startDate: range.startDate,
    endDate: range.endDate,
  });

  const evaluated = coupleParticipation.filter((c) => c.active && c.meetingsEvaluated > 0);
  const averageAttendancePct =
    evaluated.length > 0
      ? Math.round(evaluated.reduce((acc, c) => acc + c.attendancePct, 0) / evaluated.length)
      : 0;

  const totalGuestsConfirmed = completedMeetings.reduce(
    (acc, evt) => acc + countConfirmedGuests(params.attendance[evt.id]),
    0
  );

  const newCouplesInPeriod = params.couples.filter((c) => {
    const status = getCoupleEffectiveStatus(c);
    if (!c.active || status === 'afastado') return false;
    if (status === 'novo') return true;
    const p = parseJoinedMonthYear(c.joinedDate);
    if (!p) return false;
    const k = p.year * 12 + p.month;
    return k >= startMonthKey && k <= endMonthKey;
  });

  const activeCouples = params.couples.filter(
    (c) => c.active && c.groupStatus !== 'afastado'
  ).length;

  return {
    rangeLabel: range.label,
    startDate: range.startDate,
    endDate: range.endDate,
    totalCouples: params.couples.length,
    activeCouples,
    inactiveCouples: params.couples.length - activeCouples,
    newCouplesInPeriod,
    meetingsInPeriod,
    completedMeetings,
    canceledMeetings,
    themesWorked,
    studiesConducted,
    birthdaysInPeriod,
    coupleParticipation,
    averageAttendancePct,
    totalGuestsConfirmed,
  };
}


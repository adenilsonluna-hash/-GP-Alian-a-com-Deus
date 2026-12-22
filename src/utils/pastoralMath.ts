import {
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  CoupleCareProfile,
  CoupleIntegrationLevel,
  EventCategory,
  EventRecurrence,
  GroupAction,
  GroupActionCategory,
  GroupCouple,
  IndividualSpousePresence,
  LeadershipConfig,
  LeadershipPerson,
  MeetingFrequency,
  PastoralFollowUpRecord,
} from '../types/calendar';
import { getNextUpcomingBirthdays, parseIsoDate, toIsoDate } from './calendarMath';
import { getExplicitCouplePresenceStatus } from './loyaltyMath';
import { extractFirstName, getCoupleFirstNames, parseFlexibleDayMonth } from './nameFormat';

export const DEFAULT_LEADERSHIP_CONFIG: LeadershipConfig = {
  leaders: [
    {
      id: 'ldr-guia-1',
      role: 'guia',
      name: 'Adenilson de Lima Luna',
      phone: '',
      periodStart: 'Jan/2027',
      isCurrent: true,
      historyNotes: 'Guia responsável pela condução, cuidado pastoral e organização do GP Aliança com Deus.',
    },
    {
      id: 'ldr-aprendiz-1',
      role: 'aprendiz',
      name: 'A definir pelo Guia',
      phone: '',
      periodStart: 'Jan/2027',
      isCurrent: true,
      historyNotes: 'Em preparação e apoio nas reuniões, acolhimento e planejamento das atividades do grupo.',
    },
  ],
  apprenticePermissions: {
    canPlanMeetings: true,
    canAccessCare: true,
    canPlanActions: true,
    canTakeAttendance: true,
  },
  meetingResponsibilitiesNote:
    'Guia conduz o estudo e o cuidado pastoral; Aprendiz apoia na acolhida, louvor, lanche e acompanhamento de visitas.',
};

export const DEFAULT_GROUP_ACTIONS_2027: GroupAction[] = [
  {
    id: 'act-seed-1',
    title: 'Café de acolhimento com novos casais',
    category: 'acolhimento',
    date: '2027-01-30',
    responsible: 'Guia e Aprendiz',
    targetAudience: 'Novos casais do GP',
    objective: 'Fortalecer vínculos iniciais e apresentar a rotina de comunhão do grupo.',
    status: 'planejada',
  },
  {
    id: 'act-seed-2',
    title: 'Momento de oração pelas famílias do grupo',
    category: 'oracao',
    date: '2027-02-13',
    responsible: 'Guia do Grupo',
    targetAudience: 'Todos os casais',
    objective: 'Interceder juntos pelos lares, filhos e propósitos de 2027.',
    status: 'planejada',
  },
];

export const ACTION_CATEGORY_LABELS: Record<GroupActionCategory, string> = {
  visita: 'Visita ao casal',
  comunhao: 'Encontro de comunhão',
  confraternizacao: 'Confraternização',
  oracao: 'Momento de oração',
  acolhimento: 'Ação de acolhimento',
  aniversario: 'Comemoração de aniversário',
  'integracao-familias': 'Integração das famílias',
  'acompanhamento-individual': 'Acompanhamento individual',
};

export const INTEGRATION_LEVEL_LABELS: Record<CoupleIntegrationLevel, string> = {
  integrado: 'Integrado ao grupo',
  'em-aproximacao': 'Em aproximação',
  'novo-casal': 'Novo casal',
  'precisa-cuidado': 'Precisa de acolhimento',
};

/**
 * Computes all calendar-visible BirthdayMember items derived from centralized GroupCouple records.
 * Respects individual `showBirthdayInCalendar` flags for spouse1, spouse2, wedding anniversary,
 * and every child/family member, while preserving standalone (manual) birthdays untouched.
 */
export function syncBirthdaysFromCouples(
  existingBirthdays: BirthdayMember[],
  couples: GroupCouple[]
): BirthdayMember[] {
  const manualOnly = existingBirthdays.filter((b) => !b.sourceCoupleId);
  const derived: BirthdayMember[] = [];

  for (const couple of couples) {
    const coupleShort = getCoupleFirstNames(couple);

    if (couple.spouse1?.name && couple.spouse1.birthDate && couple.spouse1.showBirthdayInCalendar !== false) {
      const dm = parseFlexibleDayMonth(couple.spouse1.birthDate);
      const firstName = extractFirstName(couple.spouse1.name);
      if (dm && firstName) {
        derived.push({
          id: `bday-src-${couple.id}-spouse1`,
          name: firstName,
          day: dm.day,
          month: dm.month,
          kind: 'birthday',
          note: coupleShort ? `Casal: ${coupleShort}` : undefined,
          sourceCoupleId: couple.id,
          sourcePersonKey: 'spouse1',
        });
      }
    }

    if (couple.spouse2?.name && couple.spouse2.birthDate && couple.spouse2.showBirthdayInCalendar !== false) {
      const dm = parseFlexibleDayMonth(couple.spouse2.birthDate);
      const firstName = extractFirstName(couple.spouse2.name);
      if (dm && firstName) {
        derived.push({
          id: `bday-src-${couple.id}-spouse2`,
          name: firstName,
          day: dm.day,
          month: dm.month,
          kind: 'birthday',
          note: coupleShort ? `Casal: ${coupleShort}` : undefined,
          sourceCoupleId: couple.id,
          sourcePersonKey: 'spouse2',
        });
      }
    }

    if (couple.weddingDate && couple.showWeddingInCalendar !== false && coupleShort) {
      const dm = parseFlexibleDayMonth(couple.weddingDate);
      if (dm) {
        derived.push({
          id: `bday-src-${couple.id}-wedding`,
          name: coupleShort,
          day: dm.day,
          month: dm.month,
          kind: 'anniversary',
          note: 'Aniversário de casamento',
          sourceCoupleId: couple.id,
          sourcePersonKey: 'wedding',
        });
      }
    }

    for (const member of couple.familyMembers ?? []) {
      if (!member.showBirthdayInCalendar || !member.name.trim() || !member.birthDate) continue;
      const dm = parseFlexibleDayMonth(member.birthDate);
      const firstName = extractFirstName(member.name);
      if (dm && firstName) {
        const relLabel = member.relationship.trim() || 'Familiar';
        derived.push({
          id: `bday-src-${couple.id}-family-${member.id}`,
          name: firstName,
          day: dm.day,
          month: dm.month,
          kind: 'birthday',
          note: coupleShort ? `${relLabel} · ${coupleShort}` : relLabel,
          sourceCoupleId: couple.id,
          sourcePersonKey: `family:${member.id}`,
        });
      }
    }
  }

  // Avoid keeping a stale manual duplicate if an identical couple-derived birthday now exists
  const derivedKeys = new Set(
    derived.map((d) => `${d.kind ?? 'birthday'}:${d.name.toLowerCase()}:${d.day}/${d.month}`)
  );
  const dedupedManual = manualOnly.filter(
    (m) => !derivedKeys.has(`${m.kind ?? 'birthday'}:${extractFirstName(m.name).toLowerCase()}:${m.day}/${m.month}`)
  );

  return [...dedupedManual, ...derived];
}

/** Counts total people in the centralized directory (spouses + children/family members) */
export function countMembersAndFamily(couples: GroupCouple[]): {
  couplesCount: number;
  activeCouplesCount: number;
  inactiveCouplesCount: number;
  linkedCouplesCount: number;
  activeLinkedCouplesCount: number;
  individualMembersCount: number;
  spousesCount: number;
  activeMembersCount: number;
  inactiveMembersCount: number;
  familyMembersCount: number;
  totalPeopleCount: number;
} {
  let spousesCount = 0;
  let activeMembersCount = 0;
  let inactiveMembersCount = 0;
  let familyMembersCount = 0;
  let activeCouplesCount = 0;
  let linkedCouplesCount = 0;
  let activeLinkedCouplesCount = 0;
  let individualMembersCount = 0;

  for (const couple of couples) {
    const isEffectiveActive = couple.active && couple.groupStatus !== 'afastado';
    if (isEffectiveActive) {
      activeCouplesCount += 1;
    }

    let memberCountInRecord = 1;
    let isLinked = false;
    if (couple.spouse1?.name?.trim() && couple.spouse2?.name?.trim()) {
      memberCountInRecord = 2;
      isLinked = true;
    } else if (couple.spouse1?.name?.trim() || couple.spouse2?.name?.trim()) {
      memberCountInRecord = 1;
      isLinked = false;
    } else if (couple.names.includes(' e ') || couple.names.includes('&')) {
      memberCountInRecord = 2;
      isLinked = true;
    }

    if (isLinked) {
      linkedCouplesCount += 1;
      if (isEffectiveActive) activeLinkedCouplesCount += 1;
    } else {
      individualMembersCount += 1;
    }

    spousesCount += memberCountInRecord;
    if (isEffectiveActive) {
      activeMembersCount += memberCountInRecord;
    } else {
      inactiveMembersCount += memberCountInRecord;
    }
    familyMembersCount += couple.familyMembers?.length ?? 0;
  }

  return {
    couplesCount: couples.length,
    activeCouplesCount,
    inactiveCouplesCount: couples.length - activeCouplesCount,
    linkedCouplesCount,
    activeLinkedCouplesCount,
    individualMembersCount,
    spousesCount,
    activeMembersCount,
    inactiveMembersCount,
    familyMembersCount,
    totalPeopleCount: spousesCount + familyMembersCount,
  };
}

export interface CoupleAttendanceInsight {
  coupleId: string;
  shortName: string;
  fullName: string;
  completedMeetings: number;
  presentCount: number;
  partialCount: number;
  absentCount: number;
  attendanceRatePct: number;
  consecutiveAbsences: number;
  needsOutreach: boolean;
  outreachReason?: string;
}

/**
 * Computes per-couple attendance history, rate, and pastoral outreach alerts
 * across completed meetings (optionally scoped by quarter/month).
 */
export function computeCoupleAttendanceInsights(
  couples: GroupCouple[],
  events: CalendarEvent[],
  attendance: AttendanceMap,
  scope: { quarter?: 'all' | 1 | 2 | 3 | 4; month?: number | 'all' } = {}
): CoupleAttendanceInsight[] {
  const sortedCompletedEvents = [...events]
    .filter((evt) => {
      if (evt.status === 'cancelada') return false;
      const rec = attendance[evt.id];
      if (!rec?.completed) return false;
      const parsed = parseIsoDate(evt.date);
      if (!parsed) return false;
      if (scope.month && scope.month !== 'all' && parsed.month !== scope.month) return false;
      if (scope.quarter && scope.quarter !== 'all') {
        const q = Math.ceil(parsed.month / 3) as 1 | 2 | 3 | 4;
        if (q !== scope.quarter) return false;
      }
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  return couples
    .filter((c) => c.active && c.groupStatus !== 'afastado')
    .map((couple) => {
      let presentCount = 0;
      let partialCount = 0;
      let absentCount = 0;
      let consecutiveAbsences = 0;

      for (const evt of sortedCompletedEvents) {
        const status = getExplicitCouplePresenceStatus(attendance[evt.id], couple.id);
        if (status === 'present') {
          presentCount++;
          consecutiveAbsences = 0;
        } else if (status === 'partial') {
          partialCount++;
          consecutiveAbsences = 0;
        } else if (status === 'absent') {
          absentCount++;
          consecutiveAbsences++;
        }
      }

      const completedMeetings = sortedCompletedEvents.length;
      const markedMeetings = presentCount + partialCount + absentCount;
      const attended = presentCount + partialCount;
      const attendanceRatePct =
        markedMeetings > 0 ? Math.round((attended / markedMeetings) * 100) : 0;

      let needsOutreach = false;
      let outreachReason: string | undefined;

      if (couple.careProfile?.integrationLevel === 'precisa-cuidado') {
        needsOutreach = true;
        outreachReason = 'Marcado para acolhimento pastoral';
      } else if (consecutiveAbsences >= 2) {
        needsOutreach = true;
        outreachReason = `${consecutiveAbsences} ausências seguidas`;
      } else if (completedMeetings >= 3 && attendanceRatePct < 60) {
        needsOutreach = true;
        outreachReason = `Frequência de ${attendanceRatePct}% no período`;
      }

      return {
        coupleId: couple.id,
        shortName: getCoupleFirstNames(couple),
        fullName: couple.names,
        completedMeetings,
        presentCount,
        partialCount,
        absentCount,
        attendanceRatePct,
        consecutiveAbsences,
        needsOutreach,
        outreachReason,
      };
    });
}

/** Updates individual spouse attendance within a meeting record */
export function setIndividualSpousePresence(
  attendance: AttendanceMap,
  eventId: string,
  coupleId: string,
  patch: IndividualSpousePresence
): AttendanceMap {
  const existing = attendance[eventId] ?? {
    eventId,
    presentCoupleIds: [],
    coupleStatuses: {},
    individualPresence: {},
    partialNotes: {},
    bonusAwards: {},
    guests: [],
    visitorsCount: 0,
    completed: false,
  };

  const currentInd = existing.individualPresence?.[coupleId] ?? {};
  const nextInd: IndividualSpousePresence = {
    ...currentInd,
    ...patch,
  };

  const s1 = Boolean(nextInd.spouse1);
  const s2 = Boolean(nextInd.spouse2);
  const nextStatus = s1 && s2 ? 'present' : s1 || s2 ? 'partial' : 'absent';

  const presentSet = new Set(existing.presentCoupleIds);
  if (nextStatus === 'present' || nextStatus === 'partial') {
    presentSet.add(coupleId);
  } else {
    presentSet.delete(coupleId);
  }

  return {
    ...attendance,
    [eventId]: {
      ...existing,
      presentCoupleIds: Array.from(presentSet),
      coupleStatuses: {
        ...(existing.coupleStatuses ?? {}),
        [coupleId]: nextStatus,
      },
      individualPresence: {
        ...(existing.individualPresence ?? {}),
        [coupleId]: nextInd,
      },
      completed: presentSet.size > 0 ? true : existing.completed,
    },
  };
}

function addDaysIso(isoDate: string, days: number, targetYear?: number): string | null {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return null;
  const expectedYear = targetYear ?? parsed.year;
  const d = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + days));
  const y = d.getUTCFullYear();
  if (y !== expectedYear) return null;
  return toIsoDate(y, d.getUTCMonth() + 1, d.getUTCDate());
}

function addMonthsClampedForYear(isoDate: string, monthsToAdd: number): string | null {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return null;
  const targetMonthIndex = parsed.month - 1 + monthsToAdd;
  if (targetMonthIndex < 0 || targetMonthIndex > 11) return null;
  const targetMonth = targetMonthIndex + 1;
  const lastDay = new Date(parsed.year, targetMonth, 0).getDate();
  const clampedDay = Math.min(parsed.day, lastDay);
  return toIsoDate(parsed.year, targetMonth, clampedDay);
}

/**
 * Generates meeting ISO dates within the startDate's year (or optional targetYear)
 * according to meeting frequency: weekly, biweekly, monthly, or custom N days.
 */
export function generateMeetingDates(params: {
  startDate: string;
  frequency: MeetingFrequency;
  customIntervalDays?: number;
  count: number;
  targetYear?: number;
}): string[] {
  const safeCount = Math.max(1, Math.min(52, Math.round(params.count)));
  const parsed = parseIsoDate(params.startDate);
  if (!parsed) return [];
  if (params.targetYear !== undefined && parsed.year !== params.targetYear) return [];
  if (parsed.year < 2000 || parsed.year > 2099) return [];

  const dates: string[] = [params.startDate];
  for (let i = 1; i < safeCount; i++) {
    let next: string | null = null;
    if (params.frequency === 'weekly') {
      next = addDaysIso(params.startDate, i * 7, parsed.year);
    } else if (params.frequency === 'biweekly') {
      next = addDaysIso(params.startDate, i * 14, parsed.year);
    } else if (params.frequency === 'monthly') {
      next = addMonthsClampedForYear(params.startDate, i);
    } else {
      const interval = Math.max(1, Math.min(90, Math.round(params.customIntervalDays ?? 15)));
      next = addDaysIso(params.startDate, i * interval, parsed.year);
    }
    if (!next) break;
    dates.push(next);
  }
  return dates;
}

/**
 * Generates event ISO dates within startDate's year (or optional targetYear)
 * for Section 6 recurrences: once, monthly, bimonthly, quarterly, annual, or specific quarter (q1..q4).
 */
export function generateRecurrentEventDates(
  startDate: string,
  recurrence: EventRecurrence,
  targetYear?: number
): string[] {
  const parsed = parseIsoDate(startDate);
  if (!parsed) return [];
  if (targetYear !== undefined && parsed.year !== targetYear) return [];
  if (parsed.year < 2000 || parsed.year > 2099) return [];
  const year = parsed.year;

  if (recurrence === 'once' || recurrence === 'annual') {
    return [startDate];
  }

  if (recurrence === 'monthly' || recurrence === 'bimonthly' || recurrence === 'quarterly') {
    const step = recurrence === 'monthly' ? 1 : recurrence === 'bimonthly' ? 2 : 3;
    const dates: string[] = [];
    for (let m = parsed.month; m <= 12; m += step) {
      const lastDay = new Date(year, m, 0).getDate();
      dates.push(toIsoDate(year, m, Math.min(parsed.day, lastDay)));
    }
    return dates;
  }

  const quarterMonths: Record<'q1' | 'q2' | 'q3' | 'q4', number[]> = {
    q1: [1, 2, 3],
    q2: [4, 5, 6],
    q3: [7, 8, 9],
    q4: [10, 11, 12],
  };

  const targetMonths = quarterMonths[recurrence];
  return targetMonths.map((m) => {
    const lastDay = new Date(year, m, 0).getDate();
    return toIsoDate(year, m, Math.min(parsed.day, lastDay));
  });
}

export const RECURRENCE_LABELS: Record<EventRecurrence, string> = {
  once: 'Evento único',
  monthly: 'Mensal',
  bimonthly: 'A cada 2 meses',
  quarterly: 'Trimestral',
  annual: 'Anual',
  q1: '1º trimestre (Jan–Mar)',
  q2: '2º trimestre (Abr–Jun)',
  q3: '3º trimestre (Jul–Set)',
  q4: '4º trimestre (Out–Dez)',
};

export const MEETING_FREQUENCY_LABELS: Record<MeetingFrequency, string> = {
  weekly: 'Semanal',
  biweekly: 'Quinzenal (15 dias)',
  monthly: 'Mensal (30 dias)',
  custom: 'Personalizada',
};

export function buildGeneratedCalendarEvents(params: {
  dates: string[];
  category: EventCategory;
  label: string;
  title: string;
  time: string;
  location: string;
  host: string;
  minister?: string;
  guideName?: string;
  apprenticeName?: string;
  verseRef?: string;
  verseText?: string;
  snack?: string;
  specialActivity?: string;
  notes?: string;
  recurrenceTag?: string;
  existingEvents: CalendarEvent[];
}): CalendarEvent[] {
  const existingKeys = new Set(
    params.existingEvents.map((e) => `${e.date}::${e.title.trim().toLowerCase()}`)
  );
  const stamp = Date.now();
  const created: CalendarEvent[] = [];

  params.dates.forEach((date, idx) => {
    const key = `${date}::${params.title.trim().toLowerCase()}`;
    if (existingKeys.has(key)) return;
    existingKeys.add(key);

    created.push({
      id: `evt-plan-${stamp}-${idx}`,
      date,
      category: params.category,
      label: params.label.trim() || 'Reunião do GP',
      title: params.title.trim(),
      time: params.time.trim() || '20:00',
      location: params.location.trim() || 'A definir pelo grupo',
      host: params.host.trim(),
      minister: params.minister?.trim() || undefined,
      guideName: params.guideName?.trim() || undefined,
      apprenticeName: params.apprenticeName?.trim() || undefined,
      verseRef: params.verseRef?.trim() || undefined,
      verseText: params.verseText?.trim() || undefined,
      snack: params.snack?.trim() || undefined,
      specialActivity: params.specialActivity?.trim() || undefined,
      recurrenceTag: params.recurrenceTag,
      notes: params.notes?.trim() || '',
      checklist: [
        { id: `chk-${stamp}-${idx}-1`, text: 'Confirmar casal anfitrião e endereço', done: false },
        { id: `chk-${stamp}-${idx}-2`, text: 'Enviar lembrete no grupo', done: false },
      ],
      isCustom: true,
    });
  });

  return created;
}

export function getCurrentLeaders(config: LeadershipConfig): {
  guia?: LeadershipPerson;
  aprendiz?: LeadershipPerson;
} {
  const guia =
    config.leaders.find((l) => l.role === 'guia' && l.isCurrent) ??
    config.leaders.find((l) => l.role === 'guia');
  const aprendiz =
    config.leaders.find((l) => l.role === 'aprendiz' && l.isCurrent) ??
    config.leaders.find((l) => l.role === 'aprendiz');
  return { guia, aprendiz };
}

export function upsertCoupleCareRecord(
  couple: GroupCouple,
  record: Omit<PastoralFollowUpRecord, 'id'>
): GroupCouple {
  const currentCare: CoupleCareProfile = couple.careProfile ?? {
    integrationLevel: 'integrado',
    records: [],
  };
  const nextRecord: PastoralFollowUpRecord = {
    ...record,
    id: `care-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  };
  return {
    ...couple,
    careProfile: {
      ...currentCare,
      records: [nextRecord, ...currentCare.records].sort((a, b) => b.date.localeCompare(a.date)),
    },
  };
}

export interface GuideDashboardSummary {
  couplesCount: number;
  activeCouplesCount: number;
  totalPeopleCount: number;
  familyMembersCount: number;
  upcomingBirthdays: ReturnType<typeof getNextUpcomingBirthdays>;
  upcomingMeetings: CalendarEvent[];
  totalPresences: number;
  totalAbsences: number;
  attendanceRatePct: number;
  scheduledEventsCount: number;
  pendingCareCount: number;
  pendingCareItems: Array<{ coupleId: string; coupleShortName: string; record: PastoralFollowUpRecord }>;
  outreachAlerts: CoupleAttendanceInsight[];
  actionsPlannedCount: number;
  actionsCompletedCount: number;
  actionsPendingCount: number;
  currentGuia?: LeadershipPerson;
  currentAprendiz?: LeadershipPerson;
}

export function computeGuideDashboardSummary(params: {
  couples: GroupCouple[];
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  attendance: AttendanceMap;
  actions: GroupAction[];
  leadership: LeadershipConfig;
  todayIso: string;
}): GuideDashboardSummary {
  const people = countMembersAndFamily(params.couples);
  const parsedToday = parseIsoDate(params.todayIso) ?? { year: 2027, month: 1, day: 1 };
  const upcomingBirthdays = getNextUpcomingBirthdays(
    params.birthdays,
    parsedToday.month,
    parsedToday.day,
    5,
    parsedToday.year
  );

  const sortedEvents = [...params.events].sort((a, b) => a.date.localeCompare(b.date));
  const futureEvents = sortedEvents.filter((e) => e.date >= params.todayIso);
  const upcomingMeetings = (futureEvents.length > 0 ? futureEvents : sortedEvents).slice(0, 4);

  const insights = computeCoupleAttendanceInsights(
    params.couples,
    params.events,
    params.attendance
  );

  let totalPresences = 0;
  let totalAbsences = 0;
  for (const item of insights) {
    totalPresences += item.presentCount + item.partialCount;
    totalAbsences += item.absentCount;
  }
  const totalSlots = totalPresences + totalAbsences;
  const attendanceRatePct = totalSlots > 0 ? Math.round((totalPresences / totalSlots) * 100) : 0;

  const pendingCareItems: GuideDashboardSummary['pendingCareItems'] = [];
  for (const couple of params.couples) {
    const shortName = getCoupleFirstNames(couple);
    for (const rec of couple.careProfile?.records ?? []) {
      if (rec.status === 'pendente' || rec.status === 'planejada') {
        pendingCareItems.push({ coupleId: couple.id, coupleShortName: shortName, record: rec });
      }
    }
  }
  pendingCareItems.sort((a, b) => a.record.date.localeCompare(b.record.date));

  const outreachAlerts = insights.filter((i) => i.needsOutreach);
  const actionsPlannedCount = params.actions.filter((a) => a.status === 'planejada').length;
  const actionsCompletedCount = params.actions.filter((a) => a.status === 'realizada').length;
  const actionsPendingCount = params.actions.filter((a) => a.status === 'pendente').length;

  const { guia, aprendiz } = getCurrentLeaders(params.leadership);

  return {
    couplesCount: people.couplesCount,
    activeCouplesCount: people.activeCouplesCount,
    totalPeopleCount: people.totalPeopleCount,
    familyMembersCount: people.familyMembersCount,
    upcomingBirthdays,
    upcomingMeetings,
    totalPresences,
    totalAbsences,
    attendanceRatePct,
    scheduledEventsCount: params.events.length,
    pendingCareCount: pendingCareItems.length,
    pendingCareItems: pendingCareItems.slice(0, 6),
    outreachAlerts,
    actionsPlannedCount,
    actionsCompletedCount,
    actionsPendingCount,
    currentGuia: guia,
    currentAprendiz: aprendiz,
  };
}

export interface LeadershipMemberOption {
  /** Unique key: 'couple:<id>' | 'spouse1:<id>' | 'spouse2:<id>' */
  key: string;
  coupleId: string;
  group: 'couple' | 'individual';
  /** Concise dropdown label */
  label: string;
  /** Stored leader display name */
  name: string;
  /** Auto-filled phone from the couple record */
  phone: string;
}

/**
 * Builds selectable group member options (both couples and individual spouses)
 * from active records in the centralized Membros registry so the Guia can
 * assign any member as Líder (Guia do Grupo) or Aprendiz.
 */
export function buildLeadershipMemberOptions(couples: GroupCouple[]): LeadershipMemberOption[] {
  const activeCouples = couples.filter((c) => c.active);
  const coupleOptions: LeadershipMemberOption[] = [];
  const individualOptions: LeadershipMemberOption[] = [];

  for (const couple of activeCouples) {
    const coupleDisplay = getCoupleFirstNames(couple) || couple.names.trim();
    const phone = couple.phone?.trim() ?? '';

    if (coupleDisplay) {
      coupleOptions.push({
        key: `couple:${couple.id}`,
        coupleId: couple.id,
        group: 'couple',
        label: coupleDisplay,
        name: coupleDisplay,
        phone,
      });
    }

    const s1Name = couple.spouse1?.name?.trim();
    if (s1Name) {
      individualOptions.push({
        key: `spouse1:${couple.id}`,
        coupleId: couple.id,
        group: 'individual',
        label: coupleDisplay ? `${s1Name} (${coupleDisplay})` : s1Name,
        name: s1Name,
        phone,
      });
    }

    const s2Name = couple.spouse2?.name?.trim();
    if (s2Name) {
      individualOptions.push({
        key: `spouse2:${couple.id}`,
        coupleId: couple.id,
        group: 'individual',
        label: coupleDisplay ? `${s2Name} (${coupleDisplay})` : s2Name,
        name: s2Name,
        phone,
      });
    }
  }

  return [...coupleOptions, ...individualOptions];
}


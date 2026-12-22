import {
  AnalyticsQuarterFilter,
  AttendanceMap,
  AttendanceRecord,
  BirthdayMember,
  CalendarEvent,
  CoupleSpouseInfo,
  GroupCouple,
  LoyaltyBonusItem,
  LoyaltyConfig,
  MeetingGuest,
  PresenceStatus,
} from '../types/calendar';
import {
  countConfirmedGuests,
  filterEventsByAnalyticsQuarter,
  isGuestConfirmedPresent,
} from './analyticsMath';
import {
  BirthDateFormatMode,
  buildCoupleDisplayName,
  detectBirthDateMode,
  extractFirstName,
  formatBirthDateBr,
  formatBirthDateByMode,
  formatBirthdayMemberShort,
  formatBirthdayNoteShort,
  formatCoupleBirthdaysShort,
  formatDayMonthInput,
  formatFirstNamesDisplay,
  formatFullBirthDateBr,
  formatFullDateInput,
  getCoupleFirstNames,
  parseFlexibleBirthDate,
  parseFlexibleDayMonth,
  parseFullBirthDate,
} from './nameFormat';

export type { BirthDateFormatMode };
export {
  buildCoupleDisplayName,
  detectBirthDateMode,
  extractFirstName,
  formatBirthDateBr,
  formatBirthDateByMode,
  formatBirthdayMemberShort,
  formatBirthdayNoteShort,
  formatCoupleBirthdaysShort,
  formatDayMonthInput,
  formatFirstNamesDisplay,
  formatFullBirthDateBr,
  formatFullDateInput,
  getCoupleFirstNames,
  parseFlexibleBirthDate,
  parseFlexibleDayMonth,
  parseFullBirthDate,
};
export { countConfirmedGuests, isGuestConfirmedPresent };

export const PUNCTUALITY_BONUS_ID = 'bonus-punctuality';

export const DEFAULT_PUNCTUALITY_ITEM: LoyaltyBonusItem = {
  id: PUNCTUALITY_BONUS_ID,
  label: 'Pontualidade',
  points: 1,
  description: 'Casal chegou no horário combinado do encontro',
  active: true,
};

export const DEFAULT_LOYALTY_CONFIG: LoyaltyConfig = {
  countPresence: true,
  countPartial: true,
  countGuests: true,
  presencePoints: 1,
  partialPresencePoints: 1,
  guestPoints: 1,
  bonusItems: [
    { ...DEFAULT_PUNCTUALITY_ITEM },
    {
      id: 'bonus-host',
      label: 'Anfitrião do encontro',
      points: 2,
      description: 'Casal que recebeu o grupo em casa ou organizou o espaço',
      active: true,
    },
    {
      id: 'bonus-devotional',
      label: 'Leitura / Devocional',
      points: 1,
      description: 'Participação ativa na leitura bíblica ou estudo do mês',
      active: true,
    },
    {
      id: 'bonus-hospitality',
      label: 'Lanche / Contribuição',
      points: 1,
      description: 'Colaborou com lanche, café ou apoio na comunhão',
      active: true,
    },
  ],
};

export function ensurePunctualityBonusItem(config: LoyaltyConfig): LoyaltyConfig {
  const hasPunctuality = config.bonusItems.some(
    (item) =>
      item.id === PUNCTUALITY_BONUS_ID ||
      item.label.trim().toLowerCase() === 'pontualidade'
  );
  if (hasPunctuality) return config;
  return {
    ...config,
    bonusItems: [{ ...DEFAULT_PUNCTUALITY_ITEM }, ...config.bonusItems],
  };
}

export function getPunctualityRule(config: LoyaltyConfig): LoyaltyBonusItem {
  const found = config.bonusItems.find(
    (item) =>
      item.id === PUNCTUALITY_BONUS_ID ||
      item.label.trim().toLowerCase() === 'pontualidade'
  );
  return found ?? { ...DEFAULT_PUNCTUALITY_ITEM };
}

export function updatePunctualityRule(
  config: LoyaltyConfig,
  patch: { points?: number; active?: boolean }
): LoyaltyConfig {
  const normalized = ensurePunctualityBonusItem(config);
  return {
    ...normalized,
    bonusItems: normalized.bonusItems.map((item) => {
      const isMatch =
        item.id === PUNCTUALITY_BONUS_ID ||
        item.label.trim().toLowerCase() === 'pontualidade';
      if (!isMatch) return item;
      return {
        ...item,
        ...(patch.points !== undefined
          ? { points: Math.max(0, Math.min(20, Math.round(patch.points))) }
          : {}),
        ...(patch.active !== undefined ? { active: patch.active } : {}),
      };
    }),
  };
}

export interface CoupleLoyaltySummary {
  coupleId: string;
  names: string;
  shortName: string;
  birthdaysShort?: string;
  presentCount: number;
  partialCount: number;
  guestsBroughtCount: number;
  presencePoints: number;
  guestPoints: number;
  bonusPoints: number;
  roletaPoints?: number;
  totalPoints: number;
}

export function extractBirthdaysFromCouple(
  couple: Pick<GroupCouple, 'names' | 'spouse1' | 'spouse2' | 'weddingDate'>
): Omit<BirthdayMember, 'id'>[] {
  const result: Omit<BirthdayMember, 'id'>[] = [];
  const coupleShort = getCoupleFirstNames(couple);

  const addSpouse = (spouse?: CoupleSpouseInfo) => {
    const firstName = extractFirstName(spouse?.name);
    if (!firstName) return;
    const dm = parseFlexibleDayMonth(spouse?.birthDate);
    if (!dm) return;
    result.push({
      name: firstName,
      day: dm.day,
      month: dm.month,
      kind: 'birthday',
      note: coupleShort ? `Casal: ${coupleShort}` : undefined,
    });
  };

  addSpouse(couple.spouse1);
  addSpouse(couple.spouse2);

  const weddingDm = parseFlexibleDayMonth(couple.weddingDate);
  if (weddingDm && coupleShort) {
    result.push({
      name: coupleShort,
      day: weddingDm.day,
      month: weddingDm.month,
      kind: 'anniversary',
      note: 'Aniversário de casamento',
    });
  }

  return result;
}

export function mergeCoupleBirthdays(
  existing: BirthdayMember[],
  couple: Pick<GroupCouple, 'names' | 'spouse1' | 'spouse2' | 'weddingDate'>
): BirthdayMember[] {
  const extracted = extractBirthdaysFromCouple(couple);
  if (extracted.length === 0) return existing;

  const next = [...existing];
  let seq = 0;

  for (const item of extracted) {
    const normalizedShort = item.name.toLowerCase();
    const existingIdx = next.findIndex((m) => {
      if ((m.kind ?? 'birthday') !== (item.kind ?? 'birthday')) return false;
      const existingShort = formatFirstNamesDisplay(m.name).toLowerCase();
      if (existingShort !== normalizedShort) return false;
      // Avoid merging two different people who share the same first name unless note/date matches
      if (item.kind === 'anniversary') return true;
      const sameDate = m.day === item.day && m.month === item.month;
      const sameCoupleNote =
        Boolean(item.note) &&
        formatBirthdayNoteShort(m.note)?.toLowerCase() === item.note?.toLowerCase();
      return sameDate || sameCoupleNote;
    });

    if (existingIdx >= 0) {
      next[existingIdx] = {
        ...next[existingIdx],
        name: item.name,
        day: item.day,
        month: item.month,
        note: item.note ?? next[existingIdx].note,
      };
    } else {
      seq++;
      next.push({
        ...item,
        id: `bday-cpl-${Date.now()}-${seq}`,
      });
    }
  }

  return next;
}

export function getExplicitCouplePresenceStatus(
  record: AttendanceRecord | undefined,
  coupleId: string
): PresenceStatus | null {
  if (!record) return null;
  const explicit = record.coupleStatuses?.[coupleId];
  if (explicit === 'present' || explicit === 'partial' || explicit === 'absent') {
    return explicit;
  }
  return record.presentCoupleIds.includes(coupleId) ? 'present' : null;
}

export function getCouplePresenceStatus(
  record: AttendanceRecord | undefined,
  coupleId: string
): PresenceStatus {
  return getExplicitCouplePresenceStatus(record, coupleId) ?? 'absent';
}

export function setCouplePresenceStatus(
  attendance: AttendanceMap,
  eventId: string,
  coupleId: string,
  status: PresenceStatus,
  partialNote?: string
): AttendanceMap {
  const existing: AttendanceRecord = attendance[eventId] ?? {
    eventId,
    presentCoupleIds: [],
    coupleStatuses: {},
    partialNotes: {},
    bonusAwards: {},
    guests: [],
    visitorsCount: 0,
    completed: false,
  };

  const nextStatuses: Record<string, PresenceStatus> = {
    ...(existing.coupleStatuses ?? {}),
    [coupleId]: status,
  };

  const presentSet = new Set(existing.presentCoupleIds);
  if (status === 'present' || status === 'partial') {
    presentSet.add(coupleId);
  } else {
    presentSet.delete(coupleId);
  }

  const nextPartialNotes = { ...(existing.partialNotes ?? {}) };
  if (status === 'partial' && partialNote !== undefined) {
    const trimmed = partialNote.trim();
    if (trimmed) nextPartialNotes[coupleId] = trimmed;
    else delete nextPartialNotes[coupleId];
  } else if (status !== 'partial') {
    delete nextPartialNotes[coupleId];
  }

  const nextBonusAwards = { ...(existing.bonusAwards ?? {}) };
  if (status === 'absent') {
    delete nextBonusAwards[coupleId];
  }

  const nextPresentIds = Array.from(presentSet);
  const hasAnyFilled =
    Object.keys(nextStatuses).length > 0 ||
    nextPresentIds.length > 0 ||
    countConfirmedGuests(existing) > 0;

  return {
    ...attendance,
    [eventId]: {
      ...existing,
      presentCoupleIds: nextPresentIds,
      coupleStatuses: nextStatuses,
      partialNotes: nextPartialNotes,
      bonusAwards: nextBonusAwards,
      completed: hasAnyFilled ? true : existing.completed,
    },
  };
}

export function clearCouplePresenceStatus(
  attendance: AttendanceMap,
  eventId: string,
  coupleId: string
): AttendanceMap {
  const existing = attendance[eventId];
  if (!existing) return attendance;

  const nextStatuses = { ...(existing.coupleStatuses ?? {}) };
  delete nextStatuses[coupleId];

  const nextPresentIds = existing.presentCoupleIds.filter((id) => id !== coupleId);

  const nextPartialNotes = { ...(existing.partialNotes ?? {}) };
  delete nextPartialNotes[coupleId];

  const nextIndividual = { ...(existing.individualPresence ?? {}) };
  delete nextIndividual[coupleId];

  const nextBonusAwards = { ...(existing.bonusAwards ?? {}) };
  delete nextBonusAwards[coupleId];

  const hasAnyRemaining =
    Object.keys(nextStatuses).length > 0 ||
    nextPresentIds.length > 0 ||
    countConfirmedGuests(existing) > 0;

  return {
    ...attendance,
    [eventId]: {
      ...existing,
      presentCoupleIds: nextPresentIds,
      coupleStatuses: nextStatuses,
      partialNotes: nextPartialNotes,
      individualPresence: nextIndividual,
      bonusAwards: nextBonusAwards,
      completed: hasAnyRemaining ? existing.completed : false,
    },
  };
}

export function clearEventAttendance(
  attendance: AttendanceMap,
  eventId: string
): AttendanceMap {
  const next = { ...attendance };
  delete next[eventId];
  return next;
}

export function toggleCoupleBonusItem(
  attendance: AttendanceMap,
  eventId: string,
  coupleId: string,
  bonusItemId: string
): AttendanceMap {
  const existing: AttendanceRecord = attendance[eventId] ?? {
    eventId,
    presentCoupleIds: [],
    coupleStatuses: {},
    partialNotes: {},
    bonusAwards: {},
    guests: [],
    visitorsCount: 0,
    completed: false,
  };

  const currentForCouple = existing.bonusAwards?.[coupleId] ?? [];
  const exists = currentForCouple.includes(bonusItemId);
  const nextForCouple = exists
    ? currentForCouple.filter((id) => id !== bonusItemId)
    : [...currentForCouple, bonusItemId];

  const nextBonusAwards = {
    ...(existing.bonusAwards ?? {}),
    [coupleId]: nextForCouple,
  };

  return {
    ...attendance,
    [eventId]: {
      ...existing,
      bonusAwards: nextBonusAwards,
      completed: true,
    },
  };
}

export function addMeetingGuest(
  attendance: AttendanceMap,
  eventId: string,
  guestInput: Omit<MeetingGuest, 'id'>
): AttendanceMap {
  const name = guestInput.name.trim();
  const broughtByGroup = guestInput.broughtByGroup.trim() || 'GP Aliança com Deus';
  if (!name) return attendance;

  const existing: AttendanceRecord = attendance[eventId] ?? {
    eventId,
    presentCoupleIds: [],
    coupleStatuses: {},
    partialNotes: {},
    bonusAwards: {},
    guests: [],
    visitorsCount: 0,
    completed: false,
  };

  const nextGuest: MeetingGuest = {
    id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    broughtByGroup,
    attended: guestInput.attended === true,
    ...(guestInput.broughtByCoupleId
      ? { broughtByCoupleId: guestInput.broughtByCoupleId }
      : {}),
  };

  const nextGuests = [...(existing.guests ?? []), nextGuest];
  const confirmedCount = nextGuests.filter(isGuestConfirmedPresent).length;

  return {
    ...attendance,
    [eventId]: {
      ...existing,
      guests: nextGuests,
      visitorsCount: confirmedCount,
      completed: confirmedCount > 0 ? true : existing.completed,
    },
  };
}

export function toggleMeetingGuestAttended(
  attendance: AttendanceMap,
  eventId: string,
  guestId: string,
  explicitAttended?: boolean
): AttendanceMap {
  const existing = attendance[eventId];
  if (!existing) return attendance;

  const currentGuests = existing.guests ?? [];
  let changed = false;
  const nextGuests = currentGuests.map((guest) => {
    if (guest.id !== guestId) return guest;
    changed = true;
    const nextAttended =
      explicitAttended !== undefined ? explicitAttended : !isGuestConfirmedPresent(guest);
    return { ...guest, attended: nextAttended };
  });

  if (!changed) return attendance;

  const confirmedCount = nextGuests.filter(isGuestConfirmedPresent).length;
  const hasAnyFilled =
    Object.keys(existing.coupleStatuses ?? {}).length > 0 ||
    existing.presentCoupleIds.length > 0 ||
    confirmedCount > 0;

  return {
    ...attendance,
    [eventId]: {
      ...existing,
      guests: nextGuests,
      visitorsCount: confirmedCount,
      completed: confirmedCount > 0 ? true : hasAnyFilled ? existing.completed : false,
    },
  };
}

export function removeMeetingGuest(
  attendance: AttendanceMap,
  eventId: string,
  guestId: string
): AttendanceMap {
  const existing = attendance[eventId];
  if (!existing) return attendance;

  const currentGuests = existing.guests ?? [];
  const nextGuests = currentGuests.filter((g) => g.id !== guestId);
  const confirmedCount = nextGuests.filter(isGuestConfirmedPresent).length;
  const hasAnyRemaining =
    Object.keys(existing.coupleStatuses ?? {}).length > 0 ||
    existing.presentCoupleIds.length > 0 ||
    confirmedCount > 0;

  return {
    ...attendance,
    [eventId]: {
      ...existing,
      guests: nextGuests,
      visitorsCount: confirmedCount,
      completed: hasAnyRemaining ? existing.completed : false,
    },
  };
}

export function computeMeetingPointsForCouple(
  record: AttendanceRecord | undefined,
  coupleId: string,
  config: LoyaltyConfig
): { presencePts: number; guestPts: number; bonusPts: number; roletaPts: number; totalPts: number } {
  if (!record) {
    return { presencePts: 0, guestPts: 0, bonusPts: 0, roletaPts: 0, totalPts: 0 };
  }

  const countPresence = config.countPresence !== false;
  const countPartial = config.countPartial !== false;
  const countGuests = config.countGuests !== false;

  const status = getCouplePresenceStatus(record, coupleId);
  const presencePts =
    status === 'present'
      ? countPresence
        ? config.presencePoints
        : 0
      : status === 'partial'
        ? countPartial
          ? config.partialPresencePoints
          : 0
        : 0;

  const guestsForCouple = (record.guests ?? []).filter(
    (g) => g.broughtByCoupleId === coupleId && isGuestConfirmedPresent(g)
  ).length;
  const guestPts = countGuests ? guestsForCouple * config.guestPoints : 0;

  const bonusMap = new Map(
    config.bonusItems.filter((item) => item.active).map((item) => [item.id, item.points])
  );
  const awardedIds = record.bonusAwards?.[coupleId] ?? [];
  let bonusPts = 0;
  for (const id of awardedIds) {
    bonusPts += bonusMap.get(id) ?? 0;
  }

  let roletaPts = 0;
  if (record.roletaLedger) {
    for (const entry of Object.values(record.roletaLedger)) {
      if (entry && entry.coupleId === coupleId && Number.isFinite(entry.points)) {
        roletaPts += entry.points;
      }
    }
  }

  return {
    presencePts,
    guestPts,
    bonusPts,
    roletaPts,
    totalPts: presencePts + guestPts + bonusPts + roletaPts,
  };
}

export function computeLoyaltyLeaderboard(
  couples: GroupCouple[],
  events: CalendarEvent[],
  attendance: AttendanceMap,
  config: LoyaltyConfig,
  quarter: AnalyticsQuarterFilter
): CoupleLoyaltySummary[] {
  const activeCouples = couples.filter((c) => c.active);
  const scopedEvents = filterEventsByAnalyticsQuarter(events, quarter);

  return activeCouples
    .map((couple) => {
      let presentCount = 0;
      let partialCount = 0;
      let guestsBroughtCount = 0;
      let presencePoints = 0;
      let guestPoints = 0;
      let bonusPoints = 0;
      let roletaPoints = 0;

      for (const evt of scopedEvents) {
        const rec = attendance[evt.id];
        const hasRoletaEntries = Boolean(rec?.roletaLedger && Object.keys(rec.roletaLedger).length > 0);
        if (!rec || (!rec.completed && countConfirmedGuests(rec) === 0 && !hasRoletaEntries)) continue;

        const status = getCouplePresenceStatus(rec, couple.id);
        if (status === 'present') presentCount++;
        else if (status === 'partial') partialCount++;

        const broughtHere = (rec.guests ?? []).filter(
          (g) => g.broughtByCoupleId === couple.id && isGuestConfirmedPresent(g)
        ).length;
        guestsBroughtCount += broughtHere;

        const pts = computeMeetingPointsForCouple(rec, couple.id, config);
        presencePoints += pts.presencePts;
        guestPoints += pts.guestPts;
        bonusPoints += pts.bonusPts;
        roletaPoints += pts.roletaPts;
      }

      const firstNames = getCoupleFirstNames(couple);
      const shortName =
        firstNames.length > 22 ? `${firstNames.slice(0, 21).trim()}…` : firstNames;
      const birthdaysShort = formatCoupleBirthdaysShort(couple) || undefined;

      return {
        coupleId: couple.id,
        names: firstNames,
        shortName,
        birthdaysShort,
        presentCount,
        partialCount,
        guestsBroughtCount,
        presencePoints,
        guestPoints,
        bonusPoints,
        roletaPoints,
        totalPoints: presencePoints + guestPoints + bonusPoints + roletaPoints,
      };
    })
    .sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.guestsBroughtCount - a.guestsBroughtCount ||
        a.names.localeCompare(b.names, 'pt-BR')
    );
}

export function addLoyaltyBonusRule(
  config: LoyaltyConfig,
  input: { label: string; points: number; description?: string }
): LoyaltyConfig {
  const label = input.label.trim();
  if (!label) return config;
  const points = Math.max(1, Math.min(20, Math.round(input.points)));
  const item: LoyaltyBonusItem = {
    id: `bonus-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    points,
    description: input.description?.trim() || undefined,
    active: true,
  };
  return {
    ...config,
    bonusItems: [...config.bonusItems, item],
  };
}

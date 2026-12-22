import {
  AttendanceMap,
  AttendanceRecord,
  BirthdayMember,
  CalendarEvent,
  CoupleGroupStatus,
  CoupleSpouseInfo,
  FamilyMemberInfo,
  GroupAction,
  GroupCouple,
  LeadershipConfig,
  MeetingStudyPlan,
  PresenceStatus,
} from '../types/calendar';
import {
  buildCoupleDisplayName,
  getExplicitCouplePresenceStatus,
} from './loyaltyMath';
import {
  formatCoupleCodesSummary,
  getCoupleSpouseCodes,
  getNextSpouseRegistrationCodes,
  sortCouplesByRegistrationCode,
  splitCoupleSpouseNames,
} from './memberCode';
import { syncBirthdaysFromCouples } from './pastoralMath';

export interface MemberDirectoryOption {
  key: string;
  coupleId: string;
  kind: 'couple' | 'spouse1' | 'spouse2';
  label: string;
  code?: string;
  phone?: string;
  address?: string;
  active: boolean;
  groupStatus?: CoupleGroupStatus;
}

export interface MemberDirectoryCatalog {
  couples: MemberDirectoryOption[];
  individuals: MemberDirectoryOption[];
  all: MemberDirectoryOption[];
}

export interface HostCoupleDefaults {
  coupleId: string;
  hostLabel: string;
  suggestedLocation: string;
  suggestedAddress: string;
}

interface NameReplacement {
  from: string;
  to: string;
}

function normalizeText(value: string | undefined): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeCoupleQuery(value: string | undefined): string {
  return normalizeText(value).replace(/\s*&\s*/g, ' e ').replace(/\s+/g, ' ').trim();
}

function getSpouseNames(couple: GroupCouple): { spouse1Name: string; spouse2Name: string } {
  const fallback = splitCoupleSpouseNames(couple.names);
  return {
    spouse1Name: (couple.spouse1?.name ?? fallback.spouse1Name).trim(),
    spouse2Name: (couple.spouse2?.name ?? fallback.spouse2Name).trim(),
  };
}

function getShortCoupleName(couple: GroupCouple): string {
  const { spouse1Name, spouse2Name } = getSpouseNames(couple);
  const first1 = spouse1Name.split(/\s+/).filter(Boolean)[0] ?? '';
  const first2 = spouse2Name.split(/\s+/).filter(Boolean)[0] ?? '';
  if (first1 && first2) {
    return `${first1} e ${first2}`;
  }
  return '';
}

/**
 * Builds a structured, sorted directory of couples and individual spouses
 * derived exclusively from the centralized Cadastro de Membros.
 */
export function buildMemberDirectoryOptions(couples: GroupCouple[]): MemberDirectoryCatalog {
  const sorted = sortCouplesByRegistrationCode(couples);
  const ordered = [
    ...sorted.filter((c) => c.active),
    ...sorted.filter((c) => !c.active),
  ];

  const coupleOptions: MemberDirectoryOption[] = [];
  const individualOptions: MemberDirectoryOption[] = [];

  for (const couple of ordered) {
    const coupleLabel = couple.names.trim();
    const coupleCodes = formatCoupleCodesSummary(couple);
    const { spouse1Code, spouse2Code } = getCoupleSpouseCodes(couple);
    const { spouse1Name, spouse2Name } = getSpouseNames(couple);
    const couplePhone = couple.phone || couple.spouse1?.phone || couple.spouse2?.phone;

    if (coupleLabel) {
      coupleOptions.push({
        key: `couple:${couple.id}`,
        coupleId: couple.id,
        kind: 'couple',
        label: coupleLabel,
        code: coupleCodes || undefined,
        phone: couplePhone || undefined,
        address: couple.address?.trim() || undefined,
        active: couple.active,
        groupStatus: couple.groupStatus,
      });
    }

    if (spouse1Name) {
      individualOptions.push({
        key: `spouse1:${couple.id}`,
        coupleId: couple.id,
        kind: 'spouse1',
        label: spouse1Name,
        code: spouse1Code || undefined,
        phone: couple.spouse1?.phone || couple.phone || undefined,
        address: couple.address?.trim() || undefined,
        active: couple.active,
        groupStatus: couple.groupStatus,
      });
    }

    if (spouse2Name) {
      individualOptions.push({
        key: `spouse2:${couple.id}`,
        coupleId: couple.id,
        kind: 'spouse2',
        label: spouse2Name,
        code: spouse2Code || undefined,
        phone: couple.spouse2?.phone || couple.phone || undefined,
        address: couple.address?.trim() || undefined,
        active: couple.active,
        groupStatus: couple.groupStatus,
      });
    }
  }

  const seenLabels = new Set<string>();
  const all: MemberDirectoryOption[] = [];

  for (const opt of [...coupleOptions, ...individualOptions]) {
    const norm = normalizeText(opt.label);
    if (!norm || seenLabels.has(norm)) continue;
    seenLabels.add(norm);
    all.push(opt);
  }

  return {
    couples: coupleOptions,
    individuals: individualOptions,
    all,
  };
}

/**
 * Resolves host couple defaults (coupleId, suggested location, registered address)
 * when a user selects or types a registered couple/spouse as meeting host.
 */
export function resolveCoupleHostDefaults(
  couples: GroupCouple[],
  hostInput: string
): HostCoupleDefaults | null {
  const query = normalizeText(hostInput);
  const coupleQuery = normalizeCoupleQuery(hostInput);
  if (!query) return null;

  const exactMatch = couples.find((c) => {
    if (c.id === hostInput.trim()) return true;
    if (normalizeCoupleQuery(c.names) === coupleQuery) return true;
    const shortName = getShortCoupleName(c);
    if (shortName && normalizeCoupleQuery(shortName) === coupleQuery) return true;
    const { spouse1Name, spouse2Name } = getSpouseNames(c);
    if (spouse1Name && normalizeText(spouse1Name) === query) return true;
    if (spouse2Name && normalizeText(spouse2Name) === query) return true;
    return false;
  });

  if (!exactMatch) return null;

  const hostLabel = exactMatch.names.trim();
  return {
    coupleId: exactMatch.id,
    hostLabel,
    suggestedLocation: `Casa de ${hostLabel}`,
    suggestedAddress: exactMatch.address?.trim() ?? '',
  };
}

function buildCoupleNameReplacements(
  prevCouple: GroupCouple,
  nextCouple: GroupCouple
): NameReplacement[] {
  const pairs: NameReplacement[] = [];
  const addPair = (fromRaw: string | undefined, toRaw: string | undefined) => {
    const from = (fromRaw ?? '').trim();
    const to = (toRaw ?? '').trim();
    if (!from || !to) return;
    if (normalizeText(from) === normalizeText(to)) return;
    if (pairs.some((p) => normalizeText(p.from) === normalizeText(from))) return;
    pairs.push({ from, to });
  };

  addPair(prevCouple.names, nextCouple.names);

  const prevShort = getShortCoupleName(prevCouple);
  const nextShort = getShortCoupleName(nextCouple);
  if (prevShort && nextShort) {
    addPair(prevShort, nextShort);
  }

  const prevSpouses = getSpouseNames(prevCouple);
  const nextSpouses = getSpouseNames(nextCouple);
  addPair(prevSpouses.spouse1Name, nextSpouses.spouse1Name);
  addPair(prevSpouses.spouse2Name, nextSpouses.spouse2Name);

  return pairs;
}

function replaceExactPersonName(
  value: string | undefined,
  replacements: NameReplacement[]
): string | undefined {
  if (!value || replacements.length === 0) return value;
  const norm = normalizeText(value);
  for (const rep of replacements) {
    if (norm === normalizeText(rep.from)) {
      return rep.to;
    }
  }
  return value;
}

/**
 * Keeps Leadership records synchronized with Cadastro de Membros
 * (updates names and WhatsApp phones whenever linked or matching members change).
 */
export function syncLeadershipFromCouples(
  leadership: LeadershipConfig,
  couples: GroupCouple[],
  prevCouple?: GroupCouple,
  nextCouple?: GroupCouple
): LeadershipConfig {
  const byId = new Map(couples.map((c) => [c.id, c]));
  const prevSpouses = prevCouple ? getSpouseNames(prevCouple) : null;
  let changed = false;

  const nextLeaders = leadership.leaders.map((leader) => {
    // 1. Linked directly by coupleId
    if (leader.coupleId) {
      const couple = byId.get(leader.coupleId);
      if (!couple) return leader;

      const { spouse1Name, spouse2Name } = getSpouseNames(couple);
      let resolvedName = couple.names.trim();
      let resolvedPhone =
        couple.phone || couple.spouse1?.phone || couple.spouse2?.phone || '';

      if (leader.memberKey?.startsWith('spouse1:')) {
        resolvedName = spouse1Name || resolvedName;
        resolvedPhone = couple.spouse1?.phone || couple.phone || '';
      } else if (leader.memberKey?.startsWith('spouse2:')) {
        resolvedName = spouse2Name || resolvedName;
        resolvedPhone = couple.spouse2?.phone || couple.phone || '';
      }

      const nextName = resolvedName || leader.name;
      const nextPhone = resolvedPhone ? resolvedPhone : leader.phone;

      if (nextName !== leader.name || nextPhone !== leader.phone) {
        changed = true;
        return {
          ...leader,
          name: nextName,
          phone: nextPhone,
        };
      }
      return leader;
    }

    // 2. Unlinked leader matching previous name of an edited couple/spouse
    if (prevCouple && nextCouple && prevSpouses) {
      const leaderNorm = normalizeText(leader.name);
      const nextSpouses = getSpouseNames(nextCouple);
      let matchedKey: string | null = null;
      let resolvedName = '';
      let resolvedPhone = '';

      const prevShort = getShortCoupleName(prevCouple);
      const leaderCoupleNorm = normalizeCoupleQuery(leader.name);
      if (
        leaderCoupleNorm === normalizeCoupleQuery(prevCouple.names) ||
        (prevShort && leaderCoupleNorm === normalizeCoupleQuery(prevShort))
      ) {
        matchedKey = `couple:${nextCouple.id}`;
        resolvedName = nextCouple.names.trim();
        resolvedPhone =
          nextCouple.phone || nextCouple.spouse1?.phone || nextCouple.spouse2?.phone || '';
      } else if (
        prevSpouses.spouse1Name &&
        leaderNorm === normalizeText(prevSpouses.spouse1Name)
      ) {
        matchedKey = `spouse1:${nextCouple.id}`;
        resolvedName = nextSpouses.spouse1Name;
        resolvedPhone = nextCouple.spouse1?.phone || nextCouple.phone || '';
      } else if (
        prevSpouses.spouse2Name &&
        leaderNorm === normalizeText(prevSpouses.spouse2Name)
      ) {
        matchedKey = `spouse2:${nextCouple.id}`;
        resolvedName = nextSpouses.spouse2Name;
        resolvedPhone = nextCouple.spouse2?.phone || nextCouple.phone || '';
      }

      if (matchedKey && resolvedName) {
        changed = true;
        return {
          ...leader,
          coupleId: nextCouple.id,
          memberKey: matchedKey,
          name: resolvedName,
          phone: resolvedPhone || leader.phone,
        };
      }
    }

    return leader;
  });

  if (!changed) return leadership;
  return {
    ...leadership,
    leaders: nextLeaders,
  };
}

/**
 * Propagates member name and residential address updates to existing CalendarEvents.
 */
export function syncEventsFromCoupleUpdate(
  events: CalendarEvent[],
  prevCouple: GroupCouple,
  nextCouple: GroupCouple
): CalendarEvent[] {
  const replacements = buildCoupleNameReplacements(prevCouple, nextCouple);
  const prevAddr = (prevCouple.address ?? '').trim();
  const nextAddr = (nextCouple.address ?? '').trim();
  const prevNamesNorm = normalizeCoupleQuery(prevCouple.names);
  const nextNamesNorm = normalizeCoupleQuery(nextCouple.names);
  const prevShort = getShortCoupleName(prevCouple);
  const nextShort = getShortCoupleName(nextCouple);
  const prevShortNorm = normalizeCoupleQuery(prevShort);
  const nextShortNorm = normalizeCoupleQuery(nextShort);
  const prevCasaLocationNorm = normalizeCoupleQuery(`Casa de ${prevCouple.names}`);
  const prevShortCasaLocationNorm = prevShort ? normalizeCoupleQuery(`Casa de ${prevShort}`) : '';

  let anyChanged = false;

  const updatedEvents = events.map((evt) => {
    let evtChanged = false;
    let nextHost = evt.host;
    let nextHostCoupleId = evt.hostCoupleId;
    let nextLocation = evt.location;
    let nextAddress = evt.address;

    const evtHostCoupleNorm = normalizeCoupleQuery(evt.host);
    const isHostCouple =
      evt.hostCoupleId === nextCouple.id ||
      (prevNamesNorm !== '' && evtHostCoupleNorm === prevNamesNorm) ||
      (nextNamesNorm !== '' && evtHostCoupleNorm === nextNamesNorm) ||
      (prevShortNorm !== '' && evtHostCoupleNorm === prevShortNorm) ||
      (nextShortNorm !== '' && evtHostCoupleNorm === nextShortNorm);

    if (isHostCouple) {
      if (evt.hostCoupleId !== nextCouple.id) {
        nextHostCoupleId = nextCouple.id;
        evtChanged = true;
      }
      if (normalizeText(evt.host) !== normalizeText(nextCouple.names) && nextCouple.names.trim()) {
        nextHost = nextCouple.names.trim();
        evtChanged = true;
      }
      const evtLocCoupleNorm = normalizeCoupleQuery(evt.location);
      if (
        ((prevCasaLocationNorm && evtLocCoupleNorm === prevCasaLocationNorm) ||
          (prevShortCasaLocationNorm && evtLocCoupleNorm === prevShortCasaLocationNorm)) &&
        nextCouple.names.trim()
      ) {
        nextLocation = `Casa de ${nextCouple.names.trim()}`;
        evtChanged = true;
      } else if (prevAddr && normalizeText(evt.location) === normalizeText(prevAddr) && nextAddr) {
        nextLocation = nextAddr;
        evtChanged = true;
      }
      if (prevAddr !== nextAddr) {
        const currentAddrNorm = normalizeText(evt.address);
        if (!currentAddrNorm || (prevAddr && currentAddrNorm === normalizeText(prevAddr))) {
          nextAddress = nextAddr || undefined;
          evtChanged = true;
        }
      }
    } else if (replacements.length > 0) {
      const replacedHost = replaceExactPersonName(evt.host, replacements);
      if (replacedHost !== evt.host) {
        nextHost = replacedHost ?? evt.host;
        evtChanged = true;
      }
    }

    const nextMinister = replaceExactPersonName(evt.minister, replacements);
    const nextOrganizer = replaceExactPersonName(evt.organizer, replacements);
    const nextConductor = replaceExactPersonName(evt.conductor, replacements);
    const nextGuideName = replaceExactPersonName(evt.guideName, replacements);
    const nextApprenticeName = replaceExactPersonName(evt.apprenticeName, replacements);

    if (
      nextMinister !== evt.minister ||
      nextOrganizer !== evt.organizer ||
      nextConductor !== evt.conductor ||
      nextGuideName !== evt.guideName ||
      nextApprenticeName !== evt.apprenticeName
    ) {
      evtChanged = true;
    }

    let nextProgram = evt.program;
    if (evt.program && evt.program.length > 0 && replacements.length > 0) {
      let programChanged = false;
      const mapped = evt.program.map((item) => {
        const nextResp = replaceExactPersonName(item.responsible, replacements);
        if (nextResp !== item.responsible) {
          programChanged = true;
          return { ...item, responsible: nextResp };
        }
        return item;
      });
      if (programChanged) {
        nextProgram = mapped;
        evtChanged = true;
      }
    }

    if (!evtChanged) return evt;
    anyChanged = true;
    return {
      ...evt,
      host: nextHost,
      hostCoupleId: nextHostCoupleId,
      location: nextLocation,
      address: nextAddress,
      minister: nextMinister,
      organizer: nextOrganizer,
      conductor: nextConductor,
      guideName: nextGuideName,
      apprenticeName: nextApprenticeName,
      program: nextProgram,
    };
  });

  return anyChanged ? updatedEvents : events;
}

/**
 * Propagates member name updates to MeetingStudyPlan records.
 */
export function syncStudiesFromCoupleUpdate(
  studies: MeetingStudyPlan[],
  prevCouple: GroupCouple,
  nextCouple: GroupCouple
): MeetingStudyPlan[] {
  const replacements = buildCoupleNameReplacements(prevCouple, nextCouple);
  if (replacements.length === 0) return studies;

  let changed = false;
  const nextStudies = studies.map((study) => {
    const nextMinister = replaceExactPersonName(study.minister, replacements);
    if (nextMinister !== study.minister) {
      changed = true;
      return { ...study, minister: nextMinister ?? '' };
    }
    return study;
  });

  return changed ? nextStudies : studies;
}

/**
 * Propagates member name updates to GroupAction pastoral records.
 */
export function syncGroupActionsFromCoupleUpdate(
  actions: GroupAction[],
  prevCouple: GroupCouple,
  nextCouple: GroupCouple
): GroupAction[] {
  const replacements = buildCoupleNameReplacements(prevCouple, nextCouple);
  const prevNamesNorm = normalizeText(prevCouple.names);
  const nextNames = nextCouple.names.trim();
  let changed = false;

  const nextActions = actions.map((action) => {
    let actionChanged = false;
    let nextTargetAudience = action.targetAudience;
    const nextResponsible =
      replaceExactPersonName(action.responsible, replacements) ?? action.responsible;

    if (nextResponsible !== action.responsible) {
      actionChanged = true;
    }

    if (
      action.targetCoupleId === nextCouple.id &&
      nextNames &&
      (!action.targetAudience.trim() || normalizeText(action.targetAudience) === prevNamesNorm)
    ) {
      if (nextTargetAudience !== nextNames) {
        nextTargetAudience = nextNames;
        actionChanged = true;
      }
    } else if (replacements.length > 0) {
      const replacedTarget = replaceExactPersonName(action.targetAudience, replacements);
      if (replacedTarget && replacedTarget !== action.targetAudience) {
        nextTargetAudience = replacedTarget;
        actionChanged = true;
      }
    }

    if (!actionChanged) return action;
    changed = true;
    return {
      ...action,
      targetAudience: nextTargetAudience,
      responsible: nextResponsible,
    };
  });

  return changed ? nextActions : actions;
}

export interface SyncAllModulesParams {
  couples: GroupCouple[];
  prevCouple?: GroupCouple;
  nextCouple?: GroupCouple;
  birthdays: BirthdayMember[];
  leadership: LeadershipConfig;
  events: CalendarEvent[];
  studies: MeetingStudyPlan[];
  groupActions: GroupAction[];
}

export interface SyncAllModulesResult {
  birthdays: BirthdayMember[];
  leadership: LeadershipConfig;
  events: CalendarEvent[];
  studies: MeetingStudyPlan[];
  groupActions: GroupAction[];
}

/**
 * Single entry point that cascades any change in Cadastro de Membros
 * across Aniversariantes, Liderança, Calendário/Reuniões, Estudos e Ações Pastorais.
 */
export function syncAllModulesFromCouples({
  couples,
  prevCouple,
  nextCouple,
  birthdays,
  leadership,
  events,
  studies,
  groupActions,
}: SyncAllModulesParams): SyncAllModulesResult {
  const nextBirthdays = syncBirthdaysFromCouples(birthdays, couples);
  const nextLeadership = syncLeadershipFromCouples(leadership, couples, prevCouple, nextCouple);
  const nextEvents =
    prevCouple && nextCouple
      ? syncEventsFromCoupleUpdate(events, prevCouple, nextCouple)
      : events;
  const nextStudies =
    prevCouple && nextCouple
      ? syncStudiesFromCoupleUpdate(studies, prevCouple, nextCouple)
      : studies;
  const nextActions =
    prevCouple && nextCouple
      ? syncGroupActionsFromCoupleUpdate(groupActions, prevCouple, nextCouple)
      : groupActions;

  return {
    birthdays: nextBirthdays,
    leadership: nextLeadership,
    events: nextEvents,
    studies: nextStudies,
    groupActions: nextActions,
  };
}

/**
 * Returns true if the record represents a linked couple (two spouses),
 * false if it represents a single individual member.
 */
export function isCoupleRecordLinked(couple: GroupCouple): boolean {
  const s1 = couple.spouse1?.name?.trim();
  const s2 = couple.spouse2?.name?.trim();
  if (s1 && s2) return true;
  if (s1 || s2) return false;
  return couple.names.includes(' e ') || couple.names.includes('&');
}

/**
 * Returns true only when the record is active and NOT marked as afastado/inativo.
 */
export function isCoupleEffectivelyActive(couple: GroupCouple): boolean {
  return couple.active && couple.groupStatus !== 'afastado';
}

function extractIndividualSpouseInfo(
  record: GroupCouple,
  fallbackCode: string
): CoupleSpouseInfo {
  const { spouse1Code } = getCoupleSpouseCodes(record);
  const split = splitCoupleSpouseNames(record.names);
  const name = (record.spouse1?.name ?? split.spouse1Name ?? record.names).trim();
  return {
    registrationCode: (record.spouse1?.registrationCode || spouse1Code || fallbackCode).trim(),
    name,
    birthDate: record.spouse1?.birthDate,
    phone: record.spouse1?.phone || record.phone,
    showBirthdayInCalendar: record.spouse1?.showBirthdayInCalendar !== false,
  };
}

function pickEarliestDate(a?: string, b?: string): string | undefined {
  const cleanA = a?.trim();
  const cleanB = b?.trim();
  if (!cleanA) return cleanB || undefined;
  if (!cleanB) return cleanA;
  const toSortable = (d: string): string => {
    const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d);
    if (br) return `${br[3]}-${br[2]}-${br[1]}`;
    return d;
  };
  return toSortable(cleanA) <= toSortable(cleanB) ? cleanA : cleanB;
}

function mergeFamilyMembersUnique(
  a?: FamilyMemberInfo[],
  b?: FamilyMemberInfo[]
): FamilyMemberInfo[] {
  const merged: FamilyMemberInfo[] = [];
  const seen = new Set<string>();
  for (const item of [...(a ?? []), ...(b ?? [])]) {
    const key = `${item.name.trim().toLowerCase()}::${item.relationship.trim().toLowerCase()}`;
    if (!item.name.trim() || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

function readSingleRecordPresenceInMeeting(
  rec: AttendanceRecord | undefined,
  coupleId: string
): { recorded: boolean; present: boolean } {
  if (!rec) return { recorded: false, present: false };
  const ind = rec.individualPresence?.[coupleId];
  if (ind && (ind.spouse1 !== undefined || ind.spouse2 !== undefined)) {
    return { recorded: true, present: Boolean(ind.spouse1 || ind.spouse2) };
  }
  const explicit = getExplicitCouplePresenceStatus(rec, coupleId);
  if (explicit === 'present' || explicit === 'partial') {
    return { recorded: true, present: true };
  }
  if (explicit === 'absent') {
    return { recorded: true, present: false };
  }
  return { recorded: false, present: false };
}

export interface LinkMembersOptions {
  weddingDate?: string;
  showWeddingInCalendar?: boolean;
  joinedDate?: string;
  groupStatus?: CoupleGroupStatus;
  address?: string;
}

export interface LinkMembersResult {
  couples: GroupCouple[];
  attendance: AttendanceMap;
  mergedCouple: GroupCouple;
  removedId: string;
}

/**
 * Links two existing individual member records into a single Couple record,
 * preserving both individual registration codes, names, birthdays, phones,
 * and consolidating past attendance records via `individualPresence` with ZERO duplication.
 */
export function linkTwoMembersAsCouple(params: {
  couples: GroupCouple[];
  attendance: AttendanceMap;
  primaryId: string;
  secondaryId: string;
  options?: LinkMembersOptions;
}): LinkMembersResult | null {
  const { couples, attendance, primaryId, secondaryId, options } = params;
  if (!primaryId || !secondaryId || primaryId === secondaryId) return null;

  const primary = couples.find((c) => c.id === primaryId);
  const secondary = couples.find((c) => c.id === secondaryId);
  if (!primary || !secondary) return null;
  if (isCoupleRecordLinked(primary) || isCoupleRecordLinked(secondary)) return null;

  const [fallback1, fallback2] = getNextSpouseRegistrationCodes(couples);
  const spouse1 = extractIndividualSpouseInfo(primary, fallback1);
  const spouse2 = extractIndividualSpouseInfo(secondary, fallback2);
  if (!spouse1.name || !spouse2.name) return null;

  const resolvedStatus: CoupleGroupStatus =
    options?.groupStatus ??
    (isCoupleEffectivelyActive(primary) || isCoupleEffectivelyActive(secondary)
      ? primary.groupStatus === 'novo' || secondary.groupStatus === 'novo'
        ? 'novo'
        : primary.groupStatus === 'visitante' && secondary.groupStatus === 'visitante'
          ? 'visitante'
          : 'ativo'
      : 'afastado');

  const combinedNotes = [primary.notes?.trim(), secondary.notes?.trim()]
    .filter(Boolean)
    .join(' · ');

  const mergedCouple: GroupCouple = {
    ...primary,
    id: primary.id,
    registrationCode: spouse1.registrationCode,
    names: buildCoupleDisplayName(spouse1.name, spouse2.name),
    spouse1,
    spouse2,
    phone: spouse1.phone || spouse2.phone || primary.phone || secondary.phone,
    address: options?.address?.trim() || primary.address || secondary.address,
    weddingDate: options?.weddingDate?.trim() || primary.weddingDate || secondary.weddingDate,
    showWeddingInCalendar:
      options?.showWeddingInCalendar ?? primary.showWeddingInCalendar ?? true,
    joinedDate:
      options?.joinedDate?.trim() || pickEarliestDate(primary.joinedDate, secondary.joinedDate),
    familyMembers: mergeFamilyMembersUnique(primary.familyMembers, secondary.familyMembers),
    notes: combinedNotes || undefined,
    groupStatus: resolvedStatus,
    active: resolvedStatus !== 'afastado',
  };

  const nextCouples = sortCouplesByRegistrationCode(
    couples
      .filter((c) => c.id !== secondary.id)
      .map((c) => (c.id === primary.id ? mergedCouple : c))
  );

  // Consolidate attendance records from primaryId + secondaryId without duplicating entries
  const nextAttendance: AttendanceMap = {};
  for (const [eventId, rec] of Object.entries(attendance)) {
    const pState = readSingleRecordPresenceInMeeting(rec, primary.id);
    const sState = readSingleRecordPresenceInMeeting(rec, secondary.id);
    const hadSecondaryGuests = (rec.guests ?? []).some(
      (g) => g.broughtByCoupleId === secondary.id
    );

    if (!pState.recorded && !sState.recorded && !hadSecondaryGuests) {
      nextAttendance[eventId] = rec;
      continue;
    }

    const nextCoupleStatuses: Record<string, PresenceStatus> = { ...(rec.coupleStatuses ?? {}) };
    delete nextCoupleStatuses[secondary.id];

    const nextIndividual = { ...(rec.individualPresence ?? {}) };
    delete nextIndividual[secondary.id];

    const nextPartialNotes = { ...(rec.partialNotes ?? {}) };
    const mergedPartialNote = [
      nextPartialNotes[primary.id]?.trim(),
      nextPartialNotes[secondary.id]?.trim(),
    ]
      .filter(Boolean)
      .join(' · ');
    delete nextPartialNotes[secondary.id];
    if (mergedPartialNote) {
      nextPartialNotes[primary.id] = mergedPartialNote;
    }

    const nextBonusAwards = { ...(rec.bonusAwards ?? {}) };
    if (nextBonusAwards[secondary.id]) {
      const union = Array.from(
        new Set([...(nextBonusAwards[primary.id] ?? []), ...nextBonusAwards[secondary.id]])
      );
      nextBonusAwards[primary.id] = union;
      delete nextBonusAwards[secondary.id];
    }

    const presentSet = new Set(rec.presentCoupleIds.filter((id) => id !== secondary.id));

    if (pState.recorded || sState.recorded) {
      const s1Present = pState.present;
      const s2Present = sState.present;
      nextIndividual[primary.id] = { spouse1: s1Present, spouse2: s2Present };
      const combinedStatus: PresenceStatus =
        s1Present && s2Present ? 'present' : s1Present || s2Present ? 'partial' : 'absent';
      nextCoupleStatuses[primary.id] = combinedStatus;
      if (combinedStatus === 'present' || combinedStatus === 'partial') {
        presentSet.add(primary.id);
      } else {
        presentSet.delete(primary.id);
      }
    }

    const nextGuests = rec.guests?.map((g) =>
      g.broughtByCoupleId === secondary.id ? { ...g, broughtByCoupleId: primary.id } : g
    );

    nextAttendance[eventId] = {
      ...rec,
      presentCoupleIds: Array.from(presentSet),
      coupleStatuses: nextCoupleStatuses,
      individualPresence: nextIndividual,
      partialNotes: nextPartialNotes,
      bonusAwards: nextBonusAwards,
      guests: nextGuests,
    };
  }

  return {
    couples: nextCouples,
    attendance: nextAttendance,
    mergedCouple,
    removedId: secondary.id,
  };
}

export interface UnlinkCoupleResult {
  couples: GroupCouple[];
  attendance: AttendanceMap;
  member1: GroupCouple;
  member2: GroupCouple;
}

/**
 * Splits a linked Couple record back into two individual member records,
 * preserving each person's individual registration code, data, and individual attendance history.
 */
export function unlinkCoupleIntoMembers(params: {
  couples: GroupCouple[];
  attendance: AttendanceMap;
  coupleId: string;
  newMember2Id?: string;
}): UnlinkCoupleResult | null {
  const { couples, attendance, coupleId, newMember2Id } = params;
  const target = couples.find((c) => c.id === coupleId);
  if (!target || !isCoupleRecordLinked(target)) return null;

  const split = splitCoupleSpouseNames(target.names);
  const { spouse1Code, spouse2Code } = getCoupleSpouseCodes(target);
  const [fallback1, fallback2] = getNextSpouseRegistrationCodes(couples);

  const s1Name = (target.spouse1?.name ?? split.spouse1Name).trim();
  const s2Name = (target.spouse2?.name ?? split.spouse2Name).trim();
  if (!s1Name || !s2Name) return null;

  const s1Info: CoupleSpouseInfo = {
    registrationCode: target.spouse1?.registrationCode || spouse1Code || fallback1,
    name: s1Name,
    birthDate: target.spouse1?.birthDate,
    phone: target.spouse1?.phone || target.phone,
    showBirthdayInCalendar: target.spouse1?.showBirthdayInCalendar !== false,
  };

  const s2Info: CoupleSpouseInfo = {
    registrationCode: target.spouse2?.registrationCode || spouse2Code || fallback2,
    name: s2Name,
    birthDate: target.spouse2?.birthDate,
    phone: target.spouse2?.phone,
    showBirthdayInCalendar: target.spouse2?.showBirthdayInCalendar !== false,
  };

  const member2Id = newMember2Id ?? `cpl-ind-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const member1: GroupCouple = {
    ...target,
    id: target.id,
    registrationCode: s1Info.registrationCode,
    names: s1Info.name,
    spouse1: s1Info,
    spouse2: undefined,
    phone: s1Info.phone,
    weddingDate: undefined,
    showWeddingInCalendar: false,
  };

  const member2: GroupCouple = {
    id: member2Id,
    registrationCode: s2Info.registrationCode,
    names: s2Info.name,
    spouse1: s2Info,
    spouse2: undefined,
    address: target.address,
    phone: s2Info.phone,
    joinedDate: target.joinedDate,
    sinceYear: target.sinceYear,
    groupStatus: target.groupStatus,
    active: target.active,
  };

  const nextCouples = sortCouplesByRegistrationCode(
    couples.flatMap((c) => (c.id === coupleId ? [member1, member2] : [c]))
  );

  // Project each spouse's historical presence onto their respective individual record
  const nextAttendance: AttendanceMap = {};
  for (const [eventId, rec] of Object.entries(attendance)) {
    const ind = rec.individualPresence?.[coupleId];
    const explicit = getExplicitCouplePresenceStatus(rec, coupleId);

    if (!ind && !explicit) {
      nextAttendance[eventId] = rec;
      continue;
    }

    const s1Present = ind ? Boolean(ind.spouse1) : explicit === 'present' || explicit === 'partial';
    const s2Present = ind ? Boolean(ind.spouse2) : explicit === 'present';

    const presentSet = new Set(rec.presentCoupleIds.filter((id) => id !== coupleId));
    if (s1Present) presentSet.add(member1.id);
    if (s2Present) presentSet.add(member2.id);

    const nextCoupleStatuses: Record<string, PresenceStatus> = {
      ...(rec.coupleStatuses ?? {}),
      [member1.id]: s1Present ? 'present' : 'absent',
      [member2.id]: s2Present ? 'present' : 'absent',
    };

    const nextIndividual = {
      ...(rec.individualPresence ?? {}),
      [member1.id]: { spouse1: s1Present },
      [member2.id]: { spouse1: s2Present },
    };

    nextAttendance[eventId] = {
      ...rec,
      presentCoupleIds: Array.from(presentSet),
      coupleStatuses: nextCoupleStatuses,
      individualPresence: nextIndividual,
    };
  }

  return {
    couples: nextCouples,
    attendance: nextAttendance,
    member1,
    member2,
  };
}


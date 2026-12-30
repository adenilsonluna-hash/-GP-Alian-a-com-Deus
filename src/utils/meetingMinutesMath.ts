import {
  AnnualPlanningState,
  AttendanceMap,
  AttendanceRecord,
  BirthdayMember,
  CalendarEvent,
  GroupAction,
  GroupCouple,
  LeadershipConfig,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../types/calendar';
import { RoletaActiveRound } from '../types/roleta';
import { getMonthMeta, parseIsoDate } from './calendarMath';
import { getExplicitCouplePresenceStatus, isGuestConfirmedPresent } from './loyaltyMath';
import { isCoupleEffectivelyActive, isCoupleRecordLinked } from './memberSync';
import {
  formatBirthdayMemberShort,
  getCoupleFirstNames,
  getCoupleSpouseFirstNames,
} from './nameFormat';
import { readCloudValue, subscribeCloudChanges, writeCloudValue } from './cloudStore';

export interface MemberSpeakerOption {
  id: string;
  label: string;
  kind: 'couple' | 'individual';
}

export interface MinutesVisitorOption {
  id: string;
  name: string;
  origin: string;
  source: 'chamada' | 'cadastro';
  confirmedInCall: boolean;
}

export interface GuideHouseOption {
  id: string;
  label: string;
  hostName: string;
  address: string;
}

export interface MeetingMinutesChecklist {
  hadOpeningPrayer: boolean;
  openingPrayerBy: string;
  hadWorship: boolean;
  worshipLeader: string;
  worshipSongs: string;
  hadMessage: boolean;
  messageSpeaker: string;
  messageTopic: string;
  messageBibleRef: string;
  hadGames: boolean;
  gamesDescription: string;
  hadVisitors: boolean;
  selectedVisitorIds: string[];
  extraVisitorsText: string;
  hadBirthdays: boolean;
  birthdaysNote: string;
  hadPrayerRequests: boolean;
  prayerRequestsText: string;
  hadTestimonies: boolean;
  testimoniesText: string;
  hadFellowship: boolean;
  fellowshipDescription: string;
  hadNotices: boolean;
  noticesText: string;
  hadClosingPrayer: boolean;
  closingPrayerBy: string;
}

export interface MeetingMinutesDraft {
  eventId: string;
  meetingDateIso: string;
  meetingTime: string;
  meetingTitle: string;
  meetingNumber: string;
  checklist: MeetingMinutesChecklist;
  plannedActivities: string[];
  extraNotes: string;
  guideName: string;
  hostHouseName: string;
  hostAddress: string;
  customTextOverride: string | null;
  updatedAt: string;
}

export interface MeetingMinutesContext {
  groupName: string;
  calendarYear: number;
  event: CalendarEvent;
  allEvents: CalendarEvent[];
  couples: GroupCouple[];
  attendance: AttendanceMap;
  leadership?: LeadershipConfig;
  birthdays?: BirthdayMember[];
  monthlyThemes?: Record<string, MonthlyThemePlan>;
  studies?: MeetingStudyPlan[];
  annualPlanning?: AnnualPlanningState;
  actions?: GroupAction[];
  roletaHistory?: RoletaActiveRound[];
}

export interface MinutesAttendanceSummary {
  activeTotal: number;
  presentCouples: string[];
  partialCouples: Array<{ name: string; detail: string }>;
  absentCouples: string[];
  unmarkedCount: number;
  attendingCount: number;
  participationPct: number;
}

const MINUTES_STORAGE_KEY = 'gp_alianca_meeting_minutes_v1';

const WEEKDAY_LONG_PT = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
];

const MONTH_LONG_LOWER_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export const OFFICIAL_MINUTES_CITY = 'Cruzeiro do Sul - Acre';

export interface MinutesDocumentSection {
  number: number;
  title: string;
  items: string[];
}

export interface MinutesDocumentData {
  groupName: string;
  meetingNumber: string;
  meetingTitle: string;
  dateBr: string;
  dateLongWithWeekday: string;
  dateLongFormal: string;
  meetingTime: string;
  monthlyThemeTitle: string;
  hostHouseName: string;
  hostAddress: string;
  guideName: string;
  openingParagraph: string;
  attendanceSummary: MinutesAttendanceSummary;
  sections: MinutesDocumentSection[];
  closingDeclaration: string;
  signatureCityDate: string;
  signatureRoleLabel: string;
  signatureGuideName: string;
  signatureSignerLine: string;
  signatureGroupBottom: string;
}

export function formatIsoDateLongPt(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  const dt = new Date(parsed.year, parsed.month - 1, parsed.day);
  const wd = WEEKDAY_LONG_PT[dt.getDay()] ?? '';
  const monthName = MONTH_LONG_LOWER_PT[parsed.month - 1] ?? '';
  const dd = String(parsed.day).padStart(2, '0');
  return `${dd} de ${monthName} de ${parsed.year}${wd ? ` (${wd})` : ''}`;
}

export function formatIsoDateFormalPt(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  const monthName = MONTH_LONG_LOWER_PT[parsed.month - 1] ?? '';
  const dd = String(parsed.day).padStart(2, '0');
  return `${dd} de ${monthName} de ${parsed.year}`;
}

export function formatIsoDateBr(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return `${String(parsed.day).padStart(2, '0')}/${String(parsed.month).padStart(2, '0')}/${parsed.year}`;
}

/** Extracts individual members and couples from the official Membros registry for speaker/leader selectors. */
export function extractMemberSpeakerOptions(couples: GroupCouple[]): MemberSpeakerOption[] {
  const seen = new Set<string>();
  const coupleOptions: MemberSpeakerOption[] = [];
  const individualOptions: MemberSpeakerOption[] = [];

  const active = couples.filter((c) => isCoupleEffectivelyActive(c));
  for (const couple of active) {
    const coupleLabel = couple.names.trim();
    if (coupleLabel) {
      const key = `c:${coupleLabel.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        coupleOptions.push({
          id: `couple:${couple.id}`,
          label: coupleLabel,
          kind: isCoupleRecordLinked(couple) ? 'couple' : 'individual',
        });
      }
    }

    const s1 = couple.spouse1?.name?.trim();
    const s2 = couple.spouse2?.name?.trim();
    if (s1 && s1.toLowerCase() !== coupleLabel.toLowerCase()) {
      const key1 = `i:${s1.toLowerCase()}`;
      if (!seen.has(key1)) {
        seen.add(key1);
        individualOptions.push({
          id: `spouse1:${couple.id}`,
          label: s1,
          kind: 'individual',
        });
      }
    }
    if (s2 && s2.toLowerCase() !== coupleLabel.toLowerCase()) {
      const key2 = `i:${s2.toLowerCase()}`;
      if (!seen.has(key2)) {
        seen.add(key2);
        individualOptions.push({
          id: `spouse2:${couple.id}`,
          label: s2,
          kind: 'individual',
        });
      }
    }
  }

  coupleOptions.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  individualOptions.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  return [...individualOptions, ...coupleOptions];
}

/** Extracts visitors from BOTH the meeting attendance guests list AND Membros registered as 'visitante'. */
export function extractMinutesVisitors(
  couples: GroupCouple[],
  record?: AttendanceRecord
): MinutesVisitorOption[] {
  const results: MinutesVisitorOption[] = [];
  const seenNames = new Set<string>();
  const coupleById = new Map(couples.map((c) => [c.id, c]));

  // 1. Visitors / guests logged in this meeting's roll call
  for (const guest of record?.guests ?? []) {
    const cleanName = guest.name.trim();
    if (!cleanName) continue;
    const norm = cleanName.toLowerCase();
    if (seenNames.has(norm)) continue;
    seenNames.add(norm);

    const hostCouple = guest.broughtByCoupleId ? coupleById.get(guest.broughtByCoupleId) : undefined;
    const origin = hostCouple
      ? `Convidado(a) de ${getCoupleFirstNames(hostCouple)}`
      : guest.broughtByGroup?.trim() || 'Convidado(a) do encontro';

    results.push({
      id: `guest:${guest.id}`,
      name: cleanName,
      origin,
      source: 'chamada',
      confirmedInCall: isGuestConfirmedPresent(guest),
    });
  }

  // 2. Visitors registered in the official Membros -> Visitantes registry
  for (const couple of couples) {
    if (couple.groupStatus !== 'visitante') continue;
    const cleanName = couple.names.trim();
    if (!cleanName) continue;
    const norm = cleanName.toLowerCase();
    if (seenNames.has(norm)) continue;
    seenNames.add(norm);

    const status = getExplicitCouplePresenceStatus(record, couple.id);
    results.push({
      id: `member:${couple.id}`,
      name: cleanName,
      origin: 'Cadastro de Visitantes',
      source: 'cadastro',
      confirmedInCall: status === 'present' || status === 'partial',
    });
  }

  return results;
}

/** Extracts registered couples' homes and addresses so the Guide can pick the host house in 1 click. */
export function extractGuideHouseOptions(couples: GroupCouple[]): GuideHouseOption[] {
  return couples
    .filter((c) => isCoupleEffectivelyActive(c))
    .map((c) => ({
      id: c.id,
      label: c.address?.trim() ? `${c.names} — ${c.address.trim()}` : c.names,
      hostName: `Casa de ${getCoupleFirstNames(c) || c.names}`,
      address: c.address?.trim() || '',
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

/** Resolves default Guide name, host house, and address from leadership + members + event. */
export function resolveDefaultGuideHouseInfo(
  leadership: LeadershipConfig | undefined,
  couples: GroupCouple[],
  event: CalendarEvent
): { guideName: string; hostHouseName: string; hostAddress: string } {
  const currentGuide =
    leadership?.leaders.find((l) => l.role === 'guia' && l.isCurrent) ??
    leadership?.leaders.find((l) => l.role === 'guia');

  const guideName = currentGuide?.name?.trim() || '';
  const linkedGuideCouple = currentGuide?.coupleId
    ? couples.find((c) => c.id === currentGuide.coupleId)
    : couples.find(
        (c) =>
          guideName &&
          (c.names.toLowerCase().includes(guideName.toLowerCase()) ||
            c.spouse1?.name?.toLowerCase().includes(guideName.toLowerCase()) ||
            c.spouse2?.name?.toLowerCase().includes(guideName.toLowerCase()))
      );

  const eventHost = event.host?.trim() || '';
  const eventLocation =
    event.location?.trim() &&
    event.location.trim().toLowerCase() !== 'a definir pelo grupo' &&
    !event.location.trim().toLowerCase().endsWith('a combinar')
      ? event.location.trim()
      : '';

  // Try to match event host to a couple for address auto-fill
  const matchedHostCouple = eventHost
    ? couples.find(
        (c) =>
          c.names.toLowerCase().includes(eventHost.toLowerCase()) ||
          getCoupleFirstNames(c).toLowerCase().includes(eventHost.toLowerCase())
      )
    : undefined;

  const hostHouseName = eventHost
    ? eventHost.toLowerCase().startsWith('casa')
      ? eventHost
      : `Casa de ${eventHost}`
    : linkedGuideCouple
      ? `Casa de ${getCoupleFirstNames(linkedGuideCouple)}`
      : guideName
        ? `Casa de ${guideName}`
        : '';

  const hostAddress =
    eventLocation ||
    matchedHostCouple?.address?.trim() ||
    linkedGuideCouple?.address?.trim() ||
    '';

  return { guideName, hostHouseName, hostAddress };
}

/** Computes attendance breakdown directly from the meeting's roll call. */
export function buildMinutesAttendanceSummary(
  couples: GroupCouple[],
  record?: AttendanceRecord
): MinutesAttendanceSummary {
  const active = couples.filter(
    (c) => isCoupleEffectivelyActive(c) && c.groupStatus !== 'visitante'
  );
  const presentCouples: string[] = [];
  const partialCouples: Array<{ name: string; detail: string }> = [];
  const absentCouples: string[] = [];
  let unmarkedCount = 0;

  for (const couple of active) {
    const status = getExplicitCouplePresenceStatus(record, couple.id);
    if (status === 'present') {
      presentCouples.push(couple.names);
    } else if (status === 'partial') {
      const ind = record?.individualPresence?.[couple.id];
      const spouses = getCoupleSpouseFirstNames(couple);
      const note = record?.partialNotes?.[couple.id]?.trim();
      let detail = note || 'Presença parcial / justificada';
      if (isCoupleRecordLinked(couple) && spouses && ind) {
        if (ind.spouse1 && !ind.spouse2) {
          detail = note ? `Somente ${spouses[0]} (${note})` : `Somente ${spouses[0]}`;
        } else if (!ind.spouse1 && ind.spouse2) {
          detail = note ? `Somente ${spouses[1]} (${note})` : `Somente ${spouses[1]}`;
        }
      }
      partialCouples.push({ name: couple.names, detail });
    } else if (status === 'absent') {
      absentCouples.push(couple.names);
    } else {
      unmarkedCount++;
    }
  }

  const attendingCount = presentCouples.length + partialCouples.length;
  const participationPct =
    active.length > 0 ? Math.round((attendingCount / active.length) * 100) : 0;

  return {
    activeTotal: active.length,
    presentCouples,
    partialCouples,
    absentCouples,
    unmarkedCount,
    attendingCount,
    participationPct,
  };
}

/** Collects planned and developed activities automatically from calendar event, annual plan, studies, actions, and Roleta rounds. */
export function extractPlannedAndDevelopedActivities(context: MeetingMinutesContext): {
  activities: string[];
  monthlyThemeTitle: string;
  studyTitle: string;
  studyBibleRef: string;
  roletaSummary: string;
  nextMeetingSummary: string;
} {
  const { event, allEvents, monthlyThemes, studies, annualPlanning, actions, roletaHistory } =
    context;
  const parsed = parseIsoDate(event.date);
  const monthNum = parsed?.month ?? 1;
  const year = parsed?.year ?? context.calendarYear;
  const monthKey = `${year}-${String(monthNum).padStart(2, '0')}`;

  const yearPlan = annualPlanning?.years?.[String(year)];
  const plannedMonth = yearPlan?.months?.[monthNum];
  const monthlyThemeRecord = monthlyThemes?.[monthKey];
  const defaultMeta = getMonthMeta(monthNum);

  const plannedThemeTitle =
    plannedMonth?.customThemeTitle?.trim() ||
    annualPlanning?.themes?.find((t) => t.id === plannedMonth?.themeId)?.title?.trim() ||
    '';

  const monthlyThemeTitle =
    monthlyThemeRecord && typeof monthlyThemeRecord.title === 'string'
      ? monthlyThemeRecord.title.trim()
      : plannedThemeTitle || defaultMeta?.theme || '';

  const matchingStudy =
    studies?.find((s) => s.eventId === event.id) ??
    studies?.find((s) => s.year === year && s.month === monthNum);

  const scheduledStudyItem = plannedMonth?.studies?.find(
    (s) => s.scheduledDate === event.date || (event.annualPlanStudyId && s.id === event.annualPlanStudyId)
  );

  const studyTitle =
    (event.category === 'study' && event.title?.trim() ? event.title.trim() : '') ||
    matchingStudy?.title?.trim() ||
    scheduledStudyItem?.title?.trim() ||
    plannedMonth?.studyTitle?.trim() ||
    '';

  const studyBibleRef =
    event.verseRef?.trim() ||
    matchingStudy?.mainBibleText?.trim() ||
    scheduledStudyItem?.bibleRef?.trim() ||
    plannedMonth?.bibleRef?.trim() ||
    monthlyThemeRecord?.mainVerse?.trim() ||
    '';

  const activities: string[] = [];
  const pushUnique = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (!activities.some((a) => a.toLowerCase() === clean.toLowerCase())) {
      activities.push(clean);
    }
  };

  if (event.title?.trim()) {
    pushUnique(
      event.label && !event.title.toLowerCase().includes(event.label.toLowerCase())
        ? `${event.label}: ${event.title}`
        : event.title
    );
  }

  for (const item of event.program ?? []) {
    if (!item.title?.trim()) continue;
    const suffix = item.responsible?.trim() ? ` (Resp.: ${item.responsible.trim()})` : '';
    pushUnique(`${item.title.trim()}${suffix}`);
  }

  if (event.specialActivity?.trim()) {
    pushUnique(`Atividade especial: ${event.specialActivity.trim()}`);
  }

  for (const chk of event.checklist ?? []) {
    if (chk.done && chk.text?.trim()) {
      pushUnique(chk.text.trim());
    }
  }

  for (const act of actions ?? []) {
    if (act.date === event.date && act.title?.trim()) {
      pushUnique(`Ação do grupo: ${act.title.trim()}`);
    }
  }

  // Roda da Verdade rounds tied to this event or date
  const matchedRounds = (roletaHistory ?? []).filter(
    (r) =>
      r.status !== 'annulled' &&
      (r.eventId === event.id || (r.startedAt && r.startedAt.slice(0, 10) === event.date))
  );
  let roletaSummary = '';
  if (matchedRounds.length > 0) {
    const totalTurns = matchedRounds.reduce((acc, r) => acc + (r.turns?.length ?? 0), 0);
    roletaSummary = `Roda da Verdade (${matchedRounds.length} ${
      matchedRounds.length === 1 ? 'rodada' : 'rodadas'
    }, ${totalTurns} ${totalTurns === 1 ? 'pergunta respondida' : 'perguntas respondidas'})`;
    pushUnique(`Dinâmica bíblica: ${roletaSummary}`);
  }

  // Next scheduled meeting on the calendar
  const sortedFuture = [...allEvents]
    .filter((e) => e.date > event.date && e.status !== 'cancelada')
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextEvt = sortedFuture[0];
  const nextMeetingSummary = nextEvt
    ? `Próximo encontro previsto para ${formatIsoDateBr(nextEvt.date)}${
        nextEvt.time ? ` às ${nextEvt.time}` : ''
      } — ${nextEvt.title}${
        nextEvt.location && nextEvt.location !== 'A definir pelo grupo'
          ? ` (${nextEvt.location})`
          : ''
      }.`
    : '';

  return {
    activities,
    monthlyThemeTitle,
    studyTitle,
    studyBibleRef,
    roletaSummary,
    nextMeetingSummary,
  };
}

/** Creates an intelligent, auto-populated MeetingMinutesDraft for a given meeting. */
export function createDefaultMinutesDraft(context: MeetingMinutesContext): MeetingMinutesDraft {
  const { event, allEvents, couples, attendance, leadership, birthdays } = context;
  const record = attendance[event.id];
  const parsed = parseIsoDate(event.date);
  const monthNum = parsed?.month ?? 1;

  const sortedYearEvents = [...allEvents].sort((a, b) => a.date.localeCompare(b.date));
  const orderIdx = sortedYearEvents.findIndex((e) => e.id === event.id);
  const meetingNumber =
    orderIdx >= 0
      ? `${String(orderIdx + 1).padStart(2, '0')}/${parsed?.year ?? context.calendarYear}`
      : `01/${context.calendarYear}`;

  const {
    activities,
    studyTitle,
    studyBibleRef,
    roletaSummary,
    nextMeetingSummary,
  } = extractPlannedAndDevelopedActivities(context);

  const visitors = extractMinutesVisitors(couples, record);
  const confirmedVisitorIds = visitors
    .filter((v) => v.confirmedInCall || v.source === 'chamada')
    .map((v) => v.id);

  const monthBirthdays = (birthdays ?? []).filter((b) => b.month === monthNum);
  const birthdaysNote =
    monthBirthdays.length > 0
      ? monthBirthdays.map((b) => formatBirthdayMemberShort(b)).join(', ')
      : '';

  const guideHouse = resolveDefaultGuideHouseInfo(leadership, couples, event);

  const defaultSpeaker =
    event.minister?.trim() ||
    event.program?.find((i) => /estudo|mensagem|palavra/i.test(i.title))?.responsible?.trim() ||
    guideHouse.guideName ||
    '';

  return {
    eventId: event.id,
    meetingDateIso: event.date,
    meetingTime: event.time || '19:30',
    meetingTitle: event.title,
    meetingNumber,
    checklist: {
      hadOpeningPrayer: true,
      openingPrayerBy: '',
      hadWorship: true,
      worshipLeader: '',
      worshipSongs: '',
      hadMessage: event.category === 'study' || Boolean(studyTitle),
      messageSpeaker: defaultSpeaker,
      messageTopic: studyTitle || event.title,
      messageBibleRef: studyBibleRef,
      hadGames: Boolean(roletaSummary) || event.category === 'fellowship',
      gamesDescription:
        roletaSummary ||
        (event.category === 'fellowship' ? 'Dinâmica de integração e comunhão entre os casais' : ''),
      hadVisitors: confirmedVisitorIds.length > 0,
      selectedVisitorIds: confirmedVisitorIds,
      extraVisitorsText: '',
      hadBirthdays: event.category === 'birthday',
      birthdaysNote,
      hadPrayerRequests: true,
      prayerRequestsText: '',
      hadTestimonies: false,
      testimoniesText: '',
      hadFellowship: event.category === 'fellowship' || event.category === 'birthday',
      fellowshipDescription:
        event.category === 'birthday'
          ? 'Momento de bolo, parabéns e lanche partilhado'
          : 'Lanche partilhado e comunhão à mesa',
      hadNotices: Boolean(nextMeetingSummary),
      noticesText: nextMeetingSummary,
      hadClosingPrayer: true,
      closingPrayerBy: '',
    },
    plannedActivities: activities,
    extraNotes: event.notes?.trim() || '',
    guideName: guideHouse.guideName,
    hostHouseName: guideHouse.hostHouseName,
    hostAddress: guideHouse.hostAddress,
    customTextOverride: null,
    updatedAt: new Date().toISOString(),
  };
}

/** Builds structured institutional document data shared across preview UI, formal text, WhatsApp, and A4 PDF. */
export function buildMinutesDocumentData(
  draft: MeetingMinutesDraft,
  context: MeetingMinutesContext
): MinutesDocumentData {
  const { groupName, couples, attendance, event } = context;
  const record = attendance[event.id];
  const attendanceSummary = buildMinutesAttendanceSummary(couples, record);
  const allVisitors = extractMinutesVisitors(couples, record);
  const { monthlyThemeTitle, activities } = extractPlannedAndDevelopedActivities(context);
  const chk = draft.checklist;

  const isoDate = draft.meetingDateIso || event.date;
  const dateBr = formatIsoDateBr(isoDate);
  const dateLongWithWeekday = formatIsoDateLongPt(isoDate);
  const dateLongFormal = formatIsoDateFormalPt(isoDate);
  const meetingTime = draft.meetingTime?.trim() || '';
  const meetingNumber = draft.meetingNumber?.trim() || '01';
  const meetingTitle = draft.meetingTitle?.trim() || event.title;
  const hostHouseName = draft.hostHouseName?.trim() || '';
  const hostAddress = draft.hostAddress?.trim() || '';
  const guideName = draft.guideName?.trim() || '';

  const timeClause = meetingTime ? `às ${meetingTime}` : '';
  const houseLocationPart = hostHouseName
    ? `, na ${hostHouseName}${hostAddress ? ` (${hostAddress})` : ''}`
    : hostAddress
      ? `, em ${hostAddress}`
      : '';

  const openingParagraph =
    `Aos ${dateLongWithWeekday}${timeClause ? `, ${timeClause}` : ''}${houseLocationPart}, na cidade de ${OFFICIAL_MINUTES_CITY}, reuniu-se o grupo ${groupName} para a realização do encontro "${meetingTitle}".`
      .replace(/,\s+,/g, ',')
      .replace(/\s{2,}/g, ' ');

  const sections: MinutesDocumentSection[] = [];
  let nextSectionNum = 1;

  // 1. Attendance
  const attendanceItems: string[] = [];
  if (
    attendanceSummary.presentCouples.length === 0 &&
    attendanceSummary.partialCouples.length === 0
  ) {
    attendanceItems.push('Chamada ainda sem presenças registradas neste encontro.');
  } else {
    attendanceItems.push(
      `Participação registrada: ${attendanceSummary.attendingCount} de ${attendanceSummary.activeTotal} casais ativos (${attendanceSummary.participationPct}%).`
    );
    if (attendanceSummary.presentCouples.length > 0) {
      attendanceItems.push(
        `Casais presentes (${attendanceSummary.presentCouples.length}): ${attendanceSummary.presentCouples.join('; ')}.`
      );
    }
    if (attendanceSummary.partialCouples.length > 0) {
      const partialList = attendanceSummary.partialCouples
        .map((p) => `${p.name} — ${p.detail}`)
        .join('; ');
      attendanceItems.push(
        `Presenças parciais / justificadas (${attendanceSummary.partialCouples.length}): ${partialList}.`
      );
    }
    if (attendanceSummary.absentCouples.length > 0) {
      attendanceItems.push(
        `Ausentes registrados (${attendanceSummary.absentCouples.length}): ${attendanceSummary.absentCouples.join('; ')}.`
      );
    }
  }
  sections.push({
    number: nextSectionNum++,
    title: 'LISTA DE PRESENÇA',
    items: attendanceItems,
  });

  // 2. Visitors (when present)
  const chosenVisitors = chk.hadVisitors
    ? allVisitors.filter((v) => chk.selectedVisitorIds.includes(v.id))
    : [];
  const extraVisitorNames = chk.hadVisitors
    ? chk.extraVisitorsText
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  if (chk.hadVisitors && (chosenVisitors.length > 0 || extraVisitorNames.length > 0)) {
    const visitorEntries: string[] = [
      ...chosenVisitors.map((v) => `${v.name} (${v.origin})`),
      ...extraVisitorNames,
    ];
    sections.push({
      number: nextSectionNum++,
      title: 'VISITANTES E CONVIDADOS',
      items: [
        `Tivemos a alegria de receber ${visitorEntries.length} ${
          visitorEntries.length === 1 ? 'visitante' : 'visitantes'
        }: ${visitorEntries.join('; ')}.`,
      ],
    });
  }

  // 3. Activities developed & planned
  const activityItems: string[] = [];
  const mergedActivities = draft.plannedActivities.length > 0 ? draft.plannedActivities : activities;
  if (mergedActivities.length > 0) {
    activityItems.push(`Programação prevista: ${mergedActivities.join(' · ')}.`);
  }

  if (chk.hadOpeningPrayer) {
    activityItems.push(
      chk.openingPrayerBy.trim()
        ? `Oração inicial conduzida por ${chk.openingPrayerBy.trim()}.`
        : 'Abertura realizada com momento de acolhimento e oração inicial.'
    );
  }

  if (chk.hadWorship) {
    const leaderPart = chk.worshipLeader.trim()
      ? ` sob condução de ${chk.worshipLeader.trim()}`
      : '';
    const songsPart = chk.worshipSongs.trim()
      ? ` — louvores entoados: ${chk.worshipSongs.trim()}`
      : '';
    activityItems.push(`Momento de louvor e adoração${leaderPart}${songsPart}.`);
  }

  if (chk.hadMessage) {
    const speakerPart = chk.messageSpeaker.trim()
      ? `ministrada por ${chk.messageSpeaker.trim()}`
      : 'compartilhada com o grupo';
    const topicPart = chk.messageTopic.trim() ? ` sobre "${chk.messageTopic.trim()}"` : '';
    const refPart = chk.messageBibleRef.trim() ? ` (${chk.messageBibleRef.trim()})` : '';
    activityItems.push(`Mensagem / Estudo bíblico ${speakerPart}${topicPart}${refPart}.`);
  }

  if (chk.hadGames) {
    activityItems.push(
      chk.gamesDescription.trim()
        ? `Brincadeiras e dinâmicas realizadas: ${chk.gamesDescription.trim()}.`
        : 'Realização de brincadeiras e dinâmica de integração com os casais.'
    );
  }

  if (chk.hadTestimonies) {
    activityItems.push(
      chk.testimoniesText.trim()
        ? `Testemunhos e partilhas: ${chk.testimoniesText.trim()}.`
        : 'Momento de testemunhos e partilha de gratidão entre as famílias.'
    );
  }

  if (chk.hadBirthdays) {
    activityItems.push(
      chk.birthdaysNote.trim()
        ? `Comemoração de aniversariantes: ${chk.birthdaysNote.trim()}.`
        : 'Comemoração especial pelos aniversariantes do período.'
    );
  }

  if (chk.hadPrayerRequests) {
    activityItems.push(
      chk.prayerRequestsText.trim()
        ? `Pedidos de oração e intercessão: ${chk.prayerRequestsText.trim()}.`
        : 'Momento de intercessão pelos pedidos de oração das famílias do grupo.'
    );
  }

  if (chk.hadFellowship) {
    activityItems.push(
      chk.fellowshipDescription.trim()
        ? `Confraternização e comunhão: ${chk.fellowshipDescription.trim()}.`
        : 'Encerramento com momento de comunhão e lanche partilhado.'
    );
  }

  if (chk.hadNotices && chk.noticesText.trim()) {
    activityItems.push(`Avisos e encaminhamentos: ${chk.noticesText.trim()}`);
  }

  if (chk.hadClosingPrayer) {
    activityItems.push(
      chk.closingPrayerBy.trim()
        ? `Oração final e bênção conduzida por ${chk.closingPrayerBy.trim()}.`
        : 'Encerramento com oração final agradecendo a Deus pela comunhão.'
    );
  }

  sections.push({
    number: nextSectionNum++,
    title: 'DESENVOLVIMENTO DA REUNIÃO E ATIVIDADES',
    items: activityItems,
  });

  if (draft.extraNotes.trim()) {
    sections.push({
      number: nextSectionNum++,
      title: 'OBSERVAÇÕES E ENCAMINHAMENTOS',
      items: [draft.extraNotes.trim()],
    });
  }

  const closingDeclaration =
    'Nada mais havendo a tratar, encerrou-se a reunião em oração, lavrando-se a presente ata que, após lida e aprovada, vai assinada pelo líder do grupo.';

  const signatureGuideName = guideName || 'Guia Responsável';
  const signatureRoleLabel = 'Líder';

  return {
    groupName,
    meetingNumber,
    meetingTitle,
    dateBr,
    dateLongWithWeekday,
    dateLongFormal,
    meetingTime,
    monthlyThemeTitle,
    hostHouseName,
    hostAddress,
    guideName,
    openingParagraph,
    attendanceSummary,
    sections,
    closingDeclaration,
    signatureCityDate: `${OFFICIAL_MINUTES_CITY}, ${dateLongFormal}.`,
    signatureRoleLabel,
    signatureGuideName,
    signatureSignerLine: `${signatureGuideName} (${signatureRoleLabel})`,
    signatureGroupBottom: groupName,
  };
}

/** Generates the complete formatted Meeting Minutes (Ata da Reunião) from live attendance + checklist + planning. */
export function generateMeetingMinutesText(
  draft: MeetingMinutesDraft,
  context: MeetingMinutesContext,
  format: 'formal' | 'whatsapp' = 'formal'
): string {
  const doc = buildMinutesDocumentData(draft, context);

  const b = (text: string) => (format === 'whatsapp' ? `*${text}*` : text);
  const hr =
    format === 'whatsapp'
      ? '────────────────────'
      : '────────────────────────────────────────';

  const lines: string[] = [];

  // Institutional Masthead
  lines.push(b(doc.groupName.toUpperCase()));
  lines.push(b(`ATA DE REUNIÃO Nº ${doc.meetingNumber}`));
  lines.push(hr);
  lines.push('');

  // Identification summary
  lines.push(doc.openingParagraph);
  if (doc.monthlyThemeTitle) {
    lines.push(`${b('Tema do mês:')} ${doc.monthlyThemeTitle}`);
  }
  if (doc.hostHouseName) {
    lines.push(`${b('Casa / Anfitrião:')} ${doc.hostHouseName}`);
  }
  if (doc.hostAddress) {
    lines.push(`${b('Endereço:')} ${doc.hostAddress}`);
  }
  lines.push('');

  // Numbered Sections
  for (const section of doc.sections) {
    lines.push(b(`${section.number}. ${section.title}`));
    for (const item of section.items) {
      lines.push(`• ${item}`);
    }
    lines.push('');
  }

  // Closing Declaration
  lines.push(doc.closingDeclaration);
  lines.push('');

  // Official Footer: ONLY Cruzeiro do Sul - Acre + Date + Single Guide Signature
  lines.push(doc.signatureCityDate);
  lines.push('');
  lines.push('________________________________________');
  lines.push(b(doc.signatureSignerLine));
  lines.push(doc.signatureGroupBottom);

  return lines.join('\n');
}

export const MEETING_MINUTES_UPDATED_EVENT = 'gp-meeting-minutes-updated';

function emitMeetingMinutesUpdated(): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(MEETING_MINUTES_UPDATED_EVENT));
    }
  } catch {
    // ignore
  }
}

subscribeCloudChanges((changedKeys) => {
  if (changedKeys.includes('meeting_minutes')) {
    emitMeetingMinutesUpdated();
  }
});

export function loadAllMeetingMinutes(): Record<string, MeetingMinutesDraft> {
  try {
    const parsed = readCloudValue<Record<string, MeetingMinutesDraft>>('meeting_minutes');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveMeetingMinutes(draft: MeetingMinutesDraft): Record<string, MeetingMinutesDraft> {
  const current = loadAllMeetingMinutes();
  const next: Record<string, MeetingMinutesDraft> = {
    ...current,
    [draft.eventId]: {
      ...draft,
      updatedAt: new Date().toISOString(),
    },
  };
  writeCloudValue('meeting_minutes', next);
  emitMeetingMinutesUpdated();
  return next;
}

export function deleteMeetingMinutes(eventId: string): Record<string, MeetingMinutesDraft> {
  const current = loadAllMeetingMinutes();
  const next = { ...current };
  delete next[eventId];
  writeCloudValue('meeting_minutes', next);
  emitMeetingMinutesUpdated();
  return next;
}

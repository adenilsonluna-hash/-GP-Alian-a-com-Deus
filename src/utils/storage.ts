import { DEFAULT_COUPLES_2027 } from '../data/analyticsSeed2027';
import { DEFAULT_EVENTS_2027, MONTHS_2027 } from '../data/calendar2027';
import { DEFAULT_INSTITUTIONAL_DESCRIPTION } from '../data/annualThemeLibrary';
import {
  AdminSecurityConfig,
  AnnualPlanningState,
  AppSettings,
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  CalendarPublishHistoryEntry,
  GroupAction,
  GroupCouple,
  LeadershipConfig,
  LoyaltyConfig,
  MeetingStudyPlan,
  MonthlyThemePlan,
  ReadingProgressState,
  StudyCadence,
} from '../types/calendar';
import {
  createDefaultAnnualPlanningState,
  normalizeAnnualPlanningState,
} from './annualPlanningMath';
import { seedMonthlyThemePlans, seedStudyPlansFromEvents } from './guidePlannerMath';
import { createDefaultAdminSecurity } from './adminAuth';
import { buildDefaultEventsForYear, clampCalendarYear } from './calendarYearMath';
import { DEFAULT_LOYALTY_CONFIG, ensurePunctualityBonusItem } from './loyaltyMath';
import { ensureCoupleRegistrationCodes, sortCouplesByRegistrationCode } from './memberCode';
import { DEFAULT_GROUP_ACTIONS_2027, DEFAULT_LEADERSHIP_CONFIG } from './pastoralMath';
import { normalizeBirthdaySchedule } from './calendarMath';
import {
  cloneDefaultCalendarCategories,
  createDefaultCalendarAdminFilter,
  normalizeCalendarAdminFilter,
  normalizeCalendarCategories,
} from './calendarCategories';
import {
  normalizeStudyCadence,
  normalizeStudyWeekday,
  syncEventsWithStudySchedule,
} from './studyScheduleMath';

const EVENTS_STORAGE_KEY = 'gp_alianca_2027_events_v1';
const BIRTHDAYS_STORAGE_KEY = 'gp_alianca_2027_birthdays_v1';
const SETTINGS_STORAGE_KEY = 'gp_alianca_2027_settings_v1';
const READING_STORAGE_KEY = 'gp_alianca_2027_reading_v1';
const COUPLES_STORAGE_KEY = 'gp_alianca_2027_couples_v1';
const LEGACY_ATTENDANCE_STORAGE_KEY = 'gp_alianca_2027_attendance_v1';
const ATTENDANCE_STORAGE_KEY = 'gp_alianca_2027_attendance_v2';
const LOYALTY_STORAGE_KEY = 'gp_alianca_2027_loyalty_v1';
const ADMIN_SECURITY_STORAGE_KEY = 'gp_alianca_2027_admin_sec_v1';
const LEADERSHIP_STORAGE_KEY = 'gp_alianca_2027_leadership_v1';
const ACTIONS_STORAGE_KEY = 'gp_alianca_2027_actions_v1';
const MONTHLY_THEMES_STORAGE_KEY = 'gp_alianca_2027_monthly_themes_v1';
const STUDY_PLANS_STORAGE_KEY = 'gp_alianca_2027_study_plans_v1';
const ANNUAL_PLANNING_STORAGE_KEY = 'gp_alianca_2027_annual_planning_v1';
const PLANNER_DRAFT_EVENTS_STORAGE_KEY = 'gp_alianca_2027_planner_draft_v1';
const PUBLISH_HISTORY_STORAGE_KEY = 'gp_alianca_2027_publish_history_v1';

export const DEFAULT_MONTH_THEMES: Record<number, string> = Object.fromEntries(
  MONTHS_2027.map((m) => [m.month, m.theme])
);

export const DEFAULT_APP_SETTINGS: AppSettings = {
  calendarYear: 2027,
  groupName: 'GP Aliança com Deus',
  calendarTitle: 'Calendário 2027',
  description: DEFAULT_INSTITUTIONAL_DESCRIPTION,
  logoUrl: '/logo-gp.jpg',
  churchNotice: 'todas as quartas-feiras e todos os domingos.',
  footerNotice:
    'Sem reunião nas sextas 26/03 (Sexta-feira Santa) e 24/12 (véspera de Natal). Datas podem ser ajustadas pelo grupo.',
  defaultStudyTime: '20:00',
  defaultLocation: '',
  readingStartDate: '2027-01-01',
  birthdayCadence: 1,
  studyCadence: 'biweekly',
  studyWeekday: 5,
  monthThemes: { ...DEFAULT_MONTH_THEMES },
  calendarCategories: cloneDefaultCalendarCategories(),
  calendarAdminFilter: createDefaultCalendarAdminFilter(),
};

export interface WorkspaceBackupPayload {
  version: 1;
  exportedAt: string;
  settings: AppSettings;
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  readingProgress: ReadingProgressState;
  couples?: GroupCouple[];
  attendance?: AttendanceMap;
  loyaltyConfig?: LoyaltyConfig;
  leadership?: LeadershipConfig;
  groupActions?: GroupAction[];
  monthlyThemePlans?: Record<string, MonthlyThemePlan>;
  studyPlans?: MeetingStudyPlan[];
  annualPlanning?: AnnualPlanningState;
  plannerDraftEvents?: CalendarEvent[];
  publishHistory?: CalendarPublishHistoryEntry[];
}

export function loadEvents(): CalendarEvent[] {
  try {
    const raw = window.localStorage.getItem(EVENTS_STORAGE_KEY);
    if (raw === null) return cloneDefaultEvents();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return cloneDefaultEvents();
    }
    return parsed as CalendarEvent[];
  } catch {
    return cloneDefaultEvents();
  }
}

export function saveEvents(events: CalendarEvent[]): void {
  try {
    window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function loadPlannerDraftEvents(fallbackOfficialEvents: CalendarEvent[]): CalendarEvent[] {
  try {
    const raw = window.localStorage.getItem(PLANNER_DRAFT_EVENTS_STORAGE_KEY);
    if (!raw) {
      return fallbackOfficialEvents.map((e) => ({
        ...e,
        checklist: e.checklist.map((item) => ({ ...item })),
      }));
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return fallbackOfficialEvents.map((e) => ({
        ...e,
        checklist: e.checklist.map((item) => ({ ...item })),
      }));
    }
    return parsed as CalendarEvent[];
  } catch {
    return fallbackOfficialEvents.map((e) => ({
      ...e,
      checklist: e.checklist.map((item) => ({ ...item })),
    }));
  }
}

export function savePlannerDraftEvents(events: CalendarEvent[]): void {
  try {
    window.localStorage.setItem(PLANNER_DRAFT_EVENTS_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPublishHistory(): CalendarPublishHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(PUBLISH_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CalendarPublishHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function savePublishHistory(entries: CalendarPublishHistoryEntry[]): void {
  try {
    window.localStorage.setItem(PUBLISH_HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetEventsToDefault(
  year: number = 2027,
  birthdayCadence: 1 | 2 | 3 = 1,
  studyCadence: StudyCadence = 'biweekly',
  studyWeekday: number = 5
): CalendarEvent[] {
  const base =
    year === 2027 && birthdayCadence === 3
      ? cloneDefaultEvents()
      : buildDefaultEventsForYear(year, birthdayCadence);
  const fresh =
    studyCadence === 'biweekly' && studyWeekday === 5
      ? base
      : syncEventsWithStudySchedule(base, {
          year,
          studyCadence,
          studyWeekday,
        });
  saveEvents(fresh);
  return fresh;
}

export function cloneDefaultEvents(): CalendarEvent[] {
  return DEFAULT_EVENTS_2027.map((evt) => ({
    ...evt,
    checklist: evt.checklist.map((item) => ({ ...item })),
  }));
}

export function loadBirthdays(): BirthdayMember[] {
  try {
    const raw = window.localStorage.getItem(BIRTHDAYS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BirthdayMember[]) : [];
  } catch {
    return [];
  }
}

export function saveBirthdays(members: BirthdayMember[]): void {
  try {
    window.localStorage.setItem(BIRTHDAYS_STORAGE_KEY, JSON.stringify(members));
  } catch {
    // Ignore storage quota errors
  }
}

export function cloneDefaultCouples(): GroupCouple[] {
  return sortCouplesByRegistrationCode(
    ensureCoupleRegistrationCodes(DEFAULT_COUPLES_2027.map((c) => ({ ...c })))
  );
}

export function loadCouples(): GroupCouple[] {
  try {
    const raw = window.localStorage.getItem(COUPLES_STORAGE_KEY);
    if (!raw) return cloneDefaultCouples();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return cloneDefaultCouples();
    }
    return sortCouplesByRegistrationCode(ensureCoupleRegistrationCodes(parsed as GroupCouple[]));
  } catch {
    return cloneDefaultCouples();
  }
}

export function saveCouples(couples: GroupCouple[]): void {
  try {
    window.localStorage.setItem(COUPLES_STORAGE_KEY, JSON.stringify(couples));
  } catch {
    // Ignore storage quota errors
  }
}

function isLegacyDemoSeededAttendance(map: AttendanceMap): boolean {
  const records = Object.values(map);
  if (records.length === 0) return false;
  // Detect legacy auto-seed from buildDefaultAttendance2027 (seed-guest-* IDs or 30+ pre-completed records without explicit coupleStatuses)
  const hasSeedGuest = records.some((rec) =>
    (rec.guests ?? []).some((g) => typeof g.id === 'string' && g.id.startsWith('seed-guest-'))
  );
  if (hasSeedGuest) return true;
  const legacyImplicitCount = records.filter(
    (rec) =>
      rec.completed &&
      rec.presentCoupleIds.length > 0 &&
      (!rec.coupleStatuses || Object.keys(rec.coupleStatuses).length === 0)
  ).length;
  return legacyImplicitCount >= 24;
}

export function loadAttendance(): AttendanceMap {
  try {
    const rawV2 = window.localStorage.getItem(ATTENDANCE_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (parsed && typeof parsed === 'object') {
        return parsed as AttendanceMap;
      }
      return {};
    }

    // One-time check on legacy v1 storage: keep genuine manual records, drop auto-seeded demo data
    const rawLegacy = window.localStorage.getItem(LEGACY_ATTENDANCE_STORAGE_KEY);
    if (rawLegacy) {
      const parsedLegacy = JSON.parse(rawLegacy);
      if (
        parsedLegacy &&
        typeof parsedLegacy === 'object' &&
        !isLegacyDemoSeededAttendance(parsedLegacy as AttendanceMap)
      ) {
        return parsedLegacy as AttendanceMap;
      }
    }

    return {};
  } catch {
    return {};
  }
}

export function saveAttendance(attendance: AttendanceMap): void {
  try {
    window.localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(attendance));
  } catch {
    // Ignore storage quota errors
  }
}

export function cloneDefaultSettings(): AppSettings {
  return {
    ...DEFAULT_APP_SETTINGS,
    monthThemes: { ...DEFAULT_MONTH_THEMES },
    calendarCategories: cloneDefaultCalendarCategories(),
    calendarAdminFilter: createDefaultCalendarAdminFilter(),
  };
}

function normalizeBirthdayCadence(value: unknown): 1 | 2 | 3 {
  return value === 1 || value === 2 || value === 3 ? value : 1;
}

function normalizeCalendarYear(value: unknown, fallbackTitle?: string): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return clampCalendarYear(value);
  }
  if (typeof fallbackTitle === 'string') {
    const m = /\b(20\d{2})\b/.exec(fallbackTitle);
    if (m) return clampCalendarYear(Number(m[1]));
  }
  return 2027;
}

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return cloneDefaultSettings();
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const birthdayCadence = normalizeBirthdayCadence(parsed.birthdayCadence);
    const birthdaySchedule = Array.isArray(parsed.birthdaySchedule)
      ? parsed.birthdaySchedule.length === 0
        ? []
        : normalizeBirthdaySchedule(parsed.birthdaySchedule, birthdayCadence)
      : undefined;
    const studyCadence = normalizeStudyCadence(parsed.studyCadence);
    const studyWeekday = normalizeStudyWeekday(parsed.studyWeekday);
    const rawDescription = typeof parsed.description === 'string' ? parsed.description.trim() : '';
    const isLegacyAutoDescription =
      !rawDescription ||
      /uma confraternização por mês/i.test(rawDescription) ||
      /^(Duas reuniões|Reuniões semanais|Dois estudos|Estudos semanais)/i.test(rawDescription);
    const upgradedDescription = isLegacyAutoDescription
      ? DEFAULT_INSTITUTIONAL_DESCRIPTION
      : rawDescription;
    return {
      ...cloneDefaultSettings(),
      ...parsed,
      description: upgradedDescription,
      calendarYear: normalizeCalendarYear(parsed.calendarYear, parsed.calendarTitle),
      birthdayCadence,
      birthdaySchedule,
      studyCadence,
      studyWeekday,
      monthThemes: {
        ...DEFAULT_MONTH_THEMES,
        ...(parsed.monthThemes ?? {}),
      },
      calendarCategories: normalizeCalendarCategories(parsed.calendarCategories),
      calendarAdminFilter: normalizeCalendarAdminFilter(parsed.calendarAdminFilter),
    };
  } catch {
    return cloneDefaultSettings();
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetSettingsToDefault(): AppSettings {
  const fresh = cloneDefaultSettings();
  saveSettings(fresh);
  return fresh;
}

export function loadReadingProgress(): ReadingProgressState {
  try {
    const raw = window.localStorage.getItem(READING_STORAGE_KEY);
    if (!raw) return { completedDays: [], notes: {} };
    const parsed = JSON.parse(raw) as Partial<ReadingProgressState>;
    const completedDays = Array.isArray(parsed.completedDays)
      ? parsed.completedDays.filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 365)
      : [];
    const notes =
      parsed.notes && typeof parsed.notes === 'object' ? (parsed.notes as Record<number, string>) : {};
    return { completedDays, notes };
  } catch {
    return { completedDays: [], notes: {} };
  }
}

export function saveReadingProgress(progress: ReadingProgressState): void {
  try {
    window.localStorage.setItem(READING_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function cloneDefaultLoyaltyConfig(): LoyaltyConfig {
  return {
    ...DEFAULT_LOYALTY_CONFIG,
    bonusItems: DEFAULT_LOYALTY_CONFIG.bonusItems.map((item) => ({ ...item })),
  };
}

export function loadLoyaltyConfig(): LoyaltyConfig {
  try {
    const raw = window.localStorage.getItem(LOYALTY_STORAGE_KEY);
    if (!raw) return cloneDefaultLoyaltyConfig();
    const parsed = JSON.parse(raw) as Partial<LoyaltyConfig>;
    return ensurePunctualityBonusItem({
      countPresence: typeof parsed.countPresence === 'boolean' ? parsed.countPresence : true,
      countPartial: typeof parsed.countPartial === 'boolean' ? parsed.countPartial : true,
      countGuests: typeof parsed.countGuests === 'boolean' ? parsed.countGuests : true,
      presencePoints:
        typeof parsed.presencePoints === 'number' && parsed.presencePoints >= 0
          ? parsed.presencePoints
          : DEFAULT_LOYALTY_CONFIG.presencePoints,
      partialPresencePoints:
        typeof parsed.partialPresencePoints === 'number' && parsed.partialPresencePoints >= 0
          ? parsed.partialPresencePoints
          : DEFAULT_LOYALTY_CONFIG.partialPresencePoints,
      guestPoints:
        typeof parsed.guestPoints === 'number' && parsed.guestPoints >= 0
          ? parsed.guestPoints
          : DEFAULT_LOYALTY_CONFIG.guestPoints,
      bonusItems: Array.isArray(parsed.bonusItems)
        ? parsed.bonusItems
        : DEFAULT_LOYALTY_CONFIG.bonusItems.map((item) => ({ ...item })),
    });
  } catch {
    return cloneDefaultLoyaltyConfig();
  }
}

export function saveLoyaltyConfig(config: LoyaltyConfig): void {
  try {
    window.localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAdminSecurity(): AdminSecurityConfig {
  try {
    const raw = window.localStorage.getItem(ADMIN_SECURITY_STORAGE_KEY);
    if (!raw) return createDefaultAdminSecurity();
    const parsed = JSON.parse(raw) as Partial<AdminSecurityConfig>;
    const defaults = createDefaultAdminSecurity();
    if (!parsed || typeof parsed.pinHash !== 'string' || !parsed.pinHash) {
      return defaults;
    }
    return {
      pinHash: parsed.pinHash,
      isDefaultPin: Boolean(parsed.isDefaultPin),
      admins:
        Array.isArray(parsed.admins) && parsed.admins.length > 0
          ? parsed.admins
          : defaults.admins,
    };
  } catch {
    return createDefaultAdminSecurity();
  }
}

export function saveAdminSecurity(config: AdminSecurityConfig): void {
  try {
    window.localStorage.setItem(ADMIN_SECURITY_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function cloneDefaultLeadership(): LeadershipConfig {
  return {
    leaders: DEFAULT_LEADERSHIP_CONFIG.leaders.map((l) => ({ ...l })),
    apprenticePermissions: { ...DEFAULT_LEADERSHIP_CONFIG.apprenticePermissions },
    meetingResponsibilitiesNote: DEFAULT_LEADERSHIP_CONFIG.meetingResponsibilitiesNote,
  };
}

export function loadLeadership(): LeadershipConfig {
  try {
    const raw = window.localStorage.getItem(LEADERSHIP_STORAGE_KEY);
    if (!raw) return cloneDefaultLeadership();
    const parsed = JSON.parse(raw) as Partial<LeadershipConfig>;
    const defaults = cloneDefaultLeadership();
    return {
      leaders:
        Array.isArray(parsed.leaders) && parsed.leaders.length > 0
          ? parsed.leaders
          : defaults.leaders,
      apprenticePermissions: {
        ...defaults.apprenticePermissions,
        ...(parsed.apprenticePermissions ?? {}),
      },
      meetingResponsibilitiesNote:
        typeof parsed.meetingResponsibilitiesNote === 'string'
          ? parsed.meetingResponsibilitiesNote
          : defaults.meetingResponsibilitiesNote,
    };
  } catch {
    return cloneDefaultLeadership();
  }
}

export function saveLeadership(config: LeadershipConfig): void {
  try {
    window.localStorage.setItem(LEADERSHIP_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGroupActions(): GroupAction[] {
  try {
    const raw = window.localStorage.getItem(ACTIONS_STORAGE_KEY);
    if (!raw) return DEFAULT_GROUP_ACTIONS_2027.map((a) => ({ ...a }));
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GroupAction[]) : DEFAULT_GROUP_ACTIONS_2027.map((a) => ({ ...a }));
  } catch {
    return DEFAULT_GROUP_ACTIONS_2027.map((a) => ({ ...a }));
  }
}

export function saveGroupActions(actions: GroupAction[]): void {
  try {
    window.localStorage.setItem(ACTIONS_STORAGE_KEY, JSON.stringify(actions));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadMonthlyThemePlans(
  year: number,
  monthThemesOverride?: Record<number, string>
): Record<string, MonthlyThemePlan> {
  try {
    const raw = window.localStorage.getItem(MONTHLY_THEMES_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, MonthlyThemePlan>) : undefined;
    return seedMonthlyThemePlans(
      year,
      monthThemesOverride,
      parsed && typeof parsed === 'object' ? parsed : undefined
    );
  } catch {
    return seedMonthlyThemePlans(year, monthThemesOverride);
  }
}

export function saveMonthlyThemePlans(plans: Record<string, MonthlyThemePlan>): void {
  try {
    window.localStorage.setItem(MONTHLY_THEMES_STORAGE_KEY, JSON.stringify(plans));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStudyPlans(events: CalendarEvent[]): MeetingStudyPlan[] {
  try {
    const raw = window.localStorage.getItem(STUDY_PLANS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as MeetingStudyPlan[]) : undefined;
    return seedStudyPlansFromEvents(events, Array.isArray(parsed) ? parsed : undefined);
  } catch {
    return seedStudyPlansFromEvents(events);
  }
}

export function saveStudyPlans(studies: MeetingStudyPlan[]): void {
  try {
    window.localStorage.setItem(STUDY_PLANS_STORAGE_KEY, JSON.stringify(studies));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAnnualPlanning(
  initialYear: number = 2027,
  existingMonthThemes?: Record<number, string>
): AnnualPlanningState {
  // Preserve genuine user-customized month themes if any differ from old defaults
  const customOverrides: Record<number, string> = {};
  if (existingMonthThemes) {
    for (let m = 1; m <= 12; m += 1) {
      const value = existingMonthThemes[m]?.trim();
      if (value && value !== DEFAULT_MONTH_THEMES[m]) {
        customOverrides[m] = value;
      }
    }
  }
  const hasOverrides = Object.keys(customOverrides).length > 0;
  try {
    const raw = window.localStorage.getItem(ANNUAL_PLANNING_STORAGE_KEY);
    if (!raw) {
      return createDefaultAnnualPlanningState(
        initialYear,
        hasOverrides ? customOverrides : undefined
      );
    }
    const parsed = JSON.parse(raw);
    return normalizeAnnualPlanningState(
      parsed,
      initialYear,
      hasOverrides ? customOverrides : undefined
    );
  } catch {
    return createDefaultAnnualPlanningState(
      initialYear,
      hasOverrides ? customOverrides : undefined
    );
  }
}

export function saveAnnualPlanning(state: AnnualPlanningState): void {
  try {
    window.localStorage.setItem(ANNUAL_PLANNING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildWorkspaceBackup(
  settings: AppSettings,
  events: CalendarEvent[],
  birthdays: BirthdayMember[],
  readingProgress: ReadingProgressState,
  couples?: GroupCouple[],
  attendance?: AttendanceMap,
  loyaltyConfig?: LoyaltyConfig,
  leadership?: LeadershipConfig,
  groupActions?: GroupAction[],
  monthlyThemePlans?: Record<string, MonthlyThemePlan>,
  studyPlans?: MeetingStudyPlan[],
  annualPlanning?: AnnualPlanningState,
  plannerDraftEvents?: CalendarEvent[],
  publishHistory?: CalendarPublishHistoryEntry[]
): string {
  const payload: WorkspaceBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    events,
    birthdays,
    readingProgress,
    ...(couples ? { couples } : {}),
    ...(attendance ? { attendance } : {}),
    ...(loyaltyConfig ? { loyaltyConfig } : {}),
    ...(leadership ? { leadership } : {}),
    ...(groupActions ? { groupActions } : {}),
    ...(monthlyThemePlans ? { monthlyThemePlans } : {}),
    ...(studyPlans ? { studyPlans } : {}),
    ...(annualPlanning ? { annualPlanning } : {}),
    ...(plannerDraftEvents ? { plannerDraftEvents } : {}),
    ...(publishHistory ? { publishHistory } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseWorkspaceBackup(jsonText: string): WorkspaceBackupPayload | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<WorkspaceBackupPayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.events) || parsed.events.length === 0) return null;

    const parsedCadence = normalizeBirthdayCadence(parsed.settings?.birthdayCadence);
    const parsedSchedule = Array.isArray(parsed.settings?.birthdaySchedule)
      ? parsed.settings.birthdaySchedule.length === 0
        ? []
        : normalizeBirthdaySchedule(parsed.settings.birthdaySchedule, parsedCadence)
      : undefined;
    const settings: AppSettings = {
      ...cloneDefaultSettings(),
      ...(parsed.settings ?? {}),
      calendarYear: normalizeCalendarYear(
        parsed.settings?.calendarYear,
        parsed.settings?.calendarTitle
      ),
      birthdayCadence: parsedCadence,
      birthdaySchedule: parsedSchedule,
      studyCadence: normalizeStudyCadence(parsed.settings?.studyCadence),
      studyWeekday: normalizeStudyWeekday(parsed.settings?.studyWeekday),
      monthThemes: {
        ...DEFAULT_MONTH_THEMES,
        ...(parsed.settings?.monthThemes ?? {}),
      },
      calendarCategories: normalizeCalendarCategories(parsed.settings?.calendarCategories),
      calendarAdminFilter: normalizeCalendarAdminFilter(parsed.settings?.calendarAdminFilter),
    };
    const birthdays = Array.isArray(parsed.birthdays) ? parsed.birthdays : [];
    const completedDays = Array.isArray(parsed.readingProgress?.completedDays)
      ? parsed.readingProgress.completedDays.filter(
          (n): n is number => typeof n === 'number' && n >= 1 && n <= 365
        )
      : [];
    const notes =
      parsed.readingProgress?.notes && typeof parsed.readingProgress.notes === 'object'
        ? parsed.readingProgress.notes
        : {};
    const couples = Array.isArray(parsed.couples)
      ? sortCouplesByRegistrationCode(ensureCoupleRegistrationCodes(parsed.couples as GroupCouple[]))
      : undefined;
    const attendance =
      parsed.attendance && typeof parsed.attendance === 'object'
        ? (parsed.attendance as AttendanceMap)
        : undefined;
    const loyaltyConfig =
      parsed.loyaltyConfig && typeof parsed.loyaltyConfig === 'object'
        ? (parsed.loyaltyConfig as LoyaltyConfig)
        : undefined;
    const leadership =
      parsed.leadership && typeof parsed.leadership === 'object'
        ? (parsed.leadership as LeadershipConfig)
        : undefined;
    const groupActions = Array.isArray(parsed.groupActions)
      ? (parsed.groupActions as GroupAction[])
      : undefined;
    const monthlyThemePlans =
      parsed.monthlyThemePlans && typeof parsed.monthlyThemePlans === 'object'
        ? (parsed.monthlyThemePlans as Record<string, MonthlyThemePlan>)
        : undefined;
    const studyPlans = Array.isArray(parsed.studyPlans)
      ? (parsed.studyPlans as MeetingStudyPlan[])
      : undefined;
    const annualPlanning =
      parsed.annualPlanning && typeof parsed.annualPlanning === 'object'
        ? normalizeAnnualPlanningState(parsed.annualPlanning, settings.calendarYear)
        : undefined;
    const plannerDraftEvents = Array.isArray(parsed.plannerDraftEvents)
      ? (parsed.plannerDraftEvents as CalendarEvent[])
      : undefined;
    const publishHistory = Array.isArray(parsed.publishHistory)
      ? (parsed.publishHistory as CalendarPublishHistoryEntry[])
      : undefined;

    return {
      version: 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      settings,
      events: parsed.events as CalendarEvent[],
      birthdays: birthdays as BirthdayMember[],
      readingProgress: { completedDays, notes },
      couples,
      attendance,
      loyaltyConfig,
      leadership,
      groupActions,
      monthlyThemePlans,
      studyPlans,
      annualPlanning,
      plannerDraftEvents,
      publishHistory,
    };
  } catch {
    return null;
  }
}

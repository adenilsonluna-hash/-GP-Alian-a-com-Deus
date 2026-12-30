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
import {
  createDefaultMemberAccessConfig,
  normalizeMemberAccessConfig,
} from './memberAccessPermissions';
import { readCloudValue, writeCloudValue } from './cloudStore';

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
  memberAccessConfig: createDefaultMemberAccessConfig(),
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
    const parsed = readCloudValue<CalendarEvent[]>('events');
    if (parsed === null || !Array.isArray(parsed)) {
      return cloneDefaultEvents();
    }
    return parsed;
  } catch {
    return cloneDefaultEvents();
  }
}

export function saveEvents(events: CalendarEvent[]): void {
  writeCloudValue('events', events);
}

export function loadPlannerDraftEvents(fallbackOfficialEvents: CalendarEvent[]): CalendarEvent[] {
  try {
    const parsed = readCloudValue<CalendarEvent[]>('planner_draft_events');
    if (!parsed || !Array.isArray(parsed)) {
      return fallbackOfficialEvents.map((e) => ({
        ...e,
        checklist: e.checklist.map((item) => ({ ...item })),
      }));
    }
    return parsed;
  } catch {
    return fallbackOfficialEvents.map((e) => ({
      ...e,
      checklist: e.checklist.map((item) => ({ ...item })),
    }));
  }
}

export function savePlannerDraftEvents(events: CalendarEvent[]): void {
  writeCloudValue('planner_draft_events', events);
}

export function loadPublishHistory(): CalendarPublishHistoryEntry[] {
  try {
    const parsed = readCloudValue<CalendarPublishHistoryEntry[]>('publish_history');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePublishHistory(entries: CalendarPublishHistoryEntry[]): void {
  writeCloudValue('publish_history', entries.slice(0, 50));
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
    const parsed = readCloudValue<BirthdayMember[]>('birthdays');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBirthdays(members: BirthdayMember[]): void {
  writeCloudValue('birthdays', members);
}

export function cloneDefaultCouples(): GroupCouple[] {
  return sortCouplesByRegistrationCode(
    ensureCoupleRegistrationCodes(DEFAULT_COUPLES_2027.map((c) => ({ ...c })))
  );
}

export function loadCouples(): GroupCouple[] {
  try {
    const parsed = readCloudValue<GroupCouple[]>('couples');
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return cloneDefaultCouples();
    }
    return sortCouplesByRegistrationCode(ensureCoupleRegistrationCodes(parsed));
  } catch {
    return cloneDefaultCouples();
  }
}

export function saveCouples(couples: GroupCouple[]): void {
  writeCloudValue('couples', couples);
}

export function loadAttendance(): AttendanceMap {
  try {
    const parsed = readCloudValue<AttendanceMap>('attendance');
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveAttendance(attendance: AttendanceMap): void {
  writeCloudValue('attendance', attendance);
}

export function cloneDefaultSettings(): AppSettings {
  return {
    ...DEFAULT_APP_SETTINGS,
    monthThemes: { ...DEFAULT_MONTH_THEMES },
    calendarCategories: cloneDefaultCalendarCategories(),
    calendarAdminFilter: createDefaultCalendarAdminFilter(),
    memberAccessConfig: createDefaultMemberAccessConfig(),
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
    const parsed = readCloudValue<Partial<AppSettings>>('settings');
    if (!parsed || typeof parsed !== 'object') return cloneDefaultSettings();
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
      memberAccessConfig: normalizeMemberAccessConfig(parsed.memberAccessConfig),
    };
  } catch {
    return cloneDefaultSettings();
  }
}

export function saveSettings(settings: AppSettings): void {
  writeCloudValue('settings', settings);
}

export function resetSettingsToDefault(): AppSettings {
  const fresh = cloneDefaultSettings();
  saveSettings(fresh);
  return fresh;
}

export function loadReadingProgress(): ReadingProgressState {
  try {
    const parsed = readCloudValue<Partial<ReadingProgressState>>('reading_progress');
    if (!parsed || typeof parsed !== 'object') return { completedDays: [], notes: {} };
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
  writeCloudValue('reading_progress', progress);
}

export function cloneDefaultLoyaltyConfig(): LoyaltyConfig {
  return {
    ...DEFAULT_LOYALTY_CONFIG,
    bonusItems: DEFAULT_LOYALTY_CONFIG.bonusItems.map((item) => ({ ...item })),
  };
}

export function loadLoyaltyConfig(): LoyaltyConfig {
  try {
    const parsed = readCloudValue<Partial<LoyaltyConfig>>('loyalty_config');
    if (!parsed || typeof parsed !== 'object') return cloneDefaultLoyaltyConfig();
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
  writeCloudValue('loyalty_config', config);
}

export function loadAdminSecurity(): AdminSecurityConfig {
  try {
    const parsed = readCloudValue<Partial<AdminSecurityConfig>>('admin_security');
    const defaults = createDefaultAdminSecurity();
    if (!parsed || typeof parsed !== 'object') {
      return defaults;
    }
    return {
      pinHash: '',
      isDefaultPin: false,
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
  writeCloudValue('admin_security', {
    pinHash: '',
    isDefaultPin: false,
    admins: config.admins,
  });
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
    const parsed = readCloudValue<Partial<LeadershipConfig>>('leadership');
    if (!parsed || typeof parsed !== 'object') return cloneDefaultLeadership();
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
  writeCloudValue('leadership', config);
}

export function loadGroupActions(): GroupAction[] {
  try {
    const parsed = readCloudValue<GroupAction[]>('group_actions');
    return Array.isArray(parsed) ? parsed : DEFAULT_GROUP_ACTIONS_2027.map((a) => ({ ...a }));
  } catch {
    return DEFAULT_GROUP_ACTIONS_2027.map((a) => ({ ...a }));
  }
}

export function saveGroupActions(actions: GroupAction[]): void {
  writeCloudValue('group_actions', actions);
}

export function loadMonthlyThemePlans(
  year: number,
  monthThemesOverride?: Record<number, string>
): Record<string, MonthlyThemePlan> {
  try {
    const parsed = readCloudValue<Record<string, MonthlyThemePlan>>('monthly_theme_plans');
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
  writeCloudValue('monthly_theme_plans', plans);
}

export function loadStudyPlans(events: CalendarEvent[]): MeetingStudyPlan[] {
  try {
    const parsed = readCloudValue<MeetingStudyPlan[]>('study_plans');
    return seedStudyPlansFromEvents(events, Array.isArray(parsed) ? parsed : undefined);
  } catch {
    return seedStudyPlansFromEvents(events);
  }
}

export function saveStudyPlans(studies: MeetingStudyPlan[]): void {
  writeCloudValue('study_plans', studies);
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
    const parsed = readCloudValue<AnnualPlanningState>('annual_planning');
    if (!parsed) {
      return createDefaultAnnualPlanningState(
        initialYear,
        hasOverrides ? customOverrides : undefined
      );
    }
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
  writeCloudValue('annual_planning', state);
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

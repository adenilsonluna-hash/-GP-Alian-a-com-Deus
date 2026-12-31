import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AgendaView } from './components/AgendaView';
import { AnalyticsView, PresenceWorkspaceMode } from './components/AnalyticsView';
import { BibleErrorBoundary } from './components/BibleErrorBoundary';
import { BibleQaView } from './components/BibleQaView';
import { BibleView } from './components/BibleView';
import { BirthdaysView } from './components/BirthdaysView';
import { CalendarDetailViews } from './components/CalendarDetailViews';
import { CategoryDot } from './components/CategoryIcon';
import { ChurchServicesView } from './components/ChurchServicesView';
import { EventModal } from './components/EventModal';
import { FilterToolbar } from './components/FilterToolbar';
import { FirstAccessGate } from './components/FirstAccessGate';
import { FrequencyHistoryFilter } from './components/FrequencyHistoryPanel';
import { GuideHubTab, GuideHubView } from './components/GuideHubView';
import { HeroHeader } from './components/HeroHeader';
import { HymnalView } from './components/HymnalView';
import { LegendConfigModal } from './components/LegendConfigModal';
import { MemberPermissionsModal } from './components/MemberPermissionsModal';
import { MemberListFilter, MembersView } from './components/MembersView';
import { MonthCard } from './components/MonthCard';
import { NewEventModal } from './components/NewEventModal';
import { PrintHubView } from './components/PrintHubView';
import { ReadingPlanView } from './components/ReadingPlanView';
import { RoletaView } from './components/roleta/RoletaView';
import { SettingsView } from './components/SettingsView';
import { ShareCalendarImageModal } from './components/ShareCalendarImageModal';
import { SidebarNav, SidebarNavTarget } from './components/SidebarNav';
import { SongbookView } from './components/SongbookView';
import { WhatsAppStudioView } from './components/WhatsAppStudioView';
import { BIBLE_BOOK_BY_ID } from './data/bibleBooks';
import { MONTHS_2027 } from './data/calendar2027';
import {
  AccessTabKey,
  ActionStatus,
  AdminSecurityConfig,
  AnnualPlanningState,
  AppSettings,
  AttendanceMap,
  AttendanceMetaPatch,
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarAdminFilterConfig,
  CalendarCategoryConfig,
  CalendarDisplayMode,
  CalendarEvent,
  CalendarFilterState,
  CalendarPublishHistoryEntry,
  CalendarPublishPeriodFilter,
  CoupleGroupStatus,
  GroupAction,
  GroupCouple,
  IndividualSpousePresence,
  LeadershipConfig,
  LoyaltyConfig,
  MeetingGuest,
  MeetingStudyPlan,
  MemberAccessConfig,
  MonthlyThemePlan,
  PresenceStatus,
  PrintDocType,
  ReadingProgressState,
  StudyCadence,
  ViewMode,
} from './types/calendar';
import { BibleQaBibleTarget } from './types/bibleQa';
import { RoletaScoreLedgerEntry } from './types/roleta';
import type { VerifiedUserProfile } from './types/userAccess';
import {
  clampIsoDateToYear,
  normalizeCalendarAdminFilter,
  normalizeCalendarCategories,
  resolveCategoryConfig,
  resolveEffectiveCalendarFilter,
} from './utils/calendarCategories';
import {
  buildPublicShareCalendarUrl,
  getAdminAuthHeaders,
  isExternalAdminHiddenUrl,
} from './utils/adminAuth';
import { updateEventAttendanceMeta } from './utils/analyticsMath';
import {
  ANNUAL_MONTH_NAMES,
  buildCalendarSyncFromAnnualPlan,
  buildEmptyMonthThemesMap,
  clearAnnualPlanningYear,
  distributeAnnualStudiesToCalendarDraft,
  ensureAnnualYearPlan,
  extractMonthThemesMapForYear,
  hasAnnualPlanPendingCalendarChanges,
  saveAllAnnualYearMonths,
} from './utils/annualPlanningMath';
import {
  detectBirthdaySchedulePreset,
  filterEvents,
  filterMonthsForGrid,
  generateIcsContent,
  getBirthdayMembersForCelebrationMonth,
  resolveEffectiveBirthdaySchedule,
  syncEventsWithBirthdaySchedule,
  toIsoDate,
} from './utils/calendarMath';
import {
  buildDefaultFooterNoticeForYear,
  clampCalendarYear,
  updateSettingsForYear,
} from './utils/calendarYearMath';
import {
  getWeekdayFullLabel,
  normalizeStudyCadence,
  normalizeStudyWeekday,
} from './utils/studyScheduleMath';
import {
  addMeetingGuest,
  clearCouplePresenceStatus,
  clearEventAttendance,
  removeMeetingGuest,
  setCouplePresenceStatus,
  toggleMeetingGuestAttended,
} from './utils/loyaltyMath';
import {
  formatCoupleCodesSummary,
  getNextSpouseRegistrationCodes,
  sanitizeNumericCodeInput,
  sortCouplesByRegistrationCode,
} from './utils/memberCode';
import {
  LinkMembersOptions,
  isCoupleEffectivelyActive,
  linkTwoMembersAsCouple,
  syncAllModulesFromCouples,
  unlinkCoupleIntoMembers,
} from './utils/memberSync';
import {
  setIndividualSpousePresence,
  syncBirthdaysFromCouples,
} from './utils/pastoralMath';
import { stripRoletaLedgersFromAttendance } from './utils/roletaStorage';
import { sanitizeImageSrc } from './utils/safeUrl';
import {
  applySettingsToMonths,
  setDaysCompleted,
  toggleReadingDay,
} from './utils/readingMath';
import {
  applyBatchMonthThemes,
  duplicateStudyAsTemplate,
  makeMonthThemeKey,
  reorderMonthlyStudies,
  seedMonthlyThemePlans,
  updateCalendarMeetingWithSync,
} from './utils/guidePlannerMath';
import {
  applyCalendarPublishPlan,
  isProtectedCompletedActivity,
} from './utils/calendarPlanningPublish';
import {
  buildWorkspaceBackup,
  loadAdminSecurity,
  loadAnnualPlanning,
  loadAttendance,
  loadBirthdays,
  loadCouples,
  loadEvents,
  loadGroupActions,
  loadLeadership,
  loadLoyaltyConfig,
  loadMonthlyThemePlans,
  loadPlannerDraftEvents,
  loadPublishHistory,
  loadReadingProgress,
  loadSettings,
  loadStudyPlans,
  parseWorkspaceBackup,
  saveAdminSecurity,
  saveAnnualPlanning,
  saveAttendance,
  saveBirthdays,
  saveCouples,
  saveEvents,
  saveGroupActions,
  saveLeadership,
  saveLoyaltyConfig,
  saveMonthlyThemePlans,
  savePlannerDraftEvents,
  savePublishHistory,
  saveReadingProgress,
  saveSettings,
  saveStudyPlans,
} from './utils/storage';
import { AppThemeMode, loadAppTheme, saveAppTheme } from './utils/theme';
import {
  CloudDocKey,
  bootstrapCloudWorkspace,
  subscribeCloudChanges,
} from './utils/cloudStore';
import { logoutAdminSession } from './utils/adminAuth';
import {
  getFallbackAllowedView,
  isViewAllowedByTabs,
  normalizeMemberAccessConfig,
  resolveGlobalDefaultTabs,
  resolveMemberAllowedTabs,
} from './utils/memberAccessPermissions';
import {
  fetchCurrentUserSession,
  logoutUserSession,
  syncMemberAccessConfigMirror,
  syncMembersDirectoryMirror,
} from './utils/userAccessClient';

const ADMIN_ONLY_VIEWS: ViewMode[] = ['guide', 'settings', 'members', 'whatsapp'];

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [events, setEvents] = useState<CalendarEvent[]>(() => loadEvents());
  const [calendarDraftEvents, setCalendarDraftEvents] = useState<CalendarEvent[]>(() =>
    loadPlannerDraftEvents(loadEvents())
  );
  const [publishHistory, setPublishHistory] = useState<CalendarPublishHistoryEntry[]>(() =>
    loadPublishHistory()
  );
  const [couples, setCouples] = useState<GroupCouple[]>(() => loadCouples());
  const [birthdays, setBirthdays] = useState<BirthdayMember[]>(() =>
    syncBirthdaysFromCouples(loadBirthdays(), loadCouples())
  );
  const [readingProgress, setReadingProgress] = useState<ReadingProgressState>(() =>
    loadReadingProgress()
  );
  const [attendance, setAttendance] = useState<AttendanceMap>(() => loadAttendance());
  const [loyaltyConfig, setLoyaltyConfig] = useState<LoyaltyConfig>(() => loadLoyaltyConfig());
  const [adminSecurity, setAdminSecurity] = useState<AdminSecurityConfig>(() => loadAdminSecurity());
  const [leadership, setLeadership] = useState<LeadershipConfig>(() => loadLeadership());
  const [groupActions, setGroupActions] = useState<GroupAction[]>(() => loadGroupActions());
  const [monthlyThemePlans, setMonthlyThemePlans] = useState<Record<string, MonthlyThemePlan>>(() =>
    loadMonthlyThemePlans(settings.calendarYear ?? 2027, settings.monthThemes)
  );
  const [annualPlanning, setAnnualPlanning] = useState<AnnualPlanningState>(() =>
    loadAnnualPlanning(settings.calendarYear ?? 2027, settings.monthThemes)
  );
  const [studyPlans, setStudyPlans] = useState<MeetingStudyPlan[]>(() => loadStudyPlans(events));

  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [pendingAdminView, setPendingAdminView] = useState<ViewMode | null>(null);

  const [isExternalPublicLink] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return isExternalAdminHiddenUrl(window.location.search, window.location.hostname);
  });

  const [hasEnteredSystem, setHasEnteredSystem] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' || params.get('tab') === 'album') return true;
    try {
      return window.sessionStorage.getItem('gp_entered_system') === '1';
    } catch {
      return false;
    }
  });
  const [memberPermissionsModalOpen, setMemberPermissionsModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<VerifiedUserProfile | null>(null);
  const [cloudBootstrapped, setCloudBootstrapped] = useState<boolean>(false);

  const [activeView, setActiveView] = useState<ViewMode>(() => {
    if (typeof window === 'undefined') return 'grid';
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    return tabParam === 'album' ? 'analytics' : 'grid';
  });
  const [bibleJumpTarget, setBibleJumpTarget] = useState<BibleQaBibleTarget | null>(null);
  const [presenceTab, setPresenceTab] = useState<PresenceWorkspaceMode>(() => {
    if (typeof window === 'undefined') return 'chamada';
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    return tabParam === 'album' ? 'album' : 'chamada';
  });
  const [guideInitialTab, setGuideInitialTab] = useState<GuideHubTab | null>(null);
  const [guideMeetingIdToConfigure, setGuideMeetingIdToConfigure] = useState<string | null>(null);
  const [memberEditTargetId, setMemberEditTargetId] = useState<string | null>(null);
  const [memberStatusFilter, setMemberStatusFilter] = useState<MemberListFilter | null>(null);
  const [selectedPrintDoc, setSelectedPrintDoc] = useState<PrintDocType>('calendar');
  const [whatsappTargetEventId, setWhatsappTargetEventId] = useState<string | null>(null);
  const [attendanceTargetEventId, setAttendanceTargetEventId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('tab') === 'album' ? params.get('encontro') : null;
  });
  const [attendanceTargetCoupleId, setAttendanceTargetCoupleId] = useState<string | null>(null);
  const [attendanceTargetStatusFilter, setAttendanceTargetStatusFilter] =
    useState<FrequencyHistoryFilter | null>(null);
  const [filter, setFilter] = useState<CalendarFilterState>({
    search: '',
    category: 'all',
    quarter: 'all',
    month: 1,
  });
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [newEventModalOpen, setNewEventModalOpen] = useState(false);
  const [legendConfigOpen, setLegendConfigOpen] = useState(false);
  const [calendarDisplayMode, setCalendarDisplayMode] = useState<CalendarDisplayMode>(
    () => normalizeCalendarAdminFilter(settings.calendarAdminFilter).displayMode
  );
  const [focusedDate, setFocusedDate] = useState<string>(() => {
    const now = new Date();
    const yr = clampCalendarYear(settings.calendarYear ?? 2027);
    const iso = toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
    return clampIsoDateToYear(iso, yr);
  });
  const [shareModalMonths, setShareModalMonths] = useState<number[] | null>(null);
  const [prefillDate, setPrefillDate] = useState<string | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [theme, setTheme] = useState<AppThemeMode>(() => loadAppTheme());

  useEffect(() => {
    saveAppTheme(theme);
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    void fetchCurrentUserSession().then((res) => {
      if (cancelled) return;
      if (res.authenticated && res.user) {
        setCurrentUser(res.user);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const markSystemEntered = () => {
    setHasEnteredSystem(true);
    try {
      window.sessionStorage.setItem('gp_entered_system', '1');
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleLogoutUser = () => {
    void logoutUserSession().finally(() => {
      setCurrentUser(null);
      showNotice('Você voltou ao acesso livre padrão.');
    });
  };

  const didMountCloudSyncRef = useRef(false);
  const skipNextCloudSaveRef = useRef<Set<CloudDocKey>>(new Set());

  useEffect(() => {
    const unsubscribe = subscribeCloudChanges((changedKeys) => {
      const keySet = new Set<CloudDocKey>(changedKeys);
      const latestSettings = loadSettings();
      const latestEvents = loadEvents();
      const latestCouples = loadCouples();

      if (keySet.has('settings')) {
        skipNextCloudSaveRef.current.add('settings');
        setSettings(latestSettings);
      }
      if (keySet.has('events')) {
        skipNextCloudSaveRef.current.add('events');
        setEvents(latestEvents);
      }
      if (keySet.has('planner_draft_events')) {
        skipNextCloudSaveRef.current.add('planner_draft_events');
        setCalendarDraftEvents(loadPlannerDraftEvents(latestEvents));
      }
      if (keySet.has('publish_history')) {
        skipNextCloudSaveRef.current.add('publish_history');
        setPublishHistory(loadPublishHistory());
      }
      if (keySet.has('couples')) {
        skipNextCloudSaveRef.current.add('couples');
        setCouples(latestCouples);
      }
      if (keySet.has('birthdays') || keySet.has('couples')) {
        skipNextCloudSaveRef.current.add('birthdays');
        setBirthdays(syncBirthdaysFromCouples(loadBirthdays(), latestCouples));
      }
      if (keySet.has('reading_progress')) {
        skipNextCloudSaveRef.current.add('reading_progress');
        setReadingProgress(loadReadingProgress());
      }
      if (keySet.has('attendance')) {
        skipNextCloudSaveRef.current.add('attendance');
        setAttendance(loadAttendance());
      }
      if (keySet.has('loyalty_config')) {
        skipNextCloudSaveRef.current.add('loyalty_config');
        setLoyaltyConfig(loadLoyaltyConfig());
      }
      if (keySet.has('admin_security')) {
        skipNextCloudSaveRef.current.add('admin_security');
        setAdminSecurity(loadAdminSecurity());
      }
      if (keySet.has('leadership')) {
        skipNextCloudSaveRef.current.add('leadership');
        setLeadership(loadLeadership());
      }
      if (keySet.has('group_actions')) {
        skipNextCloudSaveRef.current.add('group_actions');
        setGroupActions(loadGroupActions());
      }
      if (keySet.has('monthly_theme_plans')) {
        skipNextCloudSaveRef.current.add('monthly_theme_plans');
        setMonthlyThemePlans(
          loadMonthlyThemePlans(latestSettings.calendarYear ?? 2027, latestSettings.monthThemes)
        );
      }
      if (keySet.has('study_plans')) {
        skipNextCloudSaveRef.current.add('study_plans');
        setStudyPlans(loadStudyPlans(latestEvents));
      }
      if (keySet.has('annual_planning')) {
        skipNextCloudSaveRef.current.add('annual_planning');
        setAnnualPlanning(
          loadAnnualPlanning(latestSettings.calendarYear ?? 2027, latestSettings.monthThemes)
        );
      }
    });

    void bootstrapCloudWorkspace().finally(() => {
      setCloudBootstrapped(true);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    document.title = `${settings.groupName} · ${settings.calendarTitle}`;
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('settings')) return;
    saveSettings(settings);
    if (isAdmin && settings.memberAccessConfig) {
      void syncMemberAccessConfigMirror(settings.memberAccessConfig, getAdminAuthHeaders());
    }
  }, [settings, isAdmin]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('events')) return;
    saveEvents(events);
  }, [events]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('planner_draft_events')) return;
    savePlannerDraftEvents(calendarDraftEvents);
  }, [calendarDraftEvents]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('publish_history')) return;
    savePublishHistory(publishHistory);
  }, [publishHistory]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('birthdays')) return;
    saveBirthdays(birthdays);
  }, [birthdays]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('reading_progress')) return;
    saveReadingProgress(readingProgress);
  }, [readingProgress]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('couples')) return;
    saveCouples(couples);
    if (isAdmin) {
      void syncMembersDirectoryMirror(couples, getAdminAuthHeaders());
    }
  }, [couples, isAdmin]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('attendance')) return;
    saveAttendance(attendance);
  }, [attendance]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('loyalty_config')) return;
    saveLoyaltyConfig(loyaltyConfig);
  }, [loyaltyConfig]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('admin_security')) return;
    saveAdminSecurity(adminSecurity);
  }, [adminSecurity]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('leadership')) return;
    saveLeadership(leadership);
  }, [leadership]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('group_actions')) return;
    saveGroupActions(groupActions);
  }, [groupActions]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('monthly_theme_plans')) return;
    saveMonthlyThemePlans(monthlyThemePlans);
  }, [monthlyThemePlans]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('study_plans')) return;
    saveStudyPlans(studyPlans);
  }, [studyPlans]);

  useEffect(() => {
    if (!didMountCloudSyncRef.current) return;
    if (skipNextCloudSaveRef.current.delete('annual_planning')) return;
    saveAnnualPlanning(annualPlanning);
  }, [annualPlanning]);

  useEffect(() => {
    didMountCloudSyncRef.current = true;
  }, []);

  const showNotice = (message: string) => {
    setFeedbackNotice(message);
    window.setTimeout(() => {
      setFeedbackNotice((curr) => (curr === message ? null : curr));
    }, 3200);
  };

  const activeYear = clampCalendarYear(settings.calendarYear ?? 2027);

  const memberAccessConfig = useMemo(
    () => normalizeMemberAccessConfig(settings.memberAccessConfig),
    [settings.memberAccessConfig]
  );

  const effectiveAllowedTabs = useMemo<ReadonlySet<AccessTabKey> | null>(() => {
    if (isAdmin) return null;
    if (currentUser) {
      if (!cloudBootstrapped && Array.isArray(currentUser.allowedTabs)) {
        return new Set<AccessTabKey>(currentUser.allowedTabs);
      }
      const resolved = resolveMemberAllowedTabs({
        config: memberAccessConfig,
        memberKey: currentUser.memberKey,
        coupleId: currentUser.memberCoupleId,
      });
      return new Set<AccessTabKey>(resolved.allowedTabs);
    }
    const freeDefault = resolveGlobalDefaultTabs(memberAccessConfig);
    return new Set<AccessTabKey>(freeDefault.allowedTabs);
  }, [isAdmin, currentUser, cloudBootstrapped, memberAccessConfig]);

  const handleUpdateMemberAccessConfig = (nextConfig: MemberAccessConfig) => {
    setSettings((prev) => ({
      ...prev,
      memberAccessConfig: nextConfig,
    }));
    showNotice('Permissões de acesso atualizadas.');
  };

  const canAccessGuide = isAdmin || Boolean(effectiveAllowedTabs?.has('guide'));
  const canAccessMembers =
    isAdmin || Boolean(effectiveAllowedTabs?.has('members') || effectiveAllowedTabs?.has('guide'));
  const canAccessAnalytics =
    isAdmin ||
    Boolean(effectiveAllowedTabs?.has('analytics') || effectiveAllowedTabs?.has('guide'));
  const canAccessBirthdays =
    isAdmin ||
    Boolean(effectiveAllowedTabs?.has('birthdays') || effectiveAllowedTabs?.has('guide'));
  const canAccessWhatsApp = isAdmin || Boolean(effectiveAllowedTabs?.has('whatsapp'));
  const canAccessSettings = isAdmin || Boolean(effectiveAllowedTabs?.has('settings'));

  useEffect(() => {
    if (!effectiveAllowedTabs) return;
    if (!isViewAllowedByTabs(activeView, effectiveAllowedTabs)) {
      const fallback = getFallbackAllowedView(effectiveAllowedTabs);
      if (fallback && fallback !== activeView) {
        setActiveView(fallback);
      }
    }
  }, [activeView, effectiveAllowedTabs]);

  useEffect(() => {
    document.title = `${settings.groupName} · ${settings.calendarTitle}`;
  }, [settings.groupName, settings.calendarTitle]);

  const monthsWithThemes = useMemo(
    () => applySettingsToMonths(MONTHS_2027, settings),
    [settings]
  );

  const todayIso = useMemo(() => {
    const now = new Date();
    return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);

  const calendarCategories = useMemo(
    () => normalizeCalendarCategories(settings.calendarCategories),
    [settings.calendarCategories]
  );

  const churchCategory = useMemo(
    () => resolveCategoryConfig('church', calendarCategories),
    [calendarCategories]
  );

  const counts = useMemo(() => {
    let study = 0;
    let fellowship = 0;
    let birthday = 0;
    for (const evt of events) {
      if (evt.category === 'study') study++;
      else if (evt.category === 'fellowship') fellowship++;
      else if (evt.category === 'birthday') birthday++;
    }
    return { study, fellowship, birthday };
  }, [events]);

  const adminCalendarFilter = useMemo(
    () => normalizeCalendarAdminFilter(settings.calendarAdminFilter),
    [settings.calendarAdminFilter]
  );

  const effectiveGridFilter = useMemo(
    () => resolveEffectiveCalendarFilter(adminCalendarFilter),
    [adminCalendarFilter]
  );

  const filteredEvents = useMemo(
    () => filterEvents(events, activeView === 'grid' ? effectiveGridFilter : filter),
    [events, activeView, effectiveGridFilter, filter]
  );

  const gridFilteredEvents = useMemo(
    () => filterEvents(events, effectiveGridFilter),
    [events, effectiveGridFilter]
  );

  const detailViewEvents = useMemo(
    () =>
      filterEvents(events, {
        ...effectiveGridFilter,
        quarter: 'all',
      }),
    [events, effectiveGridFilter]
  );

  const filteredMonths = useMemo(
    () => filterMonthsForGrid(monthsWithThemes, events, effectiveGridFilter),
    [monthsWithThemes, events, effectiveGridFilter]
  );

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '?modo=calendario';
    return buildPublicShareCalendarUrl(window.location.origin, window.location.pathname);
  }, []);

  const handleSaveEvent = (updated: CalendarEvent) => {
    const synced = updateCalendarMeetingWithSync({
      events,
      studies: studyPlans,
      updatedEvent: updated,
    });
    setEvents(synced.events.sort((a, b) => a.date.localeCompare(b.date)));
    setStudyPlans(synced.studies);
    showNotice('Encontro atualizado e sincronizado no calendário.');
  };

  const handleSaveDraftMeetingFromGuide = (meeting: CalendarEvent, isNew: boolean) => {
    if (isNew) {
      setCalendarDraftEvents((prev) =>
        [...prev, meeting].sort((a, b) => a.date.localeCompare(b.date))
      );
      if (meeting.studyId) {
        setStudyPlans((prev) =>
          prev.map((s) =>
            s.id === meeting.studyId
              ? {
                  ...s,
                  eventId: meeting.id,
                  date: meeting.date,
                  minister: meeting.minister || s.minister,
                  updatedAt: new Date().toISOString(),
                }
              : s
          )
        );
      }
      showNotice(
        'Atividade salva no rascunho. Use "Aplicar Planejamento no Calendário" quando estiver pronto para publicar.'
      );
      return;
    }

    const synced = updateCalendarMeetingWithSync({
      events: calendarDraftEvents,
      studies: studyPlans,
      updatedEvent: meeting,
    });
    setCalendarDraftEvents(synced.events.sort((a, b) => a.date.localeCompare(b.date)));
    setStudyPlans(synced.studies);
    showNotice('Alteração salva no rascunho do planejamento (o Calendário oficial permanece preservado até a publicação).');
  };

  const handleDuplicateDraftMeetingFromGuide = (meeting: CalendarEvent) => {
    const duplicate: CalendarEvent = {
      ...meeting,
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${meeting.title} (Cópia)`,
      status: 'planejada',
      isCustom: true,
      isModified: true,
      checklist: meeting.checklist.map((item) => ({ ...item, done: false })),
      changeLog: undefined,
      rescheduledFrom: undefined,
    };
    setCalendarDraftEvents((prev) =>
      [...prev, duplicate].sort((a, b) => a.date.localeCompare(b.date))
    );
    showNotice('Atividade duplicada no rascunho do planejamento.');
  };

  const handleDeleteDraftMeetingFromGuide = (eventId: string) => {
    const target =
      calendarDraftEvents.find((e) => e.id === eventId) ??
      events.find((e) => e.id === eventId);
    if (target && isProtectedCompletedActivity(target, attendance)) {
      showNotice(
        'Atividades já realizadas com registro de presença ou Roleta são protegidas e não podem ser excluídas.'
      );
      return;
    }
    setCalendarDraftEvents((prev) => prev.filter((e) => e.id !== eventId));
    showNotice('Atividade removida do rascunho (só sairá do Calendário oficial após publicação).');
  };

  const handleAddGeneratedDraftEvents = (createdEvents: CalendarEvent[]) => {
    if (createdEvents.length === 0) return;
    setCalendarDraftEvents((prev) =>
      [...prev, ...createdEvents].sort((a, b) => a.date.localeCompare(b.date))
    );
    showNotice(
      `${createdEvents.length} atividade(s) adicionada(s) ao rascunho do planejamento.`
    );
  };

  const handleSaveDraftExplicitly = () => {
    savePlannerDraftEvents(calendarDraftEvents);
    showNotice('Rascunho do planejamento salvo com segurança.');
  };

  const handlePublishCalendarPlan = (params: {
    periodFilter: CalendarPublishPeriodFilter;
    publishedBy: string;
  }) => {
    const result = applyCalendarPublishPlan({
      draftEvents: calendarDraftEvents,
      officialEvents: events,
      attendance,
      periodFilter: params.periodFilter,
      publishedBy: params.publishedBy,
    });
    setEvents(result.nextOfficialEvents);
    setCalendarDraftEvents(result.nextDraftEvents);
    setPublishHistory((prev) => [result.historyEntry, ...prev].slice(0, 50));
    showNotice(
      `Planejamento de ${result.historyEntry.periodLabel} aplicado ao Calendário oficial (+${result.historyEntry.addedCount} novas, ${result.historyEntry.modifiedCount} alteradas, ${result.historyEntry.removedCount} removidas).`
    );
  };

  const handleSaveMonthlyTheme = (plan: MonthlyThemePlan) => {
    setMonthlyThemePlans((prev) => ({
      ...prev,
      [plan.id]: plan,
    }));
    if (plan.year === activeYear && plan.title.trim()) {
      setSettings((prev) => ({
        ...prev,
        monthThemes: {
          ...prev.monthThemes,
          [plan.month]: plan.title.trim(),
        },
      }));
    }
    showNotice(`Tema de ${plan.month}/${plan.year} salvo e sincronizado.`);
  };

  const handleSaveStudyPlan = (study: MeetingStudyPlan) => {
    setStudyPlans((prev) => {
      const exists = prev.some((s) => s.id === study.id);
      const next = exists
        ? prev.map((s) => (s.id === study.id ? study : s))
        : [...prev, study];
      return next;
    });

    if (study.eventId) {
      setEvents((prev) =>
        prev.map((evt) => {
          if (evt.id === study.eventId) {
            return {
              ...evt,
              studyId: study.id,
              title: study.title,
              verseRef: study.mainBibleText || evt.verseRef,
              minister: study.minister || evt.minister,
              isModified: true,
            };
          }
          if (evt.studyId === study.id && evt.id !== study.eventId) {
            return { ...evt, studyId: undefined };
          }
          return evt;
        })
      );
    }
    showNotice(`Estudo "${study.title}" salvo.`);
  };

  const handleDeleteStudyPlan = (studyId: string) => {
    setStudyPlans((prev) => prev.filter((s) => s.id !== studyId));
    setEvents((prev) =>
      prev.map((evt) => (evt.studyId === studyId ? { ...evt, studyId: undefined } : evt))
    );
    showNotice('Estudo removido do planejamento.');
  };

  const handleReorderStudyPlans = (
    year: number,
    month: number,
    studyId: string,
    direction: 'up' | 'down'
  ) => {
    setStudyPlans((prev) => reorderMonthlyStudies(prev, year, month, studyId, direction));
  };

  const handleDuplicateStudyPlan = (studyId: string) => {
    const source = studyPlans.find((s) => s.id === studyId);
    if (!source) return;
    const monthCount = studyPlans.filter(
      (s) => s.year === source.year && s.month === source.month
    ).length;
    const copy = duplicateStudyAsTemplate(source, source.year, source.month, monthCount + 1);
    setStudyPlans((prev) => [...prev, copy]);
    showNotice(`Estudo duplicado como rascunho: "${copy.title}".`);
  };

  const handleCreateEvents = (createdList: CalendarEvent[]) => {
    if (createdList.length === 0) return;
    setEvents((prev) =>
      [...prev, ...createdList].sort((a, b) => a.date.localeCompare(b.date))
    );
    showNotice(
      createdList.length === 1
        ? 'Novo encontro adicionado ao calendário.'
        : `${createdList.length} encontros adicionados ao calendário.`
    );
  };

  const handleDeleteEvent = (id: string) => {
    setEvents((prev) => prev.filter((item) => item.id !== id));
    setStudyPlans((prev) =>
      prev.map((s) => (s.eventId === id ? { ...s, eventId: undefined } : s))
    );
    showNotice('Encontro removido.');
  };

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    const targetYear = clampCalendarYear(next.calendarYear ?? 2027);
    setMonthlyThemePlans((prev) => {
      const updated = { ...prev };
      for (let m = 1; m <= 12; m++) {
        const key = makeMonthThemeKey(targetYear, m);
        const title = next.monthThemes[m];
        if (title && updated[key] && updated[key].title !== title) {
          updated[key] = { ...updated[key], title, updatedAt: new Date().toISOString() };
        }
      }
      return updated;
    });
    showNotice('Configurações atualizadas.');
  };

  const handleSaveAllMonthThemes = (nextThemes: Record<number, string>) => {
    const result = applyBatchMonthThemes(
      activeYear,
      nextThemes,
      settings.monthThemes,
      monthlyThemePlans
    );
    setSettings((prev) => ({
      ...prev,
      monthThemes: result.monthThemes,
    }));
    setMonthlyThemePlans(result.monthlyThemePlans);
    showNotice(
      result.changedCount > 0
        ? `Temas mensais de ${activeYear} atualizados (${result.changedCount} ${
            result.changedCount === 1 ? 'mês alterado' : 'meses alterados'
          }).`
        : `Temas mensais de ${activeYear} salvos.`
    );
  };

  const handleUpdateAnnualPlanning = (next: AnnualPlanningState) => {
    setAnnualPlanning(next);
  };

  const handleDistributeAnnualStudiesToCalendar = (targetYear: number, targetMonth?: number) => {
    const result = distributeAnnualStudiesToCalendarDraft({
      annualPlanning,
      year: targetYear,
      month: targetMonth,
      draftEvents: calendarDraftEvents,
      defaultStudyTime: settings.defaultStudyTime,
      defaultLocation: settings.defaultLocation,
      studyWeekday: settings.studyWeekday,
      calendarCategories,
    });
    setCalendarDraftEvents(result.nextDraftEvents);
    const scopeLabel = targetMonth
      ? `${ANNUAL_MONTH_NAMES[targetMonth - 1]?.name ?? `Mês ${targetMonth}`}/${targetYear}`
      : `ano ${targetYear}`;
    if (result.addedCount === 0 && result.updatedCount === 0) {
      showNotice(
        `Os encontros de ${scopeLabel} já estão atualizados no rascunho do planejamento (sem duplicidades).`
      );
      return;
    }
    const parts: string[] = [];
    if (result.addedCount > 0) {
      parts.push(
        `${result.addedCount} ${result.addedCount === 1 ? 'novo encontro adicionado' : 'novos encontros adicionados'}`
      );
    }
    if (result.updatedCount > 0) {
      parts.push(
        `${result.updatedCount} ${result.updatedCount === 1 ? 'atualizado' : 'atualizados'}`
      );
    }
    showNotice(
      `Encontros de ${scopeLabel} atualizados no planejamento (${parts.join(' · ')}). Clique em "Enviar ao Calendário" para publicar.`
    );
  };

  const handleSavePlanningChanges = (targetYear: number) => {
    const safeYear = clampCalendarYear(targetYear);
    const savedPlan = saveAllAnnualYearMonths(ensureAnnualYearPlan(annualPlanning, safeYear), safeYear);
    const syncedDraft = buildCalendarSyncFromAnnualPlan({
      annualPlanning: savedPlan,
      year: safeYear,
      currentEvents: calendarDraftEvents,
      defaultStudyTime: settings.defaultStudyTime,
      defaultLocation: settings.defaultLocation,
      studyWeekday: settings.studyWeekday,
      calendarCategories,
      attendance,
    });
    setAnnualPlanning(savedPlan);
    saveAnnualPlanning(savedPlan);
    setCalendarDraftEvents(syncedDraft.nextEvents);
    savePlannerDraftEvents(syncedDraft.nextEvents);
    showNotice(
      `Planejamento de ${safeYear} salvo! Agora clique em "Enviar ao Calendário" para atualizar o calendário e os formulários.`
    );
  };

  const handleSendPlanningToCalendar = (targetYear: number) => {
    const safeYear = clampCalendarYear(targetYear);
    const savedPlan = saveAllAnnualYearMonths(ensureAnnualYearPlan(annualPlanning, safeYear), safeYear);

    const diffCheck = hasAnnualPlanPendingCalendarChanges({
      annualPlanning: savedPlan,
      year: safeYear,
      publishedEvents: events,
      publishedMonthThemes: settings.monthThemes,
      defaultStudyTime: settings.defaultStudyTime,
      defaultLocation: settings.defaultLocation,
      studyWeekday: settings.studyWeekday,
      calendarCategories,
      attendance,
    });

    if (safeYear === activeYear && !diffCheck.hasChanges) {
      setAnnualPlanning(savedPlan);
      saveAnnualPlanning(savedPlan);
      showNotice(
        `Nenhuma alteração pendente: o calendário de ${safeYear} já está sincronizado com o planejamento (sem duplicidades).`
      );
      return;
    }

    const synced = buildCalendarSyncFromAnnualPlan({
      annualPlanning: savedPlan,
      year: safeYear,
      currentEvents: events,
      defaultStudyTime: settings.defaultStudyTime,
      defaultLocation: settings.defaultLocation,
      studyWeekday: settings.studyWeekday,
      calendarCategories,
      attendance,
    });

    const yearThemesMap = extractMonthThemesMapForYear(savedPlan, safeYear);
    if (safeYear !== activeYear) {
      setSettings((prev) => ({
        ...updateSettingsForYear(prev, safeYear),
        monthThemes: yearThemesMap,
      }));
      setFocusedDate((prev) => clampIsoDateToYear(prev, safeYear));
    } else {
      setSettings((prev) => ({
        ...prev,
        monthThemes: yearThemesMap,
      }));
    }

    setMonthlyThemePlans((prev) => {
      const result = applyBatchMonthThemes(safeYear, yearThemesMap, settings.monthThemes, prev);
      return result.monthlyThemePlans;
    });

    setAnnualPlanning(savedPlan);
    setEvents(synced.nextEvents);
    saveEvents(synced.nextEvents);
    setCalendarDraftEvents(synced.nextEvents);
    savePlannerDraftEvents(synced.nextEvents);
    saveAnnualPlanning(savedPlan);

    const historyEntry: CalendarPublishHistoryEntry = {
      id: `pub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      publishedAt: new Date().toISOString(),
      publishedBy: 'Guia',
      periodLabel: `Ano completo ${safeYear}`,
      periodFilter: {
        periodType: 'year',
        year: safeYear,
      },
      addedCount: synced.addedCount,
      modifiedCount: synced.updatedCount,
      removedCount: synced.removedCount,
      unchangedCount: Math.max(0, synced.totalInYear - synced.addedCount - synced.updatedCount),
      protectedCompletedCount: 0,
      previousOfficialSnapshot: [],
    };
    setPublishHistory((prev) => [historyEntry, ...prev].slice(0, 50));

    showNotice(
      `Calendário de ${safeYear} atualizado com ${synced.totalInYear} ${
        synced.totalInYear === 1 ? 'encontro' : 'encontros'
      } e temas mensais do planejamento (sem duplicidades).`
    );
  };

  const handleClearAllCalendarEvents = (options?: { alsoClearPlanning?: boolean }) => {
    const emptyThemes = buildEmptyMonthThemesMap();
    setEvents([]);
    saveEvents([]);
    setCalendarDraftEvents([]);
    savePlannerDraftEvents([]);
    setSettings((prev) => ({
      ...prev,
      monthThemes: emptyThemes,
    }));
    setMonthlyThemePlans((prev) => {
      const nextPlans: Record<string, MonthlyThemePlan> = { ...prev };
      const yearPrefix = `${activeYear}-`;
      for (const key of Object.keys(nextPlans)) {
        if (key.startsWith(yearPrefix)) {
          nextPlans[key] = {
            ...nextPlans[key],
            title: '',
            updatedAt: new Date().toISOString(),
          };
        }
      }
      return nextPlans;
    });
    setSelectedEventId(null);

    if (options?.alsoClearPlanning) {
      const clearedPlan = clearAnnualPlanningYear(annualPlanning, activeYear);
      setAnnualPlanning(clearedPlan);
      saveAnnualPlanning(clearedPlan);
      showNotice(
        `Todos os dados do calendário e do planejamento anual de ${activeYear} foram apagados.`
      );
      return;
    }

    showNotice(
      `Todos os dados do calendário de ${activeYear} foram apagados. O planejamento anual permanece salvo para reenviar quando desejar.`
    );
  };

  const handleChangeCalendarYear = (nextYear: number) => {
    const targetYear = clampCalendarYear(nextYear);
    if (targetYear === activeYear) return;
    const nextAnnualPlanning = ensureAnnualYearPlan(annualPlanning, targetYear);
    const hasPublishedEventsInTarget = events.some((e) => e.date.startsWith(`${targetYear}-`));
    const targetThemesMap = hasPublishedEventsInTarget
      ? extractMonthThemesMapForYear(nextAnnualPlanning, targetYear)
      : buildEmptyMonthThemesMap();
    const nextSettings: AppSettings = {
      ...updateSettingsForYear(settings, targetYear),
      monthThemes: targetThemesMap,
    };
    setAnnualPlanning(nextAnnualPlanning);
    setSettings(nextSettings);
    setFocusedDate((prev) => clampIsoDateToYear(prev, targetYear));
    setSelectedEventId(null);
    showNotice(
      hasPublishedEventsInTarget
        ? `Calendário alternado para ${targetYear}.`
        : `Ano ativo alterado para ${targetYear}. Salve e envie o Planejamento Anual de ${targetYear} para preencher o calendário.`
    );
  };

  const handleSaveCalendarCategories = (
    nextCategories: CalendarCategoryConfig[],
    updatedEvents?: CalendarEvent[],
    notice?: string
  ) => {
    const normalized = normalizeCalendarCategories(nextCategories);
    setSettings((prev) => ({
      ...prev,
      calendarCategories: normalized,
    }));
    if (updatedEvents) {
      setEvents(updatedEvents.sort((a, b) => a.date.localeCompare(b.date)));
    }
    // Reset category filter if currently filtered on a removed or deactivated category
    if (
      filter.category !== 'all' &&
      !normalized.some((c) => c.id === filter.category && c.active)
    ) {
      setFilter((prev) => ({ ...prev, category: 'all' }));
    }
    if (notice) showNotice(notice);
  };

  const handleJumpToToday = () => {
    const targetIso = clampIsoDateToYear(todayIso, activeYear);
    setFocusedDate(targetIso);
    const todayMonth = new Date().getMonth() + 1;
    if (calendarDisplayMode === 'annual') {
      setCalendarDisplayMode('monthly');
      setFilter((prev) => ({ ...prev, quarter: 'all', month: todayMonth }));
    }
    showNotice(`Focado em ${targetIso === todayIso ? 'hoje' : `data de referência em ${activeYear}`}.`);
  };

  const handleChangeStudySchedule = (
    nextCadence: StudyCadence,
    nextWeekday: number
  ) => {
    const safeCadence = normalizeStudyCadence(nextCadence);
    const safeWeekday = normalizeStudyWeekday(nextWeekday);
    if (
      safeCadence === settings.studyCadence &&
      safeWeekday === settings.studyWeekday
    ) {
      return;
    }

    const isDefaultNotice =
      !settings.footerNotice.trim() ||
      /Sexta-feira Santa/i.test(settings.footerNotice) ||
      /véspera de Natal/i.test(settings.footerNotice) ||
      /Natal \(24–25\/12\)/i.test(settings.footerNotice);

    const nextSettings: AppSettings = {
      ...settings,
      studyCadence: safeCadence,
      studyWeekday: safeWeekday,
      footerNotice: isDefaultNotice
        ? buildDefaultFooterNoticeForYear(activeYear, safeWeekday)
        : settings.footerNotice,
    };

    setSettings(nextSettings);
    showNotice(
      `Padrão do planejamento ajustado para ${safeCadence === 'weekly' ? 'semanal' : 'quinzenal'} (${getWeekdayFullLabel(safeWeekday)}). O calendário só muda ao salvar e enviar o planejamento.`
    );
  };

  const handleUpdateAdminSecurity = (next: AdminSecurityConfig) => {
    setAdminSecurity(next);
    showNotice('Configurações de administradores atualizadas.');
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Clipboard fallback
    }
    showNotice('Link público do calendário copiado! Pronto para compartilhar no grupo.');
  };

  const handleExportBackup = () => {
    const json = buildWorkspaceBackup(
      settings,
      events,
      birthdays,
      readingProgress,
      couples,
      attendance,
      loyaltyConfig,
      leadership,
      groupActions,
      monthlyThemePlans,
      studyPlans,
      annualPlanning,
      calendarDraftEvents,
      publishHistory
    );
    triggerDownload(`gp-alianca-backup-${activeYear}.json`, json, 'application/json;charset=utf-8');
    showNotice('Backup completo exportado em .json.');
  };

  const handleImportBackup = (jsonText: string): boolean => {
    const parsed = parseWorkspaceBackup(jsonText);
    if (!parsed) return false;
    setSettings(parsed.settings);
    setSettingsVersion((v) => v + 1);
    setEvents(parsed.events);
    setCalendarDraftEvents(parsed.plannerDraftEvents ?? parsed.events);
    if (parsed.publishHistory) setPublishHistory(parsed.publishHistory);
    setBirthdays(parsed.birthdays);
    setReadingProgress(parsed.readingProgress);
    if (parsed.couples) setCouples(sortCouplesByRegistrationCode(parsed.couples));
    if (parsed.attendance) setAttendance(parsed.attendance);
    if (parsed.loyaltyConfig) setLoyaltyConfig(parsed.loyaltyConfig);
    if (parsed.leadership) setLeadership(parsed.leadership);
    if (parsed.groupActions) setGroupActions(parsed.groupActions);
    if (parsed.monthlyThemePlans) setMonthlyThemePlans(parsed.monthlyThemePlans);
    if (parsed.studyPlans) setStudyPlans(parsed.studyPlans);
    if (parsed.annualPlanning) setAnnualPlanning(parsed.annualPlanning);
    showNotice('Backup restaurado com sucesso.');
    return true;
  };

  const effectiveBirthdaySchedule = useMemo(
    () => resolveEffectiveBirthdaySchedule(settings.birthdayCadence, settings.birthdaySchedule),
    [settings.birthdayCadence, settings.birthdaySchedule]
  );

  const handleChangeBirthdaySchedule = (nextSchedule: BirthdayCelebrationRule[]) => {
    const preset = detectBirthdaySchedulePreset(nextSchedule);
    const derivedCadence: BirthdayCadence =
      preset === 'monthly' ? 1 : preset === 'bimonthly' ? 2 : 3;
    setSettings((prev) => ({
      ...prev,
      birthdayCadence: derivedCadence,
      birthdaySchedule: nextSchedule,
    }));
  };

  const handleSyncCalendarWithSchedule = (nextSchedule: BirthdayCelebrationRule[]) => {
    setEvents((prev) => syncEventsWithBirthdaySchedule(prev, nextSchedule));
    setCalendarDraftEvents((prev) => syncEventsWithBirthdaySchedule(prev, nextSchedule));
    const totalParties = nextSchedule.filter((r) => r.months.length > 0).length;
    showNotice(
      `Calendário ${activeYear} atualizado para ${totalParties} ${totalParties === 1 ? 'festa' : 'festas'} de aniversariantes.`
    );
  };

  const handleToggleReadingDay = (day: number) => {
    setReadingProgress((prev) => ({
      ...prev,
      completedDays: toggleReadingDay(prev.completedDays, day),
    }));
  };

  const handleBatchReadingDays = (days: number[], markCompleted: boolean) => {
    setReadingProgress((prev) => ({
      ...prev,
      completedDays: setDaysCompleted(prev.completedDays, days, markCompleted),
    }));
    showNotice(
      markCompleted
        ? `${days.length} dias marcados como lidos.`
        : `${days.length} dias desmarcados.`
    );
  };

  const handleSaveReadingNote = (day: number, note: string) => {
    setReadingProgress((prev) => {
      const nextNotes = { ...prev.notes };
      if (note) {
        nextNotes[day] = note;
      } else {
        delete nextNotes[day];
      }
      return { ...prev, notes: nextNotes };
    });
    showNotice(note ? `Anotação do Dia ${day} salva.` : `Anotação do Dia ${day} removida.`);
  };

  const handleExportFullIcs = () => {
    const ics = generateIcsContent(
      events,
      `${settings.groupName} · ${settings.calendarTitle}`,
      activeYear
    );
    const filename = `gp-alianca-com-deus-${activeYear}.ics`;
    triggerDownload(filename, ics, 'text/calendar;charset=utf-8');
    showNotice(`Arquivo ${filename} baixado.`);
  };

  const handleExportEventIcs = (evt: CalendarEvent) => {
    const ics = generateIcsContent([evt], `${settings.groupName} · ${evt.title}`, activeYear);
    triggerDownload(`gp-alianca-${evt.date}.ics`, ics, 'text/calendar;charset=utf-8');
    showNotice(`Evento ${evt.date} exportado em .ics.`);
  };

  const handleSetCouplePresence = (
    eventId: string,
    coupleId: string,
    status: PresenceStatus,
    partialNote?: string
  ) => {
    setAttendance((prev) => setCouplePresenceStatus(prev, eventId, coupleId, status, partialNote));
  };

  const handleClearCouplePresence = (eventId: string, coupleId: string) => {
    setAttendance((prev) => clearCouplePresenceStatus(prev, eventId, coupleId));
  };

  const handleClearMeetingAttendance = (eventId: string) => {
    setAttendance((prev) => clearEventAttendance(prev, eventId));
    showNotice('Chamada do encontro zerada.');
  };

  const handleAddMeetingGuest = (eventId: string, guest: Omit<MeetingGuest, 'id'>) => {
    setAttendance((prev) => addMeetingGuest(prev, eventId, guest));
    showNotice(`Convidado ${guest.name} adicionado. Confirme o comparecimento quando chegar.`);
  };

  const handleToggleMeetingGuestAttended = (eventId: string, guestId: string) => {
    setAttendance((prev) => toggleMeetingGuestAttended(prev, eventId, guestId));
  };

  const handleRemoveMeetingGuest = (eventId: string, guestId: string) => {
    setAttendance((prev) => removeMeetingGuest(prev, eventId, guestId));
  };

  const handleUpdateEventAttendance = (
    eventId: string,
    patch: AttendanceMetaPatch
  ) => {
    setAttendance((prev) => updateEventAttendanceMeta(prev, eventId, patch));
    if (patch.locked === true) {
      showNotice('Encontro fechado e travado contra alterações acidentais.');
    } else if (patch.locked === false) {
      showNotice('Encontro reaberto para edição.');
    }
  };

  const handleUpdateLoyaltyConfig = (next: LoyaltyConfig) => {
    setLoyaltyConfig(next);
  };

  const handleSetIndividualSpousePresence = (
    eventId: string,
    coupleId: string,
    patch: IndividualSpousePresence
  ) => {
    setAttendance((prev) => setIndividualSpousePresence(prev, eventId, coupleId, patch));
  };

  const handleApplyRoletaLedger = (
    eventId: string,
    entries: RoletaScoreLedgerEntry[]
  ) => {
    if (!eventId || entries.length === 0) return;
    setAttendance((prev) => {
      const existing = prev[eventId] ?? {
        eventId,
        presentCoupleIds: [],
        updatedAt: new Date().toISOString(),
      };
      const nextLedger: Record<string, RoletaScoreLedgerEntry> = {
        ...(existing.roletaLedger ?? {}),
      };
      for (const entry of entries) {
        if (!entry.idempotencyKey || !entry.coupleId) continue;
        // Preserve already-edited manual admin corrections if re-synced
        if (nextLedger[entry.idempotencyKey]?.editedAt) continue;
        nextLedger[entry.idempotencyKey] = entry;
      }
      return {
        ...prev,
        [eventId]: {
          ...existing,
          roletaLedger: nextLedger,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  };

  const handleCorrectRoletaLedger = (
    eventId: string,
    idempotencyKey: string,
    newPoints: number,
    editReason: string,
    editedBy: string
  ) => {
    if (!isAdmin || !eventId || !idempotencyKey) return;
    const cleanReason = editReason.trim();
    if (!cleanReason) return;
    const safePoints = Number.isFinite(newPoints) ? Math.round(newPoints) : 0;

    setAttendance((prev) => {
      const existing = prev[eventId];
      const currentEntry = existing?.roletaLedger?.[idempotencyKey];
      if (!existing || !currentEntry) return prev;
      return {
        ...prev,
        [eventId]: {
          ...existing,
          roletaLedger: {
            ...(existing.roletaLedger ?? {}),
            [idempotencyKey]: {
              ...currentEntry,
              points: safePoints,
              editedAt: new Date().toISOString(),
              editedBy: editedBy.trim() || 'Administrador',
              editReason: cleanReason,
            },
          },
          updatedAt: new Date().toISOString(),
        },
      };
    });
    showNotice('Pontuação da Roda corrigida e auditada no Ranking do GP.');
  };

  const handleClearAllRoletaLedgers = () => {
    setAttendance((prev) => stripRoletaLedgersFromAttendance(prev));
  };

  const applyMemberSync = (
    nextCouples: GroupCouple[],
    prevCouple?: GroupCouple,
    nextCouple?: GroupCouple
  ) => {
    const synced = syncAllModulesFromCouples({
      couples: nextCouples,
      prevCouple,
      nextCouple,
      birthdays,
      leadership,
      events,
      studies: studyPlans,
      groupActions,
    });
    setBirthdays(synced.birthdays);
    setLeadership(synced.leadership);
    setEvents(synced.events);
    setStudyPlans(synced.studies);
    setGroupActions(synced.groupActions);
  };

  const handleSaveCouple = (coupleData: Omit<GroupCouple, 'id'>, editingId: string | null) => {
    const existingCouple = editingId ? couples.find((c) => c.id === editingId) : undefined;
    const [fallbackS1, fallbackS2] = getNextSpouseRegistrationCodes(couples);

    const resolvedS1Code =
      sanitizeNumericCodeInput(
        coupleData.spouse1?.registrationCode ?? coupleData.registrationCode ?? ''
      ) ||
      sanitizeNumericCodeInput(
        existingCouple?.spouse1?.registrationCode ?? existingCouple?.registrationCode ?? ''
      ) ||
      fallbackS1;

    const resolvedS2Code = coupleData.spouse2?.name?.trim()
      ? sanitizeNumericCodeInput(coupleData.spouse2.registrationCode ?? '') ||
        sanitizeNumericCodeInput(existingCouple?.spouse2?.registrationCode ?? '') ||
        fallbackS2
      : '';

    const normalizedCoupleData: Omit<GroupCouple, 'id'> = {
      ...coupleData,
      registrationCode: resolvedS1Code,
      ...(coupleData.spouse1
        ? {
            spouse1: {
              ...coupleData.spouse1,
              registrationCode: resolvedS1Code,
            },
          }
        : {}),
      ...(coupleData.spouse2?.name?.trim()
        ? {
            spouse2: {
              ...coupleData.spouse2,
              registrationCode: resolvedS2Code,
            },
          }
        : {}),
    };

    const codesLabel = formatCoupleCodesSummary(normalizedCoupleData);

    if (editingId) {
      const updatedCouple: GroupCouple = {
        ...normalizedCoupleData,
        id: editingId,
      };
      const nextCouples = sortCouplesByRegistrationCode(
        couples.map((c) => (c.id === editingId ? updatedCouple : c))
      );
      setCouples(nextCouples);
      applyMemberSync(nextCouples, existingCouple, updatedCouple);
      showNotice(
        `Cadastro #${codesLabel} (${coupleData.names}) atualizado e sincronizado em todas as abas.`
      );
    } else {
      const created: GroupCouple = {
        ...normalizedCoupleData,
        id: `cpl-${Date.now()}`,
      };
      const nextCouples = sortCouplesByRegistrationCode([...couples, created]);
      setCouples(nextCouples);
      applyMemberSync(nextCouples, undefined, created);
      showNotice(
        `Casal #${codesLabel} (${coupleData.names}) cadastrado e sincronizado em todas as abas.`
      );
    }
  };

  const handleToggleCoupleActive = (coupleId: string) => {
    const prevCouple = couples.find((c) => c.id === coupleId);
    if (!prevCouple) return;
    const updatedCouple: GroupCouple = {
      ...prevCouple,
      active: !prevCouple.active,
      groupStatus: !prevCouple.active ? 'ativo' : 'afastado',
    };
    const nextCouples = couples.map((c) => (c.id === coupleId ? updatedCouple : c));
    setCouples(nextCouples);
    applyMemberSync(nextCouples, prevCouple, updatedCouple);
  };

  const handleUpdateCoupleGroupStatus = (coupleId: string, nextStatus: CoupleGroupStatus) => {
    const prevCouple = couples.find((c) => c.id === coupleId);
    if (!prevCouple) return;
    const updatedCouple: GroupCouple = {
      ...prevCouple,
      groupStatus: nextStatus,
      active: nextStatus !== 'afastado',
    };
    const nextCouples = couples.map((c) => (c.id === coupleId ? updatedCouple : c));
    setCouples(nextCouples);
    applyMemberSync(nextCouples, prevCouple, updatedCouple);
    showNotice('Situação do casal atualizada e sincronizada.');
  };

  const handleLinkMembersAsCouple = (
    primaryId: string,
    secondaryId: string,
    options?: LinkMembersOptions
  ) => {
    const result = linkTwoMembersAsCouple({
      couples,
      attendance,
      primaryId,
      secondaryId,
      options,
    });
    if (!result) {
      showNotice('Selecione dois cadastros individuais diferentes para vincular como casal.');
      return;
    }
    const sorted = sortCouplesByRegistrationCode(result.couples);
    setCouples(sorted);
    setAttendance(result.attendance);
    applyMemberSync(sorted, undefined, result.mergedCouple);
    showNotice(
      `Casal "${result.mergedCouple.names}" vinculado mantendo códigos individuais e histórico consolidado.`
    );
  };

  const handleUnlinkCouple = (coupleId: string) => {
    const result = unlinkCoupleIntoMembers({ couples, attendance, coupleId });
    if (!result) {
      showNotice('Este cadastro não possui dois cônjuges vinculados para separar.');
      return;
    }
    const sorted = sortCouplesByRegistrationCode(result.couples);
    setCouples(sorted);
    setAttendance(result.attendance);
    applyMemberSync(sorted);
    showNotice(
      `Vínculo desfeito: "${result.member1.names}" e "${result.member2.names}" agora constam como cadastros individuais.`
    );
  };

  const handleRemoveCouple = (coupleId: string) => {
    const nextCouples = couples.filter((c) => c.id !== coupleId);
    setCouples(nextCouples);
    applyMemberSync(nextCouples);
    showNotice('Casal removido do cadastro.');
  };

  const handleSaveAction = (actionData: Omit<GroupAction, 'id'>, editingId: string | null) => {
    if (editingId) {
      setGroupActions((prev) =>
        prev.map((a) => (a.id === editingId ? { ...actionData, id: editingId } : a))
      );
      showNotice(`Ação "${actionData.title}" atualizada.`);
    } else {
      setGroupActions((prev) => [...prev, { ...actionData, id: `act-${Date.now()}` }]);
      showNotice(`Ação "${actionData.title}" cadastrada.`);
    }
  };

  const handleUpdateActionStatus = (actionId: string, status: ActionStatus) => {
    setGroupActions((prev) =>
      prev.map((a) => (a.id === actionId ? { ...a, status } : a))
    );
  };

  const handleDeleteAction = (actionId: string) => {
    setGroupActions((prev) => prev.filter((a) => a.id !== actionId));
    showNotice('Ação removida.');
  };

  const handleUpdateLeadership = (next: LeadershipConfig) => {
    setLeadership(next);
    showNotice('Liderança e permissões atualizadas.');
  };

  const handleOpenEventWhatsApp = (evt: CalendarEvent) => {
    if (!canAccessWhatsApp) {
      if (isExternalPublicLink) return;
      setWhatsappTargetEventId(evt.id);
      setPendingAdminView('whatsapp');
      setAdminModalOpen(true);
      return;
    }
    setWhatsappTargetEventId(evt.id);
    setActiveView('whatsapp');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAttendanceForEvent = (evt: CalendarEvent) => {
    setAttendanceTargetEventId(evt.id);
    setPresenceTab('chamada');
    if (canAccessGuide) {
      setGuideInitialTab('frequencia');
      setActiveView('guide');
    } else if (canAccessAnalytics || !effectiveAllowedTabs) {
      setActiveView('analytics');
    } else {
      showNotice('Esta aba não está liberada para o seu usuário.');
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfigureMeetingInGuide = (evt: CalendarEvent) => {
    if (!canAccessGuide) {
      handleRequestAdminLogin('guide');
      return;
    }
    setGuideMeetingIdToConfigure(evt.id);
    setGuideInitialTab('planejamento');
    setActiveView('guide');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenMembersTab = (coupleId?: string, statusFilter?: MemberListFilter) => {
    setMemberEditTargetId(coupleId ?? null);
    setMemberStatusFilter(statusFilter ?? null);
    if (canAccessGuide) {
      setGuideInitialTab('membros');
      setActiveView('guide');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (canAccessMembers) {
      setActiveView('members');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (effectiveAllowedTabs) {
      showNotice('A aba Membros não está liberada para o seu usuário.');
      return;
    }
    setGuideInitialTab('membros');
    handleRequestAdminLogin('guide');
  };

  const handleOpenAttendanceTab = (options?: {
    eventId?: string;
    mode?: PresenceWorkspaceMode;
    coupleId?: string;
    statusFilter?: FrequencyHistoryFilter;
  }) => {
    if (options?.eventId) setAttendanceTargetEventId(options.eventId);
    if (options?.coupleId) setAttendanceTargetCoupleId(options.coupleId);
    if (options?.statusFilter) setAttendanceTargetStatusFilter(options.statusFilter);
    setPresenceTab(options?.mode ?? 'chamada');
    if (canAccessGuide) {
      setGuideInitialTab('frequencia');
      setActiveView('guide');
    } else if (canAccessAnalytics || !effectiveAllowedTabs) {
      setActiveView('analytics');
    } else {
      showNotice('A aba Frequência não está liberada para o seu usuário.');
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBirthdaysTab = () => {
    if (canAccessGuide) {
      setGuideInitialTab('aniversariantes');
      setActiveView('guide');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (canAccessBirthdays) {
      setActiveView('birthdays');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (effectiveAllowedTabs) {
      showNotice('A aba Aniversariantes não está liberada para o seu usuário.');
      return;
    }
    setGuideInitialTab('aniversariantes');
    handleRequestAdminLogin('guide');
  };

  const handleRequestAdminLogin = (targetView: ViewMode | null = null) => {
    if (isExternalPublicLink) return;
    setPendingAdminView(targetView);
    setAdminModalOpen(true);
  };

  const handleAdminAuthenticated = () => {
    setIsAdmin(true);
    setPresenceTab('chamada');
    if (pendingAdminView) {
      setActiveView(pendingAdminView);
      setPendingAdminView(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    showNotice('Modo administrador ativado.');
  };

  const handleLogoutAdmin = () => {
    setIsAdmin(false);
    setPresenceTab('chamada');
    void logoutAdminSession();
    if (ADMIN_ONLY_VIEWS.includes(activeView)) {
      setActiveView('grid');
    }
    showNotice('Modo visitante ativado. Configurações protegidas.');
  };

  const handleChangeView = (view: ViewMode) => {
    if (effectiveAllowedTabs && !isViewAllowedByTabs(view, effectiveAllowedTabs)) {
      showNotice('Esta aba não está liberada para o seu usuário.');
      return;
    }
    if (view === 'members') {
      handleOpenMembersTab();
      return;
    }
    if (view === 'birthdays') {
      handleOpenBirthdaysTab();
      return;
    }
    if (view === 'analytics') {
      handleOpenAttendanceTab({ mode: 'chamada' });
      return;
    }
    if (!isAdmin && !effectiveAllowedTabs && ADMIN_ONLY_VIEWS.includes(view)) {
      handleRequestAdminLogin(view);
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateSidebar = (target: SidebarNavTarget) => {
    if (target.view === 'analytics') {
      handleOpenAttendanceTab({ mode: target.presenceTab });
      return;
    }
    handleChangeView(target.view);
  };

  const handleUpdateCalendarAdminFilter = (nextConfig: CalendarAdminFilterConfig) => {
    const normalized = normalizeCalendarAdminFilter(nextConfig);
    setSettings((prev) => ({
      ...prev,
      calendarAdminFilter: normalized,
    }));
    setCalendarDisplayMode(normalized.displayMode);
    if (normalized.displayMode !== 'annual' && normalized.enabled && normalized.quarter !== 'all') {
      const targetMonth =
        normalized.quarter === 'monthly'
          ? (normalized.month ?? 1)
          : (normalized.quarter - 1) * 3 + 1;
      setFocusedDate(toIsoDate(activeYear, targetMonth, 1));
    }
  };

  const isSecondaryCalendarSubView = activeView === 'agenda' || activeView === 'church';

  const subViewHeading: Record<Exclude<ViewMode, 'grid'>, { title: string; subtitle: string }> = {
    agenda: {
      title: `Agenda Cronológica · ${settings.calendarTitle}`,
      subtitle: `${events.length} encontros · ${counts.study + counts.fellowship} reuniões de casais · ${counts.birthday} celebrações de aniversariantes`,
    },
    guide: {
      title: `Painel do Guia · ${settings.groupName}`,
      subtitle: 'Planejamento, visão geral, cadastro da família, frequência, aniversariantes e relatórios',
    },
    analytics: {
      title: `Frequência · ${settings.groupName}`,
      subtitle: `${couples.filter((c) => isCoupleEffectivelyActive(c)).length} ativos · Chamada, histórico consolidado e assiduidade`,
    },
    members: {
      title: `Cadastro da Família · ${settings.groupName}`,
      subtitle: `${couples.filter((c) => isCoupleEffectivelyActive(c)).length} famílias ativas · Cadastro unificado com titulares, cônjuges e familiares`,
    },
    whatsapp: {
      title: `Convites e Cards WhatsApp · Gemini`,
      subtitle: 'Geração automática de mensagens e cards visuais para estudos e confraternizações',
    },
    bible: {
      title: 'Bíblia Sagrada (Versão ARA)',
      subtitle: 'Almeida Revista e Atualizada · Sociedade Bíblica do Brasil (SBB) · Leitura e Estudo',
    },
    reading: {
      title: 'Leitura 365 dias',
      subtitle: `${readingProgress.completedDays.length} de 365 dias concluídos · Ordem cronológica da Bíblia`,
    },
    hymnal: {
      title: 'Cantor Cristão',
      subtitle: 'Hinário Tradicional das Igrejas Batistas no Brasil · 1891 · Salomão Luiz Ginsburg · 581 Hinos',
    },
    songbook: {
      title: 'Caderno de Corinhos',
      subtitle: 'Corinhos Evangélicos e Cânticos Bíblicos 100% Cifrados com Transposição de Tom',
    },
    'bible-qa': {
      title: '1001 Perguntas e Respostas da Bíblia',
      subtitle: 'Venâncio Josiel dos Santos · A.D. Santos Editora · Biblioteca Digital Integrada',
    },
    roleta: {
      title: 'Roda da Verdade',
      subtitle: 'Plataforma interativa de conhecimento bíblico, Leitura 365 dias e Desafio entre equipes',
    },
    birthdays: {
      title: `Aniversariantes · ${settings.groupName}`,
      subtitle: `${birthdays.length} ${birthdays.length === 1 ? 'cadastrado' : 'cadastrados'} · ${effectiveBirthdaySchedule.length} ${effectiveBirthdaySchedule.length === 1 ? 'comemoração' : 'comemorações'}`,
    },
    church: {
      title: `Cultos na Igreja · ${activeYear}`,
      subtitle: `Cultos: ${settings.churchNotice}`,
    },
    print: {
      title: 'Central de Impressão e PDF',
      subtitle: 'Calendário, Leitura 365 dias e Agenda · Anual, Mensal ou Trimestral',
    },
    settings: {
      title: 'Configurações',
      subtitle: 'Administradores, link público, logo, identidade do grupo e backup',
    },
  };

  if (!hasEnteredSystem && !isAdmin) {
    return (
      <FirstAccessGate
        groupName={settings.groupName}
        calendarTitle={settings.calendarTitle}
        logoUrl={settings.logoUrl}
        theme={theme}
        hideAdminAccess={isExternalPublicLink}
        onToggleTheme={handleToggleTheme}
        onEnterFreeAccess={() => {
          markSystemEntered();
        }}
        onAdminAuthenticated={() => {
          markSystemEntered();
          handleAdminAuthenticated();
        }}
      />
    );
  }

  return (
    <div className="print-surface app-bg-gradient flex min-h-screen flex-col text-[#1c1812] lg:flex-row dark:text-[#f5efe0]">
      <SidebarNav
        groupName={settings.groupName}
        calendarTitle={settings.calendarTitle}
        logoUrl={settings.logoUrl}
        activeView={activeView}
        presenceTab={presenceTab}
        isAdmin={isAdmin}
        hideAdminAccess={isExternalPublicLink}
        allowedTabs={effectiveAllowedTabs}
        canOpenSettings={canAccessSettings}
        currentUser={currentUser}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNavigate={handleNavigateSidebar}
        onRequestAdminLogin={() => handleRequestAdminLogin(null)}
        onRequestMemberPermissions={() => setMemberPermissionsModalOpen(true)}
        onLogoutAdmin={handleLogoutAdmin}
        onLogoutUser={handleLogoutUser}
      />

      <div className="min-w-0 flex-1">
      {activeView === 'grid' ? (
        <HeroHeader settings={settings} activeYear={activeYear} />
      ) : (
        <div className="hero-glow px-3 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-7">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-1 border-b border-[#dfd2b5] pb-3 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-2 sm:pb-4 dark:border-[#4a3a14]/80">
            <h1 className="font-serif-display text-2xl font-semibold text-[#7a540e] sm:text-3xl lg:text-4xl dark:text-[#f5dc8e]">
              {subViewHeading[activeView].title}
            </h1>
            <p className="text-xs text-[#5a5143] tabular-nums sm:text-sm dark:text-[#c8bfa8]">
              {subViewHeading[activeView].subtitle}
            </p>
          </div>
        </div>
      )}

      {/* Navigation & Filter Bar only on secondary views (Agenda / Escala de Cultos); never on Calendário */}
      {isSecondaryCalendarSubView && (
        <FilterToolbar
          activeSubView={activeView}
          onChangeSubView={handleChangeView}
          displayMode={calendarDisplayMode}
          onChangeDisplayMode={(mode) => {
            setCalendarDisplayMode(mode);
            handleChangeView('grid');
          }}
          activeYear={activeYear}
          onChangeYear={handleChangeCalendarYear}
          onJumpToToday={handleJumpToToday}
          categories={calendarCategories}
          filter={filter}
          onChangeFilter={setFilter}
          visibleMonthCount={filteredMonths.length}
          totalVisibleEvents={filteredEvents.length}
        />
      )}

      <main>
        {effectiveAllowedTabs && effectiveAllowedTabs.size === 0 ? (
          <div className="mx-auto max-w-lg px-4 py-16 text-center">
            <div className="rounded-[14px] border border-[#dfd2b5] bg-white p-8 dark:border-[#4a3a14] dark:bg-black/90">
              <Lock className="mx-auto h-7 w-7 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              <h2 className="font-serif-display mt-3 text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                Nenhuma aba liberada no momento
              </h2>
              <p className="mt-2 text-sm text-[#5a5143] dark:text-[#c8bfa8]">
                O administrador ainda não liberou abas para o seu perfil de acesso. Entre em
                contato com a liderança do grupo para liberar suas abas.
              </p>
            </div>
          </div>
        ) : (
          <>
        {activeView === 'grid' && calendarDisplayMode === 'annual' && (
          <>
            {filteredMonths.length === 0 ? (
              <div className="mx-auto max-w-[1200px] px-4 py-14 text-center sm:px-6">
                <p className="font-serif-display text-2xl text-[#7a540e] dark:text-[#f5dc8e]">
                  Nenhum mês corresponde à busca atual
                </p>
                <p className="mt-2 text-sm text-[#5a5143] dark:text-[#c8bfa8]">
                  Experimente outro termo ou limpe os filtros para ver os 12 meses.
                </p>
              </div>
            ) : (
              <div
                className={
                  filteredMonths.length === 1
                    ? 'print-grid mx-auto grid max-w-[460px] grid-cols-1 gap-4 px-3 pb-10 pt-1 sm:gap-[18px] sm:px-6'
                    : 'print-grid mx-auto grid max-w-[1200px] grid-cols-1 gap-4 px-3 pb-10 pt-1 md:grid-cols-2 lg:grid-cols-3 sm:gap-[18px] sm:px-6'
                }
              >
                {filteredMonths.map(({ month, events: monthEvents, showChurchServices }) => {
                  const hasBirthdayEvent = monthEvents.some((e) => e.category === 'birthday');
                  const celebrationMembers = hasBirthdayEvent
                    ? getBirthdayMembersForCelebrationMonth(
                        birthdays,
                        month.month,
                        settings.birthdayCadence,
                        effectiveBirthdaySchedule
                      )
                    : [];

                  return (
                    <MonthCard
                      key={month.month}
                      monthMeta={month}
                      year={activeYear}
                      todayIso={todayIso}
                      events={monthEvents}
                      categories={calendarCategories}
                      showChurchServices={showChurchServices}
                      quarterlyBirthdayMembers={celebrationMembers}
                      allBirthdays={birthdays}
                      birthdayCadence={settings.birthdayCadence}
                      birthdaySchedule={effectiveBirthdaySchedule}
                      onSelectEvent={(evt) => setSelectedEventId(evt.id)}
                      onSelectDay={(isoDate) => {
                        setFocusedDate(isoDate);
                        setCalendarDisplayMode('daily');
                      }}
                      onFocusMonth={(monthNum) => {
                        setFocusedDate(toIsoDate(activeYear, monthNum, 1));
                        setCalendarDisplayMode('monthly');
                      }}
                      onShareMonth={(monthNum) => setShareModalMonths([monthNum])}
                    />
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeView === 'grid' && calendarDisplayMode !== 'annual' && (
          <CalendarDetailViews
            mode={calendarDisplayMode}
            focusedDate={focusedDate}
            todayIso={todayIso}
            year={activeYear}
            months={monthsWithThemes}
            events={detailViewEvents}
            birthdays={birthdays}
            categories={calendarCategories}
            activeCategoryFilter={effectiveGridFilter.category}
            churchNotice={settings.churchNotice}
            isAdmin={false}
            onChangeFocusedDate={setFocusedDate}
            onJumpToToday={handleJumpToToday}
            onSelectEvent={(evt) => setSelectedEventId(evt.id)}
            onOpenDayView={(isoDate) => {
              setFocusedDate(isoDate);
              setCalendarDisplayMode('daily');
            }}
            onReturnToAnnual={() => setCalendarDisplayMode('annual')}
          />
        )}

        {activeView === 'agenda' && (
          <AgendaView
            year={activeYear}
            months={monthsWithThemes}
            events={filteredEvents}
            birthdays={birthdays}
            categories={calendarCategories}
            birthdayCadence={settings.birthdayCadence}
            birthdaySchedule={effectiveBirthdaySchedule}
            onSelectEvent={(evt) => setSelectedEventId(evt.id)}
            onExportEventIcs={handleExportEventIcs}
          />
        )}

        {activeView === 'guide' &&
          (canAccessGuide ? (
            <GuideHubView
              calendarYear={activeYear}
              groupName={settings.groupName}
              studyCadence={settings.studyCadence}
              studyWeekday={settings.studyWeekday}
              settings={settings}
              annualPlanning={annualPlanning}
              couples={couples}
              events={events}
              draftEvents={calendarDraftEvents}
              publishHistory={publishHistory}
              calendarCategories={calendarCategories}
              birthdays={birthdays}
              effectiveBirthdaySchedule={effectiveBirthdaySchedule}
              attendance={attendance}
              readingProgress={readingProgress}
              loyaltyConfig={loyaltyConfig}
              actions={groupActions}
              leadership={leadership}
              monthlyThemes={monthlyThemePlans}
              studies={studyPlans}
              defaultStudyTime={settings.defaultStudyTime}
              defaultLocation={settings.defaultLocation}
              todayIso={todayIso}
              isAdmin={canAccessGuide}
              initialTab={guideInitialTab}
              initialMeetingIdToConfigure={guideMeetingIdToConfigure}
              onClearInitialTab={() => setGuideInitialTab(null)}
              onClearInitialMeetingId={() => setGuideMeetingIdToConfigure(null)}
              onOpenBirthdays={handleOpenBirthdaysTab}
              onOpenRoleta={() => handleChangeView('roleta')}
              onOpenMembersTab={handleOpenMembersTab}
              onOpenAttendanceTab={handleOpenAttendanceTab}
              onNavigateView={handleChangeView}
              onSelectEvent={(evt) => setSelectedEventId(evt.id)}
              memberEditTargetId={memberEditTargetId}
              onClearMemberEditTargetId={() => setMemberEditTargetId(null)}
              memberStatusFilter={memberStatusFilter}
              onClearMemberStatusFilter={() => setMemberStatusFilter(null)}
              onSaveCouple={handleSaveCouple}
              onToggleCoupleActive={handleToggleCoupleActive}
              onUpdateCoupleGroupStatus={handleUpdateCoupleGroupStatus}
              onLinkMembersAsCouple={handleLinkMembersAsCouple}
              onUnlinkCouple={handleUnlinkCouple}
              onRemoveCouple={handleRemoveCouple}
              isRealAdmin={isAdmin}
              memberAccessConfig={memberAccessConfig}
              onUpdateMemberAccessConfig={handleUpdateMemberAccessConfig}
              presenceTab={presenceTab}
              onSwitchPresenceTab={setPresenceTab}
              attendanceTargetEventId={attendanceTargetEventId}
              onClearAttendanceTargetEventId={() => setAttendanceTargetEventId(null)}
              attendanceTargetCoupleId={attendanceTargetCoupleId}
              onClearAttendanceTargetCoupleId={() => setAttendanceTargetCoupleId(null)}
              attendanceTargetStatusFilter={attendanceTargetStatusFilter}
              onClearAttendanceTargetStatusFilter={() => setAttendanceTargetStatusFilter(null)}
              onRequestAdminLogin={() => handleRequestAdminLogin('guide')}
              onSetCouplePresence={handleSetCouplePresence}
              onClearCouplePresence={handleClearCouplePresence}
              onClearMeetingAttendance={handleClearMeetingAttendance}
              onSetIndividualSpousePresence={handleSetIndividualSpousePresence}
              onAddMeetingGuest={handleAddMeetingGuest}
              onToggleMeetingGuestAttended={handleToggleMeetingGuestAttended}
              onRemoveMeetingGuest={handleRemoveMeetingGuest}
              onUpdateEventAttendance={handleUpdateEventAttendance}
              onOpenEventWhatsApp={handleOpenEventWhatsApp}
              onUpdateAnnualPlanning={handleUpdateAnnualPlanning}
              onDistributeAnnualStudiesToCalendar={handleDistributeAnnualStudiesToCalendar}
              onUpdateSettings={handleUpdateSettings}
              onUpdateCalendarAdminFilter={handleUpdateCalendarAdminFilter}
              onChangeCalendarYear={handleChangeCalendarYear}
              onOpenLegendConfig={() => setLegendConfigOpen(true)}
              onOpenNewEvent={() => {
                setPrefillDate(null);
                setNewEventModalOpen(true);
              }}
              onShareCalendarImage={() =>
                setShareModalMonths(filteredMonths.map((item) => item.month.month))
              }
              onCopyShareLink={handleCopyShareLink}
              onOpenAgendaView={() => handleChangeView('agenda')}
              onOpenChurchView={() => handleChangeView('church')}
              visibleCalendarMonthCount={filteredMonths.length}
              visibleCalendarEventCount={gridFilteredEvents.length}
              onChangeBirthdaySchedule={handleChangeBirthdaySchedule}
              onSyncCalendarWithSchedule={handleSyncCalendarWithSchedule}
              onNotify={showNotice}
              onSaveMonthlyTheme={handleSaveMonthlyTheme}
              onSaveAllMonthThemes={handleSaveAllMonthThemes}
              onChangeStudySchedule={handleChangeStudySchedule}
              onSaveStudy={handleSaveStudyPlan}
              onDeleteStudy={handleDeleteStudyPlan}
              onReorderStudy={handleReorderStudyPlans}
              onDuplicateStudy={handleDuplicateStudyPlan}
              onSaveDraftMeeting={handleSaveDraftMeetingFromGuide}
              onDuplicateDraftMeeting={handleDuplicateDraftMeetingFromGuide}
              onDeleteDraftMeeting={handleDeleteDraftMeetingFromGuide}
              onAddGeneratedDraftEvents={handleAddGeneratedDraftEvents}
              onSaveDraftExplicitly={handleSaveDraftExplicitly}
              onPublishCalendarPlan={handlePublishCalendarPlan}
              onSavePlanning={handleSavePlanningChanges}
              onSendPlanningToCalendar={handleSendPlanningToCalendar}
              onClearAllCalendarEvents={handleClearAllCalendarEvents}
              onSaveAction={handleSaveAction}
              onUpdateActionStatus={handleUpdateActionStatus}
              onDeleteAction={handleDeleteAction}
              onUpdateLeadership={handleUpdateLeadership}
              onUpdateLoyaltyConfig={handleUpdateLoyaltyConfig}
            />
          ) : (
            <div className="mx-auto max-w-lg px-4 py-16 text-center">
              <div className="rounded-[14px] border border-[#4a3a14] bg-black/90 p-8">
                <Lock className="mx-auto h-7 w-7 text-[#d9b24c]" aria-hidden="true" />
                <h2 className="font-serif-display mt-3 text-2xl font-bold text-[#f5dc8e]">
                  Painel reservado ao Guia e Liderança
                </h2>
                <p className="mt-2 text-sm text-[#c8bfa8]">
                  Entre com a senha administrativa para acompanhar indicadores, planejar reuniões e
                  gerenciar a liderança do grupo.
                </p>
                {!isExternalPublicLink && (
                  <button
                    type="button"
                    onClick={() => handleRequestAdminLogin('guide')}
                    className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Entrar como administrador</span>
                  </button>
                )}
              </div>
            </div>
          ))}

        {activeView === 'analytics' && (
          <AnalyticsView
            mode={presenceTab}
            calendarYear={activeYear}
            studyCadence={settings.studyCadence}
            studyWeekday={settings.studyWeekday}
            groupName={settings.groupName}
            couples={couples}
            events={events}
            attendance={attendance}
            readingProgress={readingProgress}
            loyaltyConfig={loyaltyConfig}
            isAdmin={canAccessAnalytics}
            initialEventId={attendanceTargetEventId}
            onClearInitialEventId={() => setAttendanceTargetEventId(null)}
            initialCoupleId={attendanceTargetCoupleId}
            onClearInitialCoupleId={() => setAttendanceTargetCoupleId(null)}
            initialStatusFilter={attendanceTargetStatusFilter}
            onClearInitialStatusFilter={() => setAttendanceTargetStatusFilter(null)}
            onOpenCoupleInMembers={(coupleId) => handleOpenMembersTab(coupleId)}
            onSwitchMode={setPresenceTab}
            onRequestAdminLogin={
              isExternalPublicLink ? undefined : () => handleRequestAdminLogin('analytics')
            }
            onSetCouplePresence={handleSetCouplePresence}
            onClearCouplePresence={handleClearCouplePresence}
            onClearMeetingAttendance={handleClearMeetingAttendance}
            onSetIndividualSpousePresence={handleSetIndividualSpousePresence}
            onAddMeetingGuest={handleAddMeetingGuest}
            onToggleMeetingGuestAttended={handleToggleMeetingGuestAttended}
            onRemoveMeetingGuest={handleRemoveMeetingGuest}
            onUpdateEventAttendance={handleUpdateEventAttendance}
            onOpenEventWhatsApp={handleOpenEventWhatsApp}
            leadership={leadership}
            birthdays={birthdays}
            monthlyThemes={monthlyThemePlans}
            studies={studyPlans}
            annualPlanning={annualPlanning}
            actions={groupActions}
            onNotify={showNotice}
          />
        )}

        {activeView === 'members' &&
          (canAccessMembers ? (
            <MembersView
              couples={couples}
              events={events}
              attendance={attendance}
              initialEditCoupleId={memberEditTargetId}
              onClearInitialEditCoupleId={() => setMemberEditTargetId(null)}
              initialStatusFilter={memberStatusFilter}
              onClearInitialStatusFilter={() => setMemberStatusFilter(null)}
              onNavigateTab={handleChangeView}
              onOpenCoupleInFrequency={(coupleId) =>
                handleOpenAttendanceTab({ mode: 'chamada', coupleId })
              }
              onSaveCouple={handleSaveCouple}
              onToggleCoupleActive={handleToggleCoupleActive}
              onUpdateCoupleGroupStatus={handleUpdateCoupleGroupStatus}
              onLinkMembersAsCouple={handleLinkMembersAsCouple}
              onUnlinkCouple={handleUnlinkCouple}
              onRemoveCouple={handleRemoveCouple}
              isRealAdmin={isAdmin}
              memberAccessConfig={memberAccessConfig}
              onUpdateMemberAccessConfig={handleUpdateMemberAccessConfig}
            />
          ) : (
            <div className="mx-auto max-w-lg px-4 py-16 text-center">
              <div className="rounded-[14px] border border-[#4a3a14] bg-black/90 p-8">
                <Lock className="mx-auto h-7 w-7 text-[#d9b24c]" aria-hidden="true" />
                <h2 className="font-serif-display mt-3 text-2xl font-bold text-[#f5dc8e]">
                  Acesso restrito a administradores
                </h2>
                <p className="mt-2 text-sm text-[#c8bfa8]">
                  O cadastro completo de membros com códigos individuais, endereços e telefones é
                  protegido.
                </p>
                {!isExternalPublicLink && (
                  <button
                    type="button"
                    onClick={() => handleRequestAdminLogin('members')}
                    className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Entrar como administrador</span>
                  </button>
                )}
              </div>
            </div>
          ))}

        {activeView === 'whatsapp' &&
          (canAccessWhatsApp ? (
            <WhatsAppStudioView
              settings={settings}
              events={events}
              months={monthsWithThemes}
              birthdays={birthdays}
              initialEventId={whatsappTargetEventId}
              todayIso={todayIso}
              onCopySuccess={showNotice}
            />
          ) : (
            <div className="mx-auto max-w-lg px-4 py-16 text-center">
              <div className="rounded-[14px] border border-[#4a3a14] bg-black p-8">
                <Lock className="mx-auto h-7 w-7 text-[#d9b24c]" aria-hidden="true" />
                <h2 className="font-serif-display mt-3 text-2xl font-bold text-[#f5dc8e]">
                  Convites IA restrito a administradores
                </h2>
                {!isExternalPublicLink && (
                  <button
                    type="button"
                    onClick={() => handleRequestAdminLogin('whatsapp')}
                    className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Entrar como administrador</span>
                  </button>
                )}
              </div>
            </div>
          ))}

        {activeView === 'bible' && (
          <BibleErrorBoundary>
            <BibleView
              theme={theme}
              onChangeTheme={setTheme}
              initialTarget={bibleJumpTarget}
              onClearInitialTarget={() => setBibleJumpTarget(null)}
            />
          </BibleErrorBoundary>
        )}

        {activeView === 'reading' && (
          <ReadingPlanView
            settings={settings}
            progress={readingProgress}
            onToggleDay={handleToggleReadingDay}
            onBatchSetDays={handleBatchReadingDays}
            onSaveDayNote={handleSaveReadingNote}
            onCopySuccess={showNotice}
          />
        )}

        {activeView === 'hymnal' && (
          <BibleErrorBoundary>
            <HymnalView
              theme={theme}
              onChangeTheme={setTheme}
              groupName={settings.groupName}
            />
          </BibleErrorBoundary>
        )}

        {activeView === 'songbook' && (
          <BibleErrorBoundary>
            <SongbookView
              theme={theme}
              onChangeTheme={setTheme}
              groupName={settings.groupName}
            />
          </BibleErrorBoundary>
        )}

        {activeView === 'bible-qa' && (
          <BibleErrorBoundary>
            <BibleQaView
              theme={theme}
              onChangeTheme={setTheme}
              groupName={settings.groupName}
              onOpenBibleTarget={(target) => {
                setBibleJumpTarget(target);
                handleChangeView('bible');
              }}
            />
          </BibleErrorBoundary>
        )}

        {activeView === 'roleta' && (
          <BibleErrorBoundary>
            <RoletaView
              couples={couples}
              events={events}
              attendance={attendance}
              settings={settings}
              isAdmin={canAccessGuide}
              leadership={leadership}
              todayIso={todayIso}
              onApplyRoletaLedger={handleApplyRoletaLedger}
              onCorrectRoletaLedger={handleCorrectRoletaLedger}
              onClearAllRoletaLedgers={handleClearAllRoletaLedgers}
              onOpenBibleTarget={(target) => {
                const bookMeta = BIBLE_BOOK_BY_ID[target.bookId];
                setBibleJumpTarget({
                  bookId: target.bookId,
                  bookName: target.bookName || bookMeta?.name || target.bookId,
                  chapter: target.chapter,
                  verse: target.verse,
                });
                handleChangeView('bible');
              }}
              onOpenRanking={() => {
                handleOpenAttendanceTab({ mode: 'chamada' });
              }}
              onNotify={showNotice}
            />
          </BibleErrorBoundary>
        )}

        {activeView === 'birthdays' && (
          <BirthdaysView
            calendarYear={activeYear}
            groupName={settings.groupName}
            birthdays={birthdays}
            events={events}
            schedule={effectiveBirthdaySchedule}
            onChangeSchedule={handleChangeBirthdaySchedule}
            onSyncCalendarWithSchedule={handleSyncCalendarWithSchedule}
            onSelectEvent={(evt) => setSelectedEventId(evt.id)}
            onCopySuccess={showNotice}
            isAdmin={canAccessBirthdays}
            onOpenMembers={() => handleOpenMembersTab()}
          />
        )}

        {activeView === 'church' && <ChurchServicesView year={activeYear} />}

        {activeView === 'print' && (
          <PrintHubView
            selectedDoc={selectedPrintDoc}
            onSelectDoc={setSelectedPrintDoc}
            settings={settings}
            events={events}
            birthdays={birthdays}
            readingProgress={readingProgress}
            onExportFullIcs={handleExportFullIcs}
            onPdfDownloaded={(filename) => showNotice(`PDF gerado e baixado: ${filename}`)}
          />
        )}

        {activeView === 'settings' &&
          (canAccessSettings ? (
            <SettingsView
              key={settingsVersion}
              settings={settings}
              adminSecurity={adminSecurity}
              couples={couples}
              isRealAdmin={isAdmin}
              shareUrl={shareUrl}
              onUpdateSettings={handleUpdateSettings}
              onChangeCalendarYear={handleChangeCalendarYear}
              onUpdateAdminSecurity={handleUpdateAdminSecurity}
              onCopyShareLink={handleCopyShareLink}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onOpenGuidePlanner={
                canAccessGuide
                  ? () => {
                      setGuideInitialTab('planejamento');
                      handleChangeView('guide');
                    }
                  : undefined
              }
              onOpenMembers={
                canAccessMembers
                  ? () => {
                      handleOpenMembersTab();
                    }
                  : undefined
              }
            />
          ) : (
            <div className="mx-auto max-w-lg px-4 py-16 text-center">
              <div className="rounded-[14px] border border-[#4a3a14] bg-black p-8">
                <Lock className="mx-auto h-7 w-7 text-[#d9b24c]" aria-hidden="true" />
                <h2 className="font-serif-display mt-3 text-2xl font-bold text-[#f5dc8e]">
                  Configurações exclusivas de administradores
                </h2>
                <p className="mt-2 text-sm text-[#c8bfa8]">
                  Entre com a senha administrativa para alterar logo, ano do calendário, acessos e backup.
                </p>
                {!isExternalPublicLink && (
                  <button
                    type="button"
                    onClick={() => handleRequestAdminLogin('settings')}
                    className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Entrar como administrador</span>
                  </button>
                )}
              </div>
            </div>
          ))}
          </>
        )}
      </main>

      <footer className="pb-safe mx-auto max-w-[780px] border-t border-[#dfd2b5] px-4 pb-10 pt-6 text-center text-xs text-[#5a5143] sm:px-5 sm:pb-12 sm:pt-7 sm:text-sm dark:border-[#4a3a14]/70 dark:text-[#c8bfa8]">
        <p className="my-1.5 inline-flex items-center justify-center gap-2">
          <CategoryDot category={churchCategory} size="md" />
          <span>
            <strong className="font-medium text-[#166534] dark:text-[#72e0a1]">
              {churchCategory.name}:
            </strong>{' '}
            {settings.churchNotice}
          </span>
        </p>
        <p className="my-1.5">{settings.footerNotice}</p>
      </footer>
      </div>

      <EventModal
        event={selectedEvent}
        calendarYear={activeYear}
        birthdays={birthdays}
        categories={calendarCategories}
        birthdayCadence={settings.birthdayCadence}
        birthdaySchedule={effectiveBirthdaySchedule}
        monthlyThemes={monthlyThemePlans}
        studies={studyPlans}
        couples={couples}
        leadership={leadership}
        readOnly={activeView === 'grid' || activeView === 'agenda' || !canAccessGuide}
        onClose={() => setSelectedEventId(null)}
        onSaveEvent={handleSaveEvent}
        onDeleteEvent={handleDeleteEvent}
        onExportEventIcs={handleExportEventIcs}
        onOpenWhatsAppStudio={
          canAccessWhatsApp && activeView !== 'grid' && activeView !== 'agenda'
            ? handleOpenEventWhatsApp
            : undefined
        }
        onOpenAttendance={
          canAccessAnalytics && activeView !== 'grid' && activeView !== 'agenda'
            ? handleOpenAttendanceForEvent
            : undefined
        }
        onConfigureInGuide={
          canAccessGuide && activeView !== 'grid' && activeView !== 'agenda'
            ? handleConfigureMeetingInGuide
            : undefined
        }
      />

      {canAccessGuide && (
        <NewEventModal
          isOpen={newEventModalOpen}
          calendarYear={activeYear}
          initialDate={prefillDate}
          defaultTime={settings.defaultStudyTime}
          defaultLocation={settings.defaultLocation}
          existingEvents={events}
          categories={calendarCategories}
          couples={couples}
          leadership={leadership}
          onClose={() => setNewEventModalOpen(false)}
          onCreateEvents={handleCreateEvents}
        />
      )}

      {canAccessGuide && (
        <LegendConfigModal
          isOpen={legendConfigOpen}
          categories={calendarCategories}
          events={events}
          onClose={() => setLegendConfigOpen(false)}
          onSaveCategories={handleSaveCalendarCategories}
        />
      )}

      <ShareCalendarImageModal
        isOpen={shareModalMonths !== null}
        initialSelectedMonths={shareModalMonths ?? [1]}
        filteredMonthsPreset={filteredMonths.map((item) => item.month.month)}
        initialIncludeChurchServices={
          effectiveGridFilter.category === 'all' || effectiveGridFilter.category === 'church'
        }
        settings={settings}
        months={monthsWithThemes}
        events={events}
        birthdays={birthdays}
        onClose={() => setShareModalMonths(null)}
        onFeedback={showNotice}
      />

      {!isExternalPublicLink && (
        <AdminAuthModal
          isOpen={adminModalOpen}
          adminSecurity={adminSecurity}
          onClose={() => {
            setAdminModalOpen(false);
            setPendingAdminView(null);
          }}
          onAuthenticated={handleAdminAuthenticated}
        />
      )}

      <MemberPermissionsModal
        isOpen={memberPermissionsModalOpen}
        onClose={() => setMemberPermissionsModalOpen(false)}
        onVerified={(user) => {
          setCurrentUser(user);
          showNotice(`Permissões de ${user.fullName} ativadas!`);
        }}
      />

      {feedbackNotice && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-4 left-4 right-4 z-50 rounded-lg border border-[#d9b24c] bg-black/95 px-4 py-2.5 text-sm text-[#f5dc8e] shadow-lg backdrop-blur-sm sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm"
        >
          {feedbackNotice}
        </div>
      )}
    </div>
  );
}

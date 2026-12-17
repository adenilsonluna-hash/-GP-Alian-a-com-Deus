import { useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AgendaView } from './components/AgendaView';
import { AnalyticsView, PresenceWorkspaceMode } from './components/AnalyticsView';
import { BibleErrorBoundary } from './components/BibleErrorBoundary';
import { BibleView } from './components/BibleView';
import { BirthdaysView } from './components/BirthdaysView';
import { ChurchServicesView } from './components/ChurchServicesView';
import { ConfirmRestoreModal } from './components/ConfirmRestoreModal';
import { EventModal } from './components/EventModal';
import { FilterToolbar } from './components/FilterToolbar';
import { GuideHubTab, GuideHubView } from './components/GuideHubView';
import { HeroHeader } from './components/HeroHeader';
import { HymnalView } from './components/HymnalView';
import { MembersView } from './components/MembersView';
import { MonthCard } from './components/MonthCard';
import { NewEventModal } from './components/NewEventModal';
import { PrintHubView } from './components/PrintHubView';
import { ReadingPlanView } from './components/ReadingPlanView';
import { SettingsView } from './components/SettingsView';
import { ShareCalendarImageModal } from './components/ShareCalendarImageModal';
import { SidebarNav, SidebarNavTarget } from './components/SidebarNav';
import { SongbookView } from './components/SongbookView';
import { WhatsAppStudioView } from './components/WhatsAppStudioView';
import { MONTHS_2027 } from './data/calendar2027';
import {
  ActionStatus,
  AdminSecurityConfig,
  AppSettings,
  AttendanceMap,
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarEvent,
  CalendarFilterState,
  GroupAction,
  GroupCouple,
  IndividualSpousePresence,
  LeadershipConfig,
  LoyaltyConfig,
  MeetingGuest,
  PresenceStatus,
  PrintDocType,
  ReadingProgressState,
  StudyCadence,
  ViewMode,
} from './types/calendar';
import {
  buildPublicShareCalendarUrl,
  isForcedPublicCalendarUrl,
} from './utils/adminAuth';
import { updateEventAttendanceMeta } from './utils/analyticsMath';
import {
  detectBirthdaySchedulePreset,
  filterEvents,
  filterMonthsForGrid,
  generateIcsContent,
  getBirthdayMembersForCelebrationMonth,
  getBirthdayScheduleSummaryLabel,
  getNextUpcomingEvent,
  resolveEffectiveBirthdaySchedule,
  syncEventsWithBirthdaySchedule,
  toIsoDate,
} from './utils/calendarMath';
import {
  buildDefaultFooterNoticeForYear,
  clampCalendarYear,
  remapEventsToYear,
  updateSettingsForYear,
} from './utils/calendarYearMath';
import {
  buildDynamicCalendarDescription,
  getWeekdayFullLabel,
  isStandardCalendarDescription,
  normalizeStudyCadence,
  normalizeStudyWeekday,
  syncEventsWithStudySchedule,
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
  setIndividualSpousePresence,
  syncBirthdaysFromCouples,
} from './utils/pastoralMath';
import {
  applySettingsToMonths,
  setDaysCompleted,
  toggleReadingDay,
} from './utils/readingMath';
import {
  buildWorkspaceBackup,
  loadAdminSecurity,
  loadAttendance,
  loadBirthdays,
  loadCouples,
  loadEvents,
  loadGroupActions,
  loadLeadership,
  loadLoyaltyConfig,
  loadReadingProgress,
  loadSettings,
  parseWorkspaceBackup,
  resetEventsToDefault,
  resetSettingsToDefault,
  saveAdminSecurity,
  saveAttendance,
  saveBirthdays,
  saveCouples,
  saveEvents,
  saveGroupActions,
  saveLeadership,
  saveLoyaltyConfig,
  saveReadingProgress,
  saveSettings,
} from './utils/storage';
import { AppThemeMode, loadAppTheme, saveAppTheme } from './utils/theme';

const ADMIN_SESSION_KEY = 'gp_alianca_admin_session';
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

  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (isForcedPublicCalendarUrl(window.location.search)) return false;
    try {
      return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [pendingAdminView, setPendingAdminView] = useState<ViewMode | null>(null);

  const [activeView, setActiveView] = useState<ViewMode>('grid');
  const [presenceTab, setPresenceTab] = useState<PresenceWorkspaceMode>('chamada');
  const [guideInitialTab, setGuideInitialTab] = useState<GuideHubTab | null>(null);
  const [selectedPrintDoc, setSelectedPrintDoc] = useState<PrintDocType>('calendar');
  const [whatsappTargetEventId, setWhatsappTargetEventId] = useState<string | null>(null);
  const [attendanceTargetEventId, setAttendanceTargetEventId] = useState<string | null>(null);
  const [filter, setFilter] = useState<CalendarFilterState>({
    search: '',
    category: 'all',
    quarter: 'all',
    month: 1,
  });
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [newEventModalOpen, setNewEventModalOpen] = useState(false);
  const [shareModalMonths, setShareModalMonths] = useState<number[] | null>(null);
  const [prefillDate, setPrefillDate] = useState<string | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [confirmRestoreCalendarOpen, setConfirmRestoreCalendarOpen] = useState(false);
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [theme, setTheme] = useState<AppThemeMode>(() => loadAppTheme());

  useEffect(() => {
    saveAppTheme(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    saveSettings(settings);
    document.title = `${settings.groupName} · ${settings.calendarTitle}`;
  }, [settings]);

  useEffect(() => {
    saveEvents(events);
  }, [events]);

  useEffect(() => {
    saveBirthdays(birthdays);
  }, [birthdays]);

  useEffect(() => {
    saveReadingProgress(readingProgress);
  }, [readingProgress]);

  useEffect(() => {
    saveCouples(couples);
  }, [couples]);

  useEffect(() => {
    saveAttendance(attendance);
  }, [attendance]);

  useEffect(() => {
    saveLoyaltyConfig(loyaltyConfig);
  }, [loyaltyConfig]);

  useEffect(() => {
    saveAdminSecurity(adminSecurity);
  }, [adminSecurity]);

  useEffect(() => {
    saveLeadership(leadership);
  }, [leadership]);

  useEffect(() => {
    saveGroupActions(groupActions);
  }, [groupActions]);

  const showNotice = (message: string) => {
    setFeedbackNotice(message);
    window.setTimeout(() => {
      setFeedbackNotice((curr) => (curr === message ? null : curr));
    }, 3200);
  };

  const activeYear = clampCalendarYear(settings.calendarYear ?? 2027);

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

  const nextEvent = useMemo(
    () => getNextUpcomingEvent(events, todayIso),
    [events, todayIso]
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

  const hasCustomizations = useMemo(
    () => events.some((e) => e.isCustom || e.isModified),
    [events]
  );

  const filteredEvents = useMemo(
    () => filterEvents(events, filter),
    [events, filter]
  );

  const filteredMonths = useMemo(
    () => filterMonthsForGrid(monthsWithThemes, events, filter),
    [monthsWithThemes, events, filter]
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
    setEvents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    showNotice('Encontro atualizado e salvo.');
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
    showNotice('Encontro removido.');
  };

  const handleResetDefaults = () => {
    const fresh = resetEventsToDefault(
      activeYear,
      settings.birthdayCadence,
      settings.studyCadence,
      settings.studyWeekday
    );
    setEvents(fresh);
    setSelectedEventId(null);
    showNotice(`Calendário restaurado para a programação original de ${activeYear}.`);
  };

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    showNotice('Configurações atualizadas.');
  };

  const handleChangeCalendarYear = (nextYear: number) => {
    const targetYear = clampCalendarYear(nextYear);
    if (targetYear === activeYear) return;
    const nextSettings = updateSettingsForYear(settings, targetYear);
    const remapped = remapEventsToYear(events, activeYear, targetYear);
    const synced = syncEventsWithStudySchedule(remapped, {
      year: targetYear,
      studyCadence: nextSettings.studyCadence,
      studyWeekday: nextSettings.studyWeekday,
      defaultStudyTime: nextSettings.defaultStudyTime,
      defaultLocation: nextSettings.defaultLocation,
    });
    setSettings(nextSettings);
    setEvents(synced);
    setSelectedEventId(null);
    showNotice(`Calendário atualizado automaticamente para ${targetYear}.`);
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

    const syncedEvents = syncEventsWithStudySchedule(events, {
      year: activeYear,
      studyCadence: safeCadence,
      studyWeekday: safeWeekday,
      defaultStudyTime: settings.defaultStudyTime,
      defaultLocation: settings.defaultLocation,
    });

    const isDefaultNotice =
      !settings.footerNotice.trim() ||
      /Sexta-feira Santa/i.test(settings.footerNotice) ||
      /véspera de Natal/i.test(settings.footerNotice) ||
      /Natal \(24–25\/12\)/i.test(settings.footerNotice);

    const nextSettings: AppSettings = {
      ...settings,
      studyCadence: safeCadence,
      studyWeekday: safeWeekday,
      description: isStandardCalendarDescription(settings.description)
        ? buildDynamicCalendarDescription(safeCadence, safeWeekday, settings.birthdayCadence)
        : settings.description,
      footerNotice: isDefaultNotice
        ? buildDefaultFooterNoticeForYear(activeYear, safeWeekday)
        : settings.footerNotice,
    };

    const nextStudyCount = syncedEvents.filter((e) => e.category === 'study').length;
    setSettings(nextSettings);
    setEvents(syncedEvents);
    showNotice(
      `Estudos atualizados para ${safeCadence === 'weekly' ? 'semanal' : 'quinzenal'} (${getWeekdayFullLabel(safeWeekday)}): ${nextStudyCount} encontros em ${activeYear}.`
    );
  };

  const handleResetSettings = () => {
    const fresh = resetSettingsToDefault();
    setSettings(fresh);
    setSettingsVersion((v) => v + 1);
    showNotice('Configurações restauradas para o padrão original.');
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
      groupActions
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
    setBirthdays(parsed.birthdays);
    setReadingProgress(parsed.readingProgress);
    if (parsed.couples) setCouples(sortCouplesByRegistrationCode(parsed.couples));
    if (parsed.attendance) setAttendance(parsed.attendance);
    if (parsed.loyaltyConfig) setLoyaltyConfig(parsed.loyaltyConfig);
    if (parsed.leadership) setLeadership(parsed.leadership);
    if (parsed.groupActions) setGroupActions(parsed.groupActions);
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
      description: isStandardCalendarDescription(prev.description)
        ? buildDynamicCalendarDescription(prev.studyCadence, prev.studyWeekday, derivedCadence)
        : prev.description,
    }));
  };

  const handleSyncCalendarWithSchedule = (nextSchedule: BirthdayCelebrationRule[]) => {
    setEvents((prev) => syncEventsWithBirthdaySchedule(prev, nextSchedule));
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

  const handleOpenAddForDate = (isoDate: string) => {
    if (!isAdmin) return;
    setPrefillDate(isoDate);
    setNewEventModalOpen(true);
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
    patch: { visitorsCount?: number; completed?: boolean; presentCoupleIds?: string[] }
  ) => {
    setAttendance((prev) => updateEventAttendanceMeta(prev, eventId, patch));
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
      setBirthdays((prev) => syncBirthdaysFromCouples(prev, nextCouples));
      showNotice(`Cadastro #${codesLabel} (${coupleData.names}) atualizado e sincronizado.`);
    } else {
      const created: GroupCouple = {
        ...normalizedCoupleData,
        id: `cpl-${Date.now()}`,
      };
      const nextCouples = sortCouplesByRegistrationCode([...couples, created]);
      setCouples(nextCouples);
      setBirthdays((prev) => syncBirthdaysFromCouples(prev, nextCouples));
      showNotice(`Casal #${codesLabel} (${coupleData.names}) cadastrado no grupo.`);
    }
  };

  const handleToggleCoupleActive = (coupleId: string) => {
    setCouples((prev) =>
      prev.map((c) => (c.id === coupleId ? { ...c, active: !c.active } : c))
    );
  };

  const handleRemoveCouple = (coupleId: string) => {
    const nextCouples = couples.filter((c) => c.id !== coupleId);
    setCouples(nextCouples);
    setBirthdays((prev) => syncBirthdaysFromCouples(prev, nextCouples));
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
    if (!isAdmin) {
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
    setActiveView('analytics');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestAdminLogin = (targetView: ViewMode | null = null) => {
    setPendingAdminView(targetView);
    setAdminModalOpen(true);
  };

  const handleAdminAuthenticated = () => {
    setIsAdmin(true);
    setPresenceTab('chamada');
    try {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
    if (pendingAdminView) {
      setActiveView(pendingAdminView);
      setPendingAdminView(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    showNotice('Modo administrador ativado.');
  };

  const handleLogoutAdmin = () => {
    setIsAdmin(false);
    setPresenceTab('painel');
    try {
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore storage restrictions
    }
    if (ADMIN_ONLY_VIEWS.includes(activeView)) {
      setActiveView('grid');
    }
    showNotice('Modo visitante ativado. Configurações protegidas.');
  };

  const handleChangeView = (view: ViewMode) => {
    if (!isAdmin && ADMIN_ONLY_VIEWS.includes(view)) {
      handleRequestAdminLogin(view);
      return;
    }
    if (view === 'analytics') {
      setPresenceTab('chamada');
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateSidebar = (target: SidebarNavTarget) => {
    if (target.view === 'analytics') {
      setPresenceTab('chamada');
      setActiveView('analytics');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    handleChangeView(target.view);
  };

  const isCalendarSection =
    activeView === 'grid' || activeView === 'agenda' || activeView === 'church';

  const subViewHeading: Record<Exclude<ViewMode, 'grid'>, { title: string; subtitle: string }> = {
    agenda: {
      title: `Agenda Cronológica · ${settings.calendarTitle}`,
      subtitle: `${counts.study} estudos · ${counts.fellowship + counts.birthday} confraternizações · ${counts.birthday} festas`,
    },
    guide: {
      title: `Painel do Guia · ${settings.groupName}`,
      subtitle: 'Visão geral do grupo, ranking, planejamento de reuniões, ações de comunhão e liderança',
    },
    analytics: {
      title: `Frequência · ${settings.groupName}`,
      subtitle: `${couples.filter((c) => c.active).length} casais ativos · Presenças, faltas e convidados por encontro`,
    },
    members: {
      title: `Membros · ${settings.groupName}`,
      subtitle: `${couples.filter((c) => c.active).length} ${couples.filter((c) => c.active).length === 1 ? 'casal ativo' : 'casais ativos'} · Código individual, familiares e aniversários`,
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
    birthdays: {
      title: `Aniversariantes · ${settings.groupName}`,
      subtitle: `${birthdays.length} ${birthdays.length === 1 ? 'cadastrado' : 'cadastrados'} · ${getBirthdayScheduleSummaryLabel(effectiveBirthdaySchedule)}`,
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
      subtitle: 'Administradores, link público, logo, identidade do grupo, temas e backup',
    },
  };

  return (
    <div className="print-surface app-bg-gradient flex min-h-screen flex-col text-[#1c1812] lg:flex-row dark:text-[#f5efe0]">
      <SidebarNav
        groupName={settings.groupName}
        calendarTitle={settings.calendarTitle}
        logoUrl={settings.logoUrl}
        activeView={activeView}
        presenceTab={presenceTab}
        isAdmin={isAdmin}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNavigate={handleNavigateSidebar}
        onRequestAdminLogin={() => handleRequestAdminLogin(null)}
        onLogoutAdmin={handleLogoutAdmin}
      />

      <div className="min-w-0 flex-1">
      {activeView === 'grid' ? (
        <HeroHeader
          settings={settings}
          nextEvent={nextEvent}
          studyCount={counts.study}
          fellowshipCount={counts.fellowship}
          birthdayCount={counts.birthday}
          activeCategory={filter.category}
          onSelectCategory={(category) => {
            setFilter((prev) => ({ ...prev, category }));
          }}
          isAdmin={isAdmin}
          onChangeStudySchedule={handleChangeStudySchedule}
          onSelectEvent={(evt) => setSelectedEventId(evt.id)}
        />
      ) : (
        <div className="hero-glow px-4 pb-4 pt-6 sm:px-6 sm:pt-8">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-baseline justify-between gap-2 border-b border-[#dfd2b5] pb-4 dark:border-[#4a3a14]/80">
            <h1 className="font-serif-display text-3xl font-semibold text-[#7a540e] sm:text-4xl dark:text-[#f5dc8e]">
              {subViewHeading[activeView].title}
            </h1>
            <p className="text-xs text-[#5a5143] tabular-nums sm:text-sm dark:text-[#c8bfa8]">
              {subViewHeading[activeView].subtitle}
            </p>
          </div>
        </div>
      )}

      {/* Unified Calendar Navigation & Filter Bar */}
      {isCalendarSection && (
        <FilterToolbar
          activeSubView={activeView}
          onChangeSubView={handleChangeView}
          filter={filter}
          onChangeFilter={setFilter}
          onOpenNewEvent={
            isAdmin
              ? () => {
                  setPrefillDate(null);
                  setNewEventModalOpen(true);
                }
              : undefined
          }
          onShareSelectedMonths={
            activeView === 'grid'
              ? () => setShareModalMonths(filteredMonths.map((item) => item.month.month))
              : undefined
          }
          onCopyShareLink={activeView === 'grid' ? handleCopyShareLink : undefined}
          visibleMonthCount={filteredMonths.length}
          hasCustomizations={hasCustomizations}
          onResetDefaults={isAdmin ? () => setConfirmRestoreCalendarOpen(true) : undefined}
          totalVisibleEvents={filteredEvents.length}
        />
      )}

      <main>
        {activeView === 'grid' && (
          <>
            {filteredMonths.length === 0 ? (
              <div className="mx-auto max-w-[1200px] px-4 py-14 text-center sm:px-6">
                <p className="font-serif-display text-2xl text-[#f5dc8e]">
                  Nenhum mês corresponde à busca atual
                </p>
                <p className="mt-2 text-sm text-[#c8bfa8]">
                  Experimente outro termo ou limpe os filtros para ver os 12 meses.
                </p>
              </div>
            ) : (
              <div
                className={
                  filteredMonths.length === 1
                    ? 'print-grid mx-auto grid max-w-[460px] grid-cols-1 gap-[18px] px-4 pb-10 pt-1 sm:px-6'
                    : 'print-grid mx-auto grid max-w-[1200px] grid-cols-1 gap-[18px] px-4 pb-10 pt-1 md:grid-cols-2 lg:grid-cols-3 sm:px-6'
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
                      events={monthEvents}
                      showChurchServices={showChurchServices}
                      quarterlyBirthdayMembers={celebrationMembers}
                      birthdayCadence={settings.birthdayCadence}
                      birthdaySchedule={effectiveBirthdaySchedule}
                      onSelectEvent={(evt) => setSelectedEventId(evt.id)}
                      onAddEventOnDate={isAdmin ? handleOpenAddForDate : undefined}
                      onShareMonth={(monthNum) => setShareModalMonths([monthNum])}
                    />
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeView === 'agenda' && (
          <AgendaView
            year={activeYear}
            months={monthsWithThemes}
            events={filteredEvents}
            birthdays={birthdays}
            birthdayCadence={settings.birthdayCadence}
            birthdaySchedule={effectiveBirthdaySchedule}
            onSelectEvent={(evt) => setSelectedEventId(evt.id)}
            onExportEventIcs={handleExportEventIcs}
          />
        )}

        {activeView === 'guide' &&
          (isAdmin ? (
            <GuideHubView
              calendarYear={activeYear}
              studyCadence={settings.studyCadence}
              studyWeekday={settings.studyWeekday}
              couples={couples}
              events={events}
              birthdays={birthdays}
              attendance={attendance}
              readingProgress={readingProgress}
              loyaltyConfig={loyaltyConfig}
              actions={groupActions}
              leadership={leadership}
              defaultStudyTime={settings.defaultStudyTime}
              defaultLocation={settings.defaultLocation}
              todayIso={todayIso}
              initialTab={guideInitialTab}
              onClearInitialTab={() => setGuideInitialTab(null)}
              onSelectEvent={(evt) => setSelectedEventId(evt.id)}
              onAddGeneratedEvents={handleCreateEvents}
              onOpenMembers={() => handleChangeView('members')}
              onOpenBirthdays={() => handleChangeView('birthdays')}
              onOpenAttendance={(eventId?: string) => {
                if (eventId) setAttendanceTargetEventId(eventId);
                handleNavigateSidebar({ view: 'analytics', presenceTab: 'chamada' });
              }}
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
                  Entre com a senha administrativa para ver o ranking, planejar reuniões e
                  gerenciar a liderança do grupo.
                </p>
                <button
                  type="button"
                  onClick={() => handleRequestAdminLogin('guide')}
                  className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Entrar como administrador</span>
                </button>
              </div>
            </div>
          ))}

        {activeView === 'analytics' && (
          <AnalyticsView
            mode="chamada"
            calendarYear={activeYear}
            studyCadence={settings.studyCadence}
            studyWeekday={settings.studyWeekday}
            groupName={settings.groupName}
            couples={couples}
            events={events}
            attendance={attendance}
            readingProgress={readingProgress}
            loyaltyConfig={loyaltyConfig}
            isAdmin={isAdmin}
            initialEventId={attendanceTargetEventId}
            onClearInitialEventId={() => setAttendanceTargetEventId(null)}
            onSwitchMode={setPresenceTab}
            onRequestAdminLogin={() => handleRequestAdminLogin('analytics')}
            onSetCouplePresence={handleSetCouplePresence}
            onClearCouplePresence={handleClearCouplePresence}
            onClearMeetingAttendance={handleClearMeetingAttendance}
            onSetIndividualSpousePresence={handleSetIndividualSpousePresence}
            onAddMeetingGuest={handleAddMeetingGuest}
            onToggleMeetingGuestAttended={handleToggleMeetingGuestAttended}
            onRemoveMeetingGuest={handleRemoveMeetingGuest}
            onUpdateEventAttendance={handleUpdateEventAttendance}
            onOpenEventWhatsApp={handleOpenEventWhatsApp}
          />
        )}

        {activeView === 'members' &&
          (isAdmin ? (
            <MembersView
              couples={couples}
              events={events}
              attendance={attendance}
              onSaveCouple={handleSaveCouple}
              onToggleCoupleActive={handleToggleCoupleActive}
              onRemoveCouple={handleRemoveCouple}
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
                <button
                  type="button"
                  onClick={() => handleRequestAdminLogin('members')}
                  className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Entrar como administrador</span>
                </button>
              </div>
            </div>
          ))}

        {activeView === 'whatsapp' &&
          (isAdmin ? (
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
                <button
                  type="button"
                  onClick={() => handleRequestAdminLogin('whatsapp')}
                  className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Entrar como administrador</span>
                </button>
              </div>
            </div>
          ))}

        {activeView === 'bible' && (
          <BibleErrorBoundary>
            <BibleView theme={theme} onChangeTheme={setTheme} />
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
            isAdmin={isAdmin}
            onOpenMembers={() => handleChangeView('members')}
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
          (isAdmin ? (
            <SettingsView
              key={settingsVersion}
              settings={settings}
              adminSecurity={adminSecurity}
              shareUrl={shareUrl}
              onUpdateSettings={handleUpdateSettings}
              onChangeCalendarYear={handleChangeCalendarYear}
              onChangeStudySchedule={handleChangeStudySchedule}
              onUpdateAdminSecurity={handleUpdateAdminSecurity}
              onCopyShareLink={handleCopyShareLink}
              onResetSettings={handleResetSettings}
              onResetEvents={handleResetDefaults}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
            />
          ) : (
            <div className="mx-auto max-w-lg px-4 py-16 text-center">
              <div className="rounded-[14px] border border-[#4a3a14] bg-black p-8">
                <Lock className="mx-auto h-7 w-7 text-[#d9b24c]" aria-hidden="true" />
                <h2 className="font-serif-display mt-3 text-2xl font-bold text-[#f5dc8e]">
                  Configurações exclusivas de administradores
                </h2>
                <p className="mt-2 text-sm text-[#c8bfa8]">
                  Entre com a senha administrativa para alterar logo, calendário, temas e backup.
                </p>
                <button
                  type="button"
                  onClick={() => handleRequestAdminLogin('settings')}
                  className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2 text-sm font-semibold text-black hover:bg-[#f2d98c]"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Entrar como administrador</span>
                </button>
              </div>
            </div>
          ))}
      </main>

      <footer className="mx-auto max-w-[780px] border-t border-[#dfd2b5] px-5 pb-12 pt-7 text-center text-sm text-[#5a5143] dark:border-[#4a3a14]/70 dark:text-[#c8bfa8]">
        <p className="my-1.5 inline-flex items-center justify-center gap-2">
          <i
            aria-hidden="true"
            className="inline-block h-3 w-3 shrink-0 rounded-full bg-[#1e7f46]"
          />
          <span>
            <strong className="font-medium text-[#166534] dark:text-[#72e0a1]">Cultos na igreja:</strong>{' '}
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
        birthdayCadence={settings.birthdayCadence}
        birthdaySchedule={effectiveBirthdaySchedule}
        readOnly={!isAdmin}
        onClose={() => setSelectedEventId(null)}
        onSaveEvent={handleSaveEvent}
        onDeleteEvent={handleDeleteEvent}
        onExportEventIcs={handleExportEventIcs}
        onOpenWhatsAppStudio={isAdmin ? handleOpenEventWhatsApp : undefined}
        onOpenAttendance={isAdmin ? handleOpenAttendanceForEvent : undefined}
      />

      {isAdmin && (
        <NewEventModal
          isOpen={newEventModalOpen}
          calendarYear={activeYear}
          initialDate={prefillDate}
          defaultTime={settings.defaultStudyTime}
          defaultLocation={settings.defaultLocation}
          existingEvents={events}
          couples={couples}
          leadership={leadership}
          onClose={() => setNewEventModalOpen(false)}
          onCreateEvents={handleCreateEvents}
        />
      )}

      <ShareCalendarImageModal
        isOpen={shareModalMonths !== null}
        initialSelectedMonths={shareModalMonths ?? [1]}
        filteredMonthsPreset={filteredMonths.map((item) => item.month.month)}
        initialIncludeChurchServices={
          filter.category === 'all' || filter.category === 'church'
        }
        settings={settings}
        months={monthsWithThemes}
        events={events}
        birthdays={birthdays}
        onClose={() => setShareModalMonths(null)}
        onFeedback={showNotice}
      />

      <AdminAuthModal
        isOpen={adminModalOpen}
        adminSecurity={adminSecurity}
        onClose={() => {
          setAdminModalOpen(false);
          setPendingAdminView(null);
        }}
        onAuthenticated={handleAdminAuthenticated}
      />

      <ConfirmRestoreModal
        open={confirmRestoreCalendarOpen}
        title={`Deseja restaurar a programação de ${activeYear}?`}
        description={`Todos os encontros, estudos e confraternizações de ${activeYear} serão restaurados para a programação original do sistema.`}
        warningText="Alterações manuais e eventos adicionados ao calendário serão substituídos."
        confirmLabel="Sim, restaurar programação"
        onCancel={() => setConfirmRestoreCalendarOpen(false)}
        onConfirm={() => {
          setConfirmRestoreCalendarOpen(false);
          handleResetDefaults();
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

import { useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AgendaView } from './components/AgendaView';
import { AnalyticsView, PresenceWorkspaceMode } from './components/AnalyticsView';
import { BirthdaysView } from './components/BirthdaysView';
import { ChurchServicesView } from './components/ChurchServicesView';
import { ConfirmRestoreModal } from './components/ConfirmRestoreModal';
import { EventModal } from './components/EventModal';
import { FilterToolbar } from './components/FilterToolbar';
import { GuideHubTab, GuideHubView } from './components/GuideHubView';
import { HeroHeader } from './components/HeroHeader';
import { MembersView } from './components/MembersView';
import { MonthCard } from './components/MonthCard';
import { NewEventModal } from './components/NewEventModal';
import { PrintHubView } from './components/PrintHubView';
import { ReadingPlanView } from './components/ReadingPlanView';
import { SettingsView } from './components/SettingsView';
import { ShareCalendarImageModal } from './components/ShareCalendarImageModal';
import { SidebarNav, SidebarNavTarget } from './components/SidebarNav';
import { WhatsAppStudioView } from './components/WhatsAppStudioView';
import { MONTHS_2027 } from './data/calendar2027';
import {
  ActionStatus,
  AdminSecurityConfig,
  AppSettings,
  AttendanceMap,
  BirthdayCadence,
  BirthdayMember,
  CalendarEvent,
  CalendarFilterState,
  CoupleCareProfile,
  GroupAction,
  GroupCouple,
  IndividualSpousePresence,
  LeadershipConfig,
  LoyaltyConfig,
  MeetingGuest,
  PresenceStatus,
  PrintDocType,
  ReadingProgressState,
  ViewMode,
} from './types/calendar';
import {
  buildPublicShareCalendarUrl,
  isForcedPublicCalendarUrl,
} from './utils/adminAuth';
import { updateEventAttendanceMeta } from './utils/analyticsMath';
import {
  filterEvents,
  filterMonthsForGrid,
  generateIcsContent,
  getBirthdayCadenceLabel,
  getBirthdayMembersForCelebrationMonth,
  getNextUpcomingEvent,
  syncEventsWithBirthdayCadence,
  toIsoDate,
} from './utils/calendarMath';
import {
  clampCalendarYear,
  remapEventsToYear,
  updateSettingsForYear,
} from './utils/calendarYearMath';
import {
  addLoyaltyBonusRule,
  addMeetingGuest,
  computeLoyaltyLeaderboard,
  removeMeetingGuest,
  setCouplePresenceStatus,
  toggleCoupleBonusItem,
} from './utils/loyaltyMath';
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
  const [careTargetCoupleId, setCareTargetCoupleId] = useState<string | null>(null);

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

  const loyaltyRanking = useMemo(
    () => computeLoyaltyLeaderboard(couples, events, attendance, loyaltyConfig, 'all'),
    [couples, events, attendance, loyaltyConfig]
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
    const fresh = resetEventsToDefault(activeYear, settings.birthdayCadence);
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
    const nextEvents = remapEventsToYear(events, activeYear, targetYear);
    setSettings(nextSettings);
    setEvents(nextEvents);
    setSelectedEventId(null);
    showNotice(`Calendário atualizado automaticamente para ${targetYear}.`);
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
    if (parsed.couples) setCouples(parsed.couples);
    if (parsed.attendance) setAttendance(parsed.attendance);
    if (parsed.loyaltyConfig) setLoyaltyConfig(parsed.loyaltyConfig);
    if (parsed.leadership) setLeadership(parsed.leadership);
    if (parsed.groupActions) setGroupActions(parsed.groupActions);
    showNotice('Backup restaurado com sucesso.');
    return true;
  };

  const handleChangeBirthdayCadence = (cadence: BirthdayCadence) => {
    setSettings((prev) => ({ ...prev, birthdayCadence: cadence }));
    showNotice(`Aniversariantes reorganizados: ${getBirthdayCadenceLabel(cadence)}.`);
  };

  const handleSyncCalendarWithCadence = (cadence: BirthdayCadence) => {
    setEvents((prev) => syncEventsWithBirthdayCadence(prev, cadence));
    const totalParties = cadence === 1 ? 12 : cadence === 2 ? 6 : 4;
    showNotice(`Calendário ${activeYear} atualizado para ${totalParties} festas de aniversariantes.`);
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

  const handleToggleCoupleBonus = (eventId: string, coupleId: string, bonusItemId: string) => {
    setAttendance((prev) => toggleCoupleBonusItem(prev, eventId, coupleId, bonusItemId));
  };

  const handleAddMeetingGuest = (eventId: string, guest: Omit<MeetingGuest, 'id'>) => {
    setAttendance((prev) => addMeetingGuest(prev, eventId, guest));
    showNotice(`Convidado ${guest.name} registrado na reunião.`);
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

  const handleAddLoyaltyRule = (input: {
    label: string;
    points: number;
    description?: string;
  }) => {
    setLoyaltyConfig((prev) => addLoyaltyBonusRule(prev, input));
    showNotice(`Item de pontuação "${input.label}" adicionado (+${input.points} pts).`);
  };

  const handleSetIndividualSpousePresence = (
    eventId: string,
    coupleId: string,
    patch: IndividualSpousePresence
  ) => {
    setAttendance((prev) => setIndividualSpousePresence(prev, eventId, coupleId, patch));
  };

  const handleSaveCouple = (coupleData: Omit<GroupCouple, 'id'>, editingId: string | null) => {
    if (editingId) {
      const updatedCouple: GroupCouple = { ...coupleData, id: editingId };
      const nextCouples = couples.map((c) => (c.id === editingId ? updatedCouple : c));
      setCouples(nextCouples);
      setBirthdays((prev) => syncBirthdaysFromCouples(prev, nextCouples));
      showNotice(`Cadastro de ${coupleData.names} atualizado e sincronizado.`);
    } else {
      const created: GroupCouple = {
        ...coupleData,
        id: `cpl-${Date.now()}`,
      };
      const nextCouples = [...couples, created];
      setCouples(nextCouples);
      setBirthdays((prev) => syncBirthdaysFromCouples(prev, nextCouples));
      showNotice(`Casal ${coupleData.names} cadastrado no grupo.`);
    }
  };

  const handleUpdateCoupleCare = (coupleId: string, careProfile: CoupleCareProfile) => {
    setCouples((prev) =>
      prev.map((c) => (c.id === coupleId ? { ...c, careProfile } : c))
    );
    showNotice('Acompanhamento pastoral salvo.');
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

  const handleOpenCoupleCare = (coupleId: string) => {
    if (!isAdmin) {
      setCareTargetCoupleId(coupleId);
      handleRequestAdminLogin('members');
      return;
    }
    setCareTargetCoupleId(coupleId);
    setActiveView('members');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const handleOpenGuideRanking = () => {
    setGuideInitialTab('ranking');
    if (!isAdmin) {
      handleRequestAdminLogin('guide');
      return;
    }
    setActiveView('guide');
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
      subtitle: 'Visão geral pastoral, ranking, planejamento de reuniões, ações de comunhão e liderança',
    },
    analytics: {
      title: `Presença · ${settings.groupName}`,
      subtitle: `${couples.filter((c) => c.active).length} casais ativos · Lista rápida, grade mensal, convidados e frequência`,
    },
    members: {
      title: `Membros · ${settings.groupName}`,
      subtitle: `${couples.filter((c) => c.active).length} ${couples.filter((c) => c.active).length === 1 ? 'casal ativo' : 'casais ativos'} · Cadastro único, familiares, aniversários e cuidado pastoral`,
    },
    whatsapp: {
      title: `Convites e Cards WhatsApp · Gemini`,
      subtitle: 'Geração automática de mensagens e cards visuais para estudos e confraternizações',
    },
    reading: {
      title: 'Plano de Leitura Cronológica · 365 Dias',
      subtitle: `${readingProgress.completedDays.length} de 365 dias concluídos · Ordem histórica dos eventos`,
    },
    birthdays: {
      title: `Aniversariantes · ${settings.groupName}`,
      subtitle: `${birthdays.length} ${birthdays.length === 1 ? 'cadastrado' : 'cadastrados'} · ${getBirthdayCadenceLabel(settings.birthdayCadence)}`,
    },
    church: {
      title: `Cultos na Igreja · ${activeYear}`,
      subtitle: `Cultos: ${settings.churchNotice}`,
    },
    print: {
      title: 'Central de Impressão e PDF',
      subtitle: 'Calendário, Plano de Leitura 365 dias e Agenda · Anual, Mensal ou Trimestral',
    },
    settings: {
      title: 'Configurações',
      subtitle: 'Administradores, link público, logo, identidade do grupo, temas e backup',
    },
  };

  return (
    <div className="print-surface app-bg-gradient flex min-h-screen flex-col text-[#f5efe0] lg:flex-row">
      <SidebarNav
        groupName={settings.groupName}
        calendarTitle={settings.calendarTitle}
        logoUrl={settings.logoUrl}
        activeView={activeView}
        presenceTab={presenceTab}
        isAdmin={isAdmin}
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
          onSelectEvent={(evt) => setSelectedEventId(evt.id)}
        />
      ) : (
        <div className="hero-glow px-4 pb-4 pt-6 sm:px-6 sm:pt-8">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-baseline justify-between gap-2 border-b border-[#4a3a14]/80 pb-4">
            <h1 className="font-serif-display text-3xl font-semibold text-[#f5dc8e] sm:text-4xl">
              {subViewHeading[activeView].title}
            </h1>
            <p className="text-xs text-[#c8bfa8] tabular-nums sm:text-sm">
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
                        settings.birthdayCadence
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
            onSelectEvent={(evt) => setSelectedEventId(evt.id)}
            onExportEventIcs={handleExportEventIcs}
          />
        )}

        {activeView === 'guide' &&
          (isAdmin ? (
            <GuideHubView
              calendarYear={activeYear}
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
              onOpenCoupleCare={handleOpenCoupleCare}
              onOpenMembers={() => handleChangeView('members')}
              onOpenBirthdays={() => handleChangeView('birthdays')}
              onOpenAttendance={() =>
                handleNavigateSidebar({ view: 'analytics', presenceTab: 'chamada' })
              }
              onSaveAction={handleSaveAction}
              onUpdateActionStatus={handleUpdateActionStatus}
              onDeleteAction={handleDeleteAction}
              onUpdateLeadership={handleUpdateLeadership}
            />
          ) : (
            <div className="mx-auto max-w-lg px-4 py-16 text-center">
              <div className="rounded-[14px] border border-[#4a3a14] bg-black/90 p-8">
                <Lock className="mx-auto h-7 w-7 text-[#d9b24c]" aria-hidden="true" />
                <h2 className="font-serif-display mt-3 text-2xl font-bold text-[#f5dc8e]">
                  Painel reservado ao Guia e Liderança
                </h2>
                <p className="mt-2 text-sm text-[#c8bfa8]">
                  Entre com a senha administrativa para acompanhar os casais, ver o ranking,
                  planejar reuniões e gerenciar a liderança do grupo.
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
            groupName={settings.groupName}
            couples={couples}
            events={events}
            attendance={attendance}
            readingProgress={readingProgress}
            loyaltyConfig={loyaltyConfig}
            isAdmin={isAdmin}
            onSwitchMode={setPresenceTab}
            onOpenRanking={handleOpenGuideRanking}
            onRequestAdminLogin={() => handleRequestAdminLogin('analytics')}
            onSetCouplePresence={handleSetCouplePresence}
            onSetIndividualSpousePresence={handleSetIndividualSpousePresence}
            onToggleCoupleBonus={handleToggleCoupleBonus}
            onAddMeetingGuest={handleAddMeetingGuest}
            onRemoveMeetingGuest={handleRemoveMeetingGuest}
            onUpdateEventAttendance={handleUpdateEventAttendance}
            onUpdateLoyaltyConfig={handleUpdateLoyaltyConfig}
            onAddLoyaltyRule={handleAddLoyaltyRule}
            onOpenEventWhatsApp={handleOpenEventWhatsApp}
            onOpenCoupleCare={handleOpenCoupleCare}
          />
        )}

        {activeView === 'members' &&
          (isAdmin ? (
            <MembersView
              couples={couples}
              events={events}
              attendance={attendance}
              leadership={leadership}
              loyaltyRanking={loyaltyRanking}
              canAccessCare={true}
              initialCareCoupleId={careTargetCoupleId}
              onClearInitialCareCouple={() => setCareTargetCoupleId(null)}
              onSaveCouple={handleSaveCouple}
              onUpdateCoupleCare={handleUpdateCoupleCare}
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
                  O cadastro completo de membros com endereços, telefones e acompanhamento pastoral
                  é protegido.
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

        {activeView === 'birthdays' && (
          <BirthdaysView
            calendarYear={activeYear}
            groupName={settings.groupName}
            birthdays={birthdays}
            events={events}
            cadence={settings.birthdayCadence}
            onChangeCadence={handleChangeBirthdayCadence}
            onSyncCalendarWithCadence={handleSyncCalendarWithCadence}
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
              loyaltyConfig={loyaltyConfig}
              shareUrl={shareUrl}
              onUpdateSettings={handleUpdateSettings}
              onChangeCalendarYear={handleChangeCalendarYear}
              onUpdateAdminSecurity={handleUpdateAdminSecurity}
              onUpdateLoyaltyConfig={handleUpdateLoyaltyConfig}
              onAddLoyaltyRule={handleAddLoyaltyRule}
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

      <footer className="mx-auto max-w-[780px] border-t border-[#4a3a14]/70 px-5 pb-12 pt-7 text-center text-sm text-[#c8bfa8]">
        <p className="my-1.5 inline-flex items-center justify-center gap-2">
          <i
            aria-hidden="true"
            className="inline-block h-3 w-3 shrink-0 rounded-full bg-[#1e7f46]"
          />
          <span>
            <strong className="font-medium text-[#72e0a1]">Cultos na igreja:</strong>{' '}
            {settings.churchNotice}
          </span>
        </p>
        <p className="my-1.5 tabular-nums">
          {counts.study} estudos · {counts.fellowship + counts.birthday} confraternizações ·{' '}
          {counts.birthday} festas de aniversariantes
        </p>
        <p className="my-1.5">{settings.footerNotice}</p>
      </footer>
      </div>

      <EventModal
        event={selectedEvent}
        calendarYear={activeYear}
        birthdays={birthdays}
        birthdayCadence={settings.birthdayCadence}
        readOnly={!isAdmin}
        onClose={() => setSelectedEventId(null)}
        onSaveEvent={handleSaveEvent}
        onDeleteEvent={handleDeleteEvent}
        onExportEventIcs={handleExportEventIcs}
        onOpenWhatsAppStudio={isAdmin ? handleOpenEventWhatsApp : undefined}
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

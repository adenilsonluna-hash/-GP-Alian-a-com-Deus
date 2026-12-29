import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  BookOpen,
  Cake,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  Gamepad2,
  HeartHandshake,
  Home,
  MapPin,
  Megaphone,
  MessageCircle,
  Music,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  AnnualPlanningState,
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  GroupAction,
  GroupCouple,
  LeadershipConfig,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../types/calendar';
import { formatShortDate, parseIsoDate } from '../utils/calendarMath';
import {
  MEETING_MINUTES_UPDATED_EVENT,
  MeetingMinutesChecklist,
  MeetingMinutesContext,
  MeetingMinutesDraft,
  OFFICIAL_MINUTES_CITY,
  buildMinutesAttendanceSummary,
  buildMinutesDocumentData,
  createDefaultMinutesDraft,
  deleteMeetingMinutes,
  extractGuideHouseOptions,
  extractMemberSpeakerOptions,
  extractMinutesVisitors,
  formatIsoDateBr,
  generateMeetingMinutesText,
  loadAllMeetingMinutes,
  saveMeetingMinutes,
} from '../utils/meetingMinutesMath';
import { buildMonthlyMeetingGroups, formatMeetingSelectOption } from '../utils/meetingPickerMath';
import { isCoupleEffectivelyActive } from '../utils/memberSync';
import { loadRoletaHistory } from '../utils/roletaStorage';

interface MeetingMinutesViewProps {
  calendarYear: number;
  groupName: string;
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  leadership?: LeadershipConfig;
  birthdays?: BirthdayMember[];
  monthlyThemes?: Record<string, MonthlyThemePlan>;
  studies?: MeetingStudyPlan[];
  annualPlanning?: AnnualPlanningState;
  actions?: GroupAction[];
  controlledEventId?: string | null;
  onControlledEventIdChange?: (eventId: string) => void;
  onOpenAttendanceCall?: () => void;
  onNotify?: (message: string) => void;
}

const GAME_QUICK_SUGGESTIONS = [
  'Roleta da Verdade',
  'Quebra-gelo entre casais',
  'Dinâmica bíblica de integração',
  'Quiz de perguntas e respostas',
];

function sanitizePdfLine(text: string): string {
  return text
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');
}

export function MeetingMinutesView({
  calendarYear,
  groupName,
  couples,
  events,
  attendance,
  leadership,
  birthdays,
  monthlyThemes,
  studies,
  annualPlanning,
  actions,
  controlledEventId,
  onControlledEventIdChange,
  onOpenAttendanceCall,
  onNotify,
}: MeetingMinutesViewProps) {
  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  const [internalEventId, setInternalEventId] = useState<string>(
    () => sortedEvents[0]?.id ?? ''
  );
  const selectedEventId = controlledEventId ?? internalEventId;
  const setSelectedEventId = (id: string) => {
    setInternalEventId(id);
    onControlledEventIdChange?.(id);
  };

  const effectiveEventId = useMemo(() => {
    if (sortedEvents.some((e) => e.id === selectedEventId)) return selectedEventId;
    return sortedEvents[0]?.id ?? '';
  }, [sortedEvents, selectedEventId]);

  const selectedEvent = useMemo(
    () => sortedEvents.find((e) => e.id === effectiveEventId) ?? sortedEvents[0] ?? null,
    [sortedEvents, effectiveEventId]
  );

  const activeCouples = useMemo(
    () => couples.filter((c) => isCoupleEffectivelyActive(c)),
    [couples]
  );

  const monthlyGroups = useMemo(
    () => buildMonthlyMeetingGroups(sortedEvents, attendance, activeCouples),
    [sortedEvents, attendance, activeCouples]
  );

  const activeMonthNum = useMemo(() => {
    if (selectedEvent) return parseIsoDate(selectedEvent.date)?.month ?? 1;
    return monthlyGroups[0]?.meta.month ?? 1;
  }, [selectedEvent, monthlyGroups]);

  const currentMonthGroup = useMemo(
    () => monthlyGroups.find((g) => g.meta.month === activeMonthNum) ?? monthlyGroups[0] ?? null,
    [monthlyGroups, activeMonthNum]
  );

  const roletaHistory = useMemo(() => loadRoletaHistory(), []);

  const [savedMap, setSavedMap] = useState<Record<string, MeetingMinutesDraft>>(() =>
    loadAllMeetingMinutes()
  );

  useEffect(() => {
    const syncFromCloud = () => {
      setSavedMap(loadAllMeetingMinutes());
    };
    window.addEventListener(MEETING_MINUTES_UPDATED_EVENT, syncFromCloud);
    return () => window.removeEventListener(MEETING_MINUTES_UPDATED_EVENT, syncFromCloud);
  }, []);

  const [previewMode, setPreviewMode] = useState<'document' | 'formal' | 'whatsapp'>('document');
  const [copiedKind, setCopiedKind] = useState<'formal' | 'whatsapp' | null>(null);
  const [isEditingManualText, setIsEditingManualText] = useState(false);

  const context: MeetingMinutesContext | null = useMemo(() => {
    if (!selectedEvent) return null;
    return {
      groupName,
      calendarYear,
      event: selectedEvent,
      allEvents: sortedEvents,
      couples,
      attendance,
      leadership,
      birthdays,
      monthlyThemes,
      studies,
      annualPlanning,
      actions,
      roletaHistory,
    };
  }, [
    groupName,
    calendarYear,
    selectedEvent,
    sortedEvents,
    couples,
    attendance,
    leadership,
    birthdays,
    monthlyThemes,
    studies,
    annualPlanning,
    actions,
    roletaHistory,
  ]);

  const [draft, setDraft] = useState<MeetingMinutesDraft | null>(() => {
    if (!context) return null;
    return savedMap[context.event.id] ?? createDefaultMinutesDraft(context);
  });

  // Load saved minutes or regenerate smart default when switching meetings
  useEffect(() => {
    if (!context) {
      setDraft(null);
      return;
    }
    const existing = savedMap[context.event.id];
    if (existing) {
      setDraft(existing);
      setIsEditingManualText(Boolean(existing.customTextOverride));
    } else {
      setDraft(createDefaultMinutesDraft(context));
      setIsEditingManualText(false);
    }
  }, [context?.event.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const speakerOptions = useMemo(() => extractMemberSpeakerOptions(couples), [couples]);
  const houseOptions = useMemo(() => extractGuideHouseOptions(couples), [couples]);
  const attendanceSummary = useMemo(
    () => (selectedEvent ? buildMinutesAttendanceSummary(couples, attendance[selectedEvent.id]) : null),
    [couples, attendance, selectedEvent]
  );
  const availableVisitors = useMemo(
    () => (selectedEvent ? extractMinutesVisitors(couples, attendance[selectedEvent.id]) : []),
    [couples, attendance, selectedEvent]
  );

  const documentData = useMemo(
    () => (draft && context ? buildMinutesDocumentData(draft, context) : null),
    [draft, context]
  );

  const autoGeneratedText = useMemo(() => {
    if (!draft || !context) return '';
    return generateMeetingMinutesText(
      draft,
      context,
      previewMode === 'whatsapp' ? 'whatsapp' : 'formal'
    );
  }, [draft, context, previewMode]);

  const finalDisplayText =
    isEditingManualText && draft?.customTextOverride !== null && draft?.customTextOverride !== undefined
      ? draft.customTextOverride
      : autoGeneratedText;

  const savedMinutesList = useMemo(() => {
    const eventById = new Map(sortedEvents.map((e) => [e.id, e]));
    return Object.values(savedMap)
      .filter((item) => eventById.has(item.eventId))
      .sort((a, b) => a.meetingDateIso.localeCompare(b.meetingDateIso));
  }, [savedMap, sortedEvents]);

  if (!selectedEvent || !context || !draft || !attendanceSummary || !documentData) {
    return (
      <div className="rounded-xl border border-[#dfd2b5] bg-white p-8 text-center dark:border-[#3e3115] dark:bg-[#0b0a07]">
        <FileText className="mx-auto h-7 w-7 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
        <p className="font-serif-display mt-2 text-2xl font-bold text-[#1e1b14] dark:text-[#f5dc8e]">
          Nenhum encontro programado
        </p>
        <p className="mt-1 text-sm text-[#6b5f4d] dark:text-[#a69d88]">
          Planeje os encontros no calendário para gerar automaticamente a ata da reunião.
        </p>
      </div>
    );
  }

  const updateChecklist = <K extends keyof MeetingMinutesChecklist>(
    key: K,
    value: MeetingMinutesChecklist[K]
  ) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            checklist: { ...prev.checklist, [key]: value },
            customTextOverride: null,
          }
        : prev
    );
    setIsEditingManualText(false);
  };

  const toggleVisitorId = (visitorId: string) => {
    const exists = draft.checklist.selectedVisitorIds.includes(visitorId);
    const nextIds = exists
      ? draft.checklist.selectedVisitorIds.filter((id) => id !== visitorId)
      : [...draft.checklist.selectedVisitorIds, visitorId];
    updateChecklist('selectedVisitorIds', nextIds);
  };

  const handleSave = () => {
    const toSave: MeetingMinutesDraft = {
      ...draft,
      customTextOverride: isEditingManualText ? finalDisplayText : null,
      updatedAt: new Date().toISOString(),
    };
    const nextMap = saveMeetingMinutes(toSave);
    setSavedMap(nextMap);
    setDraft(nextMap[toSave.eventId]);
    onNotify?.(`Ata Nº ${toSave.meetingNumber} salva com sucesso!`);
  };

  const handleRegenerateFromLive = () => {
    const fresh = createDefaultMinutesDraft(context);
    setDraft(fresh);
    setIsEditingManualText(false);
    onNotify?.('Ata atualizada automaticamente com os dados atuais da chamada e do planejamento.');
  };

  const handleDeleteSaved = () => {
    const nextMap = deleteMeetingMinutes(selectedEvent.id);
    setSavedMap(nextMap);
    setDraft(createDefaultMinutesDraft(context));
    setIsEditingManualText(false);
    onNotify?.('Registro salvo desta ata removido. Prévia restaurada automaticamente.');
  };

  const handleCopy = async (format: 'formal' | 'whatsapp') => {
    const text =
      isEditingManualText &&
      ((format === 'whatsapp' && previewMode === 'whatsapp') ||
        (format === 'formal' && previewMode !== 'whatsapp'))
        ? finalDisplayText
        : generateMeetingMinutesText(draft, context, format);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(format);
      onNotify?.(
        format === 'whatsapp'
          ? 'Ata copiada no formato WhatsApp!'
          : 'Texto da ata copiado para a área de transferência!'
      );
      setTimeout(() => setCopiedKind(null), 2200);
    } catch {
      onNotify?.('Não foi possível copiar automaticamente. Selecione o texto na prévia.');
    }
  };

  const handleDownloadPdf = () => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const marginX = 20;
    const maxW = pageWidth - marginX * 2;
    const footerSafeBottom = pageHeight - 24;

    const drawPageFrame = () => {
      pdf.setDrawColor(226, 213, 184);
      pdf.setLineWidth(0.25);
      pdf.rect(11, 11, pageWidth - 22, pageHeight - 22);
    };

    const ensureSpace = (neededMm: number): number => {
      if (y + neededMm > footerSafeBottom) {
        pdf.addPage();
        drawPageFrame();
        return 22;
      }
      return y;
    };

    drawPageFrame();

    // Double institutional top masthead rule
    pdf.setDrawColor(154, 111, 24);
    pdf.setLineWidth(0.75);
    pdf.line(marginX, 17, pageWidth - marginX, 17);
    pdf.setDrawColor(214, 195, 154);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, 18.6, pageWidth - marginX, 18.6);

    let y = 26;

    // Institutional Masthead
    pdf.setFont('times', 'bold');
    pdf.setFontSize(16);
    pdf.setTextColor(122, 84, 14);
    pdf.text(sanitizePdfLine(documentData.groupName.toUpperCase()), pageWidth / 2, y, {
      align: 'center',
    });
    y += 6.2;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(30, 27, 20);
    pdf.text(
      sanitizePdfLine(`ATA DE REUNIÃO Nº ${documentData.meetingNumber}`),
      pageWidth / 2,
      y,
      { align: 'center' }
    );
    y += 4.6;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(107, 95, 77);
    pdf.text(sanitizePdfLine(OFFICIAL_MINUTES_CITY), pageWidth / 2, y, { align: 'center' });
    y += 5;

    pdf.setDrawColor(214, 195, 154);
    pdf.setLineWidth(0.3);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 5.5;

    // Structured Meeting Identification Metadata Box
    const metaRows: Array<[string, string, string, string]> = [
      [
        'ENCONTRO',
        documentData.meetingTitle,
        'DATA E HORÁRIO',
        `${documentData.dateBr}${documentData.meetingTime ? ` às ${documentData.meetingTime}` : ''}`,
      ],
      [
        'TEMA DO MÊS',
        documentData.monthlyThemeTitle || 'Conforme planejamento anual',
        'PARTICIPAÇÃO',
        `${documentData.attendanceSummary.attendingCount}/${documentData.attendanceSummary.activeTotal} casais (${documentData.attendanceSummary.participationPct}%)`,
      ],
    ];
    if (documentData.hostHouseName || documentData.hostAddress) {
      metaRows.push([
        'CASA / ANFITRIÃO',
        documentData.hostHouseName || 'Não informado',
        'ENDEREÇO',
        documentData.hostAddress || 'Não informado',
      ]);
    }

    const colGap = 6;
    const colW = (maxW - colGap) / 2;
    const boxPadX = 4;
    const boxPadY = 3.5;

    // Pre-calculate metadata box height
    const measuredRows = metaRows.map(([lLabel, lVal, rLabel, rVal]) => {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.6);
      const leftLines = pdf.splitTextToSize(sanitizePdfLine(lVal), colW - boxPadX) as string[];
      const rightLines = pdf.splitTextToSize(sanitizePdfLine(rVal), colW - boxPadX) as string[];
      const rowH = Math.max(leftLines.length, rightLines.length) * 3.9 + 5.2;
      return { lLabel, leftLines, rLabel, rightLines, rowH };
    });
    const boxH =
      boxPadY * 2 + measuredRows.reduce((sum, r) => sum + r.rowH, 0) + (measuredRows.length - 1) * 1.5;

    pdf.setFillColor(251, 249, 245);
    pdf.setDrawColor(214, 195, 154);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(marginX, y, maxW, boxH, 1.5, 1.5, 'FD');

    let metaY = y + boxPadY + 2.5;
    for (let idx = 0; idx < measuredRows.length; idx++) {
      const row = measuredRows[idx];
      const leftX = marginX + boxPadX;
      const rightX = marginX + colW + colGap;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(122, 84, 14);
      pdf.text(sanitizePdfLine(row.lLabel), leftX, metaY);
      pdf.text(sanitizePdfLine(row.rLabel), rightX, metaY);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.6);
      pdf.setTextColor(30, 27, 20);
      row.leftLines.forEach((line, li) => {
        pdf.text(line, leftX, metaY + 3.8 + li * 3.9);
      });
      row.rightLines.forEach((line, li) => {
        pdf.text(line, rightX, metaY + 3.8 + li * 3.9);
      });

      metaY += row.rowH + 1.5;
    }

    y += boxH + 7;

    // Document Body: either manual custom override or structured institutional sections
    if (isEditingManualText && draft.customTextOverride) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(35, 32, 26);
      const customLines = draft.customTextOverride.split('\n');
      for (const rawLine of customLines) {
        const clean = sanitizePdfLine(rawLine);
        if (!clean.trim()) {
          y += 3.2;
          continue;
        }
        const isHeading = /^\d+\.\s+[A-ZÀ-Ý]/.test(clean);
        pdf.setFont('helvetica', isHeading ? 'bold' : 'normal');
        pdf.setFontSize(isHeading ? 10 : 9.4);
        pdf.setTextColor(isHeading ? 122 : 35, isHeading ? 84 : 32, isHeading ? 14 : 26);
        const wrapped = pdf.splitTextToSize(clean, maxW) as string[];
        for (const wLine of wrapped) {
          y = ensureSpace(5.2);
          pdf.text(wLine, marginX, y);
          y += 4.9;
        }
      }
    } else {
      // Opening Paragraph
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.6);
      pdf.setTextColor(35, 32, 26);
      const openingLines = pdf.splitTextToSize(
        sanitizePdfLine(documentData.openingParagraph),
        maxW
      ) as string[];
      for (const line of openingLines) {
        y = ensureSpace(5.2);
        pdf.text(line, marginX, y);
        y += 5;
      }
      y += 4;

      // Numbered Institutional Sections
      for (const section of documentData.sections) {
        y = ensureSpace(14);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.6);
        pdf.setTextColor(122, 84, 14);
        pdf.text(sanitizePdfLine(`${section.number}. ${section.title}`), marginX, y);
        y += 1.8;

        pdf.setDrawColor(232, 221, 197);
        pdf.setLineWidth(0.25);
        pdf.line(marginX, y, pageWidth - marginX, y);
        y += 4.6;

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9.3);
        pdf.setTextColor(35, 32, 26);

        for (const item of section.items) {
          const itemLines = pdf.splitTextToSize(sanitizePdfLine(item), maxW - 5) as string[];
          y = ensureSpace(itemLines.length * 4.7 + 1.5);
          // Subtle bronze dot bullet
          pdf.setFillColor(154, 111, 24);
          pdf.circle(marginX + 1.4, y - 1.2, 0.55, 'F');
          itemLines.forEach((wLine, idx) => {
            if (idx > 0) {
              y = ensureSpace(4.8);
            }
            pdf.text(wLine, marginX + 4.5, y);
            y += 4.7;
          });
          y += 0.9;
        }
        y += 3;
      }

      // Formal Closing Declaration
      y = ensureSpace(14);
      pdf.setFont('times', 'italic');
      pdf.setFontSize(9.8);
      pdf.setTextColor(58, 50, 38);
      const closingLines = pdf.splitTextToSize(
        sanitizePdfLine(documentData.closingDeclaration),
        maxW
      ) as string[];
      for (const line of closingLines) {
        y = ensureSpace(5);
        pdf.text(line, marginX, y);
        y += 4.9;
      }
    }

    // Official Footer: ONLY Cruzeiro do Sul - Acre + Date + Single Centered Guide Signature
    const sigBlockHeight = 42;
    if (y + sigBlockHeight > footerSafeBottom) {
      pdf.addPage();
      drawPageFrame();
      y = 30;
    } else {
      y += 9;
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(43, 38, 29);
    pdf.text(sanitizePdfLine(documentData.signatureCityDate), pageWidth / 2, y, {
      align: 'center',
    });

    // Space for physical signature
    y += 17;
    const sigLineW = 86;
    pdf.setDrawColor(122, 111, 91);
    pdf.setLineWidth(0.35);
    pdf.line((pageWidth - sigLineW) / 2, y, (pageWidth + sigLineW) / 2, y);

    // Guide Name + (Líder) on the right in parentheses, centered as one balanced line
    y += 5;
    const guideText = sanitizePdfLine(documentData.signatureGuideName);
    const roleText = sanitizePdfLine(` (${documentData.signatureRoleLabel})`);

    pdf.setFont('times', 'bold');
    pdf.setFontSize(11);
    const guideW = pdf.getTextWidth(guideText);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.8);
    const roleW = pdf.getTextWidth(roleText);

    const startX = (pageWidth - (guideW + roleW)) / 2;

    pdf.setFont('times', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(30, 27, 20);
    pdf.text(guideText, startX, y);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.8);
    pdf.setTextColor(122, 84, 14);
    pdf.text(roleText, startX + guideW, y);

    // Below Guide Name: GP Aliança com Deus
    y += 4.8;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(90, 81, 67);
    pdf.text(sanitizePdfLine(documentData.signatureGroupBottom), pageWidth / 2, y, {
      align: 'center',
    });

    // Page numbering footer on every page
    const totalPages = pdf.getNumberOfPages();
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      pdf.setPage(pageNum);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(140, 127, 104);
      pdf.text(
        sanitizePdfLine(`${documentData.groupName} - Ata Nº ${documentData.meetingNumber}`),
        marginX,
        pageHeight - 14.5
      );
      pdf.text(
        `Página ${pageNum} de ${totalPages}`,
        pageWidth - marginX,
        pageHeight - 14.5,
        { align: 'right' }
      );
    }

    const safeFileDate = (draft.meetingDateIso || 'ata').replace(/[^0-9-]/g, '');
    pdf.save(`ata-reuniao-${safeFileDate}.pdf`);
    onNotify?.('PDF oficial da Ata da Reunião baixado com sucesso!');
  };

  const isSaved = Boolean(savedMap[selectedEvent.id]);
  const chk = draft.checklist;
  const checkedActivitiesCount = [
    chk.hadOpeningPrayer,
    chk.hadWorship,
    chk.hadMessage,
    chk.hadGames,
    chk.hadVisitors,
    chk.hadBirthdays,
    chk.hadPrayerRequests,
    chk.hadTestimonies,
    chk.hadFellowship,
    chk.hadNotices,
    chk.hadClosingPrayer,
  ].filter(Boolean).length;

  const inputBase =
    'w-full rounded-lg border border-[#d6c39a] bg-white px-3 py-2 text-xs text-[#1e1b14] placeholder:text-[#8c7f68] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#080705] dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]';
  const selectBase =
    'h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#080705] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]';

  return (
    <div className="space-y-5" data-testid="meeting-minutes-view">
      {/* Top Meeting Picker + Auto-Sync Overview */}
      <section
        aria-label="Seleção de encontro para Ata da Reunião"
        className="rounded-xl border border-[#dfd2b5] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#0b0a07]"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label
                htmlFor="ata-month-select"
                className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#7a540e] dark:text-[#d9b24c]"
              >
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mês ({calendarYear})</span>
              </label>
              <select
                id="ata-month-select"
                value={activeMonthNum}
                onChange={(e) => {
                  const group = monthlyGroups.find((g) => g.meta.month === Number(e.target.value));
                  if (group?.items[0]) setSelectedEventId(group.items[0].event.id);
                }}
                className="h-10 w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm font-medium text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#080705] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
              >
                {monthlyGroups
                  .filter((g) => g.items.length > 0)
                  .map((group) => (
                    <option key={group.meta.month} value={group.meta.month}>
                      {group.meta.name} ({group.items.length})
                    </option>
                  ))}
              </select>
            </div>

            <div className="sm:col-span-8">
              <label
                htmlFor="ata-event-select"
                className="mb-1 block text-[11px] font-semibold text-[#7a540e] dark:text-[#d9b24c]"
              >
                Encontro selecionado para gerar a Ata
              </label>
              <select
                id="ata-event-select"
                value={selectedEvent.id}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm font-medium text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#080705] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
              >
                {(currentMonthGroup?.items ?? []).map((item) => (
                  <option key={item.event.id} value={item.event.id}>
                    {formatMeetingSelectOption(
                      item.event,
                      item.stats,
                      activeCouples.length,
                      formatShortDate(item.event.date)
                    )}
                    {savedMap[item.event.id] ? ' · Ata salva' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenAttendanceCall && (
              <button
                type="button"
                onClick={onOpenAttendanceCall}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-[#faf7f0] px-3 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3e3115] dark:bg-[#080705] dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ajustar Chamada</span>
              </button>
            )}
            <button
              type="button"
              data-testid="ata-sync-btn"
              onClick={handleRegenerateFromLive}
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-3 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3e3115] dark:bg-[#080705] dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Atualizar da Chamada</span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed Auto-Pulled Context Summary Strip */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#ece2cd] pt-3 text-xs text-[#6b5f4d] tabular-nums dark:border-[#241c0c] dark:text-[#a69d88]">
          <span>
            Presença automática:{' '}
            <strong className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
              {attendanceSummary.attendingCount}/{attendanceSummary.activeTotal} casais (
              {attendanceSummary.participationPct}%)
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Visitantes encontrados:{' '}
            <strong className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
              {availableVisitors.length}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Itens no checklist:{' '}
            <strong className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
              {checkedActivitiesCount} marcados
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className={isSaved ? 'font-medium text-emerald-700 dark:text-[#72e0a1]' : ''}>
            {isSaved
              ? `Ata salva (${savedMinutesList.length} ${savedMinutesList.length === 1 ? 'ata arquivada' : 'atas arquivadas'})`
              : 'Rascunho automático (ainda não salvo)'}
          </span>
        </div>
      </section>

      {/* Main 2-Column Workspace: Practical Checklist (Left) + Live Ata Document (Right) */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
        {/* LEFT: Practical Checklist & Fields */}
        <div className="space-y-5 xl:col-span-7">
          {/* Block 1: Meeting Header Details */}
          <section className="rounded-xl border border-[#dfd2b5] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#0b0a07]">
            <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#ece2cd] pb-2.5 dark:border-[#241c0c]">
              <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                1. Dados da Reunião
              </h3>
              <span className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                Preenchido automaticamente do calendário
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <label
                  htmlFor="ata-number"
                  className="mb-1 block text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                >
                  Nº da Ata
                </label>
                <input
                  id="ata-number"
                  type="text"
                  value={draft.meetingNumber}
                  onChange={(e) =>
                    setDraft({ ...draft, meetingNumber: e.target.value, customTextOverride: null })
                  }
                  className={`${inputBase} tabular-nums`}
                />
              </div>
              <div className="sm:col-span-4">
                <label
                  htmlFor="ata-date"
                  className="mb-1 block text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                >
                  Dia da Reunião
                </label>
                <input
                  id="ata-date"
                  type="date"
                  value={draft.meetingDateIso}
                  onChange={(e) =>
                    setDraft({ ...draft, meetingDateIso: e.target.value, customTextOverride: null })
                  }
                  className={`${inputBase} tabular-nums`}
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="ata-time"
                  className="mb-1 block text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                >
                  Horário
                </label>
                <input
                  id="ata-time"
                  type="time"
                  value={draft.meetingTime}
                  onChange={(e) =>
                    setDraft({ ...draft, meetingTime: e.target.value, customTextOverride: null })
                  }
                  className={`${inputBase} tabular-nums`}
                />
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="ata-title"
                  className="mb-1 block text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                >
                  Título do Encontro
                </label>
                <input
                  id="ata-title"
                  type="text"
                  value={draft.meetingTitle}
                  onChange={(e) =>
                    setDraft({ ...draft, meetingTitle: e.target.value, customTextOverride: null })
                  }
                  className={inputBase}
                />
              </div>
            </div>
          </section>

          {/* Block 2: Practical Interactive Checklist to Build the Ata */}
          <section
            aria-label="Checklist prático da Ata da Reunião"
            className="rounded-xl border border-[#dfd2b5] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#0b0a07]"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#ece2cd] pb-2.5 dark:border-[#241c0c]">
              <div>
                <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  2. Checklist Rápido da Reunião
                </h3>
                <p className="text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                  Marque o que aconteceu no encontro para montar e enriquecer a ata automaticamente.
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#efe6d2] dark:divide-[#1f180b]">
              {/* Item A: Mensagem / Estudo Bíblico */}
              <div className="py-3.5 first:pt-1">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    data-testid="ata-chk-message"
                    checked={chk.hadMessage}
                    onChange={(e) => updateChecklist('hadMessage', e.target.checked)}
                    className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                  />
                  <BookOpen className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                    Mensagem / Estudo Bíblico
                  </span>
                </label>
                {chk.hadMessage && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 pl-6 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="ata-message-speaker"
                        className="mb-1 block text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                      >
                        Quem trouxe a mensagem (selecionar do cadastro de membros)
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <select
                          id="ata-message-speaker"
                          data-testid="ata-speaker-select"
                          value={
                            speakerOptions.some((o) => o.label === chk.messageSpeaker)
                              ? chk.messageSpeaker
                              : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) updateChecklist('messageSpeaker', e.target.value);
                          }}
                          className={selectBase}
                        >
                          <option value="">Selecionar do cadastro de membros...</option>
                          {speakerOptions.map((opt) => (
                            <option key={opt.id} value={opt.label}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          aria-label="Ou digite outro preletor"
                          value={chk.messageSpeaker}
                          onChange={(e) => updateChecklist('messageSpeaker', e.target.value)}
                          placeholder="Ou digite nome de preletor convidado..."
                          className={inputBase}
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="ata-message-topic"
                        className="mb-1 block text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                      >
                        Tema / Título da mensagem
                      </label>
                      <input
                        id="ata-message-topic"
                        type="text"
                        value={chk.messageTopic}
                        onChange={(e) => updateChecklist('messageTopic', e.target.value)}
                        placeholder="Ex.: Aliança no casamento"
                        className={inputBase}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ata-message-ref"
                        className="mb-1 block text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                      >
                        Texto bíblico base
                      </label>
                      <input
                        id="ata-message-ref"
                        type="text"
                        value={chk.messageBibleRef}
                        onChange={(e) => updateChecklist('messageBibleRef', e.target.value)}
                        placeholder="Ex.: Gênesis 2:18-24"
                        className={inputBase}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Item B: Visitantes (Cadastro de Visitantes + Convidados da Chamada) */}
              <div className="py-3.5">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    data-testid="ata-chk-visitors"
                    checked={chk.hadVisitors}
                    onChange={(e) => updateChecklist('hadVisitors', e.target.checked)}
                    className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                  />
                  <Users className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                    Presença de Visitantes
                  </span>
                  <span className="text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                    ({availableVisitors.length} disponíveis do cadastro e da chamada)
                  </span>
                </label>

                {chk.hadVisitors && (
                  <div className="mt-2.5 space-y-2.5 pl-6">
                    {availableVisitors.length > 0 ? (
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {availableVisitors.map((visitor) => {
                          const selected = chk.selectedVisitorIds.includes(visitor.id);
                          return (
                            <label
                              key={visitor.id}
                              className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                                selected
                                  ? 'border-[#9a6f18] bg-[#faf6ec] text-[#1e1b14] dark:border-[#d9b24c] dark:bg-[#1a1407] dark:text-[#f5efe0]'
                                  : 'border-[#e5d9be] bg-white text-[#5a5143] hover:border-[#c9b07a] dark:border-[#2a210f] dark:bg-[#080705] dark:text-[#a69d88]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() => toggleVisitorId(visitor.id)}
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#9a6f18] dark:accent-[#d9b24c]"
                              />
                              <span className="min-w-0">
                                <span className="block truncate font-semibold">{visitor.name}</span>
                                <span className="block truncate text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                                  {visitor.origin}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                        Nenhum visitante cadastrado ainda na chamada ou em Membros (Visitantes). Você pode informá-los abaixo:
                      </p>
                    )}

                    <div>
                      <label
                        htmlFor="ata-extra-visitors"
                        className="mb-1 block text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                      >
                        Outros visitantes adicionais (separe por vírgula)
                      </label>
                      <input
                        id="ata-extra-visitors"
                        type="text"
                        value={chk.extraVisitorsText}
                        onChange={(e) => updateChecklist('extraVisitorsText', e.target.value)}
                        placeholder="Ex.: Pedro e Júlia, Família Santos..."
                        className={inputBase}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Item C: Brincadeiras / Dinâmicas */}
              <div className="py-3.5">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    data-testid="ata-chk-games"
                    checked={chk.hadGames}
                    onChange={(e) => updateChecklist('hadGames', e.target.checked)}
                    className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                  />
                  <Gamepad2 className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                    Teve brincadeiras / dinâmicas?
                  </span>
                </label>
                {chk.hadGames && (
                  <div className="mt-2.5 space-y-2 pl-6">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {GAME_QUICK_SUGGESTIONS.map((label) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => updateChecklist('gamesDescription', label)}
                          className="rounded-md border border-[#d6c39a] bg-[#faf7f0] px-2.5 py-1 text-[11px] font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3e3115] dark:bg-[#120e06] dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      data-testid="ata-games-input"
                      aria-label="Descrição das brincadeiras ou dinâmicas"
                      value={chk.gamesDescription}
                      onChange={(e) => updateChecklist('gamesDescription', e.target.value)}
                      placeholder="Descreva a brincadeira ou dinâmica realizada..."
                      className={inputBase}
                    />
                  </div>
                )}
              </div>

              {/* Item D: Oração Inicial & Louvor */}
              <div className="grid grid-cols-1 gap-4 py-3.5 sm:grid-cols-2">
                <div>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={chk.hadOpeningPrayer}
                      onChange={(e) => updateChecklist('hadOpeningPrayer', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <HeartHandshake
                      className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      Oração inicial
                    </span>
                  </label>
                  {chk.hadOpeningPrayer && (
                    <div className="mt-2 pl-6">
                      <select
                        aria-label="Quem fez a oração inicial"
                        value={chk.openingPrayerBy}
                        onChange={(e) => updateChecklist('openingPrayerBy', e.target.value)}
                        className={selectBase}
                      >
                        <option value="">Responsável opcional (cadastro)...</option>
                        {speakerOptions.map((opt) => (
                          <option key={opt.id} value={opt.label}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={chk.hadWorship}
                      onChange={(e) => updateChecklist('hadWorship', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <Music className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      Louvor / Cânticos
                    </span>
                  </label>
                  {chk.hadWorship && (
                    <div className="mt-2 space-y-2 pl-6">
                      <select
                        aria-label="Quem conduziu o louvor"
                        value={chk.worshipLeader}
                        onChange={(e) => updateChecklist('worshipLeader', e.target.value)}
                        className={selectBase}
                      >
                        <option value="">Quem conduziu (opcional)...</option>
                        {speakerOptions.map((opt) => (
                          <option key={opt.id} value={opt.label}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        aria-label="Hinos ou corinhos cantados"
                        value={chk.worshipSongs}
                        onChange={(e) => updateChecklist('worshipSongs', e.target.value)}
                        placeholder="Hinos ou corinhos (opcional)..."
                        className={inputBase}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Item E: Aniversariantes & Confraternização */}
              <div className="grid grid-cols-1 gap-4 py-3.5 sm:grid-cols-2">
                <div>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={chk.hadBirthdays}
                      onChange={(e) => updateChecklist('hadBirthdays', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <Cake className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      Comemoração de Aniversariantes
                    </span>
                  </label>
                  {chk.hadBirthdays && (
                    <div className="mt-2 pl-6">
                      <input
                        type="text"
                        aria-label="Aniversariantes comemorados"
                        value={chk.birthdaysNote}
                        onChange={(e) => updateChecklist('birthdaysNote', e.target.value)}
                        placeholder="Nomes dos aniversariantes comemorados..."
                        className={inputBase}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      data-testid="ata-chk-fellowship"
                      checked={chk.hadFellowship}
                      onChange={(e) => updateChecklist('hadFellowship', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <UtensilsCrossed
                      className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      Confraternização / Lanche
                    </span>
                  </label>
                  {chk.hadFellowship && (
                    <div className="mt-2 pl-6">
                      <input
                        type="text"
                        aria-label="Descrição da confraternização"
                        value={chk.fellowshipDescription}
                        onChange={(e) => updateChecklist('fellowshipDescription', e.target.value)}
                        placeholder="Ex.: Lanche partilhado e comunhão à mesa"
                        className={inputBase}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Item F: Pedidos de Oração & Testemunhos */}
              <div className="grid grid-cols-1 gap-4 py-3.5 sm:grid-cols-2">
                <div>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={chk.hadPrayerRequests}
                      onChange={(e) => updateChecklist('hadPrayerRequests', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <Sparkles className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      Pedidos de Oração / Intercessão
                    </span>
                  </label>
                  {chk.hadPrayerRequests && (
                    <div className="mt-2 pl-6">
                      <textarea
                        rows={2}
                        aria-label="Pedidos de oração"
                        value={chk.prayerRequestsText}
                        onChange={(e) => updateChecklist('prayerRequestsText', e.target.value)}
                        placeholder="Motivos de oração compartilhados (opcional)..."
                        className={inputBase}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={chk.hadTestimonies}
                      onChange={(e) => updateChecklist('hadTestimonies', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <UserCheck className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      Testemunhos e Partilhas
                    </span>
                  </label>
                  {chk.hadTestimonies && (
                    <div className="mt-2 pl-6">
                      <textarea
                        rows={2}
                        aria-label="Testemunhos e partilhas"
                        value={chk.testimoniesText}
                        onChange={(e) => updateChecklist('testimoniesText', e.target.value)}
                        placeholder="Resumo dos testemunhos compartilhados..."
                        className={inputBase}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Item G: Avisos & Oração Final */}
              <div className="grid grid-cols-1 gap-4 py-3.5 sm:grid-cols-2">
                <div>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={chk.hadNotices}
                      onChange={(e) => updateChecklist('hadNotices', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <Megaphone className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      Avisos e Próximo Encontro
                    </span>
                  </label>
                  {chk.hadNotices && (
                    <div className="mt-2 pl-6">
                      <textarea
                        rows={3}
                        aria-label="Avisos e próximo encontro"
                        value={chk.noticesText}
                        onChange={(e) => updateChecklist('noticesText', e.target.value)}
                        placeholder="Avisos do grupo e data do próximo encontro..."
                        className={inputBase}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={chk.hadClosingPrayer}
                      onChange={(e) => updateChecklist('hadClosingPrayer', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                    />
                    <CheckCircle2
                      className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      Oração final e bênção
                    </span>
                  </label>
                  {chk.hadClosingPrayer && (
                    <div className="mt-2 pl-6">
                      <select
                        aria-label="Quem fez a oração final"
                        value={chk.closingPrayerBy}
                        onChange={(e) => updateChecklist('closingPrayerBy', e.target.value)}
                        className={selectBase}
                      >
                        <option value="">Responsável opcional (cadastro)...</option>
                        {speakerOptions.map((opt) => (
                          <option key={opt.id} value={opt.label}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* Extra Observations */}
              <div className="pt-3.5">
                <label
                  htmlFor="ata-extra-notes"
                  className="mb-1 block text-xs font-semibold text-[#5a5143] dark:text-[#c8bfa8]"
                >
                  Observações adicionais / decisões do grupo (opcional)
                </label>
                <textarea
                  id="ata-extra-notes"
                  rows={2}
                  value={draft.extraNotes}
                  onChange={(e) =>
                    setDraft({ ...draft, extraNotes: e.target.value, customTextOverride: null })
                  }
                  placeholder="Anotações extras, encaminhamentos pastorais ou decisões importantes..."
                  className={inputBase}
                />
              </div>
            </div>
          </section>

          {/* Block 3: Guia Responsável e Local da Reunião */}
          <section
            aria-label="Guia responsável e local da reunião"
            className="rounded-xl border border-[#dfd2b5] bg-white p-4 sm:p-5 dark:border-[#3e3115] dark:bg-[#0b0a07]"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#ece2cd] pb-2.5 dark:border-[#241c0c]">
              <div>
                <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  3. Guia Responsável e Local da Reunião
                </h3>
                <p className="text-xs text-[#6b5f4d] dark:text-[#a69d88]">
                  O nome do guia assina o rodapé oficial ({OFFICIAL_MINUTES_CITY}); casa e endereço compõem o cabeçalho da ata.
                </p>
              </div>
              {houseOptions.length > 0 && (
                <select
                  aria-label="Preencher casa e endereço do cadastro de membros"
                  defaultValue=""
                  onChange={(e) => {
                    const picked = houseOptions.find((h) => h.id === e.target.value);
                    if (!picked) return;
                    setDraft({
                      ...draft,
                      hostHouseName: picked.hostName,
                      hostAddress: picked.address || draft.hostAddress,
                      customTextOverride: null,
                    });
                    setIsEditingManualText(false);
                  }}
                  className="h-8 max-w-[260px] rounded-lg border border-[#d6c39a] bg-[#faf7f0] px-2.5 text-xs text-[#5a5143] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#120e06] dark:text-[#f5dc8e]"
                >
                  <option value="">Puxar casa/endereço de Membros...</option>
                  {houseOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="ata-guide-name"
                  className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Nome do Guia</span>
                </label>
                <input
                  id="ata-guide-name"
                  data-testid="ata-guide-name-input"
                  type="text"
                  value={draft.guideName}
                  onChange={(e) =>
                    setDraft({ ...draft, guideName: e.target.value, customTextOverride: null })
                  }
                  placeholder="Nome completo do Guia"
                  className={inputBase}
                />
              </div>

              <div>
                <label
                  htmlFor="ata-host-house"
                  className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                >
                  <Home className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Casa / Anfitrião</span>
                </label>
                <input
                  id="ata-host-house"
                  data-testid="ata-host-house-input"
                  type="text"
                  value={draft.hostHouseName}
                  onChange={(e) =>
                    setDraft({ ...draft, hostHouseName: e.target.value, customTextOverride: null })
                  }
                  placeholder="Ex.: Casa de Adenilson e Nauara"
                  className={inputBase}
                />
              </div>

              <div>
                <label
                  htmlFor="ata-host-address"
                  className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#6b5f4d] dark:text-[#c8bfa8]"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Endereço</span>
                </label>
                <input
                  id="ata-host-address"
                  data-testid="ata-host-address-input"
                  type="text"
                  value={draft.hostAddress}
                  onChange={(e) =>
                    setDraft({ ...draft, hostAddress: e.target.value, customTextOverride: null })
                  }
                  placeholder="Rua, número e bairro"
                  className={inputBase}
                />
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT: Live Generated Ata Document + Export & Saved History */}
        <div className="space-y-4 xl:sticky xl:top-4 xl:col-span-5">
          <section
            aria-label="Documento da Ata da Reunião"
            className="overflow-hidden rounded-xl border border-[#c9b07a] bg-white dark:border-[#4a3a14] dark:bg-[#0b0a07]"
          >
            {/* Preview Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece2cd] bg-[#faf7f0] px-4 py-3 dark:border-[#241c0c] dark:bg-[#120e06]">
              <div>
                <h3 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Ata Oficial da Reunião
                </h3>
                <p className="text-[11px] text-[#6b5f4d] dark:text-[#a69d88]">
                  Modelo institucional pronto para assinatura e PDF
                </p>
              </div>

              <div
                role="group"
                aria-label="Modo de visualização da ata"
                className="inline-flex rounded-lg border border-[#d6c39a] bg-white p-0.5 dark:border-[#3e3115] dark:bg-[#080705]"
              >
                <button
                  type="button"
                  data-testid="ata-mode-document"
                  onClick={() => setPreviewMode('document')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    previewMode === 'document'
                      ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                      : 'text-[#5a5143] hover:text-[#1e1b14] dark:text-[#a69d88] dark:hover:text-[#f5dc8e]'
                  }`}
                >
                  Documento
                </button>
                <button
                  type="button"
                  data-testid="ata-mode-formal"
                  onClick={() => setPreviewMode('formal')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    previewMode === 'formal'
                      ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                      : 'text-[#5a5143] hover:text-[#1e1b14] dark:text-[#a69d88] dark:hover:text-[#f5dc8e]'
                  }`}
                >
                  Editar Texto
                </button>
                <button
                  type="button"
                  data-testid="ata-mode-whatsapp"
                  onClick={() => {
                    setPreviewMode('whatsapp');
                    setIsEditingManualText(false);
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    previewMode === 'whatsapp'
                      ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                      : 'text-[#5a5143] hover:text-[#1e1b14] dark:text-[#a69d88] dark:hover:text-[#f5dc8e]'
                  }`}
                >
                  WhatsApp
                </button>
              </div>
            </div>

            {/* Live Professional Document Sheet OR Editable Textarea */}
            <div className="p-4">
              {previewMode === 'document' ? (
                <article
                  data-testid="ata-official-document"
                  aria-label="Prévia oficial da Ata da Reunião"
                  className="max-h-[640px] overflow-y-auto rounded-lg border border-[#d6c39a] bg-[#fbf9f5] p-5 text-[#1e1b14] shadow-sm sm:p-6 dark:border-[#4a3a14]"
                >
                  {/* Top Double Institutional Gold Rule */}
                  <div className="border-t-2 border-[#9a6f18] pt-0.5">
                    <div className="border-t border-[#d6c39a] pt-4 text-center">
                      <p className="font-serif-display text-xl font-bold tracking-[0.06em] text-[#7a540e] uppercase">
                        {documentData.groupName}
                      </p>
                      <h4 className="mt-1 text-xs font-bold tracking-[0.14em] text-[#1e1b14] uppercase tabular-nums">
                        ATA DE REUNIÃO Nº {documentData.meetingNumber}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-[#6b5f4d]">
                        {OFFICIAL_MINUTES_CITY}
                      </p>
                    </div>
                  </div>

                  {/* Structured Meeting Identification Metadata Grid */}
                  <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 border-y border-[#dfd2b5] bg-white/80 px-3.5 py-3 text-[11.5px] sm:grid-cols-2">
                    <div>
                      <dt className="text-[10px] font-bold tracking-[0.08em] text-[#7a540e] uppercase">
                        Encontro
                      </dt>
                      <dd className="mt-0.5 font-medium text-[#1e1b14]">
                        {documentData.meetingTitle}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold tracking-[0.08em] text-[#7a540e] uppercase">
                        Data e Horário
                      </dt>
                      <dd className="mt-0.5 font-medium text-[#1e1b14] tabular-nums">
                        {documentData.dateBr}
                        {documentData.meetingTime ? ` às ${documentData.meetingTime}` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold tracking-[0.08em] text-[#7a540e] uppercase">
                        Tema do Mês
                      </dt>
                      <dd className="mt-0.5 text-[#3b3326]">
                        {documentData.monthlyThemeTitle || 'Conforme planejamento anual'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold tracking-[0.08em] text-[#7a540e] uppercase">
                        Participação
                      </dt>
                      <dd className="mt-0.5 font-medium text-[#1e1b14] tabular-nums">
                        {documentData.attendanceSummary.attendingCount}/
                        {documentData.attendanceSummary.activeTotal} casais (
                        {documentData.attendanceSummary.participationPct}%)
                      </dd>
                    </div>
                    {(documentData.hostHouseName || documentData.hostAddress) && (
                      <>
                        <div>
                          <dt className="text-[10px] font-bold tracking-[0.08em] text-[#7a540e] uppercase">
                            Casa / Anfitrião
                          </dt>
                          <dd className="mt-0.5 text-[#3b3326]">
                            {documentData.hostHouseName || 'Não informado'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-bold tracking-[0.08em] text-[#7a540e] uppercase">
                            Endereço
                          </dt>
                          <dd className="mt-0.5 text-[#3b3326]">
                            {documentData.hostAddress || 'Não informado'}
                          </dd>
                        </div>
                      </>
                    )}
                  </dl>

                  {/* Body Prose & Numbered Institutional Sections */}
                  {isEditingManualText && draft.customTextOverride ? (
                    <div className="mt-4 whitespace-pre-wrap text-xs leading-relaxed text-[#23201a]">
                      {draft.customTextOverride}
                    </div>
                  ) : (
                    <div className="mt-4 space-y-4 text-xs leading-relaxed text-[#23201a]">
                      <p className="text-justify">{documentData.openingParagraph}</p>

                      {documentData.sections.map((section) => (
                        <section key={section.number} className="space-y-1.5">
                          <h5 className="border-b border-[#e5d9be] pb-1 text-[11px] font-bold tracking-[0.06em] text-[#7a540e] uppercase">
                            {section.number}. {section.title}
                          </h5>
                          <ul className="space-y-1 pl-3.5">
                            {section.items.map((item, idx) => (
                              <li
                                key={idx}
                                className="relative pl-2 text-[#23201a] before:absolute before:left-0 before:top-[0.5em] before:h-1 before:w-1 before:rounded-full before:bg-[#9a6f18]"
                              >
                                {item}
                              </li>
                            ))}
                          </ul>
                        </section>
                      ))}

                      <p className="pt-1 font-serif-display text-[13px] italic text-[#3d3427]">
                        {documentData.closingDeclaration}
                      </p>
                    </div>
                  )}

                  {/* Official Signature Footer: ONLY Cruzeiro do Sul - Acre, Date + Single Guide Signature */}
                  <footer
                    data-testid="ata-signature-footer"
                    className="mt-7 border-t border-[#e5d9be] pt-5 text-center"
                  >
                    <p className="text-xs text-[#2b261d] tabular-nums">
                      {documentData.signatureCityDate}
                    </p>

                    <div className="mx-auto mt-10 w-64 max-w-full border-t border-[#7a6f5b] pt-2">
                      <p className="font-serif-display text-base font-bold text-[#1e1b14]">
                        {documentData.signatureGuideName}{' '}
                        <span className="font-sans text-xs font-semibold text-[#7a540e]">
                          ({documentData.signatureRoleLabel})
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-[#5a5143]">
                        {documentData.signatureGroupBottom}
                      </p>
                    </div>
                  </footer>
                </article>
              ) : (
                <textarea
                  aria-label="Texto da Ata da Reunião"
                  data-testid="ata-preview-textarea"
                  rows={20}
                  value={finalDisplayText}
                  onChange={(e) => {
                    setIsEditingManualText(true);
                    setDraft({ ...draft, customTextOverride: e.target.value });
                  }}
                  className="w-full resize-y rounded-lg border border-[#e5d9be] bg-[#fcfaf5] p-3.5 font-sans text-xs leading-relaxed text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#2a210f] dark:bg-[#070604] dark:text-[#efe7d6] dark:focus:border-[#d9b24c]"
                />
              )}

              {isEditingManualText && (
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#7a540e] dark:text-[#ffc069]">
                  <span>Edição manual ativa no texto da ata.</span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingManualText(false);
                      setDraft({ ...draft, customTextOverride: null });
                    }}
                    className="font-semibold underline hover:no-underline"
                  >
                    Voltar ao texto automático
                  </button>
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-3.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="ata-save-btn"
                  onClick={handleSave}
                  className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#9a6f18] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7f5a12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{isSaved ? 'Atualizar Ata Salva' : 'Salvar Ata da Reunião'}</span>
                </button>

                <button
                  type="button"
                  data-testid="ata-copy-formal-btn"
                  onClick={() => handleCopy('formal')}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#d6c39a] bg-white px-3 text-xs font-semibold text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3e3115] dark:bg-[#080705] dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  {copiedKind === 'formal' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-[#72e0a1]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedKind === 'formal' ? 'Copiado!' : 'Copiar Texto'}</span>
                </button>

                <button
                  type="button"
                  data-testid="ata-copy-whatsapp-btn"
                  onClick={() => handleCopy('whatsapp')}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-emerald-700/40 bg-emerald-50/70 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:border-emerald-700 dark:border-[#1e7f46] dark:bg-[#071a0e] dark:text-[#72e0a1]"
                >
                  {copiedKind === 'whatsapp' ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedKind === 'whatsapp' ? 'Copiado!' : 'Copiar WhatsApp'}</span>
                </button>

                <button
                  type="button"
                  data-testid="ata-download-pdf-btn"
                  onClick={handleDownloadPdf}
                  className="col-span-2 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#d6c39a] bg-[#faf7f0] px-3 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-[#141007] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Baixar Ata Oficial em PDF</span>
                </button>
              </div>

              {isSaved && (
                <div className="mt-3 flex items-center justify-between border-t border-[#ece2cd] pt-2.5 text-[11px] text-[#6b5f4d] dark:border-[#241c0c] dark:text-[#a69d88]">
                  <span>Ata arquivada localmente neste encontro.</span>
                  <button
                    type="button"
                    onClick={handleDeleteSaved}
                    className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline dark:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Excluir salva</span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Saved Minutes Quick List */}
          {savedMinutesList.length > 0 && (
            <section
              aria-label="Atas salvas"
              className="rounded-xl border border-[#dfd2b5] bg-white p-4 dark:border-[#3e3115] dark:bg-[#0b0a07]"
            >
              <h4 className="text-xs font-semibold text-[#7a540e] dark:text-[#d9b24c]">
                Atas salvas ({savedMinutesList.length})
              </h4>
              <ul className="mt-2 divide-y divide-[#efe6d2] dark:divide-[#1f180b]">
                {savedMinutesList.map((item) => {
                  const active = item.eventId === selectedEvent.id;
                  return (
                    <li key={item.eventId} className="py-1.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => setSelectedEventId(item.eventId)}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                          active
                            ? 'bg-[#faf6ec] font-semibold text-[#7a540e] dark:bg-[#1a1407] dark:text-[#f5dc8e]'
                            : 'text-[#5a5143] hover:bg-[#faf7f0] dark:text-[#c8bfa8] dark:hover:bg-[#120e06]'
                        }`}
                      >
                        <span className="truncate">
                          Ata {item.meetingNumber} · {item.meetingTitle}
                        </span>
                        <span className="shrink-0 text-[11px] tabular-nums text-[#6b5f4d] dark:text-[#a69d88]">
                          {formatIsoDateBr(item.meetingDateIso)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

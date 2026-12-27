import { jsPDF } from 'jspdf';
import { MONTHS_2027, WEEKDAY_INITIALS } from '../data/calendar2027';
import { READING_PLAN_365, READING_PLAN_INTRO } from '../data/readingPlan365';
import {
  AppSettings,
  BirthdayCadence,
  BirthdayCelebrationRule,
  BirthdayMember,
  CalendarCategoryConfig,
  CalendarEvent,
  EventCategory,
  MonthMeta,
  PeriodSelection,
} from '../types/calendar';
import {
  getActiveLegendCategories,
  getLegendSampleDay,
  getReadableTextColor,
  hexToRgbTuple,
  normalizeCalendarCategories,
  resolveCategoryConfig,
} from './calendarCategories';
import {
  buildMonthGrid,
  formatMonthsShortTitle,
  formatShortDate,
  getBirthdayMembersForCelebrationMonth,
  getChurchServicesForMonth,
  getCycleMonthsForCelebrationMonth,
  getQuarterForMonth,
  parseIsoDate,
} from './calendarMath';
import {
  formatBirthdayMemberShort,
  formatBirthdayNoteShort,
  formatFirstNamesDisplay,
} from './nameFormat';
import { applySettingsToMonths, getDateForReadingDay } from './readingMath';
import { DEFAULT_APP_SETTINGS } from './storage';

export type PdfTheme = 'dark' | 'light';

export interface PdfGenerationOptions {
  theme: PdfTheme;
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  logoDataUrl?: string | null;
  settings?: AppSettings;
  period?: PeriodSelection;
  /** 1..12 when period === 'monthly' */
  month?: number;
}

export interface ReadingPdfOptions {
  theme: PdfTheme;
  completedDays?: number[];
  includeProgress?: boolean;
  showDates?: boolean;
  logoDataUrl?: string | null;
  settings?: AppSettings;
  period?: PeriodSelection;
  /** 1..12 when period === 'monthly' */
  month?: number;
}

export interface AgendaPdfOptions {
  theme: PdfTheme;
  events: CalendarEvent[];
  birthdays: BirthdayMember[];
  logoDataUrl?: string | null;
  settings?: AppSettings;
  period?: PeriodSelection;
  /** 1..12 when period === 'monthly' */
  month?: number;
}

export function getPeriodLabel(period: PeriodSelection, month = 1): string {
  if (period === 'annual') return 'Anual';
  if (period === 'monthly') {
    const m = MONTHS_2027.find((item) => item.month === month);
    return m ? m.name : 'Mensal';
  }
  return `${period}º Trimestre`;
}

function getPeriodFileSuffix(period: PeriodSelection, month = 1): string {
  if (period === 'annual') return 'Anual';
  if (period === 'monthly') {
    const m = MONTHS_2027.find((item) => item.month === month);
    return m ? slugifyFilePart(m.name) : `Mes-${month}`;
  }
  return `${period}-Trimestre`;
}

interface Palette {
  pageBg: [number, number, number];
  cardBg: [number, number, number];
  cardBorder: [number, number, number];
  quarterlyBorder: [number, number, number];
  divider: [number, number, number];
  goldPrimary: [number, number, number];
  goldTitle: [number, number, number];
  textMain: [number, number, number];
  textMuted: [number, number, number];
  dayPlain: [number, number, number];
  amberFill: [number, number, number];
  amberText: [number, number, number];
  studyDayText: [number, number, number];
  fellowshipDayText: [number, number, number];
  birthdayBg: [number, number, number];
  birthdayText: [number, number, number];
  greenFill: [number, number, number];
  greenText: [number, number, number];
}

const DARK_PALETTE: Palette = {
  pageBg: [0, 0, 0],
  cardBg: [0, 0, 0],
  cardBorder: [74, 58, 20],
  quarterlyBorder: [176, 138, 46],
  divider: [74, 58, 20],
  goldPrimary: [217, 178, 76],
  goldTitle: [245, 220, 142],
  textMain: [245, 239, 224],
  textMuted: [200, 191, 168],
  dayPlain: [166, 157, 136],
  amberFill: [255, 154, 31],
  amberText: [255, 192, 105],
  studyDayText: [0, 0, 0],
  fellowshipDayText: [255, 192, 105],
  birthdayBg: [255, 255, 255],
  birthdayText: [0, 0, 0],
  greenFill: [30, 127, 70],
  greenText: [114, 224, 161],
};

const LIGHT_PALETTE: Palette = {
  pageBg: [255, 255, 255],
  cardBg: [253, 251, 247],
  cardBorder: [204, 188, 154],
  quarterlyBorder: [148, 108, 20],
  divider: [214, 200, 170],
  goldPrimary: [122, 86, 11],
  goldTitle: [92, 62, 5],
  textMain: [20, 18, 14],
  textMuted: [74, 67, 54],
  dayPlain: [90, 82, 68],
  amberFill: [224, 120, 8],
  amberText: [168, 82, 4],
  studyDayText: [255, 255, 255],
  fellowshipDayText: [168, 82, 4],
  birthdayBg: [255, 255, 255],
  birthdayText: [20, 18, 14],
  greenFill: [22, 108, 58],
  greenText: [18, 99, 52],
};

export function sanitizePdfText(value: string): string {
  return value
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    // Remove characters outside Latin-1 printable range that standard PDF fonts cannot render
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .trim();
}

export async function loadCircularLogoDataUrl(src: string = '/logo-gp.jpg'): Promise<string | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, 0, 0, size, size);
        ctx.restore();
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getCategoryMarkerTextRgb(
  cat: CalendarCategoryConfig,
  palette: Palette
): [number, number, number] {
  if (cat.indicatorStyle === 'solid') {
    return getReadableTextColor(cat.color) === '#000000' ? [16, 12, 5] : [255, 255, 255];
  }
  if (cat.indicatorStyle === 'ring') {
    return palette.birthdayText;
  }
  const [r, g, b] = hexToRgbTuple(cat.color);
  // In dark mode, brighten very dark outline colors slightly so numbers stay legible on dark cards
  const isLightCard = palette.pageBg[0] > 200;
  if (!isLightCard && 0.299 * r + 0.587 * g + 0.114 * b < 115) {
    return [Math.min(255, r + 55), Math.min(255, g + 80), Math.min(255, b + 55)];
  }
  return [r, g, b];
}

function drawMarkerDot(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  type: EventCategory | 'church',
  palette: Palette,
  categories?: CalendarCategoryConfig[]
): void {
  const cat = resolveCategoryConfig(type, categories);
  const rgb = hexToRgbTuple(cat.color);

  if (cat.indicatorStyle === 'solid') {
    doc.setFillColor(...rgb);
    doc.circle(cx, cy, r, 'F');
  } else if (cat.indicatorStyle === 'ring') {
    // Crisp white badge with colored ring (matches HeroHeader, MonthCard & PrintHubView)
    doc.setFillColor(...palette.birthdayBg);
    doc.setDrawColor(...rgb);
    doc.setLineWidth(Math.max(0.38, r * 0.26));
    doc.circle(cx, cy, r, 'FD');
  } else {
    doc.setDrawColor(...rgb);
    doc.setLineWidth(Math.max(0.42, r * 0.25));
    doc.circle(cx, cy, Math.max(0.45, r - 0.15), 'S');
  }
}

function drawMonthCard(
  doc: jsPDF,
  monthMeta: MonthMeta,
  events: CalendarEvent[],
  birthdays: BirthdayMember[],
  x: number,
  y: number,
  width: number,
  height: number,
  palette: Palette,
  birthdayCadence: BirthdayCadence = 1,
  year: number = 2027,
  birthdaySchedule?: BirthdayCelebrationRule[],
  categories?: CalendarCategoryConfig[]
): void {
  const monthEvents = events
    .filter((evt) => {
      const p = parseIsoDate(evt.date);
      return p?.month === monthMeta.month;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  const weeks = buildMonthGrid(monthMeta.month, monthEvents, { year, showChurchServices: true });
  const churchServices = getChurchServicesForMonth(monthMeta.month, year);
  const hasBirthdayEvent = monthEvents.some((e) => e.category === 'birthday');
  const qMembers = hasBirthdayEvent
    ? getBirthdayMembersForCelebrationMonth(
        birthdays,
        monthMeta.month,
        birthdayCadence,
        birthdaySchedule
      )
    : [];
  const celebrationCycleMonths = hasBirthdayEvent
    ? getCycleMonthsForCelebrationMonth(monthMeta.month, birthdayCadence, birthdaySchedule)
    : [];
  const birthdayCat = resolveCategoryConfig('birthday', categories);

  // Card background + border
  doc.setFillColor(...palette.cardBg);
  doc.setDrawColor(
    ...(hasBirthdayEvent ? hexToRgbTuple(birthdayCat.color) : palette.cardBorder)
  );
  doc.setLineWidth(hasBirthdayEvent ? 0.55 : 0.3);
  doc.roundedRect(x, y, width, height, 2.8, 2.8, 'FD');

  const padX = 3.6;
  const innerW = width - padX * 2;
  let cursorY = y + 6.2;

  // Month name + birthday celebration cycle indicator (centered)
  const cardCenterX = x + width / 2;
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...palette.goldPrimary);
  const celebrationTag = hasBirthdayEvent
    ? celebrationCycleMonths.length > 0
      ? formatMonthsShortTitle(celebrationCycleMonths)
      : 'Aniv.'
    : '';
  const monthHeading = celebrationTag ? `${monthMeta.name} · ${celebrationTag}` : monthMeta.name;
  doc.text(sanitizePdfText(monthHeading), cardCenterX, cursorY, { align: 'center' });

  // Monthly theme (centered)
  cursorY += 4.1;
  doc.setFont('times', 'italic');
  doc.setFontSize(8.8);
  doc.setTextColor(...palette.goldTitle);
  doc.text(sanitizePdfText(monthMeta.theme), cardCenterX, cursorY, { align: 'center' });

  // Calendar grid headers
  cursorY += 4.5;
  const colW = innerW / 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...palette.textMuted);
  WEEKDAY_INITIALS.forEach((letter, i) => {
    doc.text(letter, x + padX + colW * (i + 0.5), cursorY, { align: 'center' });
  });

  // Calendar grid weeks (larger, crisp day numbers)
  const rowH = 5.0;
  cursorY += 3.9;
  weeks.forEach((week, wIdx) => {
    const rowCenterY = cursorY + wIdx * rowH;
    week.forEach((cell, dIdx) => {
      if (!cell.day) return;
      const cellCenterX = x + padX + colW * (dIdx + 0.5);
      const marker = cell.primaryMarker;

      if (marker) {
        drawMarkerDot(doc, cellCenterX, rowCenterY - 0.9, 2.2, marker, palette, categories);
      }

      doc.setFont('helvetica', marker ? 'bold' : 'normal');
      doc.setFontSize(8.0);
      if (marker) {
        const cat = resolveCategoryConfig(marker, categories);
        doc.setTextColor(...getCategoryMarkerTextRgb(cat, palette));
      } else {
        doc.setTextColor(...palette.textMain);
      }
      doc.text(String(cell.day), cellCenterX, rowCenterY, { align: 'center' });
    });
  });

  // Divider below calendar table (standardized 6-row height across all 12 months)
  const tableBottomY = cursorY + 5 * rowH + 3.0;
  doc.setDrawColor(...palette.divider);
  doc.setLineWidth(0.25);
  doc.line(x + padX, tableBottomY, x + width - padX, tableBottomY);

  // Events list (render full wrapped text safely above the pinned footer band)
  // Automatically compact metrics when a month has 5+ events (e.g., weekly studies + fellowship)
  const isDenseMonth = monthEvents.length >= 5;
  const footerH = 12.0;
  const footerY = y + height - footerH;
  let listY = tableBottomY + (isDenseMonth ? 2.6 : 3.5);
  const maxListY = footerY - 1.0;
  const textStartX = x + padX + 3.1;
  const textMaxW = innerW - 3.1;
  const headerSize = isDenseMonth ? 5.4 : 6.4;
  const headerLineH = isDenseMonth ? 1.95 : 2.45;
  const titleSize = isDenseMonth ? 5.2 : 6.2;
  const titleLineH = isDenseMonth ? 1.88 : 2.35;
  const maxTitleLines = isDenseMonth ? 2 : 4;
  const extraSize = isDenseMonth ? 4.9 : 5.7;
  const extraLineH = isDenseMonth ? 1.75 : 2.2;
  const eventGap = isDenseMonth ? 0.45 : 1.0;

  for (const evt of monthEvents) {
    if (listY > maxListY - (isDenseMonth ? 3.2 : 4.5)) break;

    drawMarkerDot(
      doc,
      x + padX + 1.1,
      listY - 0.85,
      isDenseMonth ? 0.8 : 0.95,
      evt.category,
      palette,
      categories
    );

    // Date + Label (full wrapped lines — never truncated to line 0)
    const evtCat = resolveCategoryConfig(evt.category, categories);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(headerSize);
    doc.setTextColor(...(palette.pageBg[0] > 200 ? hexToRgbTuple(evtCat.color) : palette.amberText));
    const headerLine = sanitizePdfText(`${formatShortDate(evt.date)} · ${evt.label}`);
    const headerLines = doc.splitTextToSize(headerLine, textMaxW);
    const availHeaderLines = Math.max(1, Math.floor((maxListY - listY) / headerLineH));
    const drawnHeader = headerLines.slice(0, availHeaderLines);
    doc.text(drawnHeader, textStartX, listY);
    listY += drawnHeader.length * headerLineH;

    // Event title (full wrapped lines)
    if (listY <= maxListY - 1.8) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(titleSize);
      doc.setTextColor(...palette.textMain);
      const titleLines = doc.splitTextToSize(sanitizePdfText(evt.title), textMaxW);
      const availTitleLines = Math.max(1, Math.floor((maxListY - listY) / titleLineH));
      const drawnTitle = titleLines.slice(0, Math.min(maxTitleLines, availTitleLines));
      doc.text(drawnTitle, textStartX, listY);
      listY += drawnTitle.length * titleLineH;
    }

    // Extra metadata if customized (full wrapped)
    const hasCustomLoc =
      evt.location &&
      evt.location !== 'A definir pelo grupo' &&
      !evt.location.endsWith('a combinar');
    const extras = [
      evt.time && evt.time !== '19:30' ? evt.time : null,
      hasCustomLoc ? evt.location : null,
      evt.host ? `Resp.: ${evt.host}` : null,
    ].filter(Boolean);

    if (extras.length > 0 && listY <= maxListY - 1.8) {
      doc.setFontSize(extraSize);
      doc.setTextColor(...palette.textMuted);
      const extraText = sanitizePdfText(extras.join(' · '));
      const extraLines = doc.splitTextToSize(extraText, textMaxW);
      const availExtra = Math.max(1, Math.floor((maxListY - listY) / extraLineH));
      const drawnExtra = extraLines.slice(0, Math.min(2, availExtra));
      doc.text(drawnExtra, textStartX, listY);
      listY += drawnExtra.length * extraLineH;
    }

    if (evt.category === 'birthday' && qMembers.length > 0 && listY <= maxListY - 1.8) {
      doc.setFontSize(extraSize);
      doc.setTextColor(...palette.goldPrimary);
      const namesText = sanitizePdfText(
        `Aniv.: ${qMembers.map((m) => formatBirthdayMemberShort(m)).join(', ')}`
      );
      const nameLines = doc.splitTextToSize(namesText, textMaxW);
      const availNames = Math.max(1, Math.floor((maxListY - listY) / extraLineH));
      const drawnNames = nameLines.slice(0, Math.min(3, availNames));
      doc.text(drawnNames, textStartX, listY);
      listY += drawnNames.length * extraLineH;
    }

    listY += eventGap;
  }

  // Modern pinned architectural footer band for church services
  {
    const isLightCard = palette.pageBg[0] > 200;
    const footerBg: [number, number, number] = isLightCard ? [245, 243, 238] : [8, 8, 8];
    const footerBorder: [number, number, number] = isLightCard ? [196, 219, 205] : [28, 66, 44];
    doc.setFillColor(...footerBg);
    doc.roundedRect(x + 0.35, footerY, width - 0.7, footerH - 0.35, 2.2, 2.2, 'F');
    doc.setDrawColor(...footerBorder);
    doc.setLineWidth(0.28);
    doc.line(x + 0.4, footerY, x + width - 0.4, footerY);

    const totalServices = churchServices.wednesdays.length + churchServices.sundays.length;
    drawMarkerDot(doc, x + padX + 1.1, footerY + 3.1, 0.9, 'church', palette, categories);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...palette.greenText);
    doc.text('CULTOS NA IGREJA', textStartX, footerY + 3.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.7);
    doc.setTextColor(...palette.textMuted);
    doc.text(`${totalServices} cultos`, x + width - padX, footerY + 3.8, { align: 'right' });

    const halfW = innerW / 2;
    const colMidX = x + padX + halfW;
    doc.setDrawColor(...palette.divider);
    doc.setLineWidth(0.2);
    doc.line(colMidX - 1.2, footerY + 5.6, colMidX - 1.2, footerY + footerH - 1.6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(...palette.textMuted);
    doc.text('QUARTAS', x + padX, footerY + 7.2);
    doc.text('DOMINGOS', colMidX + 0.8, footerY + 7.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...palette.textMain);
    doc.text(churchServices.wednesdays.join(', '), x + padX, footerY + 10.1);
    doc.text(churchServices.sundays.join(', '), colMidX + 0.8, footerY + 10.1);
  }
}

export function buildCalendarPdfDocument(options: PdfGenerationOptions): jsPDF {
  const palette = options.theme === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
  const settings = options.settings ?? DEFAULT_APP_SETTINGS;
  const calendarCategories = normalizeCalendarCategories(settings.calendarCategories);
  const activeLegendCategories = getActiveLegendCategories(calendarCategories);
  const activeYear = settings.calendarYear ?? 2027;
  const period: PeriodSelection = options.period ?? 'annual';
  const targetMonth = options.month ?? 1;
  const allMonths = applySettingsToMonths(MONTHS_2027, settings);
  const periodLabel = getPeriodLabel(period, targetMonth);
  const fullHeaderTitle = sanitizePdfText(
    period === 'annual'
      ? `${settings.groupName} · ${settings.calendarTitle}`
      : `${settings.groupName} · ${settings.calendarTitle} · ${periodLabel}`
  );

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 9.5;
  const gapX = 3.8;
  const gapY = 4.2;
  const colW = (pageW - marginX * 2 - gapX * 2) / 3;

  // Shared Page 1 Editorial Header (Logo Left + Wide Left-Aligned Title & Description) + Legend
  const drawPage1Header = (): number => {
    doc.setFillColor(...palette.pageBg);
    doc.rect(0, 0, pageW, pageH, 'F');

    const hasLogo = Boolean(options.logoDataUrl);
    if (options.logoDataUrl) {
      const logoSize = 18;
      const logoX = marginX;
      const logoY = 8.5;
      doc.addImage(options.logoDataUrl, 'PNG', logoX, logoY, logoSize, logoSize);
      doc.setDrawColor(...palette.goldPrimary);
      doc.setLineWidth(0.38);
      doc.circle(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 'S');
    }

    const textX = hasLogo ? marginX + 22 : marginX;
    const textMaxW = pageW - marginX - textX;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...palette.goldPrimary);
    doc.text(sanitizePdfText(settings.groupName.toUpperCase()), textX, 12.2);

    doc.setFont('times', 'bold');
    doc.setFontSize(period === 'annual' ? 18.5 : 17);
    doc.setTextColor(...palette.goldTitle);
    const titleStr = sanitizePdfText(
      period === 'annual'
        ? settings.calendarTitle
        : `${settings.calendarTitle} · ${periodLabel}`
    );
    doc.text(titleStr, textX, 18.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...palette.textMuted);
    const descLines = doc.splitTextToSize(sanitizePdfText(settings.description), textMaxW) as string[];
    doc.text(descLines.slice(0, 2), textX, 23.0);

    const dividerY = Math.max(29.2, 23.0 + Math.min(descLines.length, 2) * 3.4 + 1.8);
    doc.setDrawColor(...palette.divider);
    doc.setLineWidth(0.28);
    doc.line(marginX, dividerY, pageW - marginX, dividerY);

    const legendY = dividerY + 4.8;
    const legendItems = activeLegendCategories.map((cat, idx) => ({
      cat,
      sampleDay: getLegendSampleDay(cat, idx),
      text: sanitizePdfText(cat.name),
    }));

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    const badgeRadius = 2.0;
    const itemWidths = legendItems.map((it) => doc.getTextWidth(it.text) + badgeRadius * 2 + 2.4);
    const gapBetween = legendItems.length > 3 ? 6.0 : 10.5;
    const totalW =
      itemWidths.reduce((a, b) => a + b, 0) +
      Math.max(0, legendItems.length - 1) * gapBetween;
    let legendX = Math.max(marginX, (pageW - totalW) / 2);

    legendItems.forEach((item, idx) => {
      const cx = legendX + badgeRadius;
      const cy = legendY - 0.85;
      drawMarkerDot(doc, cx, cy, badgeRadius, item.cat.id, palette, calendarCategories);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(...getCategoryMarkerTextRgb(item.cat, palette));
      doc.text(item.sampleDay, cx, legendY - 0.1, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...palette.textMain);
      doc.text(item.text, legendX + badgeRadius * 2 + 1.8, legendY);
      legendX += itemWidths[idx] + gapBetween;
    });

    return legendY + 4.8;
  };

  const drawFooterBlock = (footerTop: number, pageLabel: string, scopedEvents: CalendarEvent[]) => {
    doc.setDrawColor(...palette.divider);
    doc.setLineWidth(0.3);
    doc.line(marginX, footerTop - 2.5, pageW - marginX, footerTop - 2.5);

    const meetingCount = scopedEvents.filter((e) => e.category !== 'birthday').length;
    const birthdayCount = scopedEvents.filter((e) => e.category === 'birthday').length;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...palette.greenText);
    const churchLine = sanitizePdfText(`Culto na Igreja: ${settings.churchNotice}`);
    const churchW = doc.getTextWidth(churchLine);
    drawMarkerDot(
      doc,
      (pageW - churchW) / 2 - 2.8,
      footerTop + 1.1,
      1.15,
      'church',
      palette,
      calendarCategories
    );
    doc.text(churchLine, pageW / 2, footerTop + 2, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...palette.textMain);
    doc.text(
      `${meetingCount} reuniões de casais e encontros · ${birthdayCount} celebrações de aniversariantes`,
      pageW / 2,
      footerTop + 6.5,
      { align: 'center' }
    );

    doc.setFontSize(7.0);
    doc.setTextColor(...palette.textMuted);
    doc.text(sanitizePdfText(settings.footerNotice), pageW / 2, footerTop + 10.8, {
      align: 'center',
      maxWidth: 185,
    });

    doc.setFontSize(6.5);
    doc.text(`${fullHeaderTitle} · ${pageLabel}`, pageW / 2, pageH - 4.5, {
      align: 'center',
    });
  };

  // ── SINGLE-PAGE MONTHLY CALENDAR PDF ──────────────────────────────────────
  if (period === 'monthly') {
    const gridTop = drawPage1Header();
    const chosenMonth = allMonths.find((m) => m.month === targetMonth) ?? allMonths[0];
    const monthEvents = options.events.filter(
      (e) => parseIsoDate(e.date)?.month === chosenMonth.month
    );
    const cardW = 148;
    const cardX = (pageW - cardW) / 2;
    const cardH = pageH - gridTop - 28;
    drawMonthCard(
      doc,
      chosenMonth,
      options.events,
      options.birthdays,
      cardX,
      gridTop,
      cardW,
      cardH,
      palette,
      settings.birthdayCadence,
      activeYear,
      settings.birthdaySchedule,
      calendarCategories
    );
    drawFooterBlock(gridTop + cardH + 6, 'Página 1 de 1', monthEvents);
    return doc;
  }

  // ── SINGLE-PAGE QUARTERLY CALENDAR PDF (1º..4º TRIM) ──────────────────────
  if (period !== 'annual') {
    const gridTop = drawPage1Header();
    const quarterMonths = allMonths.filter((m) => m.quarter === period);
    const quarterEvents = options.events.filter((e) => {
      const p = parseIsoDate(e.date);
      return p ? getQuarterForMonth(p.month) === period : false;
    });
    const cardH = Math.min(185, pageH - gridTop - 29);

    quarterMonths.forEach((monthMeta, idx) => {
      const cx = marginX + idx * (colW + gapX);
      drawMonthCard(
        doc,
        monthMeta,
        options.events,
        options.birthdays,
        cx,
        gridTop,
        colW,
        cardH,
        palette,
        settings.birthdayCadence,
        activeYear,
        settings.birthdaySchedule,
        calendarCategories
      );
    });

    drawFooterBlock(gridTop + cardH + 7, 'Página 1 de 1', quarterEvents);
    return doc;
  }

  // ── ANNUAL 2-PAGE CALENDAR PDF ────────────────────────────────────────────
  const p1GridTop = drawPage1Header();
  const p1CardH = (pageH - p1GridTop - 10 - gapY) / 2;

  allMonths.slice(0, 6).forEach((monthMeta, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = marginX + col * (colW + gapX);
    const cy = p1GridTop + row * (p1CardH + gapY);
    drawMonthCard(
      doc,
      monthMeta,
      options.events,
      options.birthdays,
      cx,
      cy,
      colW,
      p1CardH,
      palette,
      settings.birthdayCadence,
      activeYear,
      settings.birthdaySchedule,
      calendarCategories
    );
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...palette.textMuted);
  doc.text(`${fullHeaderTitle} · Página 1 de 2`, pageW / 2, pageH - 4.5, {
    align: 'center',
  });

  // Page 2: Jul–Dez
  doc.addPage('a4', 'portrait');
  doc.setFillColor(...palette.pageBg);
  doc.rect(0, 0, pageW, pageH, 'F');

  doc.setFont('times', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...palette.goldTitle);
  doc.text(fullHeaderTitle, marginX, 13.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...palette.textMuted);
  doc.text('2º Semestre (Julho a Dezembro)', pageW - marginX, 13.5, { align: 'right' });

  doc.setDrawColor(...palette.divider);
  doc.setLineWidth(0.3);
  doc.line(marginX, 16.5, pageW - marginX, 16.5);

  const p2GridTop = 20.5;
  const p2FooterReserve = 25;
  const p2CardH = (pageH - p2GridTop - p2FooterReserve - gapY) / 2;

  allMonths.slice(6, 12).forEach((monthMeta, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = marginX + col * (colW + gapX);
    const cy = p2GridTop + row * (p2CardH + gapY);
    drawMonthCard(
      doc,
      monthMeta,
      options.events,
      options.birthdays,
      cx,
      cy,
      colW,
      p2CardH,
      palette,
      settings.birthdayCadence,
      activeYear,
      settings.birthdaySchedule,
      calendarCategories
    );
  });

  const footerTop = p2GridTop + p2CardH * 2 + gapY + 5;
  drawFooterBlock(footerTop, 'Página 2 de 2', options.events);

  return doc;
}

function triggerPdfBlobDownload(doc: jsPDF, filename: string): string {
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

function slugifyFilePart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export async function downloadCalendarPdf(
  events: CalendarEvent[],
  birthdays: BirthdayMember[],
  theme: PdfTheme,
  settings: AppSettings = DEFAULT_APP_SETTINGS,
  period: PeriodSelection = 'annual',
  month = 1
): Promise<string> {
  const logoDataUrl = await loadCircularLogoDataUrl(settings.logoUrl || '/logo-gp.jpg');
  const doc = buildCalendarPdfDocument({
    theme,
    events,
    birthdays,
    logoDataUrl,
    settings,
    period,
    month,
  });

  const year = settings.calendarYear ?? 2027;
  const base = slugifyFilePart(`${settings.groupName}-${settings.calendarTitle}`) || `GP-Calendario-${year}`;
  const periodTag = period === 'annual' ? '' : `-${getPeriodFileSuffix(period, month)}`;
  const themeTag = theme === 'light' ? '-Impressao' : '';
  const filename = `${base}${periodTag}${themeTag}.pdf`;

  return triggerPdfBlobDownload(doc, filename);
}

// ── 365-DAY CHRONOLOGICAL BIBLE READING PLAN PDF ─────────────────────────────

function drawCheckbox(
  doc: jsPDF,
  x: number,
  y: number,
  size: number,
  checked: boolean,
  palette: Palette
): void {
  if (checked) {
    doc.setFillColor(...palette.amberFill);
    doc.setDrawColor(...palette.amberFill);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, size, size, 0.5, 0.5, 'FD');

    doc.setDrawColor(...palette.studyDayText);
    doc.setLineWidth(0.42);
    doc.line(x + size * 0.22, y + size * 0.52, x + size * 0.44, y + size * 0.76);
    doc.line(x + size * 0.44, y + size * 0.76, x + size * 0.80, y + size * 0.25);
  } else {
    doc.setDrawColor(...palette.goldPrimary);
    doc.setLineWidth(0.28);
    doc.roundedRect(x, y, size, size, 0.5, 0.5, 'S');
  }
}

export function getReadingDaysForPeriod(
  period: PeriodSelection,
  month: number,
  startDateIso: string
) {
  if (period === 'annual') return READING_PLAN_365;
  return READING_PLAN_365.filter((item) => {
    const mapped = getDateForReadingDay(startDateIso, item.day);
    if (period === 'monthly') return mapped.month === month;
    return getQuarterForMonth(mapped.month) === period;
  });
}

export interface ReadingPlanPageSlice {
  pageNumber: number;
  totalPages: number;
  startIdx: number;
  endIdx: number;
  rowsPerCol: number;
  rowH: number;
  topY: number;
  label: string;
}

export function getReadingPlanPageSlices(
  period: PeriodSelection,
  totalDays: number
): ReadingPlanPageSlice[] {
  if (period === 'annual' && totalDays >= 365) {
    return [
      {
        pageNumber: 1,
        totalPages: 3,
        startIdx: 0,
        endIdx: 114,
        rowsPerCol: 57,
        rowH: 4.06,
        topY: 54.0,
        label: 'Página 1 de 3 · Dias 1–114',
      },
      {
        pageNumber: 2,
        totalPages: 3,
        startIdx: 114,
        endIdx: 240,
        rowsPerCol: 63,
        rowH: 4.18,
        topY: 22.8,
        label: 'Página 2 de 3 · Dias 115–240',
      },
      {
        pageNumber: 3,
        totalPages: 3,
        startIdx: 240,
        endIdx: totalDays,
        rowsPerCol: Math.ceil((totalDays - 240) / 2),
        rowH: 4.18,
        topY: 22.8,
        label: `Página 3 de 3 · Dias 241–${totalDays}`,
      },
    ];
  }

  const rowsPerCol = Math.max(1, Math.ceil(totalDays / 2));
  const rowH = period === 'monthly' ? Math.min(7.6, 224 / rowsPerCol) : Math.min(4.85, 226 / rowsPerCol);
  return [
    {
      pageNumber: 1,
      totalPages: 1,
      startIdx: 0,
      endIdx: totalDays,
      rowsPerCol,
      rowH,
      topY: 54.0,
      label: `Página 1 de 1 · ${totalDays} dias`,
    },
  ];
}

export function buildReadingPlanPdfDocument(options: ReadingPdfOptions): jsPDF {
  const palette = options.theme === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
  const settings = options.settings ?? DEFAULT_APP_SETTINGS;
  const period: PeriodSelection = options.period ?? 'annual';
  const targetMonth = options.month ?? 1;
  const completedSet = new Set(options.includeProgress ? options.completedDays ?? [] : []);
  const showDates = options.showDates ?? true;
  const scopedDays = getReadingDaysForPeriod(period, targetMonth, settings.readingStartDate);
  const periodLabel = getPeriodLabel(period, targetMonth);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 11;
  const colGap = 7;
  const colW = (pageW - marginX * 2 - colGap) / 2;
  const groupLabel = sanitizePdfText(settings.groupName);

  const pageSlices = getReadingPlanPageSlices(period, scopedDays.length);
  const totalPages = pageSlices.length;

  pageSlices.forEach((slice, pageIdx) => {
    if (pageIdx > 0) doc.addPage('a4', 'portrait');

    doc.setFillColor(...palette.pageBg);
    doc.rect(0, 0, pageW, pageH, 'F');

    if (pageIdx === 0) {
      const hasLogo = Boolean(options.logoDataUrl);
      if (options.logoDataUrl) {
        const logoSize = 15.5;
        doc.addImage(options.logoDataUrl, 'PNG', marginX, 9.0, logoSize, logoSize);
        doc.setDrawColor(...palette.goldPrimary);
        doc.setLineWidth(0.35);
        doc.circle(marginX + logoSize / 2, 9.0 + logoSize / 2, logoSize / 2, 'S');
      }

      const textX = hasLogo ? marginX + 19 : marginX;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...palette.goldPrimary);
      doc.text(groupLabel.toUpperCase(), textX, 12.0);

      doc.setFont('times', 'bold');
      doc.setFontSize(17.2);
      doc.setTextColor(...palette.goldTitle);
      doc.text(
        sanitizePdfText(
          period === 'annual'
            ? 'Plano de Leitura Cronológica da Bíblia'
            : `Plano de Leitura Cronológica · ${periodLabel}`
        ),
        textX,
        17.6
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.0);
      doc.setTextColor(...palette.textMuted);
      const doneInScope = scopedDays.filter((d) => completedSet.has(d.day)).length;
      const subtitle = options.includeProgress
        ? `${scopedDays.length} dias (${periodLabel}) · Progresso: ${doneInScope}/${scopedDays.length} concluídos`
        : `${scopedDays.length} dias (${periodLabel}) · Marque cada caixinha ao concluir a leitura diária`;
      doc.text(sanitizePdfText(subtitle), textX, 22.3);

      doc.setDrawColor(...palette.divider);
      doc.setLineWidth(0.3);
      doc.line(marginX, 26.8, pageW - marginX, 26.8);

      // Left-aligned wide description utilizing full page width
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.7);
      doc.setTextColor(...palette.textMain);
      const introLines = doc.splitTextToSize(
        sanitizePdfText(READING_PLAN_INTRO),
        pageW - marginX * 2
      ) as string[];
      doc.text(introLines.slice(0, 4), marginX, 31.4);

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.0);
      doc.setTextColor(...palette.textMuted);
      doc.text(
        'Você pode imprimir e compartilhar este roteiro com casais e famílias do grupo.',
        marginX,
        48.2
      );

      doc.setDrawColor(...palette.divider);
      doc.setLineWidth(0.25);
      doc.line(marginX, 50.8, pageW - marginX, 50.8);
    } else {
      doc.setFont('times', 'bold');
      doc.setFontSize(12.2);
      doc.setTextColor(...palette.goldTitle);
      doc.text('Plano de Leitura Cronológica da Bíblia · 365 Dias', marginX, 13.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...palette.textMuted);
      const firstDay = scopedDays[slice.startIdx].day;
      const lastDay = scopedDays[slice.endIdx - 1].day;
      doc.text(`${groupLabel} · Dias ${firstDay} a ${lastDay}`, pageW - marginX, 13.5, {
        align: 'right',
      });

      doc.setDrawColor(...palette.divider);
      doc.setLineWidth(0.3);
      doc.line(marginX, 16.8, pageW - marginX, 16.8);
    }

    const items = scopedDays.slice(slice.startIdx, slice.endIdx);
    const maxRowHeight = Math.min(pageH - 12.5, slice.topY + slice.rowsPerCol * slice.rowH);
    doc.setDrawColor(...palette.divider);
    doc.setLineWidth(0.2);
    doc.line(
      marginX + colW + colGap / 2,
      slice.topY - 2.0,
      marginX + colW + colGap / 2,
      maxRowHeight
    );

    const isSpacious = period === 'monthly';
    const boxSize = isSpacious ? 3.2 : 2.55;
    const textSize = isSpacious ? 8.3 : 7.25;

    items.forEach((item, localIdx) => {
      const col = localIdx < slice.rowsPerCol ? 0 : 1;
      const row = col === 0 ? localIdx : localIdx - slice.rowsPerCol;
      const x = marginX + col * (colW + colGap);
      const y = slice.topY + row * slice.rowH;
      const isDone = completedSet.has(item.day);

      if (row % 2 === 1) {
        doc.setFillColor(...palette.cardBg);
        doc.rect(x - 1, y - (isSpacious ? 3.8 : 2.75), colW + 2, slice.rowH, 'F');
      }

      drawCheckbox(doc, x, y - (isSpacious ? 2.6 : 2.15), boxSize, isDone, palette);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(textSize);
      doc.setTextColor(...palette.goldPrimary);
      doc.text(`Dia ${item.day}`, x + boxSize + 1.5, y);

      let passageX = x + boxSize + 13.4;
      if (showDates) {
        const mapped = getDateForReadingDay(settings.readingStartDate, item.day);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(isSpacious ? 7.2 : 6.45);
        doc.setTextColor(...palette.textMuted);
        doc.text(mapped.shortLabel, x + boxSize + 12.1, y);
        passageX = x + boxSize + 21.0;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(textSize);
      doc.setTextColor(...palette.textMain);
      const maxPassageW = x + colW - passageX - 0.5;
      let passageText = sanitizePdfText(item.passage);
      while (doc.getTextWidth(passageText) > maxPassageW && passageText.length > 6) {
        passageText = `${passageText.slice(0, -2)}...`;
      }
      doc.text(passageText, passageX, y);
    });

    doc.setDrawColor(...palette.divider);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageH - 9.8, pageW - marginX, pageH - 9.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...palette.textMuted);
    doc.text(
      `Plano de Leitura Cronológica · ${groupLabel} · ${periodLabel} · Página ${pageIdx + 1} de ${totalPages}`,
      pageW / 2,
      pageH - 5.2,
      { align: 'center' }
    );
  });

  return doc;
}

export async function downloadReadingPlanPdf(
  theme: PdfTheme,
  completedDays: number[],
  options: {
    includeProgress: boolean;
    showDates: boolean;
    period?: PeriodSelection;
    month?: number;
  },
  settings: AppSettings = DEFAULT_APP_SETTINGS
): Promise<string> {
  const period: PeriodSelection = options.period ?? 'annual';
  const targetMonth = options.month ?? 1;
  const logoDataUrl = await loadCircularLogoDataUrl(settings.logoUrl || '/logo-gp.jpg');
  const doc = buildReadingPlanPdfDocument({
    theme,
    completedDays,
    includeProgress: options.includeProgress,
    showDates: options.showDates,
    logoDataUrl,
    settings,
    period,
    month: targetMonth,
  });

  const base = slugifyFilePart(settings.groupName) || 'GP';
  const periodTag = period === 'annual' ? '365-Dias' : getPeriodFileSuffix(period, targetMonth);
  const suffix = theme === 'light' ? '-Impressao' : '';
  const filename = `${base}-Plano-Leitura-${periodTag}${suffix}.pdf`;
  return triggerPdfBlobDownload(doc, filename);
}

// ── AGENDA + ANIVERSARIANTES PDF ─────────────────────────────────────────────

export function buildAgendaPdfDocument(options: AgendaPdfOptions): jsPDF {
  const palette = options.theme === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
  const settings = options.settings ?? DEFAULT_APP_SETTINGS;
  const period: PeriodSelection = options.period ?? 'annual';
  const targetMonth = options.month ?? 1;
  const periodLabel = getPeriodLabel(period, targetMonth);

  const months = applySettingsToMonths(MONTHS_2027, settings).filter((m) => {
    if (period === 'annual') return true;
    if (period === 'monthly') return m.month === targetMonth;
    return m.quarter === period;
  });

  const allowedMonthNums = new Set(months.map((m) => m.month));
  const fullTitle = sanitizePdfText(
    period === 'annual'
      ? `${settings.groupName} · Agenda e Aniversariantes`
      : `${settings.groupName} · Agenda · ${periodLabel}`
  );

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 13;
  const contentW = pageW - marginX * 2;
  let cursorY = 14;

  const paintBg = () => {
    doc.setFillColor(...palette.pageBg);
    doc.rect(0, 0, pageW, pageH, 'F');
  };

  paintBg();

  if (options.logoDataUrl) {
    doc.addImage(options.logoDataUrl, 'PNG', marginX, 9, 14, 14);
    doc.setDrawColor(...palette.goldPrimary);
    doc.setLineWidth(0.35);
    doc.circle(marginX + 7, 16, 7, 'S');
  }

  const headX = options.logoDataUrl ? marginX + 17.5 : marginX;
  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...palette.goldTitle);
  doc.text(fullTitle, headX, 15.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...palette.textMuted);
  doc.text(
    sanitizePdfText(`${settings.calendarTitle} · Período: ${periodLabel} · Encontros e aniversariantes`),
    headX,
    20.5
  );

  doc.setDrawColor(...palette.divider);
  doc.setLineWidth(0.3);
  doc.line(marginX, 25.5, pageW - marginX, 25.5);
  cursorY = 31;

  const ensureSpace = (needed: number) => {
    if (cursorY + needed > pageH - 14) {
      doc.addPage('a4', 'portrait');
      paintBg();
      doc.setFont('times', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(...palette.goldTitle);
      doc.text(fullTitle, marginX, 12.5);
      doc.setDrawColor(...palette.divider);
      doc.setLineWidth(0.25);
      doc.line(marginX, 15, pageW - marginX, 15);
      cursorY = 20.5;
    }
  };

  const sortedEvents = [...options.events]
    .filter((e) => {
      const p = parseIsoDate(e.date);
      return p ? allowedMonthNums.has(p.month) : false;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const monthMeta of months) {
    const mEvents = sortedEvents.filter((e) => parseIsoDate(e.date)?.month === monthMeta.month);
    if (mEvents.length === 0) continue;

    ensureSpace(18);
    doc.setFillColor(...palette.cardBg);
    doc.setDrawColor(...palette.cardBorder);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, cursorY - 4.2, contentW, 7.2, 1.2, 1.2, 'FD');

    doc.setFont('times', 'bold');
    doc.setFontSize(10.8);
    doc.setTextColor(...palette.goldPrimary);
    doc.text(sanitizePdfText(monthMeta.name), marginX + 2.8, cursorY + 0.6);

    doc.setFont('times', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(...palette.goldTitle);
    doc.text(sanitizePdfText(monthMeta.theme), pageW - marginX - 2.8, cursorY + 0.6, {
      align: 'right',
    });

    cursorY += 6.2;

    for (const evt of mEvents) {
      ensureSpace(10.5);
      drawMarkerDot(
        doc,
        marginX + 2.2,
        cursorY - 0.9,
        1.15,
        evt.category,
        palette,
        normalizeCalendarCategories(settings.calendarCategories)
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...palette.amberText);
      const dateStr = sanitizePdfText(`${formatShortDate(evt.date)} · ${evt.label}`);
      doc.text(dateStr, marginX + 5.5, cursorY);

      const metaParts = [evt.time, evt.location, evt.host ? `Anfitriões: ${evt.host}` : ''].filter(
        Boolean
      );
      if (metaParts.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(...palette.textMuted);
        doc.text(sanitizePdfText(metaParts.join(' · ')), pageW - marginX, cursorY, {
          align: 'right',
        });
      }

      cursorY += 3.8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.0);
      doc.setTextColor(...palette.textMain);
      const titleLines = doc.splitTextToSize(sanitizePdfText(evt.title), contentW - 6) as string[];
      doc.text(titleLines.slice(0, 2), marginX + 5.5, cursorY);
      cursorY += titleLines.slice(0, 2).length * 3.5 + 1.8;
    }

    cursorY += 2.5;
  }

  const scopedBirthdays = options.birthdays
    .filter((b) => allowedMonthNums.has(b.month))
    .sort((a, b) => (a.month !== b.month ? a.month - b.month : a.day - b.day));

  if (scopedBirthdays.length > 0) {
    ensureSpace(22);
    doc.setDrawColor(...palette.divider);
    doc.setLineWidth(0.3);
    doc.line(marginX, cursorY, pageW - marginX, cursorY);
    cursorY += 6;

    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...palette.goldTitle);
    doc.text('Aniversariantes do Período', marginX, cursorY);
    cursorY += 6;

    for (const member of scopedBirthdays) {
      ensureSpace(6);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...palette.goldPrimary);
      const dd = String(member.day).padStart(2, '0');
      const mm = String(member.month).padStart(2, '0');
      doc.text(`${dd}/${mm}`, marginX + 2, cursorY);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...palette.textMain);
      const shortName = formatFirstNamesDisplay(member.name);
      const shortNote = formatBirthdayNoteShort(member.note);
      doc.text(
        sanitizePdfText(shortNote ? `${shortName} — ${shortNote}` : shortName),
        marginX + 16,
        cursorY
      );
      cursorY += 4.8;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...palette.textMuted);
    doc.text(`${fullTitle} · Página ${p} de ${totalPages}`, pageW / 2, pageH - 5.5, {
      align: 'center',
    });
  }

  return doc;
}

export async function downloadAgendaPdf(
  events: CalendarEvent[],
  birthdays: BirthdayMember[],
  theme: PdfTheme,
  settings: AppSettings = DEFAULT_APP_SETTINGS,
  period: PeriodSelection = 'annual',
  month = 1
): Promise<string> {
  const logoDataUrl = await loadCircularLogoDataUrl(settings.logoUrl || '/logo-gp.jpg');
  const doc = buildAgendaPdfDocument({
    theme,
    events,
    birthdays,
    logoDataUrl,
    settings,
    period,
    month,
  });

  const base = slugifyFilePart(settings.groupName) || 'GP';
  const year = settings.calendarYear ?? 2027;
  const periodTag = period === 'annual' ? String(year) : getPeriodFileSuffix(period, month);
  const suffix = theme === 'light' ? '-Impressao' : '';
  const filename = `${base}-Agenda-${periodTag}${suffix}.pdf`;
  return triggerPdfBlobDownload(doc, filename);
}

import { WEEKDAY_INITIALS } from '../data/calendar2027';
import { CalendarEvent } from '../types/calendar';
import {
  CalendarImageLayoutMode,
  CalendarImageTheme,
  MonthShareEntry,
  computeCalendarImageLayout,
  getSelectedPeriodTitle,
} from './calendarImageMath';
import { buildMonthGrid, formatShortDate, getChurchServicesForMonth } from './calendarMath';
import { formatBirthdayMemberShort } from './nameFormat';

export interface CalendarBlocksCanvasInput {
  groupName: string;
  calendarTitle: string;
  calendarYear?: number;
  logoUrl: string;
  churchNotice: string;
  footerNotice: string;
  entries: MonthShareEntry[];
  theme: CalendarImageTheme;
  layoutMode: CalendarImageLayoutMode;
  includeChurchServices: boolean;
}

export interface RenderedImageDimensions {
  width: number;
  height: number;
}

interface ImagePalette {
  bgInner: string;
  bgOuter: string;
  frameBorder: string;
  cardBg: string;
  cardBorder: string;
  cardBorderHighlight: string;
  divider: string;
  brandTitle: string;
  periodTitle: string;
  monthTitle: string;
  monthTheme: string;
  subtleText: string;
  weekdayText: string;
  defaultDayText: string;
  eventDate: string;
  eventLabel: string;
  eventTitle: string;
  eventMeta: string;
  birthdayText: string;
  churchHeading: string;
  studyBg: string;
  studyText: string;
  fellowshipStroke: string;
  fellowshipText: string;
  birthdayBg: string;
  birthdayStroke: string;
  birthdayDayText: string;
  churchBg: string;
  churchText: string;
}

const IMAGE_PALETTES: Record<CalendarImageTheme, ImagePalette> = {
  dark: {
    bgInner: '#000000',
    bgOuter: '#000000',
    frameBorder: 'rgba(217, 178, 76, 0.36)',
    cardBg: '#000000',
    cardBorder: '#4a3a14',
    cardBorderHighlight: '#9a7725',
    divider: 'rgba(74, 58, 20, 0.85)',
    brandTitle: '#f5dc8e',
    periodTitle: '#f5efe0',
    monthTitle: '#d9b24c',
    monthTheme: '#f5dc8e',
    subtleText: '#c8bfa8',
    weekdayText: '#c8bfa8',
    defaultDayText: '#a69d88',
    eventDate: '#ffc069',
    eventLabel: '#f5efe0',
    eventTitle: '#f0e8d4',
    eventMeta: '#c8bfa8',
    birthdayText: '#f5dc8e',
    churchHeading: '#72e0a1',
    studyBg: '#ff9a1f',
    studyText: '#000000',
    fellowshipStroke: '#ff9a1f',
    fellowshipText: '#ffc069',
    birthdayBg: '#ffffff',
    birthdayStroke: '#ff9a1f',
    birthdayDayText: '#000000',
    churchBg: '#1e7f46',
    churchText: '#ffffff',
  },
  light: {
    bgInner: '#fcfaf5',
    bgOuter: '#efe6d5',
    frameBorder: 'rgba(122, 86, 11, 0.38)',
    cardBg: '#ffffff',
    cardBorder: '#d2be96',
    cardBorderHighlight: '#8a6212',
    divider: '#dfd0b0',
    brandTitle: '#5c3e05',
    periodTitle: '#14120e',
    monthTitle: '#7a560b',
    monthTheme: '#5c3e05',
    subtleText: '#4a4336',
    weekdayText: '#4a4336',
    defaultDayText: '#5a5244',
    eventDate: '#a85204',
    eventLabel: '#14120e',
    eventTitle: '#1e1a14',
    eventMeta: '#4a4336',
    birthdayText: '#7a560b',
    churchHeading: '#126334',
    studyBg: '#e07808',
    studyText: '#ffffff',
    fellowshipStroke: '#c96b04',
    fellowshipText: '#964400',
    birthdayBg: '#ffffff',
    birthdayStroke: '#e07808',
    birthdayDayText: '#14120e',
    churchBg: '#166c3a',
    churchText: '#ffffff',
  },
};

function isSafeImageSrc(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return trimmed.startsWith('/') || trimmed.startsWith('data:image/');
}

function loadSafeImage(url: string): Promise<HTMLImageElement | null> {
  if (!isSafeImageSrc(url)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
      if (lines.length === maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines && lines.join(' ').length < clean.length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:!?-]*$/, '')}…`;
  }

  return lines;
}

interface MeasuredEventBlock {
  event: CalendarEvent;
  headerLines: string[];
  titleLines: string[];
  metaLines: string[];
  birthdayLines: string[];
  height: number;
}

interface MeasuredMonthCard {
  entry: MonthShareEntry;
  hasBirthdayEvent: boolean;
  themeLines: string[];
  weekCount: number;
  eventBlocks: MeasuredEventBlock[];
  churchWedLine: string;
  churchSunLine: string;
  totalHeight: number;
}

interface CardTypography {
  scale: number;
  cardPadX: number;
  cardPadY: number;
  monthFontSize: number;
  themeFontSize: number;
  themeLineHeight: number;
  weekdayFontSize: number;
  dayFontSize: number;
  dayRadius: number;
  dayRowHeight: number;
  eventHeaderSize: number;
  eventTitleSize: number;
  eventLineHeight: number;
  metaFontSize: number;
  metaLineHeight: number;
  dotRadius: number;
}

function getCardTypography(columns: 1 | 2 | 3): CardTypography {
  if (columns === 1) {
    return {
      scale: 1.25,
      cardPadX: 44,
      cardPadY: 38,
      monthFontSize: 54,
      themeFontSize: 33,
      themeLineHeight: 40,
      weekdayFontSize: 25,
      dayFontSize: 28,
      dayRadius: 26,
      dayRowHeight: 60,
      eventHeaderSize: 24,
      eventTitleSize: 23,
      eventLineHeight: 31,
      metaFontSize: 19,
      metaLineHeight: 26,
      dotRadius: 8,
    };
  }
  if (columns === 2) {
    return {
      scale: 1.05,
      cardPadX: 34,
      cardPadY: 30,
      monthFontSize: 44,
      themeFontSize: 28,
      themeLineHeight: 34,
      weekdayFontSize: 21,
      dayFontSize: 24,
      dayRadius: 22,
      dayRowHeight: 50,
      eventHeaderSize: 21,
      eventTitleSize: 20,
      eventLineHeight: 27,
      metaFontSize: 17,
      metaLineHeight: 23,
      dotRadius: 7,
    };
  }
  return {
    scale: 1,
    cardPadX: 30,
    cardPadY: 28,
    monthFontSize: 40,
    themeFontSize: 25,
    themeLineHeight: 31,
    weekdayFontSize: 20,
    dayFontSize: 22,
    dayRadius: 20,
    dayRowHeight: 46,
    eventHeaderSize: 19,
    eventTitleSize: 18.5,
    eventLineHeight: 25,
    metaFontSize: 16,
    metaLineHeight: 22,
    dotRadius: 6.5,
  };
}

function measureMonthCard(
  ctx: CanvasRenderingContext2D,
  entry: MonthShareEntry,
  cardWidth: number,
  typo: CardTypography,
  includeChurchServices: boolean,
  year: number
): MeasuredMonthCard {
  const innerWidth = cardWidth - typo.cardPadX * 2;
  const textColWidth = innerWidth - (typo.dotRadius * 2 + 18);

  ctx.font = `italic 600 ${typo.themeFontSize}px "Cormorant Garamond", Georgia, serif`;
  const themeLines = wrapTextLines(ctx, entry.month.theme, innerWidth, 3);

  const weeks = buildMonthGrid(entry.month.month, entry.events, {
    year,
    showChurchServices: includeChurchServices,
  });

  const eventBlocks: MeasuredEventBlock[] = entry.events.map((evt) => {
    const rawHeader = `${formatShortDate(evt.date)} · ${evt.label}`;
    ctx.font = `600 ${typo.eventHeaderSize}px "Jost", system-ui, sans-serif`;
    const headerLines = wrapTextLines(ctx, rawHeader, textColWidth, 3);

    ctx.font = `400 ${typo.eventTitleSize}px "Jost", system-ui, sans-serif`;
    const titleLines = wrapTextLines(ctx, evt.title, textColWidth, 6);

    const hasCustomLocation =
      evt.location &&
      evt.location !== 'A definir pelo grupo' &&
      !evt.location.endsWith('a combinar');
    const metaParts = [
      evt.time || null,
      hasCustomLocation ? evt.location : null,
      evt.host ? `Resp.: ${evt.host}` : null,
    ].filter(Boolean);
    let metaLines: string[] = [];
    if (metaParts.length > 0) {
      ctx.font = `400 ${typo.metaFontSize}px "Jost", system-ui, sans-serif`;
      metaLines = wrapTextLines(ctx, metaParts.join(' · '), textColWidth, 3);
    }

    let birthdayLines: string[] = [];
    if (evt.category === 'birthday' && entry.birthdayMembers.length > 0) {
      ctx.font = `500 ${typo.metaFontSize}px "Jost", system-ui, sans-serif`;
      const namesText = `Aniversariantes: ${entry.birthdayMembers.map((m) => formatBirthdayMemberShort(m)).join(', ')}`;
      birthdayLines = wrapTextLines(ctx, namesText, textColWidth, 6);
    }

    let h = headerLines.length * typo.eventLineHeight; // date + label
    h += titleLines.length * typo.eventLineHeight;
    if (metaLines.length > 0) h += metaLines.length * typo.metaLineHeight + 2;
    if (birthdayLines.length > 0) h += birthdayLines.length * typo.metaLineHeight + 4;
    h += 12; // vertical spacing between events

    return {
      event: evt,
      headerLines,
      titleLines,
      metaLines,
      birthdayLines,
      height: h,
    };
  });

  const services = getChurchServicesForMonth(entry.month.month, year);
  const churchWedLine = `Quartas: ${services.wednesdays.join(', ')}`;
  const churchSunLine = `Domingos: ${services.sundays.join(', ')}`;

  let totalHeight = typo.cardPadY; // top pad
  totalHeight += typo.monthFontSize + 8; // month heading
  totalHeight += Math.max(1, themeLines.length) * typo.themeLineHeight + 18; // theme
  totalHeight += typo.weekdayFontSize + 18; // weekday row
  totalHeight += 6 * typo.dayRowHeight + 20; // uniform 6-row calendar grid
  totalHeight += 20; // divider + gap

  if (eventBlocks.length === 0) {
    totalHeight += typo.metaLineHeight + 14;
  } else {
    for (const block of eventBlocks) {
      totalHeight += block.height;
    }
  }

  if (includeChurchServices) {
    totalHeight += typo.eventLineHeight + typo.metaLineHeight * 2 + 12;
  }

  totalHeight += typo.cardPadY; // bottom pad

  return {
    entry,
    hasBirthdayEvent: entry.events.some((e) => e.category === 'birthday'),
    themeLines,
    weekCount: weeks.length,
    eventBlocks,
    churchWedLine,
    churchSunLine,
    totalHeight: Math.ceil(totalHeight),
  };
}

function drawLegendDot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  kind: 'study' | 'fellowship' | 'birthday' | 'church',
  palette: ImagePalette
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  if (kind === 'study') {
    ctx.fillStyle = palette.studyBg;
    ctx.fill();
  } else if (kind === 'fellowship') {
    ctx.strokeStyle = palette.fellowshipStroke;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  } else if (kind === 'birthday') {
    ctx.fillStyle = palette.birthdayBg;
    ctx.fill();
    ctx.strokeStyle = palette.birthdayStroke;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  } else {
    ctx.fillStyle = palette.churchBg;
    ctx.fill();
  }
  ctx.restore();
}

function drawMonthCard(
  ctx: CanvasRenderingContext2D,
  measured: MeasuredMonthCard,
  x: number,
  y: number,
  width: number,
  height: number,
  typo: CardTypography,
  palette: ImagePalette,
  includeChurchServices: boolean,
  year: number
) {
  const { entry } = measured;

  // Card surface
  drawRoundedRect(ctx, x, y, width, height, 20);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = measured.hasBirthdayEvent ? palette.cardBorderHighlight : palette.cardBorder;
  ctx.lineWidth = measured.hasBirthdayEvent ? 2.2 : 1.5;
  ctx.stroke();

  const innerX = x + typo.cardPadX;
  const innerRight = x + width - typo.cardPadX;
  const innerWidth = width - typo.cardPadX * 2;
  let cursorY = y + typo.cardPadY;

  // Month name + quarter tag
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.monthTitle;
  ctx.font = `700 ${typo.monthFontSize}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(entry.month.name, innerX, cursorY + typo.monthFontSize * 0.82);

  if (measured.hasBirthdayEvent) {
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.subtleText;
    ctx.font = `500 ${typo.metaFontSize}px "Jost", system-ui, sans-serif`;
    const tag = entry.month.isQuarterlyCelebration
      ? `${entry.month.quarter}º trimestre`
      : 'Festa do mês';
    ctx.fillText(tag, innerRight, cursorY + typo.monthFontSize * 0.72);
  }

  cursorY += typo.monthFontSize + 8;

  // Month theme
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.monthTheme;
  ctx.font = `italic 600 ${typo.themeFontSize}px "Cormorant Garamond", Georgia, serif`;
  for (const line of measured.themeLines) {
    ctx.fillText(line, innerX, cursorY + typo.themeFontSize * 0.82);
    cursorY += typo.themeLineHeight;
  }

  cursorY += 16;

  // 7-column weekday header
  const colWidth = innerWidth / 7;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.weekdayText;
  ctx.font = `500 ${typo.weekdayFontSize}px "Jost", system-ui, sans-serif`;
  WEEKDAY_INITIALS.forEach((letter, idx) => {
    const cx = innerX + colWidth * idx + colWidth / 2;
    ctx.fillText(letter, cx, cursorY + typo.weekdayFontSize / 2);
  });

  cursorY += typo.weekdayFontSize + 18;

  // Calendar grid rows
  const weeks = buildMonthGrid(entry.month.month, entry.events, {
    year,
    showChurchServices: includeChurchServices,
  });

  weeks.forEach((week, wIdx) => {
    const rowCenterY = cursorY + wIdx * typo.dayRowHeight + typo.dayRowHeight / 2;
    week.forEach((cell, dIdx) => {
      if (!cell.day) return;
      const cx = innerX + colWidth * dIdx + colWidth / 2;
      const marker = cell.primaryMarker;

      if (marker === 'study') {
        ctx.beginPath();
        ctx.arc(cx, rowCenterY, typo.dayRadius, 0, Math.PI * 2);
        ctx.fillStyle = palette.studyBg;
        ctx.fill();
        ctx.fillStyle = palette.studyText;
        ctx.font = `700 ${typo.dayFontSize}px "Jost", system-ui, sans-serif`;
      } else if (marker === 'fellowship') {
        ctx.beginPath();
        ctx.arc(cx, rowCenterY, typo.dayRadius - 1, 0, Math.PI * 2);
        ctx.strokeStyle = palette.fellowshipStroke;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.fillStyle = palette.fellowshipText;
        ctx.font = `700 ${typo.dayFontSize}px "Jost", system-ui, sans-serif`;
      } else if (marker === 'birthday') {
        ctx.beginPath();
        ctx.arc(cx, rowCenterY, typo.dayRadius - 1, 0, Math.PI * 2);
        ctx.fillStyle = palette.birthdayBg;
        ctx.fill();
        ctx.strokeStyle = palette.birthdayStroke;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.fillStyle = palette.birthdayDayText;
        ctx.font = `700 ${typo.dayFontSize}px "Jost", system-ui, sans-serif`;
      } else if (marker === 'church') {
        ctx.beginPath();
        ctx.arc(cx, rowCenterY, typo.dayRadius, 0, Math.PI * 2);
        ctx.fillStyle = palette.churchBg;
        ctx.fill();
        ctx.fillStyle = palette.churchText;
        ctx.font = `600 ${typo.dayFontSize}px "Jost", system-ui, sans-serif`;
      } else {
        ctx.fillStyle = palette.defaultDayText;
        ctx.font = `400 ${typo.dayFontSize}px "Jost", system-ui, sans-serif`;
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(cell.day), cx, rowCenterY + 1);
    });
  });

  cursorY += 6 * typo.dayRowHeight + 18;

  // Hairline divider
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, cursorY);
  ctx.lineTo(innerRight, cursorY);
  ctx.stroke();

  cursorY += 22;

  // Event list
  const textStartX = innerX + typo.dotRadius * 2 + 16;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  if (measured.eventBlocks.length === 0) {
    ctx.fillStyle = palette.subtleText;
    ctx.font = `400 ${typo.metaFontSize}px "Jost", system-ui, sans-serif`;
    ctx.fillText('Nenhum encontro agendado neste mês.', innerX, cursorY + typo.metaFontSize);
    cursorY += typo.metaLineHeight + 12;
  } else {
    for (const block of measured.eventBlocks) {
      const dotCenterY = cursorY + typo.eventHeaderSize * 0.45;
      drawLegendDot(
        ctx,
        innerX + typo.dotRadius,
        dotCenterY,
        typo.dotRadius,
        block.event.category,
        palette
      );

      // Date + Label (full wrapped lines — never clipped)
      ctx.font = `600 ${typo.eventHeaderSize}px "Jost", system-ui, sans-serif`;
      ctx.fillStyle = palette.eventDate;
      for (const hLine of block.headerLines) {
        ctx.fillText(hLine, textStartX, cursorY + typo.eventHeaderSize * 0.85);
        cursorY += typo.eventLineHeight;
      }

      // Event title
      ctx.fillStyle = palette.eventTitle;
      ctx.font = `400 ${typo.eventTitleSize}px "Jost", system-ui, sans-serif`;
      for (const tLine of block.titleLines) {
        ctx.fillText(tLine, textStartX, cursorY + typo.eventTitleSize * 0.82);
        cursorY += typo.eventLineHeight;
      }

      // Optional time/location/host (full wrapped)
      if (block.metaLines.length > 0) {
        ctx.fillStyle = palette.eventMeta;
        ctx.font = `400 ${typo.metaFontSize}px "Jost", system-ui, sans-serif`;
        for (const mLine of block.metaLines) {
          ctx.fillText(mLine, textStartX, cursorY + typo.metaFontSize * 0.85);
          cursorY += typo.metaLineHeight;
        }
        cursorY += 2;
      }

      // Birthday honorees
      if (block.birthdayLines.length > 0) {
        ctx.fillStyle = palette.birthdayText;
        ctx.font = `500 ${typo.metaFontSize}px "Jost", system-ui, sans-serif`;
        for (const bLine of block.birthdayLines) {
          ctx.fillText(bLine, textStartX, cursorY + typo.metaFontSize * 0.85);
          cursorY += typo.metaLineHeight;
        }
        cursorY += 4;
      }

      cursorY += 12;
    }
  }

  // Optional Church Services footer block
  if (includeChurchServices) {
    const dotCenterY = cursorY + typo.eventHeaderSize * 0.45;
    drawLegendDot(ctx, innerX + typo.dotRadius, dotCenterY, typo.dotRadius, 'church', palette);

    ctx.fillStyle = palette.churchHeading;
    ctx.font = `600 ${typo.eventHeaderSize - 1}px "Jost", system-ui, sans-serif`;
    ctx.fillText('Cultos na igreja', textStartX, cursorY + typo.eventHeaderSize * 0.85);
    cursorY += typo.eventLineHeight;

    ctx.fillStyle = palette.subtleText;
    ctx.font = `400 ${typo.metaFontSize}px "Jost", system-ui, sans-serif`;
    ctx.fillText(measured.churchWedLine, textStartX, cursorY + typo.metaFontSize * 0.85);
    cursorY += typo.metaLineHeight;
    ctx.fillText(measured.churchSunLine, textStartX, cursorY + typo.metaFontSize * 0.85);
  }
}

export async function renderCalendarBlocksToCanvas(
  canvas: HTMLCanvasElement,
  input: CalendarBlocksCanvasInput,
  isCancelled?: () => boolean
): Promise<RenderedImageDimensions | null> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with system fallback fonts if font loading throws
    }
  }

  const logoImg = await loadSafeImage(input.logoUrl);
  if (isCancelled?.()) return null;

  const entries = input.entries;
  if (entries.length === 0) return null;

  const layout = computeCalendarImageLayout(entries.length, input.layoutMode);
  const palette = IMAGE_PALETTES[input.theme];
  const typo = getCardTypography(layout.columns);

  const measureCtx = canvas.getContext('2d');
  if (!measureCtx) return null;

  const year = input.calendarYear ?? 2027;

  // Pre-measure every month card so rows align with zero overlap or clipping
  const measuredCards = entries.map((entry) =>
    measureMonthCard(measureCtx, entry, layout.cardWidth, typo, input.includeChurchServices, year)
  );

  // Group into rows
  const rows: MeasuredMonthCard[][] = [];
  for (let i = 0; i < measuredCards.length; i += layout.columns) {
    rows.push(measuredCards.slice(i, i + layout.columns));
  }
  const rowHeights = rows.map((row) => Math.max(...row.map((c) => c.totalHeight)));

  const headerHeight = layout.columns === 1 ? 210 : 185;
  const legendHeight = 58;
  const footerHeight = 92;
  const gridTotalHeight =
    rowHeights.reduce((sum, h) => sum + h, 0) + Math.max(0, rows.length - 1) * layout.rowGap;

  const canvasWidth = layout.canvasWidth;
  const canvasHeight =
    layout.outerPadding +
    headerHeight +
    legendHeight +
    24 +
    gridTotalHeight +
    36 +
    footerHeight +
    layout.outerPadding;

  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. Background gradient
  const grad = ctx.createRadialGradient(
    canvasWidth * 0.5,
    180,
    60,
    canvasWidth * 0.5,
    canvasHeight * 0.45,
    Math.max(canvasWidth, canvasHeight) * 0.85
  );
  grad.addColorStop(0, palette.bgInner);
  grad.addColorStop(1, palette.bgOuter);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Outer editorial frame
  const frameInset = 24;
  ctx.strokeStyle = palette.frameBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(
    frameInset,
    frameInset,
    canvasWidth - frameInset * 2,
    canvasHeight - frameInset * 2
  );

  // 2. Top Brand Header (Logo + Group Name + Period Subtitle)
  const headerTop = layout.outerPadding + 8;
  const logoRadius = layout.columns === 1 ? 48 : 42;
  const logoCx = layout.outerPadding + logoRadius + 4;
  const logoCy = headerTop + logoRadius + 8;

  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, logoRadius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.clip();

  if (logoImg) {
    const scale = Math.max((logoRadius * 2) / logoImg.width, (logoRadius * 2) / logoImg.height);
    const drawW = logoImg.width * scale;
    const drawH = logoImg.height * scale;
    ctx.drawImage(logoImg, logoCx - drawW / 2, logoCy - drawH / 2, drawW, drawH);
  } else {
    ctx.fillStyle = palette.monthTitle;
    ctx.font = '700 30px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GP', logoCx, logoCy + 2);
  }
  ctx.restore();

  ctx.strokeStyle = palette.monthTitle;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, logoRadius + 4, 0, Math.PI * 2);
  ctx.stroke();

  const headerTextX = logoCx + logoRadius + 28;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = palette.brandTitle;
  const groupFontSize = layout.columns === 1 ? 48 : 44;
  ctx.font = `700 ${groupFontSize}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(input.groupName, headerTextX, logoCy - 4);

  const periodTitle = getSelectedPeriodTitle(
    entries.map((e) => e.month.month),
    year
  );
  ctx.fillStyle = palette.periodTitle;
  const periodFontSize = layout.columns === 1 ? 26 : 24;
  ctx.font = `500 ${periodFontSize}px "Jost", system-ui, sans-serif`;
  ctx.fillText(`${input.calendarTitle} · ${periodTitle}`, headerTextX, logoCy + 34);

  // Header divider line
  const headerBottomY = layout.outerPadding + headerHeight - 16;
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(layout.outerPadding, headerBottomY);
  ctx.lineTo(canvasWidth - layout.outerPadding, headerBottomY);
  ctx.stroke();

  // 3. Legend Bar (numbered day badges for instant recognition)
  const legendY = headerBottomY + 34;
  const legendItems: {
    kind: 'study' | 'fellowship' | 'birthday' | 'church';
    sampleDay: string;
    label: string;
  }[] = [
    { kind: 'study', sampleDay: '12', label: 'Estudo' },
    { kind: 'fellowship', sampleDay: '16', label: 'Confraternização' },
    { kind: 'birthday', sampleDay: '20', label: 'Aniversariantes' },
  ];
  if (input.includeChurchServices) {
    legendItems.push({ kind: 'church', sampleDay: '07', label: 'Culto na igreja' });
  }

  const legendFontSize = layout.columns === 1 ? 23 : 24;
  ctx.font = `600 ${legendFontSize}px "Jost", system-ui, sans-serif`;
  const legendGap = layout.columns === 1 ? 28 : 42;
  const dotR = 14;

  const itemWidths = legendItems.map(
    (item) => dotR * 2 + 12 + ctx.measureText(item.label).width
  );
  const totalLegendWidth =
    itemWidths.reduce((s, w) => s + w, 0) + Math.max(0, legendItems.length - 1) * legendGap;
  let lx =
    layout.columns === 1
      ? Math.max(layout.outerPadding, (canvasWidth - totalLegendWidth) / 2)
      : layout.outerPadding;

  legendItems.forEach((item, idx) => {
    const cx = lx + dotR;
    drawLegendDot(ctx, cx, legendY, dotR, item.kind, palette);
    ctx.fillStyle =
      item.kind === 'study'
        ? palette.studyText
        : item.kind === 'fellowship'
          ? palette.fellowshipText
          : item.kind === 'birthday'
            ? palette.birthdayDayText
            : palette.churchText;
    ctx.font = `700 14px "Jost", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.sampleDay, cx, legendY + 1);

    ctx.fillStyle = palette.eventTitle;
    ctx.font = `600 ${legendFontSize}px "Jost", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, lx + dotR * 2 + 12, legendY + 1);
    lx += itemWidths[idx] + legendGap;
  });

  // 4. Month Cards Grid
  let rowY = headerBottomY + legendHeight + 24;
  rows.forEach((row, rIdx) => {
    const rowHeight = rowHeights[rIdx];
    const rowCols = row.length;
    // Center partial last row cleanly
    const rowContentWidth =
      rowCols * layout.cardWidth + Math.max(0, rowCols - 1) * layout.columnGap;
    const rowStartX =
      rowCols < layout.columns
        ? Math.floor((canvasWidth - rowContentWidth) / 2)
        : layout.outerPadding;

    row.forEach((card, cIdx) => {
      const cardX = rowStartX + cIdx * (layout.cardWidth + layout.columnGap);
      drawMonthCard(
        ctx,
        card,
        cardX,
        rowY,
        layout.cardWidth,
        rowHeight,
        typo,
        palette,
        input.includeChurchServices,
        year
      );
    });

    rowY += rowHeight + layout.rowGap;
  });

  // 5. Editorial Footer
  const footerDividerY = rowY + 4;
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(layout.outerPadding, footerDividerY);
  ctx.lineTo(canvasWidth - layout.outerPadding, footerDividerY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = palette.subtleText;
  ctx.font = `400 ${layout.columns === 1 ? 21 : 19}px "Jost", system-ui, sans-serif`;

  const churchFooter = input.includeChurchServices
    ? `Cultos na igreja: ${input.churchNotice}`
    : input.footerNotice;
  ctx.fillText(churchFooter, canvasWidth / 2, footerDividerY + 38);

  ctx.fillStyle = palette.monthTitle;
  ctx.font = `italic 600 ${layout.columns === 1 ? 24 : 22}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(
    `${input.groupName} · Compartilhe no grupo do WhatsApp`,
    canvasWidth / 2,
    footerDividerY + 72
  );

  return { width: canvasWidth, height: canvasHeight };
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
  });
}

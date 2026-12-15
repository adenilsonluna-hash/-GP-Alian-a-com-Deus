import { WhatsAppCardAspect, WhatsAppCardTheme } from '../types/calendar';

export interface CardRenderInput {
  groupName: string;
  logoUrl: string;
  kicker: string;
  headline: string;
  subtitle: string;
  dateText: string;
  timeText: string;
  locationText: string;
  hostText: string;
  verseRef: string;
  verseText: string;
  theme: WhatsAppCardTheme;
  aspect: WhatsAppCardAspect;
}

interface Palette {
  bgInner: string;
  bgOuter: string;
  borderOuter: string;
  borderInner: string;
  kicker: string;
  headline: string;
  subtitle: string;
  quoteBg: string;
  quoteText: string;
  metaLabel: string;
  metaValue: string;
  divider: string;
  accent: string;
}

const PALETTES: Record<WhatsAppCardTheme, Palette> = {
  'obsidian-gold': {
    bgInner: '#000000',
    bgOuter: '#000000',
    borderOuter: '#d9b24c',
    borderInner: 'rgba(217, 178, 76, 0.35)',
    kicker: '#d9b24c',
    headline: '#f6e2a1',
    subtitle: '#e6decb',
    quoteBg: 'rgba(217, 178, 76, 0.08)',
    quoteText: '#f5dc8e',
    metaLabel: '#c8bfa8',
    metaValue: '#f4eee0',
    divider: 'rgba(217, 178, 76, 0.42)',
    accent: '#d9b24c',
  },
  'ivory-editorial': {
    bgInner: '#fbf8f1',
    bgOuter: '#efe6d5',
    borderOuter: '#8f6f22',
    borderInner: 'rgba(143, 111, 34, 0.35)',
    kicker: '#8f6f22',
    headline: '#1f180c',
    subtitle: '#473c28',
    quoteBg: 'rgba(143, 111, 34, 0.08)',
    quoteText: '#5e4612',
    metaLabel: '#73654d',
    metaValue: '#1f180c',
    divider: 'rgba(143, 111, 34, 0.35)',
    accent: '#8f6f22',
  },
  'emerald-night': {
    bgInner: '#0f271b',
    bgOuter: '#050d09',
    borderOuter: '#d9b24c',
    borderInner: 'rgba(111, 214, 155, 0.35)',
    kicker: '#72e0a1',
    headline: '#f3df9e',
    subtitle: '#dfece4',
    quoteBg: 'rgba(111, 214, 155, 0.09)',
    quoteText: '#c8f0d8',
    metaLabel: '#99b8a7',
    metaValue: '#f3f8f5',
    divider: 'rgba(217, 178, 76, 0.38)',
    accent: '#72e0a1',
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

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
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
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines && words.length > 0) {
    const joined = lines.join(' ');
    if (joined.length < clean.length) {
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:!?-]*$/, '')}…`;
    }
  }

  return lines;
}

function drawCornerAccent(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  size: number,
  color: string
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + dy * size);
  ctx.lineTo(x, y);
  ctx.lineTo(x + dx * size, y);
  ctx.stroke();
}

export async function renderWhatsAppCardToCanvas(
  canvas: HTMLCanvasElement,
  input: CardRenderInput,
  isCancelled?: () => boolean
): Promise<void> {
  const logoImg = await loadSafeImage(input.logoUrl);
  if (isCancelled?.()) return;

  const width = 1080;
  const height = input.aspect === 'story' ? 1920 : 1080;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette = PALETTES[input.theme];
  const isStory = input.aspect === 'story';

  // 1. Radial Background
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.28,
    width * 0.08,
    width * 0.5,
    height * 0.5,
    height * 0.78
  );
  grad.addColorStop(0, palette.bgInner);
  grad.addColorStop(1, palette.bgOuter);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Editorial Double Frame & Corner Ornaments
  const pad = 48;
  ctx.strokeStyle = palette.borderOuter;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  ctx.strokeStyle = palette.borderInner;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad + 14, pad + 14, width - (pad + 14) * 2, height - (pad + 14) * 2);

  drawCornerAccent(ctx, pad + 26, pad + 26, 1, 1, 24, palette.borderOuter);
  drawCornerAccent(ctx, width - pad - 26, pad + 26, -1, 1, 24, palette.borderOuter);
  drawCornerAccent(ctx, pad + 26, height - pad - 26, 1, -1, 24, palette.borderOuter);
  drawCornerAccent(ctx, width - pad - 26, height - pad - 26, -1, -1, 24, palette.borderOuter);

  // 3. Top Emblem / Logo + Group Name
  const logoRadius = isStory ? 62 : 48;
  const logoCenterX = width / 2;
  const logoCenterY = isStory ? 210 : 148;

  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCenterX, logoCenterY, logoRadius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#0d0b07';
  ctx.fill();
  ctx.clip();

  if (logoImg) {
    const scale = Math.max((logoRadius * 2) / logoImg.width, (logoRadius * 2) / logoImg.height);
    const drawW = logoImg.width * scale;
    const drawH = logoImg.height * scale;
    ctx.drawImage(logoImg, logoCenterX - drawW / 2, logoCenterY - drawH / 2, drawW, drawH);
  } else {
    ctx.fillStyle = palette.kicker;
    ctx.font = '700 34px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GP', logoCenterX, logoCenterY + 2);
  }
  ctx.restore();

  ctx.strokeStyle = palette.borderOuter;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(logoCenterX, logoCenterY, logoRadius + 4, 0, Math.PI * 2);
  ctx.stroke();

  // Group title under emblem
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = palette.metaLabel;
  ctx.font = `500 ${isStory ? 28 : 24}px "Jost", system-ui, sans-serif`;
  ctx.fillText(input.groupName, width / 2, logoCenterY + logoRadius + (isStory ? 54 : 42));

  // Hairline divider under brand
  const brandDividerY = logoCenterY + logoRadius + (isStory ? 84 : 66);
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width * 0.34, brandDividerY);
  ctx.lineTo(width * 0.66, brandDividerY);
  ctx.stroke();

  // 4. Kicker + Display Headline + Subtitle
  let cursorY = brandDividerY + (isStory ? 96 : 62);
  ctx.fillStyle = palette.kicker;
  ctx.font = `600 ${isStory ? 30 : 25}px "Jost", system-ui, sans-serif`;
  ctx.fillText(input.kicker, width / 2, cursorY);

  cursorY += isStory ? 92 : 66;
  const contentMaxWidth = width - 190;
  ctx.fillStyle = palette.headline;
  const headlineFontSize = isStory ? 82 : 66;
  ctx.font = `700 ${headlineFontSize}px "Cormorant Garamond", Georgia, serif`;
  const headlineLines = wrapLines(ctx, input.headline, contentMaxWidth, 3);
  const headlineLineHeight = isStory ? 92 : 74;
  for (const line of headlineLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += headlineLineHeight;
  }

  if (input.subtitle.trim()) {
    cursorY += isStory ? 26 : 12;
    ctx.fillStyle = palette.subtitle;
    const subFontSize = isStory ? 34 : 27;
    ctx.font = `400 ${subFontSize}px "Jost", system-ui, sans-serif`;
    const subLines = wrapLines(ctx, input.subtitle, contentMaxWidth - 40, 3);
    const subLineHeight = isStory ? 48 : 38;
    for (const line of subLines) {
      ctx.fillText(line, width / 2, cursorY);
      cursorY += subLineHeight;
    }
  }

  // 5. Scripture Pull-Quote Block
  if (input.verseText.trim()) {
    const quoteBoxY = isStory ? Math.max(cursorY + 64, 980) : Math.max(cursorY + 22, 575);
    const quoteBoxW = width - 196;
    ctx.font = `italic 600 ${isStory ? 38 : 30}px "Cormorant Garamond", Georgia, serif`;
    const verseLines = wrapLines(ctx, `“${input.verseText.trim()}”`, quoteBoxW - 64, 3);
    const verseLineHeight = isStory ? 48 : 38;
    const quoteBoxH = verseLines.length * verseLineHeight + (input.verseRef ? 82 : 52);

    ctx.fillStyle = palette.quoteBg;
    ctx.fillRect((width - quoteBoxW) / 2, quoteBoxY, quoteBoxW, quoteBoxH);
    ctx.strokeStyle = palette.divider;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo((width - quoteBoxW) / 2, quoteBoxY);
    ctx.lineTo((width + quoteBoxW) / 2, quoteBoxY);
    ctx.moveTo((width - quoteBoxW) / 2, quoteBoxY + quoteBoxH);
    ctx.lineTo((width + quoteBoxW) / 2, quoteBoxY + quoteBoxH);
    ctx.stroke();

    let vY = quoteBoxY + (isStory ? 54 : 44);
    ctx.fillStyle = palette.quoteText;
    for (const vLine of verseLines) {
      ctx.fillText(vLine, width / 2, vY);
      vY += verseLineHeight;
    }

    if (input.verseRef.trim()) {
      ctx.fillStyle = palette.metaLabel;
      ctx.font = `500 ${isStory ? 24 : 21}px "Jost", system-ui, sans-serif`;
      ctx.fillText(input.verseRef.trim(), width / 2, vY + 6);
    }
  }

  // 6. Structured Meeting Details Footer (Date, Time, Location, Host)
  const footerTopY = isStory ? 1460 : 815;
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(112, footerTopY);
  ctx.lineTo(width - 112, footerTopY);
  ctx.stroke();

  const colLeftX = width * 0.29;
  const colRightX = width * 0.71;

  // Row 1: Data & Horário
  const row1LabelY = footerTopY + (isStory ? 66 : 48);
  const row1ValY = row1LabelY + (isStory ? 44 : 34);

  ctx.fillStyle = palette.metaLabel;
  ctx.font = `500 ${isStory ? 24 : 20}px "Jost", system-ui, sans-serif`;
  ctx.fillText('DATA', colLeftX, row1LabelY);
  ctx.fillText('HORÁRIO', colRightX, row1LabelY);

  ctx.fillStyle = palette.metaValue;
  const dateFontSize = input.dateText.length > 24 ? (isStory ? 28 : 22) : isStory ? 34 : 26;
  ctx.font = `600 ${dateFontSize}px "Jost", system-ui, sans-serif`;
  ctx.fillText(input.dateText, colLeftX, row1ValY);
  ctx.font = `600 ${isStory ? 34 : 26}px "Jost", system-ui, sans-serif`;
  ctx.fillText(input.timeText || '19:30', colRightX, row1ValY);

  // Row 2: Local (& optional Host)
  const row2LabelY = row1ValY + (isStory ? 74 : 52);
  const row2ValY = row2LabelY + (isStory ? 42 : 32);

  ctx.fillStyle = palette.metaLabel;
  ctx.font = `500 ${isStory ? 24 : 20}px "Jost", system-ui, sans-serif`;
  ctx.fillText(input.hostText ? 'LOCAL E ANFITRIÕES' : 'LOCAL', width / 2, row2LabelY);

  ctx.fillStyle = palette.metaValue;
  ctx.font = `500 ${isStory ? 31 : 24}px "Jost", system-ui, sans-serif`;
  const placeLine = input.hostText
    ? `${input.locationText || 'A confirmar no grupo'} · ${input.hostText}`
    : input.locationText || 'A confirmar no grupo';
  const placeLines = wrapLines(ctx, placeLine, width - 210, 1);
  ctx.fillText(placeLines[0] ?? 'A confirmar no grupo', width / 2, row2ValY);

  // Subtle closing callout for Story format
  if (isStory) {
    ctx.fillStyle = palette.kicker;
    ctx.font = '500 26px "Jost", system-ui, sans-serif';
    ctx.fillText('Confirme sua presença no grupo do WhatsApp', width / 2, height - 122);
  }
}

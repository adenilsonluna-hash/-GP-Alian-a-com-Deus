import { BibleQaItem, BibleQaShareMode } from '../types/bibleQa';

export interface BibleQaCardOptions {
  item: BibleQaItem;
  sectionTitle: string;
  mode: BibleQaShareMode;
  theme: 'dark' | 'light';
  groupName?: string;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const allLines: string[] = [];

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const words = paragraphs[pIdx].split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) allLines.push(current);
        current = word;
      }
    }
    if (current) allLines.push(current);
    if (pIdx < paragraphs.length - 1) {
      allLines.push('');
    }
  }

  if (allLines.length <= maxLines) return allLines;
  const trimmed = allLines.slice(0, maxLines);
  const last = trimmed[trimmed.length - 1] || '';
  trimmed[trimmed.length - 1] = last.replace(/[.,;:\s]+$/, '') + '…';
  return trimmed;
}

export function renderBibleQaShareCard(
  canvas: HTMLCanvasElement,
  options: BibleQaCardOptions
): void {
  const { item, sectionTitle, mode, theme, groupName = 'GP Aliança com Deus' } = options;
  const width = 1080;
  const height = 1350;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = theme === 'dark';
  const bgTop = isDark ? '#0b0a08' : '#fcf8ef';
  const bgBottom = isDark ? '#17120a' : '#f3e9d2';
  const gold = isDark ? '#d9b24c' : '#8b5e12';
  const goldSoft = isDark ? 'rgba(217, 178, 76, 0.28)' : 'rgba(139, 94, 18, 0.25)';
  const textPrimary = isDark ? '#f7f1e3' : '#1c1812';
  const textSecondary = isDark ? '#c8bfa8' : '#5a5143';
  const panelBg = isDark ? 'rgba(255, 255, 255, 0.035)' : 'rgba(255, 255, 255, 0.72)';

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient warm halo
  const halo = ctx.createRadialGradient(width * 0.5, 180, 40, width * 0.5, 180, 560);
  halo.addColorStop(0, isDark ? 'rgba(217,178,76,0.14)' : 'rgba(217,178,76,0.22)');
  halo.addColorStop(1, 'rgba(217,178,76,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  // Editorial double border
  ctx.strokeStyle = goldSoft;
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, width - 84, height - 84);
  ctx.strokeStyle = isDark ? 'rgba(217,178,76,0.12)' : 'rgba(139,94,18,0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  // Top header kicker
  ctx.textAlign = 'center';
  ctx.fillStyle = gold;
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('1001 PERGUNTAS E RESPOSTAS DA BÍBLIA', width / 2, 126);

  ctx.fillStyle = textSecondary;
  ctx.font = '500 21px system-ui, -apple-system, sans-serif';
  ctx.fillText(sectionTitle.toUpperCase(), width / 2, 162);

  // Divider line with number emblem
  ctx.strokeStyle = goldSoft;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(100, 212);
  ctx.lineTo(430, 212);
  ctx.moveTo(650, 212);
  ctx.lineTo(980, 212);
  ctx.stroke();

  ctx.fillStyle = gold;
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText(`QUESTÃO #${item.number}`, width / 2, 223);

  // Mode sublabel
  ctx.fillStyle = textSecondary;
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    mode === 'question-only'
      ? 'DESAFIO BÍBLICO · QUAL É A RESPOSTA?'
      : 'PERGUNTA E RESPOSTA BÍBLICA',
    width / 2,
    272
  );

  // Question block
  const padX = 104;
  const maxTextW = width - padX * 2;
  const questionFontSize =
    mode === 'question-only'
      ? item.question.length > 120
        ? 44
        : 52
      : item.question.length > 130
      ? 36
      : 42;

  ctx.textAlign = 'left';
  ctx.fillStyle = textPrimary;
  ctx.font = `700 ${questionFontSize}px Georgia, "Times New Roman", serif`;
  const qLines = wrapLines(ctx, item.question, maxTextW, mode === 'question-only' ? 9 : 5);
  const qLineHeight = Math.round(questionFontSize * 1.32);

  let cursorY = mode === 'question-only' ? 420 : 350;
  for (const line of qLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += qLineHeight;
  }

  if (mode === 'question-only') {
    // Elegant challenge prompt box at lower half
    const boxY = Math.max(cursorY + 70, 820);
    const boxH = 190;
    ctx.fillStyle = panelBg;
    ctx.strokeStyle = goldSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(padX, boxY, maxTextW, boxH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = gold;
    ctx.font = '700 28px Georgia, serif';
    ctx.fillText('Você sabe a resposta?', width / 2, boxY + 76);

    ctx.fillStyle = textSecondary;
    ctx.font = '400 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      'Compartilhe sua resposta com o grupo e confira na Bíblia!',
      width / 2,
      boxY + 128
    );
  } else {
    // Answer panel
    const panelY = cursorY + 32;
    const footerReserved = 188;
    const panelH = Math.max(240, height - footerReserved - panelY);

    ctx.fillStyle = panelBg;
    ctx.strokeStyle = goldSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(padX - 24, panelY, maxTextW + 48, panelH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = gold;
    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('RESPOSTA', padX, panelY + 46);

    const ansLen = item.answer.length;
    const ansFontSize = ansLen > 450 ? 24 : ansLen > 240 ? 28 : 33;
    const ansLineH = Math.round(ansFontSize * 1.4);
    const availableH = panelH - 96;
    const maxAnsLines = Math.max(4, Math.floor(availableH / ansLineH));

    ctx.fillStyle = textPrimary;
    ctx.font = `400 ${ansFontSize}px Georgia, "Times New Roman", serif`;
    const ansLines = wrapLines(ctx, item.answer, maxTextW, maxAnsLines);

    let ay = panelY + 96;
    for (const line of ansLines) {
      if (line === '') {
        ay += Math.round(ansLineH * 0.45);
        continue;
      }
      ctx.fillText(line, padX, ay);
      ay += ansLineH;
    }
  }

  // Footer
  ctx.strokeStyle = goldSoft;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(100, height - 148);
  ctx.lineTo(width - 100, height - 148);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = gold;
  ctx.font = '600 22px Georgia, serif';
  ctx.fillText(groupName, width / 2, height - 106);

  ctx.fillStyle = textSecondary;
  ctx.font = '400 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Venâncio Josiel dos Santos · A.D. Santos Editora · Edição Digital Integrada',
    width / 2,
    height - 72
  );
}

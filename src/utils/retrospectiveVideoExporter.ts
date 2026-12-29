import { RetrospectiveConfig } from '../types/album';
import { createWorshipAudioController } from './worshipAudioEngine';

export interface RetrospectiveSlideAsset {
  id: string;
  imageUrl: string;
  meetingTitle: string;
  meetingDateLabel: string;
  caption: string;
}

export interface ExportedRetrospectiveVideo {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
  sizeBytes: number;
  durationSec: number;
}

export function detectSupportedVideoExportFormat(): {
  supported: boolean;
  mimeType: string;
  extension: 'mp4' | 'webm';
} {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return { supported: false, mimeType: '', extension: 'mp4' };
  }

  const candidates: Array<{ mimeType: string; extension: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];

  for (const candidate of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
        return { supported: true, ...candidate };
      }
    } catch {
      // Try next codec
    }
  }

  return { supported: false, mimeType: '', extension: 'mp4' };
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  lines.forEach((line, idx) => {
    ctx.fillText(line, centerX, startY + idx * lineHeight);
  });

  return startY + lines.length * lineHeight;
}

function drawEditorialCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  alpha: number,
  heading: string,
  subtitle: string,
  footerLabel?: string
) {
  ctx.save();
  const bg = ctx.createRadialGradient(
    width / 2,
    height * 0.42,
    40,
    width / 2,
    height / 2,
    width * 0.65
  );
  bg.addColorStop(0, '#1c160b');
  bg.addColorStop(1, '#050504');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Subtle gold frame
  ctx.strokeStyle = 'rgba(217, 178, 76, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Ornamental gold rule
  ctx.fillStyle = '#d9b24c';
  ctx.fillRect(width / 2 - 44, height * 0.34, 88, 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5dc8e';
  ctx.font = '600 54px Georgia, "Times New Roman", serif';
  const afterTitleY = drawWrappedText(ctx, heading, width / 2, height * 0.45, width - 180, 64);

  ctx.fillStyle = '#e7dfd0';
  ctx.font = '400 26px system-ui, -apple-system, sans-serif';
  drawWrappedText(ctx, subtitle, width / 2, afterTitleY + 26, width - 220, 38);

  if (footerLabel) {
    ctx.fillStyle = '#c8ab66';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(footerLabel, width / 2, height - 88);
  }

  ctx.restore();
}

function drawPhotoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  img: HTMLImageElement | null,
  slide: RetrospectiveSlideAsset,
  progress: number, // 0..1 within slide
  kenBurns: boolean
) {
  ctx.fillStyle = '#050504';
  ctx.fillRect(0, 0, width, height);

  // Fade in/out envelope
  const fadeEdge = 0.14;
  let alpha = 1;
  if (progress < fadeEdge) alpha = progress / fadeEdge;
  else if (progress > 1 - fadeEdge) alpha = (1 - progress) / fadeEdge;
  alpha = Math.max(0, Math.min(1, alpha));

  ctx.save();
  ctx.globalAlpha = alpha;

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const zoom = kenBurns ? 1 + progress * 0.08 : 1;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = width / height;

    // Blurred ambient backdrop for vertical/portrait photos
    ctx.save();
    ctx.filter = 'blur(26px) brightness(0.35)';
    const bgScale = Math.max(width / img.naturalWidth, height / img.naturalHeight) * 1.1;
    const bgW = img.naturalWidth * bgScale;
    const bgH = img.naturalHeight * bgScale;
    ctx.drawImage(img, (width - bgW) / 2, (height - bgH) / 2, bgW, bgH);
    ctx.restore();

    // Main sharp photo fitted cleanly with optional Ken Burns zoom
    let drawW: number;
    let drawH: number;
    if (imgRatio > canvasRatio) {
      drawW = width * zoom;
      drawH = (width / imgRatio) * zoom;
    } else {
      drawH = height * zoom;
      drawW = height * imgRatio * zoom;
    }
    const drawX = (width - drawW) / 2;
    const drawY = (height - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  }

  // Bottom contrast scrim for legible meeting date & caption
  const scrim = ctx.createLinearGradient(0, height * 0.65, 0, height);
  scrim.addColorStop(0, 'rgba(0,0,0,0)');
  scrim.addColorStop(0.6, 'rgba(0,0,0,0.68)');
  scrim.addColorStop(1, 'rgba(0,0,0,0.88)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, height * 0.65, width, height * 0.35);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f5dc8e';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${slide.meetingDateLabel}  ·  ${slide.meetingTitle}`, 56, height - 74);

  if (slide.caption) {
    ctx.fillStyle = '#f5efe0';
    ctx.font = '400 24px Georgia, "Times New Roman", serif';
    ctx.fillText(slide.caption.slice(0, 96), 56, height - 38);
  }

  ctx.restore();
}

/**
 * Generates a real MP4 (or WebM fallback) retrospective video from the selected
 * chronological slides and optional audio track without freezing the UI.
 * Only resolves once the Blob has been completely encoded and verified non-empty.
 */
export async function exportRetrospectiveVideo(params: {
  config: RetrospectiveConfig;
  slides: RetrospectiveSlideAsset[];
  customAudioBlob?: Blob | null;
  onProgress?: (pct: number, stageLabel: string) => void;
  signal?: AbortSignal;
}): Promise<ExportedRetrospectiveVideo> {
  const format = detectSupportedVideoExportFormat();
  if (!format.supported) {
    throw new Error(
      'Este navegador não suporta gravação de vídeo diretamente. Use o modo Tela Cheia (Cinema do Grupo) para apresentar na TV ou computador.'
    );
  }
  if (params.slides.length === 0) {
    throw new Error('Selecione ao menos um encontro com fotografias para gerar a retrospectiva.');
  }

  const width = 1280;
  const height = 720;
  const fps = 24;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível inicializar o renderizador de vídeo.');
  }

  params.onProgress?.(4, 'Preparando fotografias...');
  const loadedImages: Array<HTMLImageElement | null> = [];
  for (let i = 0; i < params.slides.length; i += 1) {
    if (params.signal?.aborted) throw new Error('Exportação cancelada.');
    loadedImages.push(await loadImage(params.slides[i].imageUrl));
    params.onProgress?.(4 + Math.round(((i + 1) / params.slides.length) * 16), 'Carregando fotografias...');
  }

  const openingSec = 3.2;
  const slideSec = Math.max(2.5, Math.min(10, params.config.slideDurationSec || 5));
  const closingSec = 3.6;
  const totalSec = openingSec + params.slides.length * slideSec + closingSec;

  const videoStream = canvas.captureStream(fps);
  let audioController: ReturnType<typeof createWorshipAudioController> | null = null;
  const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  if (!params.config.noMusicMode) {
    audioController = createWorshipAudioController({
      customAudioBlob: params.customAudioBlob,
      instrumentalId: params.config.musicTrackId || params.config.fallbackInstrumentalId,
      initialVolume: 0.72,
      captureForExport: true,
    });
    await audioController.start();
    const audioStream = audioController.getMediaStream();
    if (audioStream) {
      combinedTracks.push(...audioStream.getAudioTracks());
    }
  }

  const combinedStream = new MediaStream(combinedTracks);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType: format.mimeType,
    videoBitsPerSecond: 3_500_000,
  });

  const finishedPromise = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = () => reject(new Error('Erro durante a codificação do vídeo da retrospectiva.'));
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: format.mimeType });
      if (blob.size === 0) {
        reject(new Error('O arquivo de vídeo gerado ficou vazio. Tente novamente.'));
      } else {
        resolve(blob);
      }
    };
  });

  recorder.start(250);
  const startMs = performance.now();

  try {
    await new Promise<void>((resolve, reject) => {
      const renderTick = () => {
        if (params.signal?.aborted) {
          reject(new Error('Exportação cancelada pelo usuário.'));
          return;
        }
        const elapsedSec = (performance.now() - startMs) / 1000;
        if (elapsedSec >= totalSec) {
          resolve();
          return;
        }

        if (elapsedSec < openingSec) {
          const p = elapsedSec / openingSec;
          const alpha = p < 0.2 ? p / 0.2 : p > 0.82 ? (1 - p) / 0.18 : 1;
          drawEditorialCard(
            ctx,
            width,
            height,
            alpha,
            params.config.openingTitle,
            params.config.openingSubtitle,
            params.config.periodLabel
          );
        } else if (elapsedSec < openingSec + params.slides.length * slideSec) {
          const mediaElapsed = elapsedSec - openingSec;
          const slideIdx = Math.min(
            params.slides.length - 1,
            Math.floor(mediaElapsed / slideSec)
          );
          const slideProgress = (mediaElapsed - slideIdx * slideSec) / slideSec;
          drawPhotoFrame(
            ctx,
            width,
            height,
            loadedImages[slideIdx],
            params.slides[slideIdx],
            slideProgress,
            params.config.kenBurnsMotion
          );
        } else {
          const closeElapsed = elapsedSec - (openingSec + params.slides.length * slideSec);
          const p = closeElapsed / closingSec;
          const alpha = p < 0.22 ? p / 0.22 : p > 0.88 ? (1 - p) / 0.12 : 1;
          drawEditorialCard(
            ctx,
            width,
            height,
            alpha,
            `"${params.config.closingQuote}"`,
            params.config.closingVerse,
            params.config.openingTitle
          );
        }

        const pct = Math.min(98, 20 + Math.round((elapsedSec / totalSec) * 78));
        params.onProgress?.(pct, 'Renderizando retrospectiva em vídeo...');
        window.setTimeout(renderTick, Math.round(1000 / fps));
      };

      renderTick();
    });
  } finally {
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    audioController?.stop();
    videoStream.getTracks().forEach((t) => t.stop());
  }

  const blob = await finishedPromise;
  params.onProgress?.(100, 'Vídeo pronto para download');

  return {
    blob,
    mimeType: format.mimeType,
    extension: format.extension,
    sizeBytes: blob.size,
    durationSec: Math.round(totalSec),
  };
}

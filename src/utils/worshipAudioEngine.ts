/**
 * Copyright-safe Worship Audio Engine for Cinema Retrospectives and Video Export.
 *
 * - Plays legally provided user audio files (MP3/WAV/M4A/OGG) when attached.
 * - Synthesizes warm, gentle original copyright-free worship piano/pad progressions
 *   via Web Audio API when no copyrighted audio file is attached.
 */

export interface WorshipAudioController {
  start: () => Promise<void>;
  pause: () => void;
  resume: () => Promise<void>;
  stop: () => void;
  setVolume: (volume: number) => void;
  getMediaStream: () => MediaStream | null;
}

interface ChordProgressionPreset {
  bpm: number;
  chords: number[][]; // Frequencies in Hz
}

const INSTRUMENTAL_PRESETS: Record<string, ChordProgressionPreset> = {
  // Warm C Major worship progression (C - G - Am - F)
  'instrumental-graca-suave': {
    bpm: 66,
    chords: [
      [130.81, 261.63, 329.63, 392.0, 493.88], // Cmaj7
      [98.0, 246.94, 293.66, 392.0, 440.0], // Gsus2
      [110.0, 220.0, 261.63, 329.63, 392.0], // Am7
      [87.31, 220.0, 261.63, 329.63, 349.23], // Fmaj7
    ],
  },
  // Serene D Major / Bm contemplative progression (D - A - Bm - G)
  'instrumental-alianca-de-paz': {
    bpm: 60,
    chords: [
      [146.83, 293.66, 369.99, 440.0, 554.37], // Dmaj7
      [110.0, 277.18, 329.63, 440.0, 493.88], // Asus2
      [123.47, 246.94, 293.66, 369.99, 440.0], // Bm7
      [98.0, 246.94, 293.66, 369.99, 392.0], // Gmaj7
    ],
  },
  // Uplifting G Major celebration progression (G - D - Em - C)
  'instrumental-alegria-comunhao': {
    bpm: 74,
    chords: [
      [98.0, 196.0, 246.94, 293.66, 392.0], // G
      [146.83, 220.0, 293.66, 369.99, 440.0], // D
      [164.81, 246.94, 293.66, 329.63, 392.0], // Em7
      [130.81, 246.94, 261.63, 329.63, 392.0], // Cadd9
    ],
  },
};

export function createWorshipAudioController(options: {
  customAudioBlob?: Blob | null;
  instrumentalId?: string;
  initialVolume?: number;
  captureForExport?: boolean;
}): WorshipAudioController {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let streamDest: MediaStreamAudioDestinationNode | null = null;
  let htmlAudio: HTMLAudioElement | null = null;
  let htmlAudioUrl: string | null = null;
  let chordInterval: ReturnType<typeof setInterval> | null = null;
  let stepIndex = 0;
  let volume = Math.min(1, Math.max(0, options.initialVolume ?? 0.65));
  let isRunning = false;

  const ensureContext = () => {
    if (ctx) return ctx;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = volume;
    if (!options.captureForExport) {
      masterGain.connect(ctx.destination);
    }
    if (options.captureForExport && typeof ctx.createMediaStreamDestination === 'function') {
      streamDest = ctx.createMediaStreamDestination();
      masterGain.connect(streamDest);
    }
    return ctx;
  };

  const triggerWarmChord = (freqs: number[], durationSec: number) => {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;

    freqs.forEach((freq, idx) => {
      if (!ctx || !masterGain) return;
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = idx === 0 ? 'sine' : idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(idx === 0 ? 420 : 1250, now);

      const peak = idx === 0 ? 0.14 : 0.065;
      const attackOffset = idx * 0.09;

      noteGain.gain.setValueAtTime(0.0001, now + attackOffset);
      noteGain.gain.exponentialRampToValueAtTime(peak, now + attackOffset + 0.45);
      noteGain.gain.exponentialRampToValueAtTime(peak * 0.55, now + durationSec * 0.72);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.35);

      osc.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(masterGain);

      osc.start(now + attackOffset);
      osc.stop(now + durationSec + 0.45);
    });
  };

  const start = async () => {
    if (isRunning) return;
    isRunning = true;

    if (options.customAudioBlob) {
      htmlAudioUrl = URL.createObjectURL(options.customAudioBlob);
      htmlAudio = new Audio(htmlAudioUrl);
      htmlAudio.loop = true;
      htmlAudio.crossOrigin = 'anonymous';
      htmlAudio.volume = options.captureForExport ? 1 : volume;

      const audioCtx = ensureContext();
      if (audioCtx && masterGain) {
        try {
          if (audioCtx.state === 'suspended') await audioCtx.resume();
          const source = audioCtx.createMediaElementSource(htmlAudio);
          source.connect(masterGain);
        } catch {
          // Fallback to direct HTMLAudio playback
        }
      }
      await htmlAudio.play().catch(() => undefined);
      return;
    }

    const audioCtx = ensureContext();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => undefined);
    }

    const preset =
      INSTRUMENTAL_PRESETS[options.instrumentalId || ''] ??
      INSTRUMENTAL_PRESETS['instrumental-graca-suave'];
    const beatMs = (60 / preset.bpm) * 1000;
    const chordDurationSec = (beatMs * 4) / 1000;

    stepIndex = 0;
    triggerWarmChord(preset.chords[0], chordDurationSec);
    chordInterval = setInterval(() => {
      if (!isRunning) return;
      stepIndex = (stepIndex + 1) % preset.chords.length;
      triggerWarmChord(preset.chords[stepIndex], chordDurationSec);
    }, beatMs * 4);
  };

  const pause = () => {
    isRunning = false;
    if (htmlAudio) {
      htmlAudio.pause();
    }
    if (chordInterval) {
      clearInterval(chordInterval);
      chordInterval = null;
    }
    if (ctx && ctx.state === 'running') {
      void ctx.suspend().catch(() => undefined);
    }
  };

  const resume = async () => {
    if (isRunning) return;
    if (htmlAudio) {
      isRunning = true;
      if (ctx && ctx.state === 'suspended') {
        await ctx.resume().catch(() => undefined);
      }
      await htmlAudio.play().catch(() => undefined);
      return;
    }
    if (ctx && ctx.state === 'suspended') {
      await ctx.resume().catch(() => undefined);
    }
    await start();
  };

  const stop = () => {
    isRunning = false;
    if (chordInterval) {
      clearInterval(chordInterval);
      chordInterval = null;
    }
    if (htmlAudio) {
      htmlAudio.pause();
      htmlAudio.src = '';
      htmlAudio = null;
    }
    if (htmlAudioUrl) {
      URL.revokeObjectURL(htmlAudioUrl);
      htmlAudioUrl = null;
    }
    if (ctx) {
      void ctx.close().catch(() => undefined);
      ctx = null;
      masterGain = null;
      streamDest = null;
    }
  };

  const setVolume = (nextVol: number) => {
    volume = Math.min(1, Math.max(0, nextVol));
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
    } else if (htmlAudio) {
      htmlAudio.volume = volume;
    }
  };

  const getMediaStream = () => streamDest?.stream ?? null;

  return {
    start,
    pause,
    resume,
    stop,
    setVolume,
    getMediaStream,
  };
}

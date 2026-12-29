/**
 * Copyright-safe Worship Audio Engine for Cinema Retrospectives and Video Export.
 *
 * - Plays legally provided user audio files (MP3/WAV/M4A/OGG) when attached to any song.
 * - Synthesizes 13 distinct, rich, original copyright-free worship piano + strings pad +
 *   soft arpeggio arrangements via Web Audio API — including a tailored devotional arrangement
 *   for each of the 10 suggested gospel worship moods and 3 standalone instrumentals.
 */

export interface WorshipAudioController {
  start: () => Promise<void>;
  pause: () => void;
  resume: () => Promise<void>;
  stop: () => void;
  setVolume: (volume: number) => void;
  getMediaStream: () => MediaStream | null;
}

interface WorshipArrangementPreset {
  bpm: number;
  /** Warm foundation pad chords (Hz) */
  chords: number[][];
  /** Gentle piano arpeggio melody sequence per bar (Hz) */
  arpeggios: number[][];
  /** Pad warmth lowpass cutoff in Hz */
  warmthHz: number;
}

const WORSHIP_ARRANGEMENTS: Record<string, WorshipArrangementPreset> = {
  // 1. A Casa É Sua — Celebratory warm G Major (G - D - Em7 - Cadd9)
  'gospel-01-a-casa-e-sua': {
    bpm: 72,
    warmthHz: 1450,
    chords: [
      [98.0, 196.0, 246.94, 293.66, 392.0],
      [146.83, 220.0, 293.66, 369.99, 440.0],
      [82.41, 196.0, 246.94, 293.66, 329.63],
      [130.81, 196.0, 261.63, 293.66, 329.63],
    ],
    arpeggios: [
      [392.0, 493.88, 587.33, 783.99],
      [369.99, 440.0, 587.33, 739.99],
      [329.63, 392.0, 493.88, 659.25],
      [329.63, 392.0, 523.25, 587.33],
    ],
  },
  // 2. Bondade de Deus — Heartfelt A Major (A - D - A - E/G#)
  'gospel-02-bondade-de-deus': {
    bpm: 63,
    warmthHz: 1250,
    chords: [
      [110.0, 220.0, 277.18, 329.63, 440.0],
      [146.83, 220.0, 293.66, 369.99, 440.0],
      [123.47, 246.94, 293.66, 369.99, 440.0],
      [82.41, 207.65, 246.94, 329.63, 415.3],
    ],
    arpeggios: [
      [440.0, 554.37, 659.25, 554.37],
      [369.99, 440.0, 587.33, 440.0],
      [369.99, 493.88, 587.33, 493.88],
      [415.3, 493.88, 659.25, 493.88],
    ],
  },
  // 3. Todavia Me Alegrarei — Hopeful D Major (D - A - Bm7 - G)
  'gospel-03-todavia-me-alegrarei': {
    bpm: 74,
    warmthHz: 1500,
    chords: [
      [146.83, 220.0, 293.66, 369.99, 440.0],
      [110.0, 220.0, 277.18, 329.63, 440.0],
      [123.47, 220.0, 246.94, 293.66, 369.99],
      [98.0, 196.0, 246.94, 293.66, 392.0],
    ],
    arpeggios: [
      [293.66, 369.99, 440.0, 587.33],
      [329.63, 440.0, 554.37, 659.25],
      [293.66, 369.99, 493.88, 587.33],
      [293.66, 392.0, 493.88, 587.33],
    ],
  },
  // 4. Ninguém Explica Deus — Majestic C Major (C - G - Am7 - Fmaj7)
  'gospel-04-ninguem-explica-deus': {
    bpm: 68,
    warmthHz: 1350,
    chords: [
      [130.81, 261.63, 329.63, 392.0, 493.88],
      [98.0, 246.94, 293.66, 392.0, 440.0],
      [110.0, 220.0, 261.63, 329.63, 392.0],
      [87.31, 220.0, 261.63, 329.63, 349.23],
    ],
    arpeggios: [
      [392.0, 523.25, 659.25, 523.25],
      [392.0, 493.88, 587.33, 493.88],
      [329.63, 440.0, 523.25, 440.0],
      [349.23, 440.0, 523.25, 659.25],
    ],
  },
  // 5. É Tudo Sobre Você — Intimate F Major (F - C - Dm7 - Bb)
  'gospel-05-e-tudo-sobre-voce': {
    bpm: 66,
    warmthHz: 1200,
    chords: [
      [87.31, 174.61, 220.0, 261.63, 349.23],
      [130.81, 196.0, 261.63, 329.63, 392.0],
      [146.83, 220.0, 261.63, 293.66, 349.23],
      [116.54, 174.61, 233.08, 293.66, 349.23],
    ],
    arpeggios: [
      [349.23, 440.0, 523.25, 440.0],
      [329.63, 392.0, 523.25, 392.0],
      [293.66, 349.23, 440.0, 523.25],
      [293.66, 349.23, 466.16, 587.33],
    ],
  },
  // 6. Lugar Secreto — Serene Eb Major (Eb - Bb - Cm7 - Ab)
  'gospel-06-lugar-secreto': {
    bpm: 62,
    warmthHz: 1120,
    chords: [
      [155.56, 233.08, 311.13, 392.0, 466.16],
      [116.54, 233.08, 293.66, 349.23, 466.16],
      [130.81, 233.08, 261.63, 311.13, 392.0],
      [103.83, 207.65, 261.63, 311.13, 415.3],
    ],
    arpeggios: [
      [311.13, 392.0, 466.16, 622.25],
      [293.66, 349.23, 466.16, 587.33],
      [311.13, 392.0, 523.25, 466.16],
      [311.13, 415.3, 523.25, 415.3],
    ],
  },
  // 7. Yeshua — Reverent E Minor / G Major (Em7 - Cmaj7 - G - Dsus4)
  'gospel-07-yeshua': {
    bpm: 64,
    warmthHz: 1180,
    chords: [
      [82.41, 196.0, 246.94, 293.66, 329.63],
      [130.81, 196.0, 246.94, 329.63, 392.0],
      [98.0, 196.0, 246.94, 293.66, 392.0],
      [146.83, 220.0, 293.66, 392.0, 440.0],
    ],
    arpeggios: [
      [329.63, 392.0, 493.88, 392.0],
      [329.63, 392.0, 493.88, 523.25],
      [293.66, 392.0, 493.88, 587.33],
      [293.66, 392.0, 440.0, 587.33],
    ],
  },
  // 8. Acalma o Meu Coração — Peaceful Bb Major (Bb - F - Gm7 - Eb)
  'gospel-08-acalma-o-meu-coracao': {
    bpm: 60,
    warmthHz: 1080,
    chords: [
      [116.54, 233.08, 293.66, 349.23, 466.16],
      [87.31, 220.0, 261.63, 349.23, 440.0],
      [98.0, 196.0, 233.08, 293.66, 349.23],
      [155.56, 233.08, 311.13, 392.0, 466.16],
    ],
    arpeggios: [
      [349.23, 466.16, 587.33, 466.16],
      [349.23, 440.0, 523.25, 440.0],
      [293.66, 349.23, 466.16, 392.0],
      [311.13, 392.0, 466.16, 392.0],
    ],
  },
  // 9. Deus de Promessas — Covenant C/G Anthem (C - Em7 - F - Gsus4)
  'gospel-09-deus-de-promessas': {
    bpm: 70,
    warmthHz: 1420,
    chords: [
      [130.81, 261.63, 329.63, 392.0, 523.25],
      [82.41, 196.0, 246.94, 329.63, 392.0],
      [87.31, 174.61, 220.0, 261.63, 349.23],
      [98.0, 196.0, 261.63, 293.66, 392.0],
    ],
    arpeggios: [
      [329.63, 392.0, 523.25, 659.25],
      [329.63, 392.0, 493.88, 587.33],
      [349.23, 440.0, 523.25, 659.25],
      [392.0, 493.88, 587.33, 783.99],
    ],
  },
  // 10. Ousado Amor — Soaring Grace Progression (Em7 - D - C - G)
  'gospel-10-ousado-amor': {
    bpm: 76,
    warmthHz: 1480,
    chords: [
      [82.41, 196.0, 246.94, 293.66, 329.63],
      [146.83, 220.0, 293.66, 369.99, 440.0],
      [130.81, 196.0, 261.63, 329.63, 392.0],
      [98.0, 196.0, 246.94, 293.66, 392.0],
    ],
    arpeggios: [
      [392.0, 493.88, 659.25, 493.88],
      [369.99, 440.0, 587.33, 440.0],
      [329.63, 392.0, 523.25, 392.0],
      [293.66, 392.0, 493.88, 587.33],
    ],
  },
  // Built-in standalone instrumentals
  'instrumental-graca-suave': {
    bpm: 66,
    warmthHz: 1280,
    chords: [
      [130.81, 261.63, 329.63, 392.0, 493.88],
      [98.0, 246.94, 293.66, 392.0, 440.0],
      [110.0, 220.0, 261.63, 329.63, 392.0],
      [87.31, 220.0, 261.63, 329.63, 349.23],
    ],
    arpeggios: [
      [392.0, 493.88, 523.25, 659.25],
      [392.0, 440.0, 493.88, 587.33],
      [329.63, 392.0, 440.0, 523.25],
      [349.23, 440.0, 523.25, 440.0],
    ],
  },
  'instrumental-alianca-de-paz': {
    bpm: 60,
    warmthHz: 1150,
    chords: [
      [146.83, 293.66, 369.99, 440.0, 554.37],
      [110.0, 277.18, 329.63, 440.0, 493.88],
      [123.47, 246.94, 293.66, 369.99, 440.0],
      [98.0, 246.94, 293.66, 369.99, 392.0],
    ],
    arpeggios: [
      [369.99, 440.0, 554.37, 440.0],
      [329.63, 440.0, 493.88, 440.0],
      [293.66, 369.99, 440.0, 369.99],
      [293.66, 369.99, 392.0, 493.88],
    ],
  },
  'instrumental-alegria-comunhao': {
    bpm: 74,
    warmthHz: 1500,
    chords: [
      [98.0, 196.0, 246.94, 293.66, 392.0],
      [146.83, 220.0, 293.66, 369.99, 440.0],
      [164.81, 246.94, 293.66, 329.63, 392.0],
      [130.81, 246.94, 261.63, 329.63, 392.0],
    ],
    arpeggios: [
      [392.0, 493.88, 587.33, 493.88],
      [440.0, 587.33, 739.99, 587.33],
      [392.0, 493.88, 659.25, 493.88],
      [392.0, 523.25, 587.33, 523.25],
    ],
  },
};

export function hasWorshipArrangement(trackId: string): boolean {
  return Boolean(WORSHIP_ARRANGEMENTS[trackId]);
}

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

  const triggerWorshipBar = (preset: WorshipArrangementPreset, barIdx: number, barSec: number) => {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const chord = preset.chords[barIdx % preset.chords.length];
    const arp = preset.arpeggios[barIdx % preset.arpeggios.length];

    // 1. Warm strings & ambient worship pad
    chord.forEach((freq, idx) => {
      if (!ctx || !masterGain) return;
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = idx === 0 ? 'sine' : idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(idx === 0 ? 360 : preset.warmthHz, now);

      const peak = idx === 0 ? 0.13 : 0.052;
      const attackOffset = idx * 0.07;

      noteGain.gain.setValueAtTime(0.0001, now + attackOffset);
      noteGain.gain.exponentialRampToValueAtTime(peak, now + attackOffset + 0.55);
      noteGain.gain.exponentialRampToValueAtTime(peak * 0.55, now + barSec * 0.78);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + barSec + 0.45);

      osc.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(masterGain);

      osc.start(now + attackOffset);
      osc.stop(now + barSec + 0.55);
    });

    // 2. Soft acoustic piano arpeggio pulse across the 4 beats
    const beatSec = barSec / Math.max(1, arp.length);
    arp.forEach((freq, beatIdx) => {
      if (!ctx || !masterGain) return;
      const startAt = now + beatIdx * beatSec;
      const pianoOsc = ctx.createOscillator();
      const harmonicOsc = ctx.createOscillator();
      const env = ctx.createGain();
      const lpf = ctx.createBiquadFilter();

      pianoOsc.type = 'triangle';
      pianoOsc.frequency.setValueAtTime(freq, startAt);
      harmonicOsc.type = 'sine';
      harmonicOsc.frequency.setValueAtTime(freq * 2, startAt);

      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(preset.warmthHz * 1.4, startAt);
      lpf.frequency.exponentialRampToValueAtTime(600, startAt + beatSec * 1.35);

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.22, startAt);

      env.gain.setValueAtTime(0.0001, startAt);
      env.gain.linearRampToValueAtTime(0.075, startAt + 0.025);
      env.gain.exponentialRampToValueAtTime(0.018, startAt + beatSec * 0.75);
      env.gain.exponentialRampToValueAtTime(0.0001, startAt + beatSec * 1.45);

      pianoOsc.connect(lpf);
      harmonicOsc.connect(harmonicGain);
      harmonicGain.connect(lpf);
      lpf.connect(env);
      env.connect(masterGain);

      pianoOsc.start(startAt);
      harmonicOsc.start(startAt);
      pianoOsc.stop(startAt + beatSec * 1.55);
      harmonicOsc.stop(startAt + beatSec * 1.55);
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
      WORSHIP_ARRANGEMENTS[options.instrumentalId || ''] ??
      WORSHIP_ARRANGEMENTS['gospel-01-a-casa-e-sua'];
    const beatMs = (60 / preset.bpm) * 1000;
    const barMs = beatMs * 4;
    const barSec = barMs / 1000;

    stepIndex = 0;
    triggerWorshipBar(preset, 0, barSec);
    chordInterval = setInterval(() => {
      if (!isRunning) return;
      stepIndex = (stepIndex + 1) % preset.chords.length;
      triggerWorshipBar(preset, stepIndex, barSec);
    }, barMs);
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

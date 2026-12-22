// Lightweight Web Audio API sound cues for Roleta da Verdade.
// Strictly respects silentMode and gracefully no-ops when AudioContext is unavailable.

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // Audio playback can be blocked by autoplay policy — fail silently
  }
}

export function playWheelTick(silent: boolean): void {
  if (silent) return;
  playTone(740, 0.035, 'triangle', 0.05);
}

export function playWheelLand(silent: boolean): void {
  if (silent) return;
  playTone(523.25, 0.14, 'triangle', 0.09, 0);
  playTone(659.25, 0.16, 'triangle', 0.09, 0.09);
  playTone(783.99, 0.24, 'sine', 0.1, 0.18);
}

export function playRevealCue(silent: boolean): void {
  if (silent) return;
  playTone(440, 0.12, 'sine', 0.06, 0);
  playTone(587.33, 0.18, 'sine', 0.07, 0.08);
}

export function playCorrectCue(silent: boolean): void {
  if (silent) return;
  playTone(523.25, 0.12, 'sine', 0.09, 0);
  playTone(659.25, 0.12, 'sine', 0.09, 0.1);
  playTone(783.99, 0.14, 'sine', 0.09, 0.2);
  playTone(1046.5, 0.28, 'triangle', 0.11, 0.3);
}

export function playWrongCue(silent: boolean): void {
  if (silent) return;
  playTone(293.66, 0.16, 'sawtooth', 0.05, 0);
  playTone(220, 0.28, 'sawtooth', 0.05, 0.14);
}

export function playTimerUrgentTick(silent: boolean): void {
  if (silent) return;
  playTone(880, 0.06, 'sine', 0.06);
}

export function playCelebrationFanfare(silent: boolean): void {
  if (silent) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
  const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
  notes.forEach((n, i) => playTone(n, 0.22, 'triangle', 0.09, times[i]));
}

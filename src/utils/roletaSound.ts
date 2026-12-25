// High-output Web Audio API sound engine for Roleta da Verdade.
// Provides 10 distinct, loud, room-filling acoustic profiles routed through a
// shared DynamicsCompressorNode + makeup gain stage so every cue cuts through
// cleanly on TVs, notebooks, and auditorium speakers without harsh clipping.

import type { RoletaSoundProfileId } from '../types/roleta';

export interface RoletaSoundNote {
  freq: number;
  durationSec: number;
  type: OscillatorType;
  gain: number;
  delaySec?: number;
  /** Optional second harmonic ratio (e.g. 2 = octave, 1.5 = fifth) for richer loudness */
  harmonicRatio?: number;
  harmonicGain?: number;
  /** Optional frequency slide end for percussive/arcade punch */
  slideToFreq?: number;
}

export interface RoletaNoiseBurst {
  durationSec: number;
  gain: number;
  filterFreq: number;
  filterQ?: number;
  delaySec?: number;
}

export interface RoletaSoundProfileSpec {
  id: RoletaSoundProfileId;
  number: number;
  name: string;
  shortName: string;
  description: string;
  tick: RoletaSoundNote[];
  tickNoise?: RoletaNoiseBurst;
  land: RoletaSoundNote[];
  reveal: RoletaSoundNote[];
  correct: RoletaSoundNote[];
  wrong: RoletaSoundNote[];
  urgent: RoletaSoundNote[];
  fanfare: RoletaSoundNote[];
}

export const DEFAULT_ROLETA_SOUND_PROFILE_ID: RoletaSoundProfileId = 'auditorio_classico';

export const ROLETA_SOUND_PROFILES: readonly RoletaSoundProfileSpec[] = [
  {
    id: 'auditorio_classico',
    number: 1,
    name: '1. Auditório Clássico (Forte)',
    shortName: 'Auditório Clássico',
    description: 'Cliques firmes com fanfarra encorpada para salão e TV.',
    tick: [
      { freq: 880, durationSec: 0.055, type: 'sawtooth', gain: 0.85, harmonicRatio: 2, harmonicGain: 0.45, slideToFreq: 520 },
    ],
    tickNoise: { durationSec: 0.032, gain: 0.72, filterFreq: 2400, filterQ: 2.2 },
    land: [
      { freq: 523.25, durationSec: 0.16, type: 'sawtooth', gain: 0.88, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 659.25, durationSec: 0.18, type: 'sawtooth', gain: 0.9, delaySec: 0.09, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 783.99, durationSec: 0.24, type: 'triangle', gain: 0.94, delaySec: 0.18, harmonicRatio: 1.5, harmonicGain: 0.45 },
      { freq: 1046.5, durationSec: 0.36, type: 'sawtooth', gain: 0.95, delaySec: 0.27, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
    reveal: [
      { freq: 587.33, durationSec: 0.16, type: 'triangle', gain: 0.86, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.4 },
      { freq: 880, durationSec: 0.26, type: 'sawtooth', gain: 0.9, delaySec: 0.09, harmonicRatio: 0.5, harmonicGain: 0.4 },
    ],
    correct: [
      { freq: 523.25, durationSec: 0.14, type: 'sawtooth', gain: 0.9, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 659.25, durationSec: 0.14, type: 'sawtooth', gain: 0.92, delaySec: 0.1, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 783.99, durationSec: 0.16, type: 'sawtooth', gain: 0.94, delaySec: 0.2, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 1046.5, durationSec: 0.36, type: 'square', gain: 0.96, delaySec: 0.3, harmonicRatio: 0.5, harmonicGain: 0.5 },
    ],
    wrong: [
      { freq: 293.66, durationSec: 0.22, type: 'sawtooth', gain: 0.88, delaySec: 0, harmonicRatio: 0.5, harmonicGain: 0.5, slideToFreq: 245 },
      { freq: 196, durationSec: 0.36, type: 'sawtooth', gain: 0.92, delaySec: 0.16, harmonicRatio: 0.5, harmonicGain: 0.55, slideToFreq: 146.8 },
    ],
    urgent: [
      { freq: 1046.5, durationSec: 0.08, type: 'square', gain: 0.86, harmonicRatio: 1.5, harmonicGain: 0.4 },
    ],
    fanfare: [
      { freq: 523.25, durationSec: 0.16, type: 'sawtooth', gain: 0.92, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 659.25, durationSec: 0.16, type: 'sawtooth', gain: 0.92, delaySec: 0.11, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 783.99, durationSec: 0.18, type: 'sawtooth', gain: 0.94, delaySec: 0.22, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 1046.5, durationSec: 0.24, type: 'square', gain: 0.96, delaySec: 0.34, harmonicRatio: 0.5, harmonicGain: 0.55 },
      { freq: 783.99, durationSec: 0.16, type: 'sawtooth', gain: 0.92, delaySec: 0.52, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 1046.5, durationSec: 0.45, type: 'sawtooth', gain: 0.98, delaySec: 0.65, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
  },
  {
    id: 'roleta_madeira',
    number: 2,
    name: '2. Roleta de Madeira (Pinos)',
    shortName: 'Roleta de Madeira',
    description: 'Estalo seco e bem alto imitando pinos de madeira de palco.',
    tick: [
      { freq: 620, durationSec: 0.045, type: 'triangle', gain: 0.92, slideToFreq: 190, harmonicRatio: 2.4, harmonicGain: 0.5 },
    ],
    tickNoise: { durationSec: 0.038, gain: 0.92, filterFreq: 1650, filterQ: 3.4 },
    land: [
      { freq: 392, durationSec: 0.14, type: 'triangle', gain: 0.92, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 523.25, durationSec: 0.18, type: 'square', gain: 0.9, delaySec: 0.09, harmonicRatio: 1.5, harmonicGain: 0.45 },
      { freq: 783.99, durationSec: 0.34, type: 'triangle', gain: 0.95, delaySec: 0.19, harmonicRatio: 2, harmonicGain: 0.5 },
    ],
    reveal: [
      { freq: 440, durationSec: 0.12, type: 'triangle', gain: 0.88, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 659.25, durationSec: 0.22, type: 'triangle', gain: 0.92, delaySec: 0.08, harmonicRatio: 2, harmonicGain: 0.45 },
    ],
    correct: [
      { freq: 493.88, durationSec: 0.12, type: 'triangle', gain: 0.92, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 659.25, durationSec: 0.14, type: 'triangle', gain: 0.94, delaySec: 0.09, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 987.77, durationSec: 0.34, type: 'square', gain: 0.95, delaySec: 0.19, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
    wrong: [
      { freq: 246.94, durationSec: 0.18, type: 'square', gain: 0.88, delaySec: 0, slideToFreq: 175 },
      { freq: 164.81, durationSec: 0.34, type: 'sawtooth', gain: 0.9, delaySec: 0.15, slideToFreq: 130 },
    ],
    urgent: [
      { freq: 920, durationSec: 0.06, type: 'triangle', gain: 0.9, slideToFreq: 480, harmonicRatio: 2, harmonicGain: 0.45 },
    ],
    fanfare: [
      { freq: 392, durationSec: 0.14, type: 'triangle', gain: 0.92, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 523.25, durationSec: 0.14, type: 'triangle', gain: 0.92, delaySec: 0.1, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 659.25, durationSec: 0.16, type: 'triangle', gain: 0.94, delaySec: 0.2, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 783.99, durationSec: 0.22, type: 'square', gain: 0.95, delaySec: 0.32, harmonicRatio: 0.5, harmonicGain: 0.5 },
      { freq: 1046.5, durationSec: 0.42, type: 'triangle', gain: 0.98, delaySec: 0.5, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
  },
  {
    id: 'sino_igreja',
    number: 3,
    name: '3. Sinos Festivos (Ressoado)',
    shortName: 'Sinos Festivos',
    description: 'Toques metálicos de sinos luminosos com alto alcance.',
    tick: [
      { freq: 1318.5, durationSec: 0.07, type: 'sine', gain: 0.88, harmonicRatio: 2.756, harmonicGain: 0.52 },
    ],
    tickNoise: { durationSec: 0.02, gain: 0.55, filterFreq: 4200, filterQ: 3.5 },
    land: [
      { freq: 659.25, durationSec: 0.28, type: 'sine', gain: 0.92, delaySec: 0, harmonicRatio: 2.756, harmonicGain: 0.5 },
      { freq: 880, durationSec: 0.32, type: 'sine', gain: 0.94, delaySec: 0.11, harmonicRatio: 2, harmonicGain: 0.52 },
      { freq: 1318.5, durationSec: 0.48, type: 'triangle', gain: 0.96, delaySec: 0.22, harmonicRatio: 0.5, harmonicGain: 0.5 },
    ],
    reveal: [
      { freq: 880, durationSec: 0.24, type: 'sine', gain: 0.9, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 1174.66, durationSec: 0.34, type: 'triangle', gain: 0.92, delaySec: 0.1, harmonicRatio: 2, harmonicGain: 0.45 },
    ],
    correct: [
      { freq: 783.99, durationSec: 0.2, type: 'sine', gain: 0.92, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.52 },
      { freq: 987.77, durationSec: 0.22, type: 'sine', gain: 0.94, delaySec: 0.11, harmonicRatio: 2, harmonicGain: 0.52 },
      { freq: 1174.66, durationSec: 0.24, type: 'triangle', gain: 0.95, delaySec: 0.22, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 1567.98, durationSec: 0.45, type: 'sine', gain: 0.96, delaySec: 0.34, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
    wrong: [
      { freq: 329.63, durationSec: 0.24, type: 'triangle', gain: 0.9, delaySec: 0, harmonicRatio: 1.414, harmonicGain: 0.45 },
      { freq: 220, durationSec: 0.38, type: 'sawtooth', gain: 0.9, delaySec: 0.18, harmonicRatio: 0.5, harmonicGain: 0.5 },
    ],
    urgent: [
      { freq: 1567.98, durationSec: 0.08, type: 'sine', gain: 0.9, harmonicRatio: 2, harmonicGain: 0.48 },
    ],
    fanfare: [
      { freq: 659.25, durationSec: 0.24, type: 'sine', gain: 0.94, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 783.99, durationSec: 0.24, type: 'sine', gain: 0.94, delaySec: 0.12, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 1046.5, durationSec: 0.28, type: 'triangle', gain: 0.96, delaySec: 0.24, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 1318.5, durationSec: 0.34, type: 'sine', gain: 0.98, delaySec: 0.38, harmonicRatio: 0.5, harmonicGain: 0.6 },
      { freq: 1567.98, durationSec: 0.52, type: 'triangle', gain: 0.98, delaySec: 0.54, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
  },
  {
    id: 'arcade_vibrante',
    number: 4,
    name: '4. Game Show Vibrante (8-Bit)',
    shortName: 'Game Show 8-Bit',
    description: 'Bipes retrô super nítidos e animados estilo programa de TV.',
    tick: [
      { freq: 1120, durationSec: 0.045, type: 'square', gain: 0.88, slideToFreq: 760, harmonicRatio: 1.5, harmonicGain: 0.42 },
    ],
    tickNoise: { durationSec: 0.02, gain: 0.58, filterFreq: 3200, filterQ: 2.0 },
    land: [
      { freq: 587.33, durationSec: 0.11, type: 'square', gain: 0.9, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.4 },
      { freq: 783.99, durationSec: 0.11, type: 'square', gain: 0.92, delaySec: 0.08, harmonicRatio: 2, harmonicGain: 0.4 },
      { freq: 1174.66, durationSec: 0.13, type: 'square', gain: 0.94, delaySec: 0.16, harmonicRatio: 2, harmonicGain: 0.4 },
      { freq: 1567.98, durationSec: 0.28, type: 'square', gain: 0.95, delaySec: 0.25, harmonicRatio: 0.5, harmonicGain: 0.5 },
    ],
    reveal: [
      { freq: 659.25, durationSec: 0.09, type: 'square', gain: 0.88, delaySec: 0 },
      { freq: 987.77, durationSec: 0.16, type: 'square', gain: 0.92, delaySec: 0.08, harmonicRatio: 0.5, harmonicGain: 0.45 },
    ],
    correct: [
      { freq: 659.25, durationSec: 0.09, type: 'square', gain: 0.9, delaySec: 0 },
      { freq: 783.99, durationSec: 0.09, type: 'square', gain: 0.92, delaySec: 0.07 },
      { freq: 1318.5, durationSec: 0.11, type: 'square', gain: 0.94, delaySec: 0.14 },
      { freq: 1046.5, durationSec: 0.1, type: 'square', gain: 0.92, delaySec: 0.22 },
      { freq: 1174.66, durationSec: 0.1, type: 'square', gain: 0.94, delaySec: 0.29 },
      { freq: 1567.98, durationSec: 0.28, type: 'square', gain: 0.96, delaySec: 0.36, harmonicRatio: 0.5, harmonicGain: 0.5 },
    ],
    wrong: [
      { freq: 349.23, durationSec: 0.14, type: 'square', gain: 0.9, delaySec: 0, slideToFreq: 260 },
      { freq: 246.94, durationSec: 0.14, type: 'square', gain: 0.9, delaySec: 0.12, slideToFreq: 185 },
      { freq: 174.61, durationSec: 0.3, type: 'sawtooth', gain: 0.92, delaySec: 0.24, slideToFreq: 110 },
    ],
    urgent: [
      { freq: 1396.91, durationSec: 0.06, type: 'square', gain: 0.9 },
    ],
    fanfare: [
      { freq: 523.25, durationSec: 0.11, type: 'square', gain: 0.92, delaySec: 0 },
      { freq: 659.25, durationSec: 0.11, type: 'square', gain: 0.92, delaySec: 0.09 },
      { freq: 783.99, durationSec: 0.11, type: 'square', gain: 0.94, delaySec: 0.18 },
      { freq: 1046.5, durationSec: 0.18, type: 'square', gain: 0.96, delaySec: 0.27, harmonicRatio: 0.5, harmonicGain: 0.5 },
      { freq: 1318.5, durationSec: 0.16, type: 'square', gain: 0.96, delaySec: 0.44, harmonicRatio: 0.5, harmonicGain: 0.5 },
      { freq: 1567.98, durationSec: 0.4, type: 'square', gain: 0.98, delaySec: 0.58, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
  },
  {
    id: 'trombeta_real',
    number: 5,
    name: '5. Trombeta Real (Metais)',
    shortName: 'Trombeta Real',
    description: 'Metais potentes e solenes com impacto de celebração.',
    tick: [
      { freq: 523.25, durationSec: 0.06, type: 'sawtooth', gain: 0.9, harmonicRatio: 1.5, harmonicGain: 0.55 },
    ],
    tickNoise: { durationSec: 0.025, gain: 0.6, filterFreq: 2100, filterQ: 1.8 },
    land: [
      { freq: 440, durationSec: 0.18, type: 'sawtooth', gain: 0.94, delaySec: 0, harmonicRatio: 1.5, harmonicGain: 0.55 },
      { freq: 554.37, durationSec: 0.18, type: 'sawtooth', gain: 0.95, delaySec: 0.11, harmonicRatio: 1.5, harmonicGain: 0.55 },
      { freq: 659.25, durationSec: 0.22, type: 'sawtooth', gain: 0.96, delaySec: 0.22, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 880, durationSec: 0.42, type: 'sawtooth', gain: 0.98, delaySec: 0.34, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
    reveal: [
      { freq: 554.37, durationSec: 0.18, type: 'sawtooth', gain: 0.9, delaySec: 0, harmonicRatio: 1.5, harmonicGain: 0.45 },
      { freq: 880, durationSec: 0.3, type: 'sawtooth', gain: 0.94, delaySec: 0.11, harmonicRatio: 0.5, harmonicGain: 0.5 },
    ],
    correct: [
      { freq: 440, durationSec: 0.14, type: 'sawtooth', gain: 0.94, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 554.37, durationSec: 0.14, type: 'sawtooth', gain: 0.95, delaySec: 0.1, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 659.25, durationSec: 0.16, type: 'sawtooth', gain: 0.96, delaySec: 0.2, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 880, durationSec: 0.4, type: 'sawtooth', gain: 0.98, delaySec: 0.31, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
    wrong: [
      { freq: 233.08, durationSec: 0.24, type: 'sawtooth', gain: 0.92, delaySec: 0, harmonicRatio: 0.5, harmonicGain: 0.55 },
      { freq: 174.61, durationSec: 0.4, type: 'sawtooth', gain: 0.94, delaySec: 0.18, harmonicRatio: 0.5, harmonicGain: 0.6, slideToFreq: 138 },
    ],
    urgent: [
      { freq: 880, durationSec: 0.08, type: 'sawtooth', gain: 0.92, harmonicRatio: 1.5, harmonicGain: 0.5 },
    ],
    fanfare: [
      { freq: 440, durationSec: 0.15, type: 'sawtooth', gain: 0.95, delaySec: 0, harmonicRatio: 1.5, harmonicGain: 0.55 },
      { freq: 440, durationSec: 0.11, type: 'sawtooth', gain: 0.95, delaySec: 0.16, harmonicRatio: 1.5, harmonicGain: 0.55 },
      { freq: 659.25, durationSec: 0.18, type: 'sawtooth', gain: 0.96, delaySec: 0.28, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 880, durationSec: 0.24, type: 'sawtooth', gain: 0.98, delaySec: 0.44, harmonicRatio: 0.5, harmonicGain: 0.6 },
      { freq: 1108.73, durationSec: 0.48, type: 'sawtooth', gain: 0.98, delaySec: 0.64, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
  },
  {
    id: 'bateria_festa',
    number: 6,
    name: '6. Bateria & Percussão (Festa)',
    shortName: 'Bateria Festa',
    description: 'Batida grave de bumbo e caixa com energia de gincana.',
    tick: [
      { freq: 280, durationSec: 0.055, type: 'triangle', gain: 0.95, slideToFreq: 95, harmonicRatio: 2, harmonicGain: 0.45 },
    ],
    tickNoise: { durationSec: 0.048, gain: 0.95, filterFreq: 1900, filterQ: 1.4 },
    land: [
      { freq: 180, durationSec: 0.16, type: 'triangle', gain: 0.95, delaySec: 0, slideToFreq: 75 },
      { freq: 523.25, durationSec: 0.16, type: 'square', gain: 0.92, delaySec: 0.08, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 783.99, durationSec: 0.34, type: 'sawtooth', gain: 0.96, delaySec: 0.18, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
    reveal: [
      { freq: 330, durationSec: 0.1, type: 'triangle', gain: 0.92, delaySec: 0, slideToFreq: 140 },
      { freq: 660, durationSec: 0.22, type: 'sawtooth', gain: 0.92, delaySec: 0.09, harmonicRatio: 1.5, harmonicGain: 0.45 },
    ],
    correct: [
      { freq: 220, durationSec: 0.12, type: 'triangle', gain: 0.95, delaySec: 0, slideToFreq: 110 },
      { freq: 587.33, durationSec: 0.14, type: 'sawtooth', gain: 0.94, delaySec: 0.09, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 880, durationSec: 0.16, type: 'sawtooth', gain: 0.96, delaySec: 0.19, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 1174.66, durationSec: 0.36, type: 'square', gain: 0.98, delaySec: 0.29, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
    wrong: [
      { freq: 190, durationSec: 0.24, type: 'sawtooth', gain: 0.94, delaySec: 0, slideToFreq: 95 },
      { freq: 145, durationSec: 0.36, type: 'sawtooth', gain: 0.94, delaySec: 0.18, slideToFreq: 72 },
    ],
    urgent: [
      { freq: 440, durationSec: 0.07, type: 'square', gain: 0.94, slideToFreq: 180 },
    ],
    fanfare: [
      { freq: 180, durationSec: 0.14, type: 'triangle', gain: 0.96, delaySec: 0, slideToFreq: 80 },
      { freq: 523.25, durationSec: 0.14, type: 'sawtooth', gain: 0.94, delaySec: 0.1, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 659.25, durationSec: 0.14, type: 'sawtooth', gain: 0.94, delaySec: 0.21, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 783.99, durationSec: 0.18, type: 'sawtooth', gain: 0.96, delaySec: 0.32, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 1046.5, durationSec: 0.44, type: 'square', gain: 0.98, delaySec: 0.46, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
  },
  {
    id: 'marimba_alegre',
    number: 7,
    name: '7. Marimba Alegre (Acústico)',
    shortName: 'Marimba Alegre',
    description: 'Notas percussivas quentes e alegres com presença forte.',
    tick: [
      { freq: 783.99, durationSec: 0.065, type: 'triangle', gain: 0.92, harmonicRatio: 4, harmonicGain: 0.35 },
    ],
    tickNoise: { durationSec: 0.022, gain: 0.65, filterFreq: 2600, filterQ: 2.8 },
    land: [
      { freq: 587.33, durationSec: 0.18, type: 'triangle', gain: 0.94, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 739.99, durationSec: 0.18, type: 'triangle', gain: 0.94, delaySec: 0.09, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 880, durationSec: 0.22, type: 'triangle', gain: 0.96, delaySec: 0.18, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 1174.66, durationSec: 0.36, type: 'triangle', gain: 0.98, delaySec: 0.28, harmonicRatio: 0.5, harmonicGain: 0.5 },
    ],
    reveal: [
      { freq: 523.25, durationSec: 0.15, type: 'triangle', gain: 0.9, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.4 },
      { freq: 783.99, durationSec: 0.24, type: 'triangle', gain: 0.94, delaySec: 0.09, harmonicRatio: 2, harmonicGain: 0.4 },
    ],
    correct: [
      { freq: 587.33, durationSec: 0.14, type: 'triangle', gain: 0.94, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 739.99, durationSec: 0.14, type: 'triangle', gain: 0.94, delaySec: 0.09, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 880, durationSec: 0.16, type: 'triangle', gain: 0.96, delaySec: 0.18, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 1174.66, durationSec: 0.36, type: 'triangle', gain: 0.98, delaySec: 0.27, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
    wrong: [
      { freq: 311.13, durationSec: 0.2, type: 'triangle', gain: 0.92, delaySec: 0, harmonicRatio: 0.5, harmonicGain: 0.5 },
      { freq: 233.08, durationSec: 0.34, type: 'sawtooth', gain: 0.9, delaySec: 0.15, harmonicRatio: 0.5, harmonicGain: 0.5 },
    ],
    urgent: [
      { freq: 1174.66, durationSec: 0.07, type: 'triangle', gain: 0.92, harmonicRatio: 2, harmonicGain: 0.45 },
    ],
    fanfare: [
      { freq: 587.33, durationSec: 0.15, type: 'triangle', gain: 0.94, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 739.99, durationSec: 0.15, type: 'triangle', gain: 0.94, delaySec: 0.1, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 880, durationSec: 0.18, type: 'triangle', gain: 0.96, delaySec: 0.2, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 1174.66, durationSec: 0.24, type: 'triangle', gain: 0.98, delaySec: 0.32, harmonicRatio: 0.5, harmonicGain: 0.55 },
      { freq: 1479.98, durationSec: 0.42, type: 'triangle', gain: 0.98, delaySec: 0.48, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
  },
  {
    id: 'cristal_brilhante',
    number: 8,
    name: '8. Cristal Brilhante (Agudo Alto)',
    shortName: 'Cristal Brilhante',
    description: 'Timbre cristalino e penetrante que se destaca em salas cheias.',
    tick: [
      { freq: 1760, durationSec: 0.055, type: 'sine', gain: 0.88, harmonicRatio: 1.5, harmonicGain: 0.5 },
    ],
    tickNoise: { durationSec: 0.018, gain: 0.52, filterFreq: 5200, filterQ: 3.0 },
    land: [
      { freq: 1046.5, durationSec: 0.18, type: 'sine', gain: 0.92, delaySec: 0, harmonicRatio: 1.5, harmonicGain: 0.48 },
      { freq: 1318.5, durationSec: 0.2, type: 'sine', gain: 0.94, delaySec: 0.08, harmonicRatio: 1.5, harmonicGain: 0.48 },
      { freq: 1567.98, durationSec: 0.24, type: 'triangle', gain: 0.95, delaySec: 0.16, harmonicRatio: 2, harmonicGain: 0.4 },
      { freq: 2093, durationSec: 0.4, type: 'sine', gain: 0.96, delaySec: 0.25, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
    reveal: [
      { freq: 1046.5, durationSec: 0.16, type: 'sine', gain: 0.9, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.42 },
      { freq: 1567.98, durationSec: 0.28, type: 'triangle', gain: 0.94, delaySec: 0.09, harmonicRatio: 0.5, harmonicGain: 0.5 },
    ],
    correct: [
      { freq: 1046.5, durationSec: 0.14, type: 'sine', gain: 0.92, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 1318.5, durationSec: 0.14, type: 'sine', gain: 0.94, delaySec: 0.09, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 1567.98, durationSec: 0.16, type: 'triangle', gain: 0.95, delaySec: 0.18, harmonicRatio: 2, harmonicGain: 0.45 },
      { freq: 2093, durationSec: 0.38, type: 'sine', gain: 0.98, delaySec: 0.28, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
    wrong: [
      { freq: 440, durationSec: 0.2, type: 'triangle', gain: 0.9, delaySec: 0, slideToFreq: 311.13 },
      { freq: 293.66, durationSec: 0.34, type: 'sawtooth', gain: 0.9, delaySec: 0.16, slideToFreq: 207.65 },
    ],
    urgent: [
      { freq: 1975.53, durationSec: 0.07, type: 'sine', gain: 0.92, harmonicRatio: 1.5, harmonicGain: 0.45 },
    ],
    fanfare: [
      { freq: 1046.5, durationSec: 0.16, type: 'sine', gain: 0.94, delaySec: 0, harmonicRatio: 0.5, harmonicGain: 0.55 },
      { freq: 1318.5, durationSec: 0.16, type: 'sine', gain: 0.94, delaySec: 0.1, harmonicRatio: 0.5, harmonicGain: 0.55 },
      { freq: 1567.98, durationSec: 0.2, type: 'triangle', gain: 0.96, delaySec: 0.2, harmonicRatio: 0.5, harmonicGain: 0.55 },
      { freq: 2093, durationSec: 0.46, type: 'sine', gain: 0.98, delaySec: 0.34, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
  },
  {
    id: 'orgao_triunfante',
    number: 9,
    name: '9. Órgão Triunfante (Igreja)',
    shortName: 'Órgão Triunfante',
    description: 'Acordes cheios e majestosos de órgão com volume elevado.',
    tick: [
      { freq: 659.25, durationSec: 0.065, type: 'sawtooth', gain: 0.9, harmonicRatio: 2, harmonicGain: 0.55 },
    ],
    tickNoise: { durationSec: 0.024, gain: 0.55, filterFreq: 2200, filterQ: 1.6 },
    land: [
      { freq: 261.63, durationSec: 0.34, type: 'sawtooth', gain: 0.94, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.6 },
      { freq: 329.63, durationSec: 0.34, type: 'sawtooth', gain: 0.92, delaySec: 0.04, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 392, durationSec: 0.38, type: 'sawtooth', gain: 0.94, delaySec: 0.08, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 523.25, durationSec: 0.48, type: 'square', gain: 0.96, delaySec: 0.14, harmonicRatio: 2, harmonicGain: 0.5 },
    ],
    reveal: [
      { freq: 392, durationSec: 0.22, type: 'sawtooth', gain: 0.92, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 523.25, durationSec: 0.32, type: 'sawtooth', gain: 0.94, delaySec: 0.1, harmonicRatio: 2, harmonicGain: 0.5 },
    ],
    correct: [
      { freq: 392, durationSec: 0.18, type: 'sawtooth', gain: 0.94, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 493.88, durationSec: 0.18, type: 'sawtooth', gain: 0.94, delaySec: 0.11, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 587.33, durationSec: 0.22, type: 'sawtooth', gain: 0.96, delaySec: 0.22, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 783.99, durationSec: 0.44, type: 'square', gain: 0.98, delaySec: 0.34, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
    wrong: [
      { freq: 220, durationSec: 0.26, type: 'sawtooth', gain: 0.92, delaySec: 0, harmonicRatio: 0.5, harmonicGain: 0.6 },
      { freq: 185, durationSec: 0.42, type: 'sawtooth', gain: 0.94, delaySec: 0.18, harmonicRatio: 0.5, harmonicGain: 0.6 },
    ],
    urgent: [
      { freq: 783.99, durationSec: 0.09, type: 'sawtooth', gain: 0.92, harmonicRatio: 2, harmonicGain: 0.5 },
    ],
    fanfare: [
      { freq: 392, durationSec: 0.2, type: 'sawtooth', gain: 0.95, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.6 },
      { freq: 493.88, durationSec: 0.2, type: 'sawtooth', gain: 0.95, delaySec: 0.14, harmonicRatio: 2, harmonicGain: 0.6 },
      { freq: 587.33, durationSec: 0.22, type: 'sawtooth', gain: 0.96, delaySec: 0.28, harmonicRatio: 2, harmonicGain: 0.6 },
      { freq: 783.99, durationSec: 0.52, type: 'square', gain: 0.98, delaySec: 0.44, harmonicRatio: 0.5, harmonicGain: 0.65 },
    ],
  },
  {
    id: 'show_premios',
    number: 10,
    name: '10. Show de Prêmios (Super Alto)',
    shortName: 'Show de Prêmios',
    description: 'Máximo impacto sonoro de palco para prender toda a atenção.',
    tick: [
      { freq: 987.77, durationSec: 0.055, type: 'square', gain: 0.96, slideToFreq: 620, harmonicRatio: 2, harmonicGain: 0.58 },
    ],
    tickNoise: { durationSec: 0.04, gain: 0.94, filterFreq: 2800, filterQ: 2.0 },
    land: [
      { freq: 523.25, durationSec: 0.14, type: 'square', gain: 0.96, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 659.25, durationSec: 0.14, type: 'square', gain: 0.96, delaySec: 0.08, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 783.99, durationSec: 0.16, type: 'sawtooth', gain: 0.98, delaySec: 0.16, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 1046.5, durationSec: 0.22, type: 'square', gain: 0.98, delaySec: 0.24, harmonicRatio: 0.5, harmonicGain: 0.6 },
      { freq: 1318.5, durationSec: 0.42, type: 'sawtooth', gain: 1.0, delaySec: 0.34, harmonicRatio: 0.5, harmonicGain: 0.65 },
    ],
    reveal: [
      { freq: 659.25, durationSec: 0.14, type: 'square', gain: 0.94, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.5 },
      { freq: 987.77, durationSec: 0.26, type: 'sawtooth', gain: 0.96, delaySec: 0.09, harmonicRatio: 0.5, harmonicGain: 0.55 },
    ],
    correct: [
      { freq: 523.25, durationSec: 0.12, type: 'square', gain: 0.96, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 659.25, durationSec: 0.12, type: 'square', gain: 0.96, delaySec: 0.08, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 783.99, durationSec: 0.14, type: 'square', gain: 0.98, delaySec: 0.16, harmonicRatio: 2, harmonicGain: 0.55 },
      { freq: 1046.5, durationSec: 0.18, type: 'sawtooth', gain: 0.98, delaySec: 0.25, harmonicRatio: 0.5, harmonicGain: 0.6 },
      { freq: 1567.98, durationSec: 0.42, type: 'square', gain: 1.0, delaySec: 0.36, harmonicRatio: 0.5, harmonicGain: 0.65 },
    ],
    wrong: [
      { freq: 311.13, durationSec: 0.22, type: 'sawtooth', gain: 0.96, delaySec: 0, harmonicRatio: 0.5, harmonicGain: 0.6, slideToFreq: 220 },
      { freq: 185, durationSec: 0.4, type: 'square', gain: 0.96, delaySec: 0.16, harmonicRatio: 0.5, harmonicGain: 0.6, slideToFreq: 123.47 },
    ],
    urgent: [
      { freq: 1318.5, durationSec: 0.08, type: 'square', gain: 0.98, harmonicRatio: 1.5, harmonicGain: 0.55 },
    ],
    fanfare: [
      { freq: 523.25, durationSec: 0.14, type: 'square', gain: 0.98, delaySec: 0, harmonicRatio: 2, harmonicGain: 0.6 },
      { freq: 659.25, durationSec: 0.14, type: 'square', gain: 0.98, delaySec: 0.09, harmonicRatio: 2, harmonicGain: 0.6 },
      { freq: 783.99, durationSec: 0.16, type: 'sawtooth', gain: 0.98, delaySec: 0.18, harmonicRatio: 2, harmonicGain: 0.6 },
      { freq: 1046.5, durationSec: 0.2, type: 'square', gain: 1.0, delaySec: 0.28, harmonicRatio: 0.5, harmonicGain: 0.65 },
      { freq: 1318.5, durationSec: 0.2, type: 'sawtooth', gain: 1.0, delaySec: 0.44, harmonicRatio: 0.5, harmonicGain: 0.65 },
      { freq: 1567.98, durationSec: 0.5, type: 'square', gain: 1.0, delaySec: 0.58, harmonicRatio: 0.5, harmonicGain: 0.7 },
    ],
  },
];

export function listRoletaSoundProfiles(): RoletaSoundProfileSpec[] {
  return [...ROLETA_SOUND_PROFILES];
}

export function getRoletaSoundProfile(profileId?: RoletaSoundProfileId | string): RoletaSoundProfileSpec {
  if (profileId) {
    const found = ROLETA_SOUND_PROFILES.find((profile) => profile.id === profileId);
    if (found) return found;
  }
  return ROLETA_SOUND_PROFILES[0];
}

export function normalizeSoundVolume(volume?: number): number {
  if (typeof volume !== 'number' || !Number.isFinite(volume)) return 1;
  return Math.min(1, Math.max(0.2, volume));
}

export function computeEffectiveGain(baseGain: number, volume = 1, silent = false): number {
  if (silent) return 0;
  const clampedBase = Math.min(1, Math.max(0, baseGain));
  const clampedVol = normalizeSoundVolume(volume);
  // High-output curve so 100% delivers strong room-level presence (~0.85..0.98)
  return Math.min(1, Math.max(0, Number((clampedBase * clampedVol).toFixed(4))));
}

interface MasterBus {
  ctx: AudioContext;
  input: GainNode;
  masterGain: GainNode;
}

let sharedBus: MasterBus | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;

function getMasterBus(volume = 1): MasterBus | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedBus) {
    try {
      const ctx = new Ctor();
      const input = ctx.createGain();
      input.gain.value = 1.0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(10, ctx.currentTime);
      compressor.ratio.setValueAtTime(8, ctx.currentTime);
      compressor.attack.setValueAtTime(0.002, ctx.currentTime);
      compressor.release.setValueAtTime(0.12, ctx.currentTime);

      const masterGain = ctx.createGain();
      // Makeup boost for loud, room-filling playback while compressor prevents harsh digital clipping
      masterGain.gain.value = 1.45 * normalizeSoundVolume(volume);

      input.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      sharedBus = { ctx, input, masterGain };
    } catch {
      return null;
    }
  }

  if (sharedBus.ctx.state === 'suspended') {
    sharedBus.ctx.resume().catch(() => {});
  }

  try {
    sharedBus.masterGain.gain.setTargetAtTime(
      1.45 * normalizeSoundVolume(volume),
      sharedBus.ctx.currentTime,
      0.015
    );
  } catch {
    sharedBus.masterGain.gain.value = 1.45 * normalizeSoundVolume(volume);
  }

  return sharedBus;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuffer;
  }
  try {
    const length = Math.floor(ctx.sampleRate * 0.15);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    sharedNoiseBuffer = buffer;
    return buffer;
  } catch {
    return null;
  }
}

function scheduleNote(note: RoletaSoundNote, volume: number): void {
  const bus = getMasterBus(volume);
  if (!bus) return;
  const { ctx, input } = bus;
  const peak = computeEffectiveGain(note.gain, 1, false);
  if (peak <= 0) return;

  try {
    const start = ctx.currentTime + (note.delaySec ?? 0);
    const end = start + Math.max(0.025, note.durationSec);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = note.type;
    osc.frequency.setValueAtTime(note.freq, start);
    if (note.slideToFreq && note.slideToFreq > 20) {
      osc.frequency.exponentialRampToValueAtTime(note.slideToFreq, end);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak * 0.62), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(input);
    osc.start(start);
    osc.stop(end + 0.02);

    if (note.harmonicRatio && note.harmonicGain && note.harmonicGain > 0) {
      const hOsc = ctx.createOscillator();
      const hGain = ctx.createGain();
      hOsc.type = note.type === 'square' ? 'sawtooth' : note.type;
      const hFreq = Math.max(40, Math.min(8000, note.freq * note.harmonicRatio));
      hOsc.frequency.setValueAtTime(hFreq, start);
      if (note.slideToFreq && note.slideToFreq > 20) {
        hOsc.frequency.exponentialRampToValueAtTime(
          Math.max(40, Math.min(8000, note.slideToFreq * note.harmonicRatio)),
          end
        );
      }
      const hPeak = Math.max(0.001, peak * note.harmonicGain * 0.45);
      hGain.gain.setValueAtTime(0.0001, start);
      hGain.gain.exponentialRampToValueAtTime(hPeak, start + 0.008);
      hGain.gain.exponentialRampToValueAtTime(0.0001, end);

      hOsc.connect(hGain);
      hGain.connect(input);
      hOsc.start(start);
      hOsc.stop(end + 0.02);
    }
  } catch {
    // Audio playback can be blocked by autoplay policy — fail silently
  }
}

function scheduleNoiseBurst(burst: RoletaNoiseBurst | undefined, volume: number): void {
  if (!burst) return;
  const bus = getMasterBus(volume);
  if (!bus) return;
  const { ctx, input } = bus;
  const buffer = getNoiseBuffer(ctx);
  if (!buffer) return;

  try {
    const start = ctx.currentTime + (burst.delaySec ?? 0);
    const end = start + Math.max(0.015, burst.durationSec);
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(burst.filterFreq, start);
    filter.Q.setValueAtTime(burst.filterQ ?? 2.0, start);

    const gain = ctx.createGain();
    const peak = Math.max(0.001, computeEffectiveGain(burst.gain, 1, false) * 0.58);
    gain.gain.setValueAtTime(peak, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(input);
    src.start(start);
    src.stop(end + 0.01);
  } catch {
    // ignore
  }
}

function playNotes(notes: RoletaSoundNote[], volume = 1): void {
  notes.forEach((note) => scheduleNote(note, volume));
}

export function playWheelTick(
  silent: boolean,
  profileId?: RoletaSoundProfileId,
  volume = 1
): void {
  if (silent) return;
  const profile = getRoletaSoundProfile(profileId);
  playNotes(profile.tick, volume);
  scheduleNoiseBurst(profile.tickNoise, volume);
}

export function playWheelLand(
  silent: boolean,
  profileId?: RoletaSoundProfileId,
  volume = 1
): void {
  if (silent) return;
  const profile = getRoletaSoundProfile(profileId);
  playNotes(profile.land, volume);
}

export function playRevealCue(
  silent: boolean,
  profileId?: RoletaSoundProfileId,
  volume = 1
): void {
  if (silent) return;
  const profile = getRoletaSoundProfile(profileId);
  playNotes(profile.reveal, volume);
}

export function playCorrectCue(
  silent: boolean,
  profileId?: RoletaSoundProfileId,
  volume = 1
): void {
  if (silent) return;
  const profile = getRoletaSoundProfile(profileId);
  playNotes(profile.correct, volume);
}

export function playWrongCue(
  silent: boolean,
  profileId?: RoletaSoundProfileId,
  volume = 1
): void {
  if (silent) return;
  const profile = getRoletaSoundProfile(profileId);
  playNotes(profile.wrong, volume);
}

export function playTimerUrgentTick(
  silent: boolean,
  profileId?: RoletaSoundProfileId,
  volume = 1
): void {
  if (silent) return;
  const profile = getRoletaSoundProfile(profileId);
  playNotes(profile.urgent, volume);
}

export function playCelebrationFanfare(
  silent: boolean,
  profileId?: RoletaSoundProfileId,
  volume = 1
): void {
  if (silent) return;
  const profile = getRoletaSoundProfile(profileId);
  playNotes(profile.fanfare, volume);
}

export function previewRoletaSoundProfile(
  profileId?: RoletaSoundProfileId,
  volume = 1
): void {
  const profile = getRoletaSoundProfile(profileId);
  const tickDelays = [0, 0.085, 0.175];
  tickDelays.forEach((delaySec) => {
    profile.tick.forEach((n) =>
      scheduleNote({ ...n, delaySec: (n.delaySec ?? 0) + delaySec }, volume)
    );
    if (profile.tickNoise) {
      scheduleNoiseBurst(
        { ...profile.tickNoise, delaySec: (profile.tickNoise.delaySec ?? 0) + delaySec },
        volume
      );
    }
  });
  profile.land.forEach((n) =>
    scheduleNote({ ...n, delaySec: (n.delaySec ?? 0) + 0.27 }, volume)
  );
}

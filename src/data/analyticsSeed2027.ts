import { DEFAULT_EVENTS_2027 } from './calendar2027';
import { AttendanceMap, GroupCouple } from '../types/calendar';

export const DEFAULT_COUPLES_2027: GroupCouple[] = [
  { id: 'cpl-1', names: 'Carlos e Ana', sinceYear: 2024, active: true },
  { id: 'cpl-2', names: 'Marcos e Débora', sinceYear: 2024, active: true },
  { id: 'cpl-3', names: 'Rafael e Juliana', sinceYear: 2025, active: true },
  { id: 'cpl-4', names: 'Thiago e Camila', sinceYear: 2025, active: true },
  { id: 'cpl-5', names: 'Lucas e Beatriz', sinceYear: 2025, active: true },
  { id: 'cpl-6', names: 'Daniel e Fernanda', sinceYear: 2026, active: true },
  { id: 'cpl-7', names: 'André e Patrícia', sinceYear: 2026, active: true },
  { id: 'cpl-8', names: 'Felipe e Larissa', sinceYear: 2027, active: true },
];

/**
 * Deterministic, realistic 2027 attendance seed across all 4 quarters so charts
 * immediately reflect couple attendance patterns, biweekly study engagement,
 * and quarterly group growth—while remaining 100% editable by the user.
 */
const PRESENCE_PATTERNS: Record<string, { presentCount: number; visitors: number; offset: number }> = {
  // Q1 — Solid start, building rhythm
  'evt-01-study-1': { presentCount: 6, visitors: 1, offset: 0 },
  'evt-01-fellowship': { presentCount: 7, visitors: 2, offset: 1 },
  'evt-01-study-2': { presentCount: 5, visitors: 0, offset: 2 },
  'evt-02-study-1': { presentCount: 6, visitors: 1, offset: 3 },
  'evt-02-fellowship': { presentCount: 7, visitors: 1, offset: 4 },
  'evt-02-study-2': { presentCount: 6, visitors: 0, offset: 1 },
  'evt-03-study-1': { presentCount: 6, visitors: 1, offset: 2 },
  'evt-03-study-2': { presentCount: 7, visitors: 0, offset: 0 },
  'evt-03-birthday': { presentCount: 8, visitors: 2, offset: 0 },

  // Q2 — Growing momentum and deeper connection
  'evt-04-study-1': { presentCount: 6, visitors: 1, offset: 3 },
  'evt-04-fellowship': { presentCount: 7, visitors: 2, offset: 2 },
  'evt-04-study-2': { presentCount: 7, visitors: 1, offset: 1 },
  'evt-05-study-1': { presentCount: 6, visitors: 0, offset: 4 },
  'evt-05-fellowship': { presentCount: 8, visitors: 3, offset: 0 },
  'evt-05-study-2': { presentCount: 7, visitors: 1, offset: 2 },
  'evt-06-study-1': { presentCount: 7, visitors: 1, offset: 1 },
  'evt-06-study-2': { presentCount: 6, visitors: 0, offset: 3 },
  'evt-06-birthday': { presentCount: 8, visitors: 2, offset: 0 },

  // Q3 — High consistency across studies & fellowship
  'evt-07-study-1': { presentCount: 7, visitors: 1, offset: 0 },
  'evt-07-fellowship': { presentCount: 7, visitors: 1, offset: 2 },
  'evt-07-study-2': { presentCount: 6, visitors: 1, offset: 4 },
  'evt-08-study-1': { presentCount: 7, visitors: 0, offset: 1 },
  'evt-08-fellowship': { presentCount: 8, visitors: 2, offset: 0 },
  'evt-08-study-2': { presentCount: 7, visitors: 1, offset: 3 },
  'evt-09-study-1': { presentCount: 7, visitors: 2, offset: 0 },
  'evt-09-study-2': { presentCount: 8, visitors: 1, offset: 0 },
  'evt-09-birthday': { presentCount: 8, visitors: 2, offset: 0 },

  // Q4 — Strong finish and year-end thanksgiving
  'evt-10-study-1': { presentCount: 7, visitors: 1, offset: 2 },
  'evt-10-fellowship': { presentCount: 8, visitors: 2, offset: 0 },
  'evt-10-study-2': { presentCount: 7, visitors: 1, offset: 1 },
  'evt-11-study-1': { presentCount: 8, visitors: 1, offset: 0 },
  'evt-11-fellowship': { presentCount: 8, visitors: 2, offset: 0 },
  'evt-11-study-2': { presentCount: 7, visitors: 1, offset: 3 },
  'evt-12-study-1': { presentCount: 8, visitors: 2, offset: 0 },
  'evt-12-study-2': { presentCount: 7, visitors: 1, offset: 1 },
  'evt-12-birthday': { presentCount: 8, visitors: 3, offset: 0 },
};

// Base couple engagement order so different couples naturally show realistic attendance tiers (94% down to 64%)
const COUPLE_PRIORITY_IDS = [
  'cpl-1',
  'cpl-2',
  'cpl-3',
  'cpl-4',
  'cpl-5',
  'cpl-6',
  'cpl-7',
  'cpl-8',
];

export function buildDefaultAttendance2027(): AttendanceMap {
  const map: AttendanceMap = {};

  DEFAULT_EVENTS_2027.forEach((evt, index) => {
    const pattern = PRESENCE_PATTERNS[evt.id] ?? {
      presentCount: 6,
      visitors: 0,
      offset: index % 4,
    };

    const presentCoupleIds: string[] = [];
    // First 3 core couples almost always attend; remaining rotate realistically
    for (let i = 0; i < COUPLE_PRIORITY_IDS.length; i++) {
      const idx = i < 2 ? i : 2 + ((i - 2 + pattern.offset) % (COUPLE_PRIORITY_IDS.length - 2));
      const candidate = COUPLE_PRIORITY_IDS[idx];
      if (!presentCoupleIds.includes(candidate) && presentCoupleIds.length < pattern.presentCount) {
        presentCoupleIds.push(candidate);
      }
    }

    const guests =
      pattern.visitors > 0 && index < 6
        ? Array.from({ length: pattern.visitors }, (_, gIdx) => ({
            id: `seed-guest-${evt.id}-${gIdx + 1}`,
            name: `Convidado ${gIdx + 1} (${evt.date.slice(5)})`,
            broughtByCoupleId: presentCoupleIds[gIdx % Math.max(1, presentCoupleIds.length)],
            broughtByGroup: 'GP Aliança com Deus',
          }))
        : [];

    map[evt.id] = {
      eventId: evt.id,
      presentCoupleIds,
      guests,
      visitorsCount: pattern.visitors,
      completed: true,
    };
  });

  return map;
}

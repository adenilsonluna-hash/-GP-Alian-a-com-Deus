import {
  AttendanceMap,
  CalendarEvent,
  GroupCouple,
  LoyaltyConfig,
  AttendanceRecord,
  PresenceStatus,
} from '../types/calendar';
import {
  computeMeetingPointsForCouple,
  getCouplePresenceStatus,
  getExplicitCouplePresenceStatus,
  isGuestConfirmedPresent,
} from './loyaltyMath';
import { getCoupleFirstNames } from './nameFormat';

export type PresenceStatusFilter = 'all' | 'pending' | PresenceStatus | 'guests';

export interface MonthlyMatrixCell {
  eventId: string;
  status: PresenceStatus;
  points: number;
  guestCount: number;
  hasPartialNote: boolean;
}

export interface MonthlyMatrixRow {
  coupleId: string;
  shortName: string;
  cells: MonthlyMatrixCell[];
  attendedCount: number;
  presentCount: number;
  partialCount: number;
  absentCount: number;
  monthRate: number;
  monthPoints: number;
}

/**
 * Cycles attendance status on 1-tap matrix cells:
 * absent -> present -> partial -> absent
 */
export function cyclePresenceStatus(current: PresenceStatus): PresenceStatus {
  if (current === 'absent') return 'present';
  if (current === 'present') return 'partial';
  return 'absent';
}

/**
 * Filters active couples by search query (matches full names or short names)
 * and optional status filter for the selected meeting.
 */
export function filterCouplesForAttendance(
  couples: GroupCouple[],
  record: AttendanceRecord | null,
  statusFilter: PresenceStatusFilter,
  query: string
): GroupCouple[] {
  const q = query.trim().toLowerCase();
  return couples.filter((couple) => {
    const coupleGuests = (record?.guests ?? []).filter(
      (g) => g.broughtByCoupleId === couple.id
    );
    if (q) {
      const codeMatch = (couple.registrationCode ?? '').toLowerCase().includes(q);
      const fullMatch = couple.names.toLowerCase().includes(q);
      const shortMatch = getCoupleFirstNames(couple).toLowerCase().includes(q);
      const guestMatch = coupleGuests.some((g) => g.name.toLowerCase().includes(q));
      if (!codeMatch && !fullMatch && !shortMatch && !guestMatch) return false;
    }
    if (statusFilter !== 'all') {
      const explicitStatus = getExplicitCouplePresenceStatus(record ?? undefined, couple.id);
      if (statusFilter === 'pending') return explicitStatus === null;
      if (statusFilter === 'guests') return coupleGuests.length > 0;
      return explicitStatus === statusFilter;
    }
    return true;
  });
}

/**
 * Builds a compact monthly matrix (couples × month meetings) so the Guia can
 * inspect and mark attendance across an entire month on one clean grid.
 */
export function buildMonthlyPresenceMatrix(
  couples: GroupCouple[],
  monthEvents: CalendarEvent[],
  attendance: AttendanceMap,
  loyaltyConfig: LoyaltyConfig
): MonthlyMatrixRow[] {
  const sortedEvents = [...monthEvents].sort((a, b) => a.date.localeCompare(b.date));

  return couples.map((couple) => {
    let presentCount = 0;
    let partialCount = 0;
    let absentCount = 0;
    let monthPoints = 0;

    const cells: MonthlyMatrixCell[] = sortedEvents.map((evt) => {
      const rec = attendance[evt.id];
      const status = getCouplePresenceStatus(rec, couple.id);
      if (status === 'present') presentCount++;
      else if (status === 'partial') partialCount++;
      else absentCount++;

      const pts = computeMeetingPointsForCouple(rec, couple.id, loyaltyConfig);
      monthPoints += pts.totalPts;
      const guestCount = (rec?.guests ?? []).filter(
        (g) => g.broughtByCoupleId === couple.id && isGuestConfirmedPresent(g)
      ).length;
      const hasPartialNote = Boolean(rec?.partialNotes?.[couple.id]?.trim());

      return {
        eventId: evt.id,
        status,
        points: pts.totalPts,
        guestCount,
        hasPartialNote,
      };
    });

    const attendedCount = presentCount + partialCount;
    const total = sortedEvents.length;
    const monthRate = total > 0 ? Math.round((attendedCount / total) * 100) : 0;

    return {
      coupleId: couple.id,
      shortName: getCoupleFirstNames(couple),
      cells,
      attendedCount,
      presentCount,
      partialCount,
      absentCount,
      monthRate,
      monthPoints,
    };
  });
}

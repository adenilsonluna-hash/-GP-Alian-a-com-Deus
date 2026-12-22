import { AttendanceRecord, GroupCouple, PresenceStatus } from '../types/calendar';
import {
  countConfirmedGuests,
  getExplicitCouplePresenceStatus,
  isGuestConfirmedPresent,
} from './loyaltyMath';

export type PresenceChangeGuard = 'direct' | 'confirm-unmark' | 'confirm-change';

export interface CloseMeetingSummary {
  totalActive: number;
  present: number;
  partial: number;
  absent: number;
  unmarked: number;
  confirmedGuests: number;
  pendingGuests: number;
  totalFilled: number;
}

export const PRESENCE_STATUS_LABELS: Record<PresenceStatus, string> = {
  present: 'Presente',
  absent: 'Falta',
  partial: 'Justificado / Parcial',
};

/**
 * Returns true if the meeting attendance record is persisted as locked
 * AND has not been temporarily unlocked in the current editing session.
 */
export function isMeetingAttendanceLocked(
  record: AttendanceRecord | undefined,
  unlockedEventId: string | null
): boolean {
  if (!record?.locked) return false;
  return unlockedEventId !== record.eventId;
}

/**
 * Returns true if the meeting is persisted as locked, regardless of temporary session unlock.
 */
export function isMeetingPersistedClosed(record: AttendanceRecord | undefined): boolean {
  return Boolean(record?.locked);
}

/**
 * Determines whether clicking a presence status button should apply directly
 * (marking an unmarked couple) or require explicit confirmation to prevent
 * accidental unmarking or status overwrites.
 */
export function getPresenceChangeGuard(
  currentStatus: PresenceStatus | null,
  targetStatus: PresenceStatus
): PresenceChangeGuard {
  if (currentStatus === null) return 'direct';
  if (currentStatus === targetStatus) return 'confirm-unmark';
  return 'confirm-change';
}

/**
 * Summarizes roll-call counts for the close-and-lock meeting confirmation dialog.
 */
export function buildCloseMeetingSummary(
  activeCouples: GroupCouple[],
  record: AttendanceRecord | undefined
): CloseMeetingSummary {
  let present = 0;
  let partial = 0;
  let absent = 0;
  let unmarked = 0;

  for (const couple of activeCouples) {
    const status = getExplicitCouplePresenceStatus(record, couple.id);
    if (status === 'present') present++;
    else if (status === 'partial') partial++;
    else if (status === 'absent') absent++;
    else unmarked++;
  }

  const guests = record?.guests ?? [];
  const confirmedGuests = countConfirmedGuests(record);
  const pendingGuests = guests.filter((g) => !isGuestConfirmedPresent(g)).length;

  return {
    totalActive: activeCouples.length,
    present,
    partial,
    absent,
    unmarked,
    confirmedGuests,
    pendingGuests,
    totalFilled: present + partial + absent,
  };
}

/**
 * Formats an ISO timestamp into a compact pt-BR string (DD/MM/YYYY às HH:MM).
 * Returns an empty string if undefined or invalid.
 */
export function formatLockTimestamp(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
}

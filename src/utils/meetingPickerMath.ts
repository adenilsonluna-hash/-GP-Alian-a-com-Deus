import { MONTHS_2027 } from '../data/calendar2027';
import { AttendanceMap, CalendarEvent, GroupCouple, MonthMeta } from '../types/calendar';
import { parseIsoDate } from './calendarMath';
import { countConfirmedGuests, getExplicitCouplePresenceStatus } from './loyaltyMath';

export interface MeetingQuickStats {
  presentCount: number;
  partialCount: number;
  attendedCount: number;
  absentCount: number;
  unmarkedCount: number;
  filledCount: number;
  guestCount: number;
  completed: boolean;
}

export interface MeetingCardItem {
  event: CalendarEvent;
  month: number;
  stats: MeetingQuickStats;
}

export interface MonthMeetingGroup {
  meta: MonthMeta;
  items: MeetingCardItem[];
  completedCount: number;
  totalCount: number;
}

export function getMeetingQuickStats(
  eventId: string,
  attendance: AttendanceMap,
  activeCouples: GroupCouple[]
): MeetingQuickStats {
  const record = attendance[eventId];
  let presentCount = 0;
  let partialCount = 0;
  let absentCount = 0;
  let unmarkedCount = 0;

  for (const couple of activeCouples) {
    const status = getExplicitCouplePresenceStatus(record, couple.id);
    if (status === 'present') presentCount++;
    else if (status === 'partial') partialCount++;
    else if (status === 'absent') absentCount++;
    else unmarkedCount++;
  }

  const guestCount = countConfirmedGuests(record);

  return {
    presentCount,
    partialCount,
    attendedCount: presentCount + partialCount,
    absentCount,
    unmarkedCount,
    filledCount: presentCount + partialCount + absentCount,
    guestCount,
    completed: Boolean(record?.completed),
  };
}

export function buildMonthlyMeetingGroups(
  sortedEvents: CalendarEvent[],
  attendance: AttendanceMap,
  activeCouples: GroupCouple[]
): MonthMeetingGroup[] {
  const byMonth = new Map<number, MeetingCardItem[]>();
  for (let m = 1; m <= 12; m++) {
    byMonth.set(m, []);
  }

  for (const event of sortedEvents) {
    const parsed = parseIsoDate(event.date);
    const month = parsed?.month ?? 1;
    const list = byMonth.get(month) ?? [];
    list.push({
      event,
      month,
      stats: getMeetingQuickStats(event.id, attendance, activeCouples),
    });
    byMonth.set(month, list);
  }

  return MONTHS_2027.map((meta) => {
    const items = byMonth.get(meta.month) ?? [];
    const completedCount = items.filter((item) => item.stats.completed).length;
    return {
      meta,
      items,
      completedCount,
      totalCount: items.length,
    };
  });
}

export function findNextPendingEventId(
  sortedEvents: CalendarEvent[],
  attendance: AttendanceMap,
  currentEventId?: string
): string | null {
  if (sortedEvents.length === 0) return null;

  const startIndex = currentEventId
    ? sortedEvents.findIndex((e) => e.id === currentEventId)
    : -1;

  // Look forward after currentEventId first
  if (startIndex >= 0) {
    for (let i = startIndex + 1; i < sortedEvents.length; i++) {
      if (!attendance[sortedEvents[i].id]?.completed) {
        return sortedEvents[i].id;
      }
    }
  }

  // Wrap around from beginning
  const limit = startIndex >= 0 ? startIndex + 1 : sortedEvents.length;
  for (let i = 0; i < limit; i++) {
    if (!attendance[sortedEvents[i].id]?.completed) {
      return sortedEvents[i].id;
    }
  }

  return null;
}

export function countCompletedEvents(
  sortedEvents: CalendarEvent[],
  attendance: AttendanceMap
): number {
  let count = 0;
  for (const evt of sortedEvents) {
    if (attendance[evt.id]?.completed) count++;
  }
  return count;
}

export function stepMeetingEventId(
  sortedEvents: CalendarEvent[],
  currentEventId: string,
  delta: -1 | 1
): string | null {
  if (sortedEvents.length === 0) return null;
  const idx = sortedEvents.findIndex((e) => e.id === currentEventId);
  if (idx < 0) return sortedEvents[0].id;
  const nextIdx = idx + delta;
  if (nextIdx < 0 || nextIdx >= sortedEvents.length) return null;
  return sortedEvents[nextIdx].id;
}

export function formatMeetingSelectOption(
  event: CalendarEvent,
  stats: MeetingQuickStats,
  totalCouples: number,
  shortDateLabel: string
): string {
  const statusMark = stats.completed ? ' ✓' : '';
  const summary = `${stats.attendedCount}/${totalCouples}`;
  return `${shortDateLabel} · ${event.label} — ${event.title} (${summary}${statusMark})`;
}


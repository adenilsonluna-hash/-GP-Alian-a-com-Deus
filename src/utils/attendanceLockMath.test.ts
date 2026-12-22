import test from 'node:test';
import assert from 'node:assert/strict';
import { AttendanceRecord, GroupCouple } from '../types/calendar';
import {
  buildCloseMeetingSummary,
  formatLockTimestamp,
  getPresenceChangeGuard,
  isMeetingAttendanceLocked,
  isMeetingPersistedClosed,
} from './attendanceLockMath';

const sampleCouples: GroupCouple[] = [
  { id: 'c1', names: 'Ana & Bruno', active: true },
  { id: 'c2', names: 'Carla & Diego', active: true },
  { id: 'c3', names: 'Eva & Fábio', active: true },
  { id: 'c4', names: 'Gabi & Hugo', active: true },
];

test('isMeetingAttendanceLocked respects locked flag and temporary session unlock', () => {
  assert.equal(isMeetingAttendanceLocked(undefined, null), false);

  const openRecord: AttendanceRecord = {
    eventId: 'evt-1',
    presentCoupleIds: ['c1'],
    coupleStatuses: { c1: 'present' },
    visitorsCount: 0,
    completed: true,
    locked: false,
  };
  assert.equal(isMeetingAttendanceLocked(openRecord, null), false);
  assert.equal(isMeetingPersistedClosed(openRecord), false);

  const lockedRecord: AttendanceRecord = {
    ...openRecord,
    locked: true,
    closedAt: '2027-01-16T22:30:00.000Z',
  };
  assert.equal(isMeetingAttendanceLocked(lockedRecord, null), true);
  assert.equal(isMeetingAttendanceLocked(lockedRecord, 'evt-other'), true);
  assert.equal(isMeetingAttendanceLocked(lockedRecord, 'evt-1'), false);
  assert.equal(isMeetingPersistedClosed(lockedRecord), true);
});

test('getPresenceChangeGuard allows fast marking for unmarked couples and guards unmarks/changes', () => {
  assert.equal(getPresenceChangeGuard(null, 'present'), 'direct');
  assert.equal(getPresenceChangeGuard(null, 'absent'), 'direct');
  assert.equal(getPresenceChangeGuard(null, 'partial'), 'direct');

  assert.equal(getPresenceChangeGuard('present', 'present'), 'confirm-unmark');
  assert.equal(getPresenceChangeGuard('absent', 'absent'), 'confirm-unmark');
  assert.equal(getPresenceChangeGuard('partial', 'partial'), 'confirm-unmark');

  assert.equal(getPresenceChangeGuard('present', 'absent'), 'confirm-change');
  assert.equal(getPresenceChangeGuard('present', 'partial'), 'confirm-change');
  assert.equal(getPresenceChangeGuard('absent', 'present'), 'confirm-change');
  assert.equal(getPresenceChangeGuard('partial', 'absent'), 'confirm-change');
});

test('buildCloseMeetingSummary computes accurate counts for all statuses and guests', () => {
  const emptySummary = buildCloseMeetingSummary(sampleCouples, undefined);
  assert.deepEqual(emptySummary, {
    totalActive: 4,
    present: 0,
    partial: 0,
    absent: 0,
    unmarked: 4,
    confirmedGuests: 0,
    pendingGuests: 0,
    totalFilled: 0,
  });

  const record: AttendanceRecord = {
    eventId: 'evt-1',
    presentCoupleIds: ['c1', 'c2'],
    coupleStatuses: {
      c1: 'present',
      c2: 'partial',
      c3: 'absent',
    },
    guests: [
      { id: 'g1', name: 'Visitante 1', broughtByGroup: 'GP', attended: true },
      { id: 'g2', name: 'Visitante 2', broughtByGroup: 'GP', attended: false },
    ],
    visitorsCount: 1,
    completed: true,
  };

  const summary = buildCloseMeetingSummary(sampleCouples, record);
  assert.deepEqual(summary, {
    totalActive: 4,
    present: 1,
    partial: 1,
    absent: 1,
    unmarked: 1,
    confirmedGuests: 1,
    pendingGuests: 1,
    totalFilled: 3,
  });
});

test('formatLockTimestamp handles valid ISO strings and invalid/missing values safely', () => {
  assert.equal(formatLockTimestamp(undefined), '');
  assert.equal(formatLockTimestamp('not-a-date'), '');
  const formatted = formatLockTimestamp(new Date(2027, 0, 16, 21, 5).toISOString());
  assert.equal(formatted, '16/01/2027 às 21:05');
});

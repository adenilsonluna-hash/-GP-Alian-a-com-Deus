import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { AttendanceMap, GroupCouple } from '../types/calendar';
import { updateEventAttendanceMeta } from './analyticsMath';
import { formatShortDate } from './calendarMath';
import { getCouplePresenceStatus } from './loyaltyMath';
import {
  buildMonthlyMeetingGroups,
  countCompletedEvents,
  findNextPendingEventId,
  formatMeetingSelectOption,
  getMeetingQuickStats,
  stepMeetingEventId,
} from './meetingPickerMath';

describe('meetingPickerMath', () => {
  const couples: GroupCouple[] = [
    { id: 'c1', names: 'Carlos e Ana', active: true },
    { id: 'c2', names: 'Marcos e Débora', active: true },
    { id: 'c3', names: 'Lucas e Beatriz', active: true },
  ];

  const sortedEvents = [...DEFAULT_EVENTS_2027].sort((a, b) => a.date.localeCompare(b.date));

  it('groups all 36 meetings across 12 months with accurate completion counts and quick stats', () => {
    const firstJan = sortedEvents[0];
    const secondJan = sortedEvents[1];
    const attendance: AttendanceMap = {
      [firstJan.id]: {
        eventId: firstJan.id,
        presentCoupleIds: ['c1', 'c2'],
        coupleStatuses: { c1: 'present', c2: 'partial' },
        guests: [{ id: 'g1', name: 'Visitante', broughtByGroup: 'GP Aliança com Deus' }],
        visitorsCount: 1,
        completed: true,
      },
      [secondJan.id]: {
        eventId: secondJan.id,
        presentCoupleIds: ['c1'],
        coupleStatuses: { c1: 'present' },
        visitorsCount: 0,
        completed: false,
      },
    };

    const groups = buildMonthlyMeetingGroups(sortedEvents, attendance, couples);
    assert.equal(groups.length, 12);
    assert.equal(groups[0].meta.shortName, 'Jan');
    assert.equal(groups[0].totalCount, 3);
    assert.equal(groups[0].completedCount, 1);

    const janFirstStats = getMeetingQuickStats(firstJan.id, attendance, couples);
    assert.equal(janFirstStats.presentCount, 1);
    assert.equal(janFirstStats.partialCount, 1);
    assert.equal(janFirstStats.attendedCount, 2);
    assert.equal(janFirstStats.absentCount, 1);
    assert.equal(janFirstStats.guestCount, 1);
    assert.equal(janFirstStats.completed, true);

    assert.equal(countCompletedEvents(sortedEvents, attendance), 1);
  });

  it('finds next pending meeting forward and wraps around cleanly', () => {
    const attendance: AttendanceMap = {
      [sortedEvents[0].id]: {
        eventId: sortedEvents[0].id,
        presentCoupleIds: [],
        visitorsCount: 0,
        completed: true,
      },
      [sortedEvents[1].id]: {
        eventId: sortedEvents[1].id,
        presentCoupleIds: [],
        visitorsCount: 0,
        completed: true,
      },
    };

    // From index 0, next pending is index 2
    assert.equal(findNextPendingEventId(sortedEvents, attendance, sortedEvents[0].id), sortedEvents[2].id);

    // If all are completed, returns null
    const allDone: AttendanceMap = {};
    for (const evt of sortedEvents) {
      allDone[evt.id] = {
        eventId: evt.id,
        presentCoupleIds: [],
        visitorsCount: 0,
        completed: true,
      };
    }
    assert.equal(findNextPendingEventId(sortedEvents, allDone, sortedEvents[0].id), null);
  });

  it('steps meeting dates cleanly across boundaries and syncs bulk attendance updates', () => {
    assert.equal(stepMeetingEventId(sortedEvents, sortedEvents[0].id, -1), null);
    assert.equal(stepMeetingEventId(sortedEvents, sortedEvents[0].id, 1), sortedEvents[1].id);
    assert.equal(
      stepMeetingEventId(sortedEvents, sortedEvents[sortedEvents.length - 1].id, 1),
      null
    );

    const sample = sortedEvents[0];
    const label = formatMeetingSelectOption(
      sample,
      {
        presentCount: 2,
        partialCount: 1,
        attendedCount: 3,
        absentCount: 0,
        guestCount: 0,
        completed: true,
      },
      3,
      formatShortDate(sample.date)
    );
    assert.ok(label.includes(formatShortDate(sample.date)));
    assert.ok(label.includes('(3/3 ✓)'));

    // Verify bulk "Todos presentes" and "Limpar" keep coupleStatuses synchronized
    const initial: AttendanceMap = {
      [sample.id]: {
        eventId: sample.id,
        presentCoupleIds: ['c1'],
        coupleStatuses: { c1: 'partial', c2: 'absent' },
        visitorsCount: 0,
        completed: false,
      },
    };
    const allPresent = updateEventAttendanceMeta(initial, sample.id, {
      presentCoupleIds: ['c1', 'c2', 'c3'],
      completed: true,
    });
    assert.equal(getCouplePresenceStatus(allPresent[sample.id], 'c1'), 'present');
    assert.equal(getCouplePresenceStatus(allPresent[sample.id], 'c2'), 'present');
    assert.equal(getCouplePresenceStatus(allPresent[sample.id], 'c3'), 'present');

    const cleared = updateEventAttendanceMeta(allPresent, sample.id, {
      presentCoupleIds: [],
      completed: false,
    });
    assert.equal(getCouplePresenceStatus(cleared[sample.id], 'c1'), 'absent');
    assert.equal(getCouplePresenceStatus(cleared[sample.id], 'c2'), 'absent');
  });
});


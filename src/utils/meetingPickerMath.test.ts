import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { AttendanceMap, GroupCouple } from '../types/calendar';
import { updateEventAttendanceMeta } from './analyticsMath';
import { formatShortDate } from './calendarMath';
import {
  addMeetingGuest,
  clearCouplePresenceStatus,
  clearEventAttendance,
  getCouplePresenceStatus,
  getExplicitCouplePresenceStatus,
  removeMeetingGuest,
  setCouplePresenceStatus,
  toggleMeetingGuestAttended,
} from './loyaltyMath';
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

  it('keeps unfilled meetings strictly zeroed until present, absent, partial, or guests are filled', () => {
    const firstJan = sortedEvents[0];
    const emptyAttendance: AttendanceMap = {};

    const zeroStats = getMeetingQuickStats(firstJan.id, emptyAttendance, couples);
    assert.equal(zeroStats.presentCount, 0);
    assert.equal(zeroStats.partialCount, 0);
    assert.equal(zeroStats.absentCount, 0);
    assert.equal(zeroStats.attendedCount, 0);
    assert.equal(zeroStats.guestCount, 0);
    assert.equal(zeroStats.filledCount, 0);
    assert.equal(zeroStats.unmarkedCount, 3);
    assert.equal(zeroStats.completed, false);
    assert.equal(getExplicitCouplePresenceStatus(emptyAttendance[firstJan.id], 'c1'), null);

    // Mark c1 present, c2 absent, c3 partial, and add 1 guest
    let map = setCouplePresenceStatus(emptyAttendance, firstJan.id, 'c1', 'present');
    map = setCouplePresenceStatus(map, firstJan.id, 'c2', 'absent');
    map = setCouplePresenceStatus(map, firstJan.id, 'c3', 'partial', 'Viagem');
    map = addMeetingGuest(map, firstJan.id, {
      name: 'Visitante Teste',
      broughtByCoupleId: 'c1',
      broughtByGroup: 'GP Aliança com Deus',
    });

    // Registering a guest without confirmation keeps guestCount at 0
    assert.equal(getMeetingQuickStats(firstJan.id, map, couples).guestCount, 0);

    // Confirming guest attendance increments guestCount to 1
    const registeredGuestId = map[firstJan.id].guests![0].id;
    map = toggleMeetingGuestAttended(map, firstJan.id, registeredGuestId, true);

    const filledStats = getMeetingQuickStats(firstJan.id, map, couples);
    assert.equal(filledStats.presentCount, 1);
    assert.equal(filledStats.absentCount, 1);
    assert.equal(filledStats.partialCount, 1);
    assert.equal(filledStats.guestCount, 1);
    assert.equal(filledStats.filledCount, 3);
    assert.equal(filledStats.unmarkedCount, 0);
    assert.equal(filledStats.completed, true);

    // Clearing c2 status unmarks only c2 and returns absentCount to 0
    map = clearCouplePresenceStatus(map, firstJan.id, 'c2');
    const afterClearOne = getMeetingQuickStats(firstJan.id, map, couples);
    assert.equal(afterClearOne.absentCount, 0);
    assert.equal(afterClearOne.unmarkedCount, 1);
    assert.equal(afterClearOne.presentCount, 1);
    assert.equal(afterClearOne.partialCount, 1);

    // Removing the guest decrements guestCount back to 0
    const guestId = map[firstJan.id].guests![0].id;
    map = removeMeetingGuest(map, firstJan.id, guestId);
    assert.equal(getMeetingQuickStats(firstJan.id, map, couples).guestCount, 0);

    // Clearing the whole meeting resets all 4 counters back to 0
    map = clearEventAttendance(map, firstJan.id);
    const resetStats = getMeetingQuickStats(firstJan.id, map, couples);
    assert.equal(resetStats.presentCount, 0);
    assert.equal(resetStats.absentCount, 0);
    assert.equal(resetStats.partialCount, 0);
    assert.equal(resetStats.guestCount, 0);
    assert.equal(resetStats.filledCount, 0);
    assert.equal(resetStats.unmarkedCount, 3);
    assert.equal(resetStats.completed, false);
  });

  it('groups all 36 meetings across 12 months with accurate completion counts and quick stats', () => {
    const firstJan = sortedEvents[0];
    const secondJan = sortedEvents[1];
    const attendance: AttendanceMap = {
      [firstJan.id]: {
        eventId: firstJan.id,
        presentCoupleIds: ['c1', 'c2'],
        coupleStatuses: { c1: 'present', c2: 'partial', c3: 'absent' },
        guests: [
          { id: 'g1', name: 'Visitante', broughtByGroup: 'GP Aliança com Deus', attended: true },
        ],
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
    assert.equal(janFirstStats.unmarkedCount, 0);
    assert.equal(janFirstStats.guestCount, 1);
    assert.equal(janFirstStats.completed, true);

    const janSecondStats = getMeetingQuickStats(secondJan.id, attendance, couples);
    assert.equal(janSecondStats.presentCount, 1);
    assert.equal(janSecondStats.absentCount, 0);
    assert.equal(janSecondStats.unmarkedCount, 2);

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
        unmarkedCount: 0,
        filledCount: 3,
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
    assert.equal(getExplicitCouplePresenceStatus(cleared[sample.id], 'c1'), null);
    assert.equal(getExplicitCouplePresenceStatus(cleared[sample.id], 'c2'), null);
  });
});

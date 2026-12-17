import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthlyPresenceMatrix,
  cyclePresenceStatus,
  filterCouplesForAttendance,
} from './presenceMatrixMath';
import { DEFAULT_LOYALTY_CONFIG } from './loyaltyMath';
import { AttendanceMap, CalendarEvent, GroupCouple } from '../types/calendar';

const sampleCouples: GroupCouple[] = [
  {
    id: 'c1',
    names: 'Adenilson de Lima Luna e Nauara Sousa de Lima',
    spouse1: { name: 'Adenilson de Lima Luna' },
    spouse2: { name: 'Nauara Sousa de Lima' },
    active: true,
  },
  {
    id: 'c2',
    names: 'Carlos e Ana',
    active: true,
  },
];

const sampleEvents: CalendarEvent[] = [
  {
    id: 'e1',
    date: '2027-01-08',
    category: 'study',
    label: 'Estudo',
    title: 'Aliança: o que Deus uniu',
    time: '19:30',
    location: 'Casa Anfitriã',
    host: 'Adenilson e Nauara',
    notes: '',
    checklist: [],
  },
  {
    id: 'e2',
    date: '2027-01-22',
    category: 'study',
    label: 'Estudo',
    title: 'Metas e propósito',
    time: '19:30',
    location: 'Casa Anfitriã',
    host: 'Carlos e Ana',
    notes: '',
    checklist: [],
  },
];

const sampleAttendance: AttendanceMap = {
  e1: {
    eventId: 'e1',
    presentCoupleIds: ['c1', 'c2'],
    coupleStatuses: { c1: 'present', c2: 'partial' },
    partialNotes: { c2: 'Somente Carlos presente' },
    guests: [
      { id: 'g1', name: 'Pedro', broughtByCoupleId: 'c1', broughtByGroup: 'GP Aliança', attended: true },
    ],
    visitorsCount: 1,
    completed: true,
  },
  e2: {
    eventId: 'e2',
    presentCoupleIds: ['c1'],
    coupleStatuses: { c1: 'present', c2: 'absent' },
    visitorsCount: 0,
    completed: true,
  },
};

test('presenceMatrixMath cycles presence statuses in predictable 1-tap order', () => {
  assert.equal(cyclePresenceStatus('absent'), 'present');
  assert.equal(cyclePresenceStatus('present'), 'partial');
  assert.equal(cyclePresenceStatus('partial'), 'absent');
});

test('presenceMatrixMath filters couples by search query and meeting status', () => {
  const onlyPartial = filterCouplesForAttendance(
    sampleCouples,
    sampleAttendance.e1,
    'partial',
    ''
  );
  assert.equal(onlyPartial.length, 1);
  assert.equal(onlyPartial[0].id, 'c2');

  const searchShort = filterCouplesForAttendance(
    sampleCouples,
    sampleAttendance.e1,
    'all',
    'nauara'
  );
  assert.equal(searchShort.length, 1);
  assert.equal(searchShort[0].id, 'c1');

  const withGuests = filterCouplesForAttendance(
    sampleCouples,
    sampleAttendance.e1,
    'guests',
    ''
  );
  assert.equal(withGuests.length, 1);
  assert.equal(withGuests[0].id, 'c1');

  const onlyAbsent = filterCouplesForAttendance(
    sampleCouples,
    sampleAttendance.e2,
    'absent',
    ''
  );
  assert.equal(onlyAbsent.length, 1);
  assert.equal(onlyAbsent[0].id, 'c2');
});

test('presenceMatrixMath builds accurate monthly presence matrix rows with rates and points', () => {
  const rows = buildMonthlyPresenceMatrix(
    sampleCouples,
    sampleEvents,
    sampleAttendance,
    DEFAULT_LOYALTY_CONFIG
  );

  assert.equal(rows.length, 2);

  const c1 = rows[0];
  assert.equal(c1.shortName, 'Adenilson e Nauara');
  assert.equal(c1.attendedCount, 2);
  assert.equal(c1.monthRate, 100);
  // e1: 1 presence + 1 guest = 2 pts; e2: 1 presence = 1 pt -> 3 pts
  assert.equal(c1.monthPoints, 3);
  assert.equal(c1.cells[0].guestCount, 1);

  const c2 = rows[1];
  assert.equal(c2.shortName, 'Carlos e Ana');
  assert.equal(c2.partialCount, 1);
  assert.equal(c2.absentCount, 1);
  assert.equal(c2.monthRate, 50);
  assert.equal(c2.cells[0].hasPartialNote, true);
  assert.equal(c2.cells[1].status, 'absent');
});

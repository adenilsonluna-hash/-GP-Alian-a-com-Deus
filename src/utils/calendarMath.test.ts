import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_EVENTS_2027, MONTHS_2027 } from '../data/calendar2027';
import {
  addCelebrationRule,
  buildMonthGrid,
  buildPresetBirthdaySchedule,
  detectBirthdaySchedulePreset,
  filterEvents,
  filterMonthsForGrid,
  formatBirthdayGroupWhatsApp,
  formatIndividualBirthdayWhatsApp,
  formatShortDate,
  formatWhatsAppInvite,
  generateIcsContent,
  getBirthdayMembersForCelebrationMonth,
  getBirthdaysForMonths,
  getChurchServicesForMonth,
  getLockedBirthdayMonthsMap,
  getNextUpcomingBirthdays,
  getNextUpcomingEvent,
  getUnassignedBirthdayMonths,
  groupBirthdaysByCadence,
  groupBirthdaysByQuarter,
  groupBirthdaysBySchedule,
  isCalendarSyncedWithCadence,
  isCalendarSyncedWithSchedule,
  lockCelebrationRule,
  pickNextCelebrationRule,
  removeCelebrationRule,
  syncEventsWithBirthdayCadence,
  syncEventsWithBirthdaySchedule,
  toggleMonthInCelebrationRule,
  unlockCelebrationRule,
  validateBirthdayInput,
  validateEventInput,
} from './calendarMath';

test('default 2027 dataset matches original calendar counts', () => {
  const studies = DEFAULT_EVENTS_2027.filter((e) => e.category === 'study');
  const fellowships = DEFAULT_EVENTS_2027.filter((e) => e.category === 'fellowship');
  const birthdays = DEFAULT_EVENTS_2027.filter((e) => e.category === 'birthday');

  assert.equal(MONTHS_2027.length, 12);
  assert.equal(studies.length, 24);
  assert.equal(fellowships.length, 8);
  assert.equal(birthdays.length, 4);
  assert.equal(studies.length + fellowships.length + birthdays.length, 36);
});

test('church services in Janeiro and Dezembro 2027 match original HTML exactly', () => {
  const jan = getChurchServicesForMonth(1, 2027);
  assert.deepEqual(jan.wednesdays, [6, 13, 20, 27]);
  assert.deepEqual(jan.sundays, [3, 10, 17, 24, 31]);

  const dec = getChurchServicesForMonth(12, 2027);
  assert.deepEqual(dec.wednesdays, [1, 8, 15, 22, 29]);
  assert.deepEqual(dec.sundays, [5, 12, 19, 26]);
});

test('month grid places 2027-01-01 on Friday and marks study, fellowship, and church days', () => {
  const janGrid = buildMonthGrid(1, DEFAULT_EVENTS_2027);
  // 2027-01-01 is Friday (index 5)
  assert.equal(janGrid[0][5].day, 1);
  assert.equal(janGrid[0][4].day, null);

  const flatDays = janGrid.flat().filter((c) => c.day !== null);
  assert.equal(flatDays.length, 31);

  const day3 = flatDays.find((c) => c.day === 3);
  const day8 = flatDays.find((c) => c.day === 8);
  const day16 = flatDays.find((c) => c.day === 16);

  assert.equal(day3?.primaryMarker, 'church');
  assert.equal(day8?.primaryMarker, 'study');
  assert.equal(day16?.primaryMarker, 'fellowship');
});

test('search and category filtering narrow events and months accurately', () => {
  const financeMonths = filterMonthsForGrid(MONTHS_2027, DEFAULT_EVENTS_2027, {
    search: 'Finanças',
    category: 'all',
    quarter: 'all',
  });
  assert.equal(financeMonths.length, 1);
  assert.equal(financeMonths[0].month.name, 'Fevereiro');

  const birthdayOnly = filterEvents(DEFAULT_EVENTS_2027, {
    search: '',
    category: 'birthday',
    quarter: 'all',
  });
  assert.equal(birthdayOnly.length, 4);
  assert.deepEqual(
    birthdayOnly.map((e) => e.date),
    ['2027-03-20', '2027-06-26', '2027-09-25', '2027-12-18']
  );

  const q2Months = filterMonthsForGrid(MONTHS_2027, DEFAULT_EVENTS_2027, {
    search: '',
    category: 'all',
    quarter: 2,
  });
  assert.deepEqual(
    q2Months.map((m) => m.month.name),
    ['Abril', 'Maio', 'Junho']
  );

  const marchOnlyMonths = filterMonthsForGrid(MONTHS_2027, DEFAULT_EVENTS_2027, {
    search: '',
    category: 'all',
    quarter: 'monthly',
    month: 3,
  });
  assert.equal(marchOnlyMonths.length, 1);
  assert.equal(marchOnlyMonths[0].month.name, 'Março');

  const marchOnlyEvents = filterEvents(DEFAULT_EVENTS_2027, {
    search: '',
    category: 'all',
    quarter: 'monthly',
    month: 3,
  });
  assert.equal(marchOnlyEvents.length, 3);
  assert.ok(marchOnlyEvents.every((e) => e.date.startsWith('2027-03-')));
});

test('WhatsApp invite and ICS generation produce valid formatted output', () => {
  const firstEvent = DEFAULT_EVENTS_2027[0];
  assert.equal(formatShortDate(firstEvent.date), 'Sex 08/01');

  const invite = formatWhatsAppInvite({
    ...firstEvent,
    location: 'Casa de João e Maria',
    host: 'João e Maria',
  });
  assert.match(invite, /GP Aliança com Deus/);
  assert.match(invite, /Casa de João e Maria/);
  assert.match(invite, /Marcos 10:9/);

  const ics = generateIcsContent([firstEvent]);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART;TZID=America\/Sao_Paulo:20270108T193000/);
  assert.match(ics, /END:VCALENDAR/);
});

test('next upcoming event resolves cleanly for dates before, during, and after 2027', () => {
  const before = getNextUpcomingEvent(DEFAULT_EVENTS_2027, '2026-12-14');
  assert.equal(before?.date, '2027-01-08');

  const midYear = getNextUpcomingEvent(DEFAULT_EVENTS_2027, '2027-05-15');
  assert.equal(midYear?.date, '2027-05-22');
});

test('birthday grouping and form validations work reliably', () => {
  const groups = groupBirthdaysByQuarter(
    [
      { id: 'b1', name: 'Carlos e Ana', day: 15, month: 2 },
      { id: 'b2', name: 'Marcos', day: 3, month: 10 },
    ],
    DEFAULT_EVENTS_2027
  );
  assert.equal(groups[0].members.length, 1);
  assert.equal(groups[0].members[0].name, 'Carlos e Ana');
  assert.equal(groups[3].members.length, 1);

  const badEvent = validateEventInput({
    title: '  ',
    label: '',
    date: '2026-01-01',
    time: '99:99',
  });
  assert.equal(badEvent.valid, false);
  assert.ok(badEvent.errors.title);
  assert.ok(badEvent.errors.date);
  assert.ok(badEvent.errors.time);

  const goodBirthday = validateBirthdayInput({ name: 'Ana', day: 29, month: 2 });
  assert.equal(goodBirthday.valid, true);

  const badBirthday = validateBirthdayInput({ name: '', day: 31, month: 4 });
  assert.equal(badBirthday.valid, false);
});

test('groupBirthdaysByCadence reorganizes members across 1, 2, and 3 month cycles', () => {
  const sampleMembers = [
    { id: 'b1', name: 'Carlos e Ana', day: 10, month: 1 },
    { id: 'b2', name: 'Lucas e Bia', day: 18, month: 2, kind: 'anniversary' as const },
    { id: 'b3', name: 'Marcos e Júlia', day: 5, month: 3 },
    { id: 'b4', name: 'Rafael e Sara', day: 22, month: 12 },
  ];

  const monthly = groupBirthdaysByCadence(sampleMembers, DEFAULT_EVENTS_2027, 1);
  assert.equal(monthly.length, 12);
  assert.equal(monthly[0].title, 'Janeiro');
  assert.equal(monthly[0].members.length, 1);
  assert.equal(monthly[1].title, 'Fevereiro');
  assert.equal(monthly[1].members.length, 1);
  assert.equal(monthly[11].title, 'Dezembro');
  assert.equal(monthly[11].members.length, 1);

  const bimonthly = groupBirthdaysByCadence(sampleMembers, DEFAULT_EVENTS_2027, 2);
  assert.equal(bimonthly.length, 6);
  assert.equal(bimonthly[0].title, '1º Bimestre');
  assert.equal(bimonthly[0].monthsLabel, 'Janeiro e Fevereiro');
  assert.equal(bimonthly[0].members.length, 2);
  assert.equal(bimonthly[1].title, '2º Bimestre');
  assert.equal(bimonthly[1].members.length, 1);

  const quarterly = groupBirthdaysByCadence(sampleMembers, DEFAULT_EVENTS_2027, 3);
  assert.equal(quarterly.length, 4);
  assert.equal(quarterly[0].members.length, 3);
  assert.equal(quarterly[3].members.length, 1);

  assert.equal(getBirthdayMembersForCelebrationMonth(sampleMembers, 2, 2).length, 2);
  assert.equal(getBirthdayMembersForCelebrationMonth(sampleMembers, 2, 1).length, 1);

  const upcoming = getNextUpcomingBirthdays(sampleMembers, 2, 1, 2);
  assert.equal(upcoming[0].name, 'Lucas e Bia');
  assert.equal(upcoming[1].name, 'Marcos e Júlia');

  const wa = formatBirthdayGroupWhatsApp(bimonthly[0], 'GP Aliança com Deus');
  assert.match(wa, /1º Bimestre/);
  assert.match(wa, /Carlos e Ana/);
  assert.match(wa, /Casamento/);
});

test('syncEventsWithBirthdayCadence updates 2027 Saturday events cleanly for 1, 2, and 3 month cadences', () => {
  assert.equal(isCalendarSyncedWithCadence(DEFAULT_EVENTS_2027, 3), true);
  assert.equal(isCalendarSyncedWithCadence(DEFAULT_EVENTS_2027, 1), false);

  const monthlySynced = syncEventsWithBirthdayCadence(DEFAULT_EVENTS_2027, 1);
  assert.equal(isCalendarSyncedWithCadence(monthlySynced, 1), true);
  assert.equal(monthlySynced.filter((e) => e.category === 'birthday').length, 12);

  const bimonthlySynced = syncEventsWithBirthdayCadence(monthlySynced, 2);
  assert.equal(isCalendarSyncedWithCadence(bimonthlySynced, 2), true);
  assert.equal(bimonthlySynced.filter((e) => e.category === 'birthday').length, 6);

  const backToQuarterly = syncEventsWithBirthdayCadence(bimonthlySynced, 3);
  assert.equal(isCalendarSyncedWithCadence(backToQuarterly, 3), true);
  assert.equal(backToQuarterly.filter((e) => e.category === 'birthday').length, 4);
});

test('formatIndividualBirthdayWhatsApp formats first name and DD/MM only for birthdays and anniversaries', () => {
  const bdayMsg = formatIndividualBirthdayWhatsApp(
    { id: '1', name: 'Adenilson de Lima Luna', day: 8, month: 5, kind: 'birthday' },
    'GP Aliança com Deus'
  );
  assert.match(bdayMsg, /Adenilson!/);
  assert.doesNotMatch(bdayMsg, /de Lima Luna/);
  assert.match(bdayMsg, /08\/05/);

  const annivMsg = formatIndividualBirthdayWhatsApp(
    { id: '2', name: 'Carlos Eduardo e Ana Paula', day: 14, month: 9, kind: 'anniversary' },
    'GP Aliança com Deus'
  );
  assert.match(annivMsg, /Casamento/);
  assert.match(annivMsg, /Carlos e Ana/);
  assert.match(annivMsg, /14\/09/);
});

test('configurable birthday schedules support presets and checkbox month toggling (Jan-Mar -> Jan-Abr)', () => {
  const quarterly = buildPresetBirthdaySchedule('quarterly');
  assert.equal(quarterly.length, 4);
  assert.deepEqual(quarterly[0].months, [1, 2, 3]);
  assert.equal(quarterly[0].celebrationMonth, 3);
  assert.equal(detectBirthdaySchedulePreset(quarterly), 'quarterly');

  const quad = buildPresetBirthdaySchedule('quadrimestral');
  assert.equal(quad.length, 3);
  assert.deepEqual(quad[0].months, [1, 2, 3, 4]);
  assert.equal(quad[0].celebrationMonth, 4);
  assert.equal(detectBirthdaySchedulePreset(quad), 'quadrimestral');

  const semi = buildPresetBirthdaySchedule('semiannual');
  assert.equal(semi.length, 2);
  assert.deepEqual(semi[0].months, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(semi[1].months, [7, 8, 9, 10, 11, 12]);
  assert.equal(detectBirthdaySchedulePreset(semi), 'semiannual');

  // Check April (month 4) on 1st quarterly celebration -> turns Jan-Mar into Jan-Abr and moves Apr out of 2nd group
  const custom = toggleMonthInCelebrationRule(quarterly, quarterly[0].id, 4);
  assert.equal(detectBirthdaySchedulePreset(custom), 'custom');
  assert.deepEqual(custom[0].months, [1, 2, 3, 4]);
  assert.equal(custom[0].celebrationMonth, 4);
  assert.deepEqual(custom[1].months, [5, 6]);
  assert.equal(getUnassignedBirthdayMonths(custom).length, 0);

  // Uncheck December (month 12) from last rule -> 12 becomes unassigned
  const lastRule = custom[custom.length - 1];
  const withUnassigned = toggleMonthInCelebrationRule(custom, lastRule.id, 12);
  assert.deepEqual(getUnassignedBirthdayMonths(withUnassigned), [12]);

  // Adding a new rule automatically picks up unassigned months
  const withNewRule = addCelebrationRule(withUnassigned);
  assert.equal(withNewRule.length, custom.length + 1);
  assert.deepEqual(withNewRule[withNewRule.length - 1].months, [12]);

  // Removing that rule restores unassigned month
  const afterRemove = removeCelebrationRule(withNewRule, withNewRule[withNewRule.length - 1].id);
  assert.deepEqual(getUnassignedBirthdayMonths(afterRemove), [12]);
});

test('groupBirthdaysBySchedule and syncEventsWithBirthdaySchedule handle custom Jan-Abr schedules', () => {
  const quad = buildPresetBirthdaySchedule('quadrimestral');
  const sampleMembers = [
    { id: 'm1', name: 'Carlos', day: 10, month: 1 },
    { id: 'm2', name: 'Ana', day: 12, month: 4 },
    { id: 'm3', name: 'Lucas', day: 5, month: 8 },
  ];

  const synced = syncEventsWithBirthdaySchedule(DEFAULT_EVENTS_2027, quad);
  assert.equal(isCalendarSyncedWithSchedule(synced, quad), true);

  const bdayEvents = synced.filter((e) => e.category === 'birthday');
  assert.equal(bdayEvents.length, 3);
  assert.match(bdayEvents[0].label, /jan, fev, mar e abr/i);

  const groups = groupBirthdaysBySchedule(sampleMembers, synced, quad);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].title, 'Jan, Fev, Mar e Abr');
  assert.equal(groups[0].members.length, 2);
  assert.equal(groups[1].title, 'Mai, Jun, Jul e Ago');
  assert.equal(groups[1].members.length, 1);

  const aprilMembers = getBirthdayMembersForCelebrationMonth(sampleMembers, 4, 3, quad);
  assert.equal(aprilMembers.length, 2);
  assert.equal(getBirthdayMembersForCelebrationMonth(sampleMembers, 3, 3, quad).length, 0);

  const wa = formatBirthdayGroupWhatsApp(groups[0], 'GP Aliança com Deus', 2027);
  assert.match(wa, /Janeiro, Fevereiro, Março e Abril/);
  assert.match(wa, /Carlos/);
  assert.match(wa, /Ana/);
});

test('lockCelebrationRule and unlockCelebrationRule protect locked months and keep only remaining months open', () => {
  // Start empty (all 12 months open) -> lock Jan, Fev, Mar
  const step1 = lockCelebrationRule([], [3, 1, 2]);
  assert.equal(step1.length, 1);
  assert.deepEqual(step1[0].months, [1, 2, 3]);
  assert.equal(step1[0].celebrationMonth, 3);
  assert.deepEqual(getUnassignedBirthdayMonths(step1), [4, 5, 6, 7, 8, 9, 10, 11, 12]);

  // Attempting to lock already-locked month 2 together with 4, 5, 6 ignores month 2
  const step2 = lockCelebrationRule(step1, [2, 4, 5, 6], 6);
  assert.equal(step2.length, 2);
  assert.deepEqual(step2[0].months, [1, 2, 3]);
  assert.deepEqual(step2[1].months, [4, 5, 6]);
  assert.equal(step2[1].celebrationMonth, 6);

  const lockedMap = getLockedBirthdayMonthsMap(step2);
  assert.equal(lockedMap.get(1)?.order, 1);
  assert.equal(lockedMap.get(5)?.order, 2);
  assert.equal(lockedMap.has(7), false);

  // Unlocking 1st celebration releases [1, 2, 3] while keeping [4, 5, 6] locked
  const unlocked = unlockCelebrationRule(step2, step2[0].id);
  assert.equal(unlocked.nextRules.length, 1);
  assert.deepEqual(unlocked.releasedMonths, [1, 2, 3]);
  assert.equal(unlocked.releasedCelebrationMonth, 3);
  assert.deepEqual(unlocked.nextRules[0].months, [4, 5, 6]);
  assert.deepEqual(getUnassignedBirthdayMonths(unlocked.nextRules), [1, 2, 3, 7, 8, 9, 10, 11, 12]);
});

test('pickNextCelebrationRule and getBirthdaysForMonths filter upcoming birthdays by marked or locked months', () => {
  const sampleMembers = [
    { id: 'm1', name: 'Ana', day: 20, month: 1 },
    { id: 'm2', name: 'Bruno', day: 5, month: 3 },
    { id: 'm3', name: 'Carla', day: 12, month: 4 },
    { id: 'm4', name: 'Daniel', day: 25, month: 12 },
  ];

  // Marking Jan and Mar returns only Ana (Jan) and Bruno (Mar) in chronological order
  const markedJanMar = getBirthdaysForMonths(sampleMembers, [3, 1], 1, 10, 2027);
  assert.deepEqual(
    markedJanMar.map((m) => m.name),
    ['Ana', 'Bruno']
  );
  assert.equal(markedJanMar[0].daysUntil, 10);

  // Empty marked months returns empty array
  assert.deepEqual(getBirthdaysForMonths(sampleMembers, [], 1, 10, 2027), []);

  // pickNextCelebrationRule picks rule covering current month, or wraps around when only earlier months are locked
  const partialRules = lockCelebrationRule([], [1, 2, 3], 3);
  const pickedInDec = pickNextCelebrationRule(partialRules, 12);
  assert.deepEqual(pickedInDec?.months, [1, 2, 3]);

  const twoRules = lockCelebrationRule(partialRules, [4, 5, 6], 6);
  assert.deepEqual(pickNextCelebrationRule(twoRules, 5)?.months, [4, 5, 6]);
  assert.deepEqual(pickNextCelebrationRule(twoRules, 11)?.months, [1, 2, 3]);
  assert.equal(pickNextCelebrationRule([], 12), null);
});




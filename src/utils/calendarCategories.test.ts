import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { BirthdayMember, CalendarEvent } from '../types/calendar';
import {
  DEFAULT_CALENDAR_CATEGORIES,
  addCalendarCategory,
  clampIsoDateToYear,
  cloneDefaultCalendarCategories,
  countEventsByCategory,
  createDefaultCalendarAdminFilter,
  deleteCalendarCategory,
  getActiveLegendCategories,
  getBirthdaysOnMonthDay,
  getEventsOnIsoDate,
  getLegendSampleDay,
  getReadableTextColor,
  getSelectableEventCategories,
  getWeekDatesForIso,
  hexToRgbTuple,
  isChurchServiceIsoDate,
  normalizeCalendarAdminFilter,
  normalizeCalendarCategories,
  resolveCategoryConfig,
  resolveEffectiveCalendarFilter,
  stepIsoDateByDays,
  toggleCalendarCategoryActive,
  updateCalendarCategory,
} from './calendarCategories';
import { filterMonthsForGrid, getCategoryDisplayName, getPrimaryMarker } from './calendarMath';
import { MONTHS_2027 } from '../data/calendar2027';

test('default legend categories match updated specification (no Confraternização, green-bordered Culto)', () => {
  const defaults = cloneDefaultCalendarCategories();
  assert.equal(defaults.length, 3);

  const study = defaults.find((c) => c.id === 'study');
  const birthday = defaults.find((c) => c.id === 'birthday');
  const church = defaults.find((c) => c.id === 'church');
  const fellowship = defaults.find((c) => c.id === 'fellowship');

  assert.equal(study?.name, 'Reunião de Casais');
  assert.equal(birthday?.name, 'Aniversariantes');
  assert.equal(church?.name, 'Culto na Igreja');
  assert.equal(church?.color, '#1e7f46');
  assert.equal(church?.indicatorStyle, 'outline');
  assert.equal(church?.isVirtual, true);
  assert.equal(fellowship, undefined);
});

test('normalizeCalendarCategories migrates legacy study name and strips deprecated fellowship from legend', () => {
  const normalized = normalizeCalendarCategories([
    {
      id: 'study',
      name: 'Estudo de Casais',
      icon: 'book-open',
      color: '#ff9a1f',
      indicatorStyle: 'solid',
      active: true,
      order: 0,
    },
    {
      id: 'fellowship',
      name: 'Confraternização',
      icon: 'coffee',
      color: '#ff9a1f',
      indicatorStyle: 'outline',
      active: true,
      order: 1,
    },
  ]);

  assert.equal(normalized.find((c) => c.id === 'study')?.name, 'Reunião de Casais');
  assert.equal(normalized.find((c) => c.id === 'fellowship'), undefined);
  assert.ok(normalized.find((c) => c.id === 'birthday'));
  assert.ok(normalized.find((c) => c.id === 'church'));
});

test('legacy fellowship events remain intact and resolve cleanly without breaking display', () => {
  const legacyEvent = DEFAULT_EVENTS_2027.find((e) => e.category === 'fellowship');
  assert.ok(legacyEvent);
  const resolved = resolveCategoryConfig(legacyEvent.category, DEFAULT_CALENDAR_CATEGORIES);
  assert.equal(resolved.id, 'study');
  assert.equal(resolved.name, 'Reunião de Casais');
  assert.equal(getCategoryDisplayName('fellowship', DEFAULT_CALENDAR_CATEGORIES), 'Reunião de Casais');
});

test('addCalendarCategory creates unique custom category and blocks duplicate/empty names', () => {
  const base = cloneDefaultCalendarCategories();
  const empty = addCalendarCategory(base, {
    name: '   ',
    icon: 'flame',
    color: '#7c3aed',
    indicatorStyle: 'solid',
  });
  assert.equal(empty.ok, false);

  const created = addCalendarCategory(base, {
    name: 'Oração das Famílias',
    subtitle: 'Intercessão mensal',
    icon: 'flame',
    color: '#7c3aed',
    indicatorStyle: 'outline',
  });
  assert.equal(created.ok, true);
  assert.ok(created.created);
  assert.equal(created.categories.length, 4);
  assert.equal(created.created.isSystem, false);
  assert.equal(created.created.color, '#7c3aed');
  assert.equal(created.created.indicatorStyle, 'outline');

  const duplicate = addCalendarCategory(created.categories, {
    name: 'oração das famílias',
    icon: 'heart',
    color: '#2563eb',
    indicatorStyle: 'solid',
  });
  assert.equal(duplicate.ok, false);
});

test('updateCalendarCategory and toggleCalendarCategoryActive work and prevent disabling all selectable categories', () => {
  let cats = cloneDefaultCalendarCategories();
  const edited = updateCalendarCategory(cats, 'study', {
    name: 'Reunião de Casais GP',
    color: '#2563eb',
    icon: 'heart',
  });
  assert.equal(edited.ok, true);
  cats = edited.categories;
  assert.equal(cats.find((c) => c.id === 'study')?.name, 'Reunião de Casais GP');
  assert.equal(cats.find((c) => c.id === 'study')?.color, '#2563eb');
  assert.equal(getCategoryDisplayName('study', cats), 'Reunião de Casais GP');

  // Toggle birthday off (study still active -> allowed)
  const offBday = toggleCalendarCategoryActive(cats, 'birthday');
  assert.equal(offBday.ok, true);
  assert.equal(getActiveLegendCategories(offBday.categories).some((c) => c.id === 'birthday'), false);

  // Attempting to disable last remaining selectable category ('study') must be rejected
  const offStudy = toggleCalendarCategoryActive(offBday.categories, 'study');
  assert.equal(offStudy.ok, false);
  assert.equal(getSelectableEventCategories(offBday.categories).length, 1);
});

test('deleteCalendarCategory blocks system categories, requires reassignment when linked, and preserves events', () => {
  const base = cloneDefaultCalendarCategories();
  const added = addCalendarCategory(base, {
    name: 'Retiro de Casais',
    icon: 'sun',
    color: '#0d9488',
    indicatorStyle: 'solid',
  });
  assert.ok(added.created);
  const customId = added.created.id;

  // System category cannot be deleted
  const delSys = deleteCalendarCategory(added.categories, DEFAULT_EVENTS_2027, 'study');
  assert.equal(delSys.ok, false);

  // Custom category with 0 events deletes immediately
  const delEmpty = deleteCalendarCategory(added.categories, DEFAULT_EVENTS_2027, customId);
  assert.equal(delEmpty.ok, true);
  assert.equal(delEmpty.categories.length, 3);

  // Custom category with linked event requires reassignment target
  const customEvent: CalendarEvent = {
    ...DEFAULT_EVENTS_2027[0],
    id: 'evt-custom-retiro',
    date: '2027-07-10',
    category: customId,
    label: 'Retiro',
    title: 'Retiro Anual de Casais',
  };
  const eventsWithCustom = [...DEFAULT_EVENTS_2027, customEvent];
  assert.equal(countEventsByCategory(eventsWithCustom, customId), 1);
  assert.equal(getPrimaryMarker([customEvent], false, true), customId);

  const blocked = deleteCalendarCategory(added.categories, eventsWithCustom, customId);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.requiresReassignment, true);
  assert.equal(blocked.linkedCount, 1);

  // Deleting with valid reassignment target moves event safely without losing it
  const reassigned = deleteCalendarCategory(
    added.categories,
    eventsWithCustom,
    customId,
    'study'
  );
  assert.equal(reassigned.ok, true);
  assert.equal(reassigned.reassignedCount, 1);
  assert.equal(reassigned.categories.some((c) => c.id === customId), false);
  const preservedEvt = reassigned.events.find((e) => e.id === 'evt-custom-retiro');
  assert.ok(preservedEvt);
  assert.equal(preservedEvt.category, 'study');
});

test('week, day, year clamp, church service, and member birthday helpers are exact', () => {
  // 2027-01-15 is a Friday (dow 5), so Sun..Sat is 2027-01-10 .. 2027-01-16
  const week = getWeekDatesForIso('2027-01-15');
  assert.deepEqual(week, [
    '2027-01-10',
    '2027-01-11',
    '2027-01-12',
    '2027-01-13',
    '2027-01-14',
    '2027-01-15',
    '2027-01-16',
  ]);

  assert.equal(stepIsoDateByDays('2027-01-31', 1), '2027-02-01');
  assert.equal(stepIsoDateByDays('2027-03-01', -1), '2027-02-28');
  assert.equal(clampIsoDateToYear('2028-02-29', 2027), '2027-02-28');

  assert.equal(isChurchServiceIsoDate('2027-01-10'), true); // Sunday
  assert.equal(isChurchServiceIsoDate('2027-01-13'), true); // Wednesday
  assert.equal(isChurchServiceIsoDate('2027-01-15'), false); // Friday

  const firstEventDate = DEFAULT_EVENTS_2027[0].date;
  const evts = getEventsOnIsoDate(DEFAULT_EVENTS_2027, firstEventDate);
  assert.ok(evts.length >= 1);

  const members: BirthdayMember[] = [
    { id: 'b1', name: 'Carlos', day: 15, month: 1 },
    { id: 'b2', name: 'Ana', day: 15, month: 1 },
    { id: 'b3', name: 'João', day: 16, month: 1 },
  ];
  const matched = getBirthdaysOnMonthDay(members, 1, 15);
  assert.deepEqual(
    matched.map((m) => m.name),
    ['Ana', 'Carlos']
  );

  assert.equal(getReadableTextColor('#ff9a1f'), '#000000');
  assert.equal(getReadableTextColor('#1e7f46'), '#ffffff');
});

test('centralized calendar admin filter defaults to disabled (all 12 months and authorized events visible)', () => {
  const defaults = createDefaultCalendarAdminFilter();
  assert.equal(defaults.enabled, false);
  assert.equal(defaults.displayMode, 'annual');
  assert.equal(defaults.category, 'all');
  assert.equal(defaults.quarter, 'all');

  // Even if filter values are stored while disabled, effective filter shows all authorized events
  const disabledWithValues = normalizeCalendarAdminFilter({
    enabled: false,
    category: 'birthday',
    quarter: 1,
    month: 3,
    search: 'aniversario',
    displayMode: 'annual',
  });
  const effectiveOff = resolveEffectiveCalendarFilter(disabledWithValues);
  assert.deepEqual(effectiveOff, {
    search: '',
    category: 'all',
    quarter: 'all',
    month: 1,
  });
  const visibleMonthsOff = filterMonthsForGrid(MONTHS_2027, DEFAULT_EVENTS_2027, effectiveOff);
  assert.equal(visibleMonthsOff.length, 12);

  // When admin explicitly enables the filter in Painel do Guia, effective filter applies cleanly
  const enabledFilter = normalizeCalendarAdminFilter({
    enabled: true,
    category: 'study',
    quarter: 1,
    month: 2,
    search: '',
    displayMode: 'annual',
  });
  const effectiveOn = resolveEffectiveCalendarFilter(enabledFilter);
  assert.equal(effectiveOn.category, 'study');
  assert.equal(effectiveOn.quarter, 1);
  const visibleMonthsOn = filterMonthsForGrid(MONTHS_2027, DEFAULT_EVENTS_2027, effectiveOn);
  assert.equal(visibleMonthsOn.length, 3);
  assert.deepEqual(
    visibleMonthsOn.map((m) => m.month.month),
    [1, 2, 3]
  );

  // Invalid inputs sanitize safely
  const sanitized = normalizeCalendarAdminFilter({
    enabled: true,
    quarter: 99,
    month: 42,
    displayMode: 'invalid',
  });
  assert.equal(sanitized.quarter, 'all');
  assert.equal(sanitized.month, 1);
  assert.equal(sanitized.displayMode, 'annual');
});

test('shared legend sample day and hex RGB helpers keep Aniversariantes consistent across all views', () => {
  const defaults = cloneDefaultCalendarCategories();
  const study = defaults.find((c) => c.id === 'study')!;
  const birthday = defaults.find((c) => c.id === 'birthday')!;
  const church = defaults.find((c) => c.id === 'church')!;

  assert.equal(getLegendSampleDay(study, 0), '15');
  assert.equal(getLegendSampleDay(birthday, 1), '20');
  assert.equal(getLegendSampleDay(church, 2), '07');
  assert.equal(birthday.indicatorStyle, 'ring');
  assert.deepEqual(hexToRgbTuple(birthday.color), [255, 154, 31]);
  assert.deepEqual(hexToRgbTuple('#db2777'), [219, 39, 119]);
});

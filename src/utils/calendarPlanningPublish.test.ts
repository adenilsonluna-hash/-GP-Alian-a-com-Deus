import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AttendanceMap, CalendarEvent } from '../types/calendar';
import {
  applyCalendarPublishPlan,
  computeCalendarPublishDiff,
  detectEventPendingFields,
  getPublishPeriodRange,
  isIsoInPublishPeriod,
  isProtectedCompletedActivity,
} from './calendarPlanningPublish';

function makeEvent(overrides: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: overrides.id ?? 'evt-1',
    date: overrides.date ?? '2027-03-12',
    time: overrides.time ?? '20:00',
    label: overrides.label ?? 'Estudo GP',
    title: overrides.title ?? 'Estudo de Casais',
    category: overrides.category ?? 'study',
    location: overrides.location ?? 'Casa dos Anfitriões',
    host: overrides.host ?? 'João e Maria',
    minister: overrides.minister ?? 'Guilherme e Amanda',
    notes: overrides.notes ?? '',
    checklist: overrides.checklist ?? [],
    status: overrides.status ?? 'planejada',
    ...overrides,
  };
}

describe('calendarPlanningPublish', () => {
  it('computes accurate publish period date ranges for all 5 period modes', () => {
    const monthRange = getPublishPeriodRange({ periodType: 'month', year: 2027, month: 2 });
    assert.equal(monthRange.startDate, '2027-02-01');
    assert.equal(monthRange.endDate, '2027-02-28');

    const quarterRange = getPublishPeriodRange({ periodType: 'quarter', year: 2027, quarter: 2 });
    assert.equal(quarterRange.startDate, '2027-04-01');
    assert.equal(quarterRange.endDate, '2027-06-30');

    const semRange = getPublishPeriodRange({ periodType: 'semester', year: 2027, semester: 2 });
    assert.equal(semRange.startDate, '2027-07-01');
    assert.equal(semRange.endDate, '2027-12-31');

    const yearRange = getPublishPeriodRange({ periodType: 'year', year: 2027 });
    assert.equal(yearRange.startDate, '2027-01-01');
    assert.equal(yearRange.endDate, '2027-12-31');

    const customRange = getPublishPeriodRange({
      periodType: 'custom',
      year: 2027,
      startDate: '2027-05-20',
      endDate: '2027-05-01',
    });
    assert.equal(customRange.startDate, '2027-05-01');
    assert.equal(customRange.endDate, '2027-05-20');
    assert.equal(
      isIsoInPublishPeriod('2027-05-10', {
        periodType: 'custom',
        year: 2027,
        startDate: '2027-05-01',
        endDate: '2027-05-20',
      }),
      true
    );
    assert.equal(
      isIsoInPublishPeriod('2027-06-01', {
        periodType: 'custom',
        year: 2027,
        startDate: '2027-05-01',
        endDate: '2027-05-20',
      }),
      false
    );
  });

  it('detects pending fields and protected completed activities accurately', () => {
    const incomplete = makeEvent({
      id: 'evt-inc',
      category: 'study',
      time: '',
      host: '',
      location: '',
      minister: '',
      conductor: '',
    });
    const pending = detectEventPendingFields(incomplete);
    assert.ok(pending.includes('Horário'));
    assert.ok(pending.includes('Local ou Anfitrião'));
    assert.ok(pending.includes('Responsável / Ministração'));

    const evtWithAttendance = makeEvent({ id: 'evt-done', status: 'planejada' });
    const attendance: AttendanceMap = {
      'evt-done': {
        eventId: 'evt-done',
        completed: true,
        presentCoupleIds: ['c-1'],
        visitorsCount: 0,
      },
    };
    assert.equal(isProtectedCompletedActivity(evtWithAttendance, attendance), true);
    assert.equal(isProtectedCompletedActivity(incomplete, attendance), false);
  });

  it('computes diff with added, modified, removed, conflicts, duplicates, and protected completed removals', () => {
    const evtUnchanged = makeEvent({ id: 'evt-1', date: '2027-04-02', title: 'Estudo 1' });
    const evtModifiedBefore = makeEvent({
      id: 'evt-2',
      date: '2027-04-16',
      title: 'Estudo 2',
      host: 'Casal A',
    });
    const evtModifiedAfter = makeEvent({
      id: 'evt-2',
      date: '2027-04-16',
      title: 'Estudo 2 Revisado',
      host: 'Casal B',
    });
    const evtRemovedPlanned = makeEvent({
      id: 'evt-3',
      date: '2027-04-23',
      title: 'Reunião Cancelada',
    });
    const evtProtectedCompleted = makeEvent({
      id: 'evt-4',
      date: '2027-04-09',
      title: 'Encontro já realizado',
      status: 'realizada',
    });
    const evtAdded = makeEvent({ id: 'evt-5', date: '2027-04-30', title: 'Novo Estudo Abril' });
    const evtConflict = makeEvent({ id: 'evt-6', date: '2027-04-30', title: 'Novo Estudo Abril' });
    const evtOutsidePeriod = makeEvent({
      id: 'evt-out',
      date: '2027-09-10',
      title: 'Encontro de Setembro',
    });

    const attendance: AttendanceMap = {
      'evt-4': {
        eventId: 'evt-4',
        completed: true,
        presentCoupleIds: ['c-1', 'c-2'],
        visitorsCount: 0,
      },
    };

    const officialEvents = [
      evtUnchanged,
      evtModifiedBefore,
      evtRemovedPlanned,
      evtProtectedCompleted,
      evtOutsidePeriod,
    ];
    const draftEvents = [
      evtUnchanged,
      evtModifiedAfter,
      evtAdded,
      evtConflict,
    ];

    const periodFilter = { periodType: 'month' as const, year: 2027, month: 4 };

    const diff = computeCalendarPublishDiff({
      draftEvents,
      officialEvents,
      attendance,
      periodFilter,
    });

    assert.equal(diff.added.length, 2);
    assert.equal(diff.modified.length, 1);
    assert.equal(diff.unchanged.length, 1);
    assert.equal(diff.removed.length, 1);
    assert.equal(diff.removed[0].id, 'evt-3');
    assert.equal(diff.protectedCompletedRemovals.length, 1);
    assert.equal(diff.protectedCompletedRemovals[0].id, 'evt-4');
    assert.equal(diff.conflicts.length, 1);
    assert.equal(diff.duplicates.length, 1);
    assert.equal(diff.hasChanges, true);

    const applied = applyCalendarPublishPlan({
      draftEvents,
      officialEvents,
      attendance,
      periodFilter,
      publishedBy: 'Guilherme (Guia)',
      nowIso: '2027-04-01T12:00:00.000Z',
    });

    const officialIds = new Set(applied.nextOfficialEvents.map((e) => e.id));
    assert.equal(officialIds.has('evt-out'), true);
    assert.equal(officialIds.has('evt-4'), true);
    assert.equal(officialIds.has('evt-3'), false);
    assert.equal(officialIds.has('evt-5'), true);
    assert.equal(officialIds.has('evt-6'), true);

    const updatedEvt2 = applied.nextOfficialEvents.find((e) => e.id === 'evt-2');
    assert.equal(updatedEvt2?.title, 'Estudo 2 Revisado');
    assert.ok(updatedEvt2?.changeLog && updatedEvt2.changeLog.length >= 1);
    assert.match(updatedEvt2?.changeLog?.[0]?.summary ?? '', /Publicado por Guilherme/);

    assert.equal(applied.historyEntry.addedCount, 2);
    assert.equal(applied.historyEntry.modifiedCount, 1);
    assert.equal(applied.historyEntry.removedCount, 1);
    assert.equal(applied.historyEntry.protectedCompletedCount, 1);
  });
});

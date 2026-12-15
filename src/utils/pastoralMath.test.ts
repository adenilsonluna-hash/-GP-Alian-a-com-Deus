import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_EVENTS_2027 } from '../data/calendar2027';
import { AttendanceMap, BirthdayMember, GroupAction, GroupCouple } from '../types/calendar';
import { setCouplePresenceStatus } from './loyaltyMath';
import {
  DEFAULT_LEADERSHIP_CONFIG,
  buildGeneratedCalendarEvents,
  buildLeadershipMemberOptions,
  computeCoupleAttendanceInsights,
  computeGuideDashboardSummary,
  countMembersAndFamily,
  generateMeetingDates,
  generateRecurrentEventDates,
  setIndividualSpousePresence,
  syncBirthdaysFromCouples,
  upsertCoupleCareRecord,
} from './pastoralMath';

describe('pastoralMath', () => {
  it('syncs birthdays from centralized couples respecting individual Sim/Não flags without losing manual dates', () => {
    const manualExisting: BirthdayMember[] = [
      { id: 'bday-manual-1', name: 'Pastor João', day: 10, month: 4, kind: 'birthday' },
    ];

    const couples: GroupCouple[] = [
      {
        id: 'cpl-1',
        names: 'Adenilson de Lima Luna e Nauara Sousa de Lima',
        spouse1: {
          name: 'Adenilson de Lima Luna',
          birthDate: '14/05/1988',
          showBirthdayInCalendar: true,
        },
        spouse2: {
          name: 'Nauara Sousa de Lima',
          birthDate: '22/09',
          showBirthdayInCalendar: false, // Hidden from calendar!
        },
        weddingDate: '15/11/2015',
        showWeddingInCalendar: true,
        familyMembers: [
          {
            id: 'fam-1',
            name: 'Davi Luna',
            birthDate: '03/07/2019',
            relationship: 'Filho',
            showBirthdayInCalendar: true,
          },
          {
            id: 'fam-2',
            name: 'Sofia Luna',
            birthDate: '19/08',
            relationship: 'Filha',
            showBirthdayInCalendar: false, // Hidden from calendar!
          },
        ],
        active: true,
      },
    ];

    const synced = syncBirthdaysFromCouples(manualExisting, couples);
    // Manual (1) + Adenilson (1) + Wedding (1) + Davi (1) = 4 (Nauara and Sofia excluded)
    assert.equal(synced.length, 4);
    assert.ok(synced.some((b) => b.id === 'bday-manual-1'));
    assert.ok(synced.some((b) => b.name === 'Adenilson' && b.day === 14 && b.month === 5));
    assert.ok(synced.some((b) => b.name === 'Davi' && b.day === 3 && b.month === 7));
    assert.ok(
      synced.some((b) => b.kind === 'anniversary' && b.name === 'Adenilson e Nauara' && b.day === 15 && b.month === 11)
    );
    assert.equal(
      synced.some((b) => b.name === 'Nauara'),
      false
    );
    assert.equal(
      synced.some((b) => b.name === 'Sofia'),
      false
    );

    // Turning Nauara ON adds her automatically on next sync
    couples[0].spouse2!.showBirthdayInCalendar = true;
    const syncedAgain = syncBirthdaysFromCouples(synced, couples);
    assert.equal(syncedAgain.length, 5);
    assert.ok(syncedAgain.some((b) => b.name === 'Nauara' && b.day === 22 && b.month === 9));

    // Member & family count includes spouses + children even when hidden from calendar
    const counts = countMembersAndFamily(couples);
    assert.equal(counts.couplesCount, 1);
    assert.equal(counts.spousesCount, 2);
    assert.equal(counts.familyMembersCount, 2);
    assert.equal(counts.totalPeopleCount, 4);
  });

  it('tracks individual spouse presence and identifies couples needing pastoral outreach', () => {
    const coupleA: GroupCouple = {
      id: 'cpl-a',
      names: 'Carlos Eduardo e Ana Paula',
      spouse1: { name: 'Carlos Eduardo' },
      spouse2: { name: 'Ana Paula' },
      active: true,
    };
    const coupleB: GroupCouple = {
      id: 'cpl-b',
      names: 'Marcos Silva e Débora Costa',
      spouse1: { name: 'Marcos Silva' },
      spouse2: { name: 'Débora Costa' },
      active: true,
    };

    const e1 = DEFAULT_EVENTS_2027[0].id;
    const e2 = DEFAULT_EVENTS_2027[1].id;
    const e3 = DEFAULT_EVENTS_2027[2].id;

    let map: AttendanceMap = {};
    // Couple A attends e1 (only spouse1 -> partial), e2 (both -> present), e3 (present)
    map = setIndividualSpousePresence(map, e1, coupleA.id, { spouse1: true, spouse2: false });
    assert.equal(map[e1].coupleStatuses?.[coupleA.id], 'partial');
    map = setIndividualSpousePresence(map, e2, coupleA.id, { spouse1: true, spouse2: true });
    assert.equal(map[e2].coupleStatuses?.[coupleA.id], 'present');
    map = setCouplePresenceStatus(map, e3, coupleA.id, 'present');

    // Couple B attends e1, misses e2 and e3 (2 consecutive absences -> flagged for outreach!)
    map = setCouplePresenceStatus(map, e1, coupleB.id, 'present');
    map = setCouplePresenceStatus(map, e2, coupleB.id, 'absent');
    map = setCouplePresenceStatus(map, e3, coupleB.id, 'absent');

    const insights = computeCoupleAttendanceInsights([coupleA, coupleB], DEFAULT_EVENTS_2027, map);
    const insA = insights.find((i) => i.coupleId === coupleA.id)!;
    const insB = insights.find((i) => i.coupleId === coupleB.id)!;

    assert.equal(insA.attendanceRatePct, 100);
    assert.equal(insA.needsOutreach, false);
    assert.equal(insB.consecutiveAbsences, 2);
    assert.equal(insB.needsOutreach, true);
    assert.match(insB.outreachReason ?? '', /2 ausências seguidas/);
  });

  it('generates weekly, biweekly, monthly, custom meeting dates and event recurrences cleanly', () => {
    const weekly = generateMeetingDates({ startDate: '2027-01-08', frequency: 'weekly', count: 4 });
    assert.deepEqual(weekly, ['2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29']);

    const biweekly = generateMeetingDates({ startDate: '2027-01-08', frequency: 'biweekly', count: 3 });
    assert.deepEqual(biweekly, ['2027-01-08', '2027-01-22', '2027-02-05']);

    const monthly = generateMeetingDates({ startDate: '2027-01-31', frequency: 'monthly', count: 3 });
    assert.deepEqual(monthly, ['2027-01-31', '2027-02-28', '2027-03-31']);

    const custom = generateMeetingDates({
      startDate: '2027-01-01',
      frequency: 'custom',
      customIntervalDays: 10,
      count: 3,
    });
    assert.deepEqual(custom, ['2027-01-01', '2027-01-11', '2027-01-21']);

    assert.deepEqual(generateRecurrentEventDates('2027-01-20', 'bimonthly'), [
      '2027-01-20',
      '2027-03-20',
      '2027-05-20',
      '2027-07-20',
      '2027-09-20',
      '2027-11-20',
    ]);
    assert.deepEqual(generateRecurrentEventDates('2027-05-15', 'q2'), [
      '2027-04-15',
      '2027-05-15',
      '2027-06-15',
    ]);

    const generated = buildGeneratedCalendarEvents({
      dates: ['2027-01-08', '2027-01-15'],
      category: 'study',
      label: 'Estudo',
      title: 'Aliança: o que Deus uniu',
      time: '20:00',
      location: 'Casa do Guia',
      host: 'Adenilson e Nauara',
      minister: 'Carlos',
      guideName: 'Adenilson',
      snack: 'Café com bolo',
      existingEvents: DEFAULT_EVENTS_2027,
    });
    // 2027-01-08 already exists with exact title, so only 2027-01-15 is created
    assert.equal(generated.length, 1);
    assert.equal(generated[0].date, '2027-01-15');
    assert.equal(generated[0].minister, 'Carlos');
    assert.equal(generated[0].snack, 'Café com bolo');
  });

  it('computes Guide Control Panel summary including pending care records and group actions', () => {
    let couple: GroupCouple = {
      id: 'cpl-1',
      names: 'Adenilson de Lima Luna e Nauara Sousa de Lima',
      spouse1: { name: 'Adenilson de Lima Luna', birthDate: '14/05', showBirthdayInCalendar: true },
      spouse2: { name: 'Nauara Sousa de Lima', birthDate: '22/09', showBirthdayInCalendar: true },
      familyMembers: [
        { id: 'f1', name: 'Davi', birthDate: '03/07', relationship: 'Filho', showBirthdayInCalendar: true },
      ],
      active: true,
    };

    couple = upsertCoupleCareRecord(couple, {
      date: '2027-02-10',
      kind: 'visita',
      situation: 'Novo casal no grupo',
      plannedAction: 'Visita de boas-vindas',
      responsible: 'Adenilson',
      status: 'pendente',
    });

    const actions: GroupAction[] = [
      {
        id: 'a1',
        title: 'Café das famílias',
        category: 'integracao-familias',
        date: '2027-02-14',
        responsible: 'Guia',
        targetAudience: 'Todos',
        objective: 'Integração',
        status: 'planejada',
      },
      {
        id: 'a2',
        title: 'Visita pastoral',
        category: 'visita',
        date: '2027-01-20',
        responsible: 'Guia',
        targetAudience: 'Carlos e Ana',
        objective: 'Apoio',
        status: 'realizada',
      },
    ];

    const birthdays = syncBirthdaysFromCouples([], [couple]);
    const summary = computeGuideDashboardSummary({
      couples: [couple],
      events: DEFAULT_EVENTS_2027,
      birthdays,
      attendance: {},
      actions,
      leadership: DEFAULT_LEADERSHIP_CONFIG,
      todayIso: '2027-01-05',
    });

    assert.equal(summary.couplesCount, 1);
    assert.equal(summary.totalPeopleCount, 3);
    assert.equal(summary.familyMembersCount, 1);
    assert.equal(summary.pendingCareCount, 1);
    assert.equal(summary.actionsPlannedCount, 1);
    assert.equal(summary.actionsCompletedCount, 1);
    assert.equal(summary.currentGuia?.role, 'guia');
    assert.equal(summary.currentAprendiz?.role, 'aprendiz');
    assert.equal(summary.upcomingBirthdays.length, 3);
  });

  it('builds selectable couple and individual member options from active couples for Liderança', () => {
    const couples: GroupCouple[] = [
      {
        id: 'c-active',
        names: 'Carlos Eduardo e Ana Paula',
        phone: '(11) 98888-1111',
        active: true,
        spouse1: { name: 'Carlos Eduardo', birthDate: '10/03/1988' },
        spouse2: { name: 'Ana Paula', birthDate: '15/06/1990' },
      },
      {
        id: 'c-inactive',
        names: 'Pedro e Júlia',
        phone: '(11) 97777-2222',
        active: false,
        spouse1: { name: 'Pedro Souza', birthDate: '01/01/1985' },
      },
    ];

    const options = buildLeadershipMemberOptions(couples);
    assert.equal(options.length, 3);
    assert.equal(options[0].key, 'couple:c-active');
    assert.equal(options[0].group, 'couple');
    assert.equal(options[0].name, 'Carlos e Ana');
    assert.equal(options[0].phone, '(11) 98888-1111');
    assert.equal(options[1].key, 'spouse1:c-active');
    assert.equal(options[1].group, 'individual');
    assert.equal(options[1].name, 'Carlos Eduardo');
    assert.equal(options[2].key, 'spouse2:c-active');
    assert.equal(options[2].name, 'Ana Paula');
  });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { AttendanceMap, CalendarEvent, GroupCouple } from '../types/calendar';
import { computeOverviewKpis } from './analyticsMath';
import {
  computeDetailedCoupleParticipation,
  computeGuideOverviewMetrics,
} from './guidePlannerMath';
import {
  isCoupleEffectivelyActive,
  isCoupleRecordLinked,
  linkTwoMembersAsCouple,
  unlinkCoupleIntoMembers,
} from './memberSync';
import { countMembersAndFamily } from './pastoralMath';

const SAMPLE_EVENTS: CalendarEvent[] = [
  {
    id: 'evt-1',
    date: '2027-01-15',
    category: 'study',
    label: 'Estudo 1',
    title: 'Aliança no Lar',
    time: '20:00',
    location: 'Casa 1',
    host: 'Adenilson e Nauara',
    status: 'realizada',
    notes: 'Trazer Bíblia e caderno de anotações',
    checklist: [],
  },
  {
    id: 'evt-2',
    date: '2027-01-29',
    category: 'study',
    label: 'Estudo 2',
    title: 'Comunhão Diária',
    time: '20:00',
    location: 'Casa 2',
    host: 'Marcos e Sara',
    status: 'realizada',
    notes: '',
    checklist: [],
  },
  {
    id: 'evt-3',
    date: '2027-02-12',
    category: 'fellowship',
    label: 'Confraternização',
    title: 'Jantar dos Casais',
    time: '19:30',
    location: 'Salão',
    host: 'Todos',
    status: 'planejada',
    notes: 'Confirmar prato até quinta-feira',
    checklist: [],
  },
  {
    id: 'evt-canceled',
    date: '2027-02-26',
    category: 'study',
    label: 'Estudo Cancelado',
    title: 'Encontro Cancelado',
    time: '20:00',
    location: 'Casa 1',
    host: 'Todos',
    status: 'cancelada',
    notes: '',
    checklist: [],
  },
];

test('linkTwoMembersAsCouple preserves individual codes/data and consolidates attendance without duplicate records', () => {
  const couples: GroupCouple[] = [
    {
      id: 'ind-1',
      registrationCode: '001',
      names: 'Lucas Andrade',
      spouse1: {
        registrationCode: '001',
        name: 'Lucas Andrade',
        birthDate: '10/03/1990',
        phone: '(11) 91111-1111',
        showBirthdayInCalendar: true,
      },
      joinedDate: '15/02/2027',
      groupStatus: 'ativo',
      active: true,
      familyMembers: [
        { id: 'f1', name: 'Pedro', relationship: 'Filho(a)', showBirthdayInCalendar: true },
      ],
    },
    {
      id: 'ind-2',
      registrationCode: '002',
      names: 'Beatriz Souza',
      spouse1: {
        registrationCode: '002',
        name: 'Beatriz Souza',
        birthDate: '22/07/1992',
        phone: '(11) 92222-2222',
        showBirthdayInCalendar: true,
      },
      joinedDate: '10/01/2027',
      groupStatus: 'novo',
      active: true,
      familyMembers: [
        { id: 'f2', name: 'Pedro', relationship: 'Filho(a)', showBirthdayInCalendar: true },
        { id: 'f3', name: 'Clara', relationship: 'Filho(a)', showBirthdayInCalendar: true },
      ],
    },
  ];

  const attendance: AttendanceMap = {
    'evt-1': {
      eventId: 'evt-1',
      presentCoupleIds: ['ind-1'],
      coupleStatuses: { 'ind-1': 'present', 'ind-2': 'absent' },
      individualPresence: { 'ind-1': { spouse1: true }, 'ind-2': { spouse1: false } },
      guests: [
        {
          id: 'g-1',
          name: 'Visitante João',
          broughtByCoupleId: 'ind-2',
          broughtByGroup: 'GP Aliança',
          attended: true,
        },
      ],
      visitorsCount: 1,
      completed: true,
    },
    'evt-2': {
      eventId: 'evt-2',
      presentCoupleIds: ['ind-1', 'ind-2'],
      coupleStatuses: { 'ind-1': 'present', 'ind-2': 'present' },
      individualPresence: { 'ind-1': { spouse1: true }, 'ind-2': { spouse1: true } },
      visitorsCount: 0,
      completed: true,
    },
  };

  const result = linkTwoMembersAsCouple({
    couples,
    attendance,
    primaryId: 'ind-1',
    secondaryId: 'ind-2',
    options: { weddingDate: '12/05/2018', groupStatus: 'ativo' },
  });

  assert.ok(result);
  assert.equal(result.couples.length, 1);
  assert.equal(isCoupleRecordLinked(result.mergedCouple), true);
  assert.equal(result.mergedCouple.spouse1?.registrationCode, '001');
  assert.equal(result.mergedCouple.spouse2?.registrationCode, '002');
  assert.equal(result.mergedCouple.spouse1?.name, 'Lucas Andrade');
  assert.equal(result.mergedCouple.spouse2?.name, 'Beatriz Souza');
  assert.equal(result.mergedCouple.joinedDate, '10/01/2027');
  assert.equal(result.mergedCouple.weddingDate, '12/05/2018');
  assert.equal(result.mergedCouple.familyMembers?.length, 2);

  // evt-1: only spouse1 attended -> partial, zero duplicate IDs, guest reassigned
  const rec1 = result.attendance['evt-1'];
  assert.deepEqual(rec1.presentCoupleIds, ['ind-1']);
  assert.equal(rec1.coupleStatuses?.['ind-1'], 'partial');
  assert.equal(rec1.coupleStatuses?.['ind-2'], undefined);
  assert.deepEqual(rec1.individualPresence?.['ind-1'], { spouse1: true, spouse2: false });
  assert.equal(rec1.guests?.[0]?.broughtByCoupleId, 'ind-1');

  // evt-2: both attended -> present, single entry in presentCoupleIds
  const rec2 = result.attendance['evt-2'];
  assert.deepEqual(rec2.presentCoupleIds, ['ind-1']);
  assert.equal(rec2.coupleStatuses?.['ind-1'], 'present');
  assert.deepEqual(rec2.individualPresence?.['ind-1'], { spouse1: true, spouse2: true });
});

test('unlinkCoupleIntoMembers splits couple back preserving individual codes and individual history', () => {
  const couples: GroupCouple[] = [
    {
      id: 'cpl-1',
      registrationCode: '001',
      names: 'Lucas Andrade e Beatriz Souza',
      spouse1: { registrationCode: '001', name: 'Lucas Andrade', birthDate: '10/03/1990' },
      spouse2: { registrationCode: '002', name: 'Beatriz Souza', birthDate: '22/07/1992' },
      groupStatus: 'ativo',
      active: true,
    },
  ];
  const attendance: AttendanceMap = {
    'evt-1': {
      eventId: 'evt-1',
      presentCoupleIds: ['cpl-1'],
      coupleStatuses: { 'cpl-1': 'partial' },
      individualPresence: { 'cpl-1': { spouse1: true, spouse2: false } },
      visitorsCount: 0,
      completed: true,
    },
  };

  const unlinked = unlinkCoupleIntoMembers({
    couples,
    attendance,
    coupleId: 'cpl-1',
    newMember2Id: 'ind-2-restored',
  });

  assert.ok(unlinked);
  assert.equal(unlinked.couples.length, 2);
  assert.equal(isCoupleRecordLinked(unlinked.member1), false);
  assert.equal(isCoupleRecordLinked(unlinked.member2), false);
  assert.equal(unlinked.member1.spouse1?.registrationCode, '001');
  assert.equal(unlinked.member2.spouse1?.registrationCode, '002');
  assert.deepEqual(unlinked.attendance['evt-1'].presentCoupleIds, ['cpl-1']);
  assert.equal(unlinked.attendance['evt-1'].coupleStatuses?.['cpl-1'], 'present');
  assert.equal(unlinked.attendance['evt-1'].coupleStatuses?.['ind-2-restored'], 'absent');
});

test('inactive and afastado members are strictly excluded from active KPIs and engagement averages', () => {
  const couples: GroupCouple[] = [
    {
      id: 'c-active',
      registrationCode: '001',
      names: 'Adenilson e Nauara',
      spouse1: { registrationCode: '001', name: 'Adenilson' },
      spouse2: { registrationCode: '002', name: 'Nauara' },
      groupStatus: 'ativo',
      active: true,
    },
    {
      id: 'c-drifting',
      registrationCode: '003',
      names: 'Marcos e Sara',
      spouse1: { registrationCode: '003', name: 'Marcos' },
      spouse2: { registrationCode: '004', name: 'Sara' },
      groupStatus: 'ativo',
      active: true,
    },
    {
      id: 'c-afastado',
      registrationCode: '005',
      names: 'Paulo e Rita',
      spouse1: { registrationCode: '005', name: 'Paulo' },
      spouse2: { registrationCode: '006', name: 'Rita' },
      groupStatus: 'afastado',
      active: true, // intentionally stale active=true flag to ensure afastado is still treated as inactive
    },
  ];

  const attendance: AttendanceMap = {
    'evt-1': {
      eventId: 'evt-1',
      presentCoupleIds: ['c-active', 'c-afastado'],
      coupleStatuses: { 'c-active': 'present', 'c-drifting': 'absent', 'c-afastado': 'present' },
      visitorsCount: 0,
      completed: true,
    },
    'evt-2': {
      eventId: 'evt-2',
      presentCoupleIds: ['c-active'],
      coupleStatuses: { 'c-active': 'present', 'c-drifting': 'absent', 'c-afastado': 'absent' },
      visitorsCount: 0,
      completed: true,
    },
  };

  assert.equal(isCoupleEffectivelyActive(couples[2]), false);

  const counts = countMembersAndFamily(couples);
  assert.equal(counts.activeCouplesCount, 2);
  assert.equal(counts.inactiveCouplesCount, 1);
  assert.equal(counts.activeMembersCount, 4);
  assert.equal(counts.inactiveMembersCount, 2);

  const overview = computeGuideOverviewMetrics({
    year: 2027,
    todayIso: '2027-02-01',
    couples,
    events: SAMPLE_EVENTS,
    attendance,
    birthdays: [],
    monthlyThemes: {},
    studies: [],
  });

  assert.equal(overview.activeCouples, 2);
  assert.equal(overview.inactiveCouplesCount, 1);
  assert.equal(overview.totalMembersCount, 6);
  assert.equal(overview.activeMembersCount, 4);
  assert.equal(overview.regularCouplesCount, 1);
  assert.equal(overview.driftingCouplesCount, 1);
  assert.equal(overview.averageAttendancePct, 50); // (100% + 0%) / 2 active couples; afastado excluded
  assert.ok(overview.importantNotices.some((n) => n.eventId === 'evt-3'));

  const kpis = computeOverviewKpis(couples, SAMPLE_EVENTS, attendance, { completedDays: [], notes: {} }, 'all');
  assert.equal(kpis.activeCouplesCount, 2);
  assert.equal(kpis.averageFrequencyPct, 50);

  const detailed = computeDetailedCoupleParticipation({
    couples,
    events: SAMPLE_EVENTS,
    attendance,
  });
  const activeRow = detailed.find((d) => d.coupleId === 'c-active')!;
  const driftingRow = detailed.find((d) => d.coupleId === 'c-drifting')!;
  const inactiveRow = detailed.find((d) => d.coupleId === 'c-afastado')!;

  assert.equal(activeRow.engagementStatus, 'regular');
  assert.equal(activeRow.meetingHistory.length, 2); // canceled & future uncompleted excluded
  assert.equal(driftingRow.engagementStatus, 'afastando');
  assert.equal(driftingRow.consecutiveAbsences, 2);
  assert.equal(inactiveRow.engagementStatus, 'inativo');
  assert.equal(inactiveRow.active, false);
});

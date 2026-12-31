import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AttendanceMap,
  CalendarEvent,
  GroupCouple,
  LeadershipConfig,
} from '../types/calendar';
import {
  buildCustomReportBundle,
  buildCustomReportShareText,
} from './customReportsMath';

const SAMPLE_COUPLES: GroupCouple[] = [
  {
    id: 'cpl-1',
    registrationCode: '001',
    names: 'Adenilson de Lima Silva e Nauara Sousa Lima',
    spouse1: {
      registrationCode: '001',
      name: 'Adenilson de Lima Silva',
      birthDate: '12/03/1988',
      phone: '(11) 99999-1111',
      showBirthdayInCalendar: true,
    },
    spouse2: {
      registrationCode: '002',
      name: 'Nauara Sousa Lima',
      birthDate: '25/08/1990',
      phone: '(11) 99999-2222',
      showBirthdayInCalendar: true,
    },
    weddingDate: '14/09/2014',
    address: 'Rua das Oliveiras, 120',
    familyMembers: [
      {
        id: 'fam-1',
        name: 'Lucas Gabriel Lima',
        relationship: 'Filho(a)',
        birthDate: '10/05/2018',
        showBirthdayInCalendar: true,
      },
    ],
    groupStatus: 'ativo',
    active: true,
  },
  {
    id: 'cpl-2',
    registrationCode: '003',
    names: 'Mariana Oliveira Santos',
    spouse1: {
      registrationCode: '003',
      name: 'Mariana Oliveira Santos',
      birthDate: '04/02/1992',
      phone: '(11) 98888-3333',
      showBirthdayInCalendar: true,
    },
    familyMembers: [],
    groupStatus: 'novo',
    active: true,
  },
  {
    id: 'cpl-3',
    registrationCode: '004',
    names: 'Roberto Alves e Fernanda Alves',
    spouse1: { registrationCode: '004', name: 'Roberto Alves' },
    spouse2: { registrationCode: '005', name: 'Fernanda Alves' },
    groupStatus: 'afastado',
    active: false,
  },
];

const SAMPLE_EVENTS: CalendarEvent[] = [
  {
    id: 'evt-1',
    date: '2027-02-12',
    category: 'study',
    label: 'Estudo',
    title: 'Estudo 1 — Aliança no Lar',
    time: '20:00',
    location: 'Casa de Adenilson',
    host: 'Adenilson de Lima Silva e Nauara Sousa Lima',
    notes: '',
    status: 'realizada',
    checklist: [],
  },
];

const SAMPLE_ATTENDANCE: AttendanceMap = {
  'evt-1': {
    eventId: 'evt-1',
    presentCoupleIds: ['cpl-1', 'cpl-2'],
    coupleStatuses: { 'cpl-1': 'present', 'cpl-2': 'present' },
    visitorsCount: 0,
    completed: true,
  },
};

const SAMPLE_LEADERSHIP: LeadershipConfig = {
  leaders: [
    {
      id: 'ldr-1',
      name: 'Adenilson de Lima Silva',
      role: 'guia',
      periodStart: 'Jan/2027',
      isCurrent: true,
      phone: '(11) 99999-1111',
      historyNotes: '',
    },
  ],
  apprenticePermissions: {
    canPlanMeetings: true,
    canAccessCare: true,
    canPlanActions: true,
    canTakeAttendance: true,
  },
  meetingResponsibilitiesNote: '',
};

test('buildCustomReportBundle preserves full names across all report sections and respects status filter', () => {
  const bundle = buildCustomReportBundle({
    groupName: 'GP Aliança com Deus',
    calendarYear: 2027,
    statusFilter: 'active',
    selectedSections: [
      'cadastro_casal',
      'cadastro_familia',
      'relacao_membros_familia',
      'relacao_todos_membros',
    ],
    couples: SAMPLE_COUPLES,
    birthdays: [{ id: 'b-1', name: 'Adenilson de Lima Silva', day: 12, month: 3 }],
    events: SAMPLE_EVENTS,
    attendance: SAMPLE_ATTENDANCE,
    monthlyThemes: {},
    monthThemesMap: { 2: 'Aliança no Lar' },
    leadership: SAMPLE_LEADERSHIP,
    actions: [],
    nowIso: '2027-02-20T10:00:00.000Z',
  });

  // Active filter excludes cpl-3 (afastado)
  assert.equal(bundle.totals.familiesCount, 2);
  // Only cpl-1 is a couple; cpl-2 is single-head family
  assert.equal(bundle.totals.couplesCount, 1);
  assert.equal(bundle.coupleRows[0].spouse1Name, 'Adenilson de Lima Silva');
  assert.equal(bundle.coupleRows[0].spouse2Name, 'Nauara Sousa Lima');
  // Dependents: Lucas Gabriel Lima
  assert.equal(bundle.totals.dependentsCount, 1);
  assert.equal(bundle.dependentRows[0].name, 'Lucas Gabriel Lima');
  // All members: Adenilson, Nauara, Lucas, Mariana = 4
  assert.equal(bundle.totals.allMembersCount, 4);

  const shareText = buildCustomReportShareText(bundle);
  assert.match(shareText, /Adenilson de Lima Silva e Nauara Sousa Lima/);
  assert.match(shareText, /Lucas Gabriel Lima/);
  assert.match(shareText, /Mariana Oliveira Santos/);
  // Unselected sections should NOT appear in share text
  assert.doesNotMatch(shareText, /LIDERANÇA/);
});

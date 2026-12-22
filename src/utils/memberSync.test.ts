import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BirthdayMember,
  CalendarEvent,
  GroupAction,
  GroupCouple,
  LeadershipConfig,
  MeetingStudyPlan,
} from '../types/calendar';
import {
  buildMemberDirectoryOptions,
  resolveCoupleHostDefaults,
  syncAllModulesFromCouples,
  syncEventsFromCoupleUpdate,
  syncGroupActionsFromCoupleUpdate,
  syncLeadershipFromCouples,
  syncStudiesFromCoupleUpdate,
} from './memberSync';

function makeCouple(overrides: Partial<GroupCouple> = {}): GroupCouple {
  return {
    id: 'cpl-1',
    registrationCode: '001',
    names: 'Adenilson e Nauara',
    spouse1: {
      registrationCode: '001',
      name: 'Adenilson de Lima',
      birthDate: '12/03/1988',
      phone: '(11) 99999-1111',
      showBirthdayInCalendar: true,
    },
    spouse2: {
      registrationCode: '002',
      name: 'Nauara Sousa',
      birthDate: '20/07/1990',
      phone: '(11) 99999-2222',
      showBirthdayInCalendar: true,
    },
    address: 'Rua das Palmeiras, 120',
    phone: '(11) 99999-1111',
    weddingDate: '15/09/2015',
    showWeddingInCalendar: true,
    active: true,
    groupStatus: 'ativo',
    ...overrides,
  };
}

test('buildMemberDirectoryOptions builds active-first couples and individual spouses with codes', () => {
  const c1 = makeCouple({ id: 'cpl-1', active: true });
  const c2 = makeCouple({
    id: 'cpl-2',
    registrationCode: '003',
    names: 'Carlos e Bia',
    spouse1: { registrationCode: '003', name: 'Carlos Silva' },
    spouse2: { registrationCode: '004', name: 'Beatriz Silva' },
    active: false,
    groupStatus: 'afastado',
  });

  const catalog = buildMemberDirectoryOptions([c2, c1]);

  assert.equal(catalog.couples.length, 2);
  assert.equal(catalog.couples[0].coupleId, 'cpl-1');
  assert.equal(catalog.couples[0].code, '001 · 002');
  assert.equal(catalog.couples[1].coupleId, 'cpl-2');

  assert.equal(catalog.individuals.length, 4);
  assert.equal(catalog.individuals[0].label, 'Adenilson de Lima');
  assert.equal(catalog.individuals[0].code, '001');
  assert.equal(catalog.individuals[1].label, 'Nauara Sousa');
  assert.equal(catalog.individuals[1].code, '002');

  // Combined list has couples + unique individuals
  assert.equal(catalog.all.length, 6);
});

test('resolveCoupleHostDefaults matches couple or spouse and returns address/location defaults', () => {
  const couples = [makeCouple()];

  const byCouple = resolveCoupleHostDefaults(couples, 'adenilson e nauara');
  assert.ok(byCouple);
  assert.equal(byCouple.coupleId, 'cpl-1');
  assert.equal(byCouple.hostLabel, 'Adenilson e Nauara');
  assert.equal(byCouple.suggestedLocation, 'Casa de Adenilson e Nauara');
  assert.equal(byCouple.suggestedAddress, 'Rua das Palmeiras, 120');

  const bySpouse = resolveCoupleHostDefaults(couples, 'Nauara Sousa');
  assert.ok(bySpouse);
  assert.equal(bySpouse.coupleId, 'cpl-1');
  assert.equal(bySpouse.suggestedAddress, 'Rua das Palmeiras, 120');

  assert.equal(resolveCoupleHostDefaults(couples, 'Desconhecido'), null);
});

test('resolveCoupleHostDefaults matches short couple names (e and & connectors) against full-name records', () => {
  const fullNameCouple = makeCouple({
    id: 'cpl-9',
    names: 'Mateus Silva e Marta Silva',
    spouse1: { registrationCode: '017', name: 'Mateus Silva' },
    spouse2: { registrationCode: '018', name: 'Marta Silva' },
    address: 'Av. Graça, 777',
  });

  const byShortE = resolveCoupleHostDefaults([fullNameCouple], 'Mateus e Marta');
  assert.ok(byShortE);
  assert.equal(byShortE.coupleId, 'cpl-9');
  assert.equal(byShortE.hostLabel, 'Mateus Silva e Marta Silva');
  assert.equal(byShortE.suggestedLocation, 'Casa de Mateus Silva e Marta Silva');
  assert.equal(byShortE.suggestedAddress, 'Av. Graça, 777');

  const byShortAmp = resolveCoupleHostDefaults([fullNameCouple], 'Mateus & Marta');
  assert.ok(byShortAmp);
  assert.equal(byShortAmp.coupleId, 'cpl-9');
  assert.equal(byShortAmp.suggestedAddress, 'Av. Graça, 777');
});

test('syncEventsFromCoupleUpdate cascades when event host and Casa location used short couple name', () => {
  const prev = makeCouple({
    id: 'cpl-9',
    names: 'Lucas Silva e Marta Silva',
    spouse1: { registrationCode: '017', name: 'Lucas Silva' },
    spouse2: { registrationCode: '018', name: 'Marta Silva' },
    address: 'Rua Aliança, 321',
  });
  const next = makeCouple({
    id: 'cpl-9',
    names: 'Mateus Silva e Marta Silva',
    spouse1: { registrationCode: '017', name: 'Mateus Silva' },
    spouse2: { registrationCode: '018', name: 'Marta Silva' },
    address: 'Av. Graça, 777',
  });

  const events: CalendarEvent[] = [
    {
      id: 'evt-short',
      date: '2027-05-14',
      category: 'study',
      label: 'Estudo',
      title: 'Estudo Especial',
      time: '20:00',
      location: 'Casa de Lucas e Marta',
      address: 'Rua Aliança, 321',
      host: 'Lucas e Marta',
      organizer: 'Lucas e Marta',
      notes: '',
      checklist: [],
    },
  ];

  const synced = syncEventsFromCoupleUpdate(events, prev, next);
  assert.equal(synced[0].hostCoupleId, 'cpl-9');
  assert.equal(synced[0].host, 'Mateus Silva e Marta Silva');
  assert.equal(synced[0].location, 'Casa de Mateus Silva e Marta Silva');
  assert.equal(synced[0].address, 'Av. Graça, 777');
  assert.equal(synced[0].organizer, 'Mateus e Marta');
});

test('syncLeadershipFromCouples updates linked leaders name and phone', () => {
  const prev = makeCouple();
  const next = makeCouple({
    names: 'Adenilson e Nauara Luna',
    spouse1: {
      ...prev.spouse1!,
      name: 'Adenilson Luna',
      phone: '(11) 98888-7777',
    },
    phone: '(11) 98888-7777',
  });

  const leadership: LeadershipConfig = {
    leaders: [
      {
        id: 'l-1',
        role: 'guia',
        name: 'Adenilson de Lima',
        phone: '(11) 99999-1111',
        periodStart: '2026-01-01',
        isCurrent: true,
        historyNotes: '',
        coupleId: 'cpl-1',
        memberKey: 'spouse1:cpl-1',
      },
      {
        id: 'l-2',
        role: 'aprendiz',
        name: 'Nauara Sousa',
        phone: '(11) 99999-2222',
        periodStart: '2026-01-01',
        isCurrent: true,
        historyNotes: '',
      },
    ],
    apprenticePermissions: {
      canPlanMeetings: true,
      canAccessCare: false,
      canPlanActions: true,
      canTakeAttendance: true,
    },
  };

  const synced = syncLeadershipFromCouples(leadership, [next], prev, next);
  assert.equal(synced.leaders[0].name, 'Adenilson Luna');
  assert.equal(synced.leaders[0].phone, '(11) 98888-7777');
  assert.equal(synced.leaders[1].coupleId, 'cpl-1');
  assert.equal(synced.leaders[1].memberKey, 'spouse2:cpl-1');
});

test('syncEventsFromCoupleUpdate cascades host name, Casa location, address, minister and program responsible', () => {
  const prev = makeCouple();
  const next = makeCouple({
    names: 'Adenilson Luna e Nauara Luna',
    spouse1: { ...prev.spouse1!, name: 'Adenilson Luna' },
    address: 'Av. Brasil, 500',
  });

  const events: CalendarEvent[] = [
    {
      id: 'evt-1',
      date: '2027-03-12',
      category: 'study',
      label: 'Estudo',
      title: 'Estudo 1',
      time: '20:00',
      location: 'Casa de Adenilson e Nauara',
      address: 'Rua das Palmeiras, 120',
      host: 'Adenilson e Nauara',
      minister: 'Adenilson de Lima',
      organizer: 'Adenilson e Nauara',
      conductor: 'Adenilson de Lima',
      program: [
        { id: 'p1', title: 'Louvor', responsible: 'Adenilson de Lima' },
        { id: 'p2', title: 'Oração', responsible: 'Outro Irmão' },
      ],
      notes: '',
      checklist: [],
    },
  ];

  const synced = syncEventsFromCoupleUpdate(events, prev, next);
  assert.equal(synced[0].host, 'Adenilson Luna e Nauara Luna');
  assert.equal(synced[0].hostCoupleId, 'cpl-1');
  assert.equal(synced[0].location, 'Casa de Adenilson Luna e Nauara Luna');
  assert.equal(synced[0].address, 'Av. Brasil, 500');
  assert.equal(synced[0].minister, 'Adenilson Luna');
  assert.equal(synced[0].organizer, 'Adenilson Luna e Nauara Luna');
  assert.equal(synced[0].conductor, 'Adenilson Luna');
  assert.equal(synced[0].program?.[0].responsible, 'Adenilson Luna');
  assert.equal(synced[0].program?.[1].responsible, 'Outro Irmão');
});

test('syncStudiesFromCoupleUpdate and syncGroupActionsFromCoupleUpdate propagate renamed members', () => {
  const prev = makeCouple();
  const next = makeCouple({
    names: 'Adenilson e Nauara Luna',
    spouse1: { ...prev.spouse1!, name: 'Adenilson Luna' },
  });

  const studies: MeetingStudyPlan[] = [
    {
      id: 'st-1',
      year: 2027,
      month: 3,
      order: 1,
      title: 'Aliança',
      subtheme: '',
      objective: '',
      mainBibleText: 'Ef 5',
      extraReferences: '',
      introduction: '',
      development: '',
      keyTopics: [],
      discussionQuestions: [],
      practicalApplication: '',
      conclusion: '',
      prayerSuggestion: '',
      minister: 'Adenilson de Lima',
      attachmentNote: '',
      status: 'publicado',
      updatedAt: '2027-01-01',
    },
  ];

  const actions: GroupAction[] = [
    {
      id: 'act-1',
      title: 'Visita pastoral',
      category: 'visita',
      date: '2027-03-10',
      responsible: 'Adenilson de Lima',
      targetAudience: 'Adenilson e Nauara',
      targetCoupleId: 'cpl-1',
      objective: 'Acolhimento',
      status: 'planejada',
    },
  ];

  const syncedStudies = syncStudiesFromCoupleUpdate(studies, prev, next);
  assert.equal(syncedStudies[0].minister, 'Adenilson Luna');

  const syncedActions = syncGroupActionsFromCoupleUpdate(actions, prev, next);
  assert.equal(syncedActions[0].responsible, 'Adenilson Luna');
  assert.equal(syncedActions[0].targetAudience, 'Adenilson e Nauara Luna');
});

test('syncAllModulesFromCouples synchronizes birthdays, leadership, events, studies, and actions together', () => {
  const prev = makeCouple();
  const next = makeCouple({
    names: 'Ademir e Nauara Silva',
    spouse1: {
      ...prev.spouse1!,
      name: 'Ademir Silva',
      birthDate: '25/04/1988',
      phone: '(11) 97777-0000',
    },
    address: 'Rua Nova, 88',
  });

  const birthdays: BirthdayMember[] = [];
  const leadership: LeadershipConfig = {
    leaders: [
      {
        id: 'l-1',
        role: 'guia',
        name: 'Adenilson de Lima',
        phone: '(11) 99999-1111',
        periodStart: '2026-01-01',
        isCurrent: true,
        historyNotes: '',
        coupleId: 'cpl-1',
        memberKey: 'spouse1:cpl-1',
      },
    ],
    apprenticePermissions: {
      canPlanMeetings: true,
      canAccessCare: false,
      canPlanActions: true,
      canTakeAttendance: true,
    },
  };
  const events: CalendarEvent[] = [
    {
      id: 'evt-1',
      date: '2027-04-09',
      category: 'study',
      label: 'Estudo',
      title: 'Estudo 2',
      time: '20:00',
      location: 'Casa de Adenilson e Nauara',
      address: 'Rua das Palmeiras, 120',
      host: 'Adenilson e Nauara',
      minister: 'Adenilson de Lima',
      notes: '',
      checklist: [],
    },
  ];

  const result = syncAllModulesFromCouples({
    couples: [next],
    prevCouple: prev,
    nextCouple: next,
    birthdays,
    leadership,
    events,
    studies: [],
    groupActions: [],
  });

  // Birthdays updated with new date 25/04
  const s1Bday = result.birthdays.find(
    (b) => b.sourceCoupleId === 'cpl-1' && b.sourcePersonKey === 'spouse1'
  );
  assert.ok(s1Bday);
  assert.equal(s1Bday.name, 'Ademir');
  assert.equal(s1Bday.day, 25);
  assert.equal(s1Bday.month, 4);

  // Leadership updated
  assert.equal(result.leadership.leaders[0].name, 'Ademir Silva');
  assert.equal(result.leadership.leaders[0].phone, '(11) 97777-0000');

  // Event updated
  assert.equal(result.events[0].host, 'Ademir e Nauara Silva');
  assert.equal(result.events[0].address, 'Rua Nova, 88');
  assert.equal(result.events[0].minister, 'Ademir Silva');
});

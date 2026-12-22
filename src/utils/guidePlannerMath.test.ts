import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  GroupCouple,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../types/calendar';
import {
  applyBatchMonthThemes,
  computeDetailedCoupleParticipation,
  computeGuideOverviewMetrics,
  computeGuideReportDataset,
  computeMonthlyGroupEvolution,
  createDefaultProgramItems,
  duplicateStudyAsTemplate,
  findMeetingConflicts,
  getEffectiveMeetingStatus,
  getReportDateRange,
  getWeekdayPtBr,
  makeMonthThemeKey,
  previewPeriodicMeetings,
  reorderMonthlyStudies,
  reuseMonthlyThemeTemplate,
  seedMonthlyThemePlans,
  seedStudyPlansFromEvents,
  updateCalendarMeetingWithSync,
} from './guidePlannerMath';
import { buildGuideReportExcelCsv } from './guideExport';

const SAMPLE_COUPLES: GroupCouple[] = [
  {
    id: 'c1',
    registrationCode: '001',
    names: 'Adenilson & Nauara',
    spouse1: { name: 'Adenilson', showBirthdayInCalendar: true },
    spouse2: { name: 'Nauara', showBirthdayInCalendar: true },
    joinedDate: '2027-01-10',
    groupStatus: 'ativo',
    active: true,
  },
  {
    id: 'c2',
    registrationCode: '003',
    names: 'Carlos & Marina',
    spouse1: { name: 'Carlos', showBirthdayInCalendar: true },
    spouse2: { name: 'Marina', showBirthdayInCalendar: true },
    joinedDate: '2027-02-05',
    groupStatus: 'novo',
    active: true,
  },
  {
    id: 'c3',
    registrationCode: '005',
    names: 'Pedro & Ana',
    spouse1: { name: 'Pedro', showBirthdayInCalendar: true },
    spouse2: { name: 'Ana', showBirthdayInCalendar: true },
    groupStatus: 'visitante',
    active: true,
  },
  {
    id: 'c4',
    registrationCode: '007',
    names: 'Marcos & Lúcia',
    groupStatus: 'afastado',
    active: false,
  },
];

const SAMPLE_EVENTS: CalendarEvent[] = [
  {
    id: 'evt-1',
    date: '2027-03-05',
    category: 'study',
    label: '1º Estudo',
    title: 'O amor como fundamento do casamento',
    time: '20:00',
    location: 'Casa de Adenilson & Nauara',
    host: 'Adenilson & Nauara',
    minister: 'Pr. João',
    notes: '',
    checklist: [],
    status: 'realizada',
    studyId: 'st-1',
  },
  {
    id: 'evt-2',
    date: '2027-03-12',
    category: 'study',
    label: '2º Estudo',
    title: 'Comunicação e respeito entre o casal',
    time: '20:00',
    location: 'Casa de Carlos & Marina',
    host: 'Carlos & Marina',
    minister: 'Pr. João',
    notes: '',
    checklist: [],
    status: 'planejada',
    studyId: 'st-2',
  },
  {
    id: 'evt-3',
    date: '2027-03-19',
    category: 'study',
    label: '3º Estudo',
    title: 'Perdão e restauração no relacionamento',
    time: '20:00',
    location: 'Igreja',
    host: 'Pedro & Ana',
    notes: '',
    checklist: [],
    status: 'cancelada',
    studyId: 'st-3',
  },
  {
    id: 'evt-4',
    date: '2027-03-26',
    category: 'study',
    label: '4º Estudo',
    title: 'Construindo uma família segundo Deus',
    time: '20:00',
    location: 'Casa de Adenilson & Nauara',
    host: 'Adenilson & Nauara',
    notes: '',
    checklist: [],
    status: 'planejada',
    studyId: 'st-4',
  },
];

const SAMPLE_STUDIES: MeetingStudyPlan[] = [
  {
    id: 'st-1',
    year: 2027,
    month: 3,
    order: 1,
    eventId: 'evt-1',
    date: '2027-03-05',
    title: 'O amor como fundamento do casamento',
    subtheme: 'Aliança diária',
    objective: 'Fortalecer o amor ágape',
    mainBibleText: '1 Coríntios 13:4-7',
    extraReferences: 'Efésios 5:25',
    introduction: 'Introdução do estudo 1',
    development: 'Desenvolvimento do estudo 1',
    keyTopics: ['Paciência', 'Bondade'],
    discussionQuestions: ['Como demonstrar amor hoje?'],
    practicalApplication: 'Orar juntos todos os dias',
    conclusion: 'O amor sustenta o lar.',
    prayerSuggestion: 'Senhor, renova nosso amor.',
    minister: 'Pr. João',
    attachmentNote: '',
    status: 'publicado',
    updatedAt: '2027-03-01T10:00:00.000Z',
  },
  {
    id: 'st-2',
    year: 2027,
    month: 3,
    order: 2,
    eventId: 'evt-2',
    date: '2027-03-12',
    title: 'Comunicação e respeito entre o casal',
    subtheme: 'Ouvir com graça',
    objective: 'Desenvolver diálogo saudável',
    mainBibleText: 'Tiago 1:19',
    extraReferences: 'Provérbios 15:1',
    introduction: 'Introdução do estudo 2',
    development: 'Desenvolvimento',
    keyTopics: ['Escuta ativa'],
    discussionQuestions: ['O que dificulta nossa conversa?'],
    practicalApplication: 'Separar 15 min sem celular',
    conclusion: 'Respeito gera paz.',
    prayerSuggestion: 'Dá-nos sabedoria nas palavras.',
    minister: 'Pr. João',
    attachmentNote: '',
    status: 'publicado',
    updatedAt: '2027-03-01T10:00:00.000Z',
  },
  {
    id: 'st-3',
    year: 2027,
    month: 3,
    order: 3,
    eventId: 'evt-3',
    date: '2027-03-19',
    title: 'Perdão e restauração no relacionamento',
    subtheme: 'Cura emocional',
    objective: 'Praticar perdão bíblico',
    mainBibleText: 'Colossenses 3:13',
    extraReferences: '',
    introduction: '',
    development: '',
    keyTopics: [],
    discussionQuestions: [],
    practicalApplication: '',
    conclusion: '',
    prayerSuggestion: '',
    minister: 'Adenilson',
    attachmentNote: '',
    status: 'rascunho',
    updatedAt: '2027-03-01T10:00:00.000Z',
  },
  {
    id: 'st-4',
    year: 2027,
    month: 3,
    order: 4,
    eventId: 'evt-4',
    date: '2027-03-26',
    title: 'Construindo uma família segundo Deus',
    subtheme: 'Legado espiritual',
    objective: 'Alinhar a casa à Palavra',
    mainBibleText: 'Josué 24:15',
    extraReferences: '',
    introduction: '',
    development: '',
    keyTopics: [],
    discussionQuestions: [],
    practicalApplication: '',
    conclusion: '',
    prayerSuggestion: '',
    minister: 'Pr. João',
    attachmentNote: '',
    status: 'publicado',
    updatedAt: '2027-03-01T10:00:00.000Z',
  },
];

test('seedMonthlyThemePlans creates 12 months without duplicating existing plans and reuseMonthlyThemeTemplate copies to another month', () => {
  const seeded = seedMonthlyThemePlans(2027, { 3: 'Amor que fortalece a família' });
  assert.equal(Object.keys(seeded).length, 12);
  const marchKey = makeMonthThemeKey(2027, 3);
  assert.equal(seeded[marchKey].title, 'Amor que fortalece a família');

  const reused = reuseMonthlyThemeTemplate(seeded[marchKey], 2027, 6);
  assert.equal(reused.id, '2027-06');
  assert.equal(reused.month, 6);
  assert.equal(reused.title, 'Amor que fortalece a família');
  assert.equal(reused.status, 'planejamento');
});

test('seedStudyPlansFromEvents does not create duplicate studies for already linked events', () => {
  const result = seedStudyPlansFromEvents(SAMPLE_EVENTS, SAMPLE_STUDIES);
  assert.equal(result.length, 4);
});

test('reorderMonthlyStudies and duplicateStudyAsTemplate work cleanly without losing links', () => {
  const reordered = reorderMonthlyStudies(SAMPLE_STUDIES, 2027, 3, 'st-2', 'up');
  const first = reordered.find((s) => s.id === 'st-2');
  const second = reordered.find((s) => s.id === 'st-1');
  assert.equal(first?.order, 1);
  assert.equal(second?.order, 2);

  const dup = duplicateStudyAsTemplate(SAMPLE_STUDIES[0], 2027, 4, 1);
  assert.equal(dup.month, 4);
  assert.equal(dup.eventId, undefined);
  assert.equal(dup.status, 'rascunho');
  assert.match(dup.title, /\(Cópia\)$/);
});

test('updateCalendarMeetingWithSync reschedules meeting, updates weekday, preserves linked study, changes host/time, and records changeLog', () => {
  const original = SAMPLE_EVENTS[1]; // 2027-03-12 (Sexta-feira)
  assert.equal(getWeekdayPtBr(original.date), 'Sexta-feira');

  const updated: CalendarEvent = {
    ...original,
    date: '2027-03-13', // Sábado
    time: '19:30',
    host: 'Adenilson & Nauara',
    program: createDefaultProgramItems('evt2'),
  };
  assert.equal(getWeekdayPtBr(updated.date), 'Sábado');

  const synced = updateCalendarMeetingWithSync({
    events: SAMPLE_EVENTS,
    studies: SAMPLE_STUDIES,
    updatedEvent: updated,
  });

  // Zero duplicate events created
  assert.equal(synced.events.length, SAMPLE_EVENTS.length);
  const savedEvt = synced.events.find((e) => e.id === 'evt-2')!;
  assert.equal(savedEvt.date, '2027-03-13');
  assert.equal(savedEvt.time, '19:30');
  assert.equal(savedEvt.host, 'Adenilson & Nauara');
  assert.equal(savedEvt.rescheduledFrom, '2027-03-12');
  assert.equal(savedEvt.studyId, 'st-2');
  assert.ok((savedEvt.changeLog?.length ?? 0) >= 1);
  assert.match(savedEvt.changeLog![0].summary, /Data alterada/);

  // Linked study kept synced with new date
  const linkedStudy = synced.studies.find((s) => s.id === 'st-2')!;
  assert.equal(linkedStudy.date, '2027-03-13');
  assert.equal(linkedStudy.eventId, 'evt-2');
});

test('findMeetingConflicts and previewPeriodicMeetings detect conflicts and exact duplicates', () => {
  const conflict = findMeetingConflicts(
    SAMPLE_EVENTS,
    '2027-03-12',
    '20:00',
    'Comunicação e respeito entre o casal'
  );
  assert.equal(conflict.sameDateEvents.length, 1);
  assert.equal(conflict.isExactDuplicate, true);

  // Canceled event on 2027-03-19 should NOT trigger a conflict
  const canceledSlot = findMeetingConflicts(
    SAMPLE_EVENTS,
    '2027-03-19',
    '20:00',
    'Nova reunião remarcada'
  );
  assert.equal(canceledSlot.sameDateEvents.length, 0);
  assert.equal(canceledSlot.isExactDuplicate, false);

  const preview = previewPeriodicMeetings({
    startDate: '2027-03-05',
    frequency: 'weekly',
    count: 3,
    targetYear: 2027,
    title: 'O amor como fundamento do casamento',
    time: '20:00',
    existingEvents: SAMPLE_EVENTS,
  });
  assert.equal(preview.length, 3);
  assert.equal(preview[0].isDuplicate, true);
  assert.equal(preview[1].hasConflict, true);
  assert.equal(preview[2].hasConflict, false); // evt-3 is canceled
});

test('computeDetailedCoupleParticipation supports couple, spouse1-only, spouse2-only, absent, and excludes canceled meetings', () => {
  const attendance: AttendanceMap = {
    'evt-1': {
      eventId: 'evt-1',
      presentCoupleIds: ['c1', 'c2', 'c3'],
      coupleStatuses: {
        c1: 'present',
        c2: 'partial',
        c3: 'partial',
        c4: 'absent',
      },
      individualPresence: {
        c1: { spouse1: true, spouse2: true },
        c2: { spouse1: true, spouse2: false },
        c3: { spouse1: false, spouse2: true },
        c4: { spouse1: false, spouse2: false },
      },
      visitorsCount: 2,
      guests: [
        { id: 'g1', name: 'Lucas & Bia', broughtByCoupleId: 'c1', broughtByGroup: '', attended: true },
        { id: 'g2', name: 'Rafael', broughtByCoupleId: 'c2', broughtByGroup: '', attended: false },
      ],
      completed: true,
    },
    // Canceled meeting with attendance record MUST be ignored
    'evt-3': {
      eventId: 'evt-3',
      presentCoupleIds: [],
      coupleStatuses: { c1: 'absent', c2: 'absent', c3: 'absent', c4: 'absent' },
      visitorsCount: 0,
      completed: true,
    },
  };

  const rows = computeDetailedCoupleParticipation({
    couples: SAMPLE_COUPLES,
    events: SAMPLE_EVENTS,
    attendance,
  });

  const c1 = rows.find((r) => r.coupleId === 'c1')!;
  const c2 = rows.find((r) => r.coupleId === 'c2')!;
  const c3 = rows.find((r) => r.coupleId === 'c3')!;
  const c4 = rows.find((r) => r.coupleId === 'c4')!;

  // Only evt-1 was evaluated (evt-3 is canceled!)
  assert.equal(c1.meetingsEvaluated, 1);
  assert.equal(c1.couplePresentCount, 1);
  assert.equal(c1.attendancePct, 100);
  assert.equal(c1.spouse1Pct, 100);
  assert.equal(c1.spouse2Pct, 100);

  assert.equal(c2.spouse1OnlyCount, 1);
  assert.equal(c2.spouse1Pct, 100);
  assert.equal(c2.spouse2Pct, 0);
  assert.equal(c2.attendancePct, 100);

  assert.equal(c3.spouse2OnlyCount, 1);
  assert.equal(c3.spouse1Pct, 0);
  assert.equal(c3.spouse2Pct, 100);

  assert.equal(c4.absentCount, 1);
  assert.equal(c4.attendancePct, 0);
  assert.equal(c4.needsAttention, true);
});

test('computeGuideOverviewMetrics, computeMonthlyGroupEvolution, computeGuideReportDataset, and Excel CSV export work end-to-end', () => {
  const themes: Record<string, MonthlyThemePlan> = seedMonthlyThemePlans(2027, {
    3: 'Amor que fortalece a família',
  });
  const birthdays: BirthdayMember[] = [
    { id: 'b1', name: 'Adenilson', day: 15, month: 3, kind: 'birthday' },
  ];
  const attendance: AttendanceMap = {
    'evt-1': {
      eventId: 'evt-1',
      presentCoupleIds: ['c1', 'c2'],
      coupleStatuses: { c1: 'present', c2: 'present', c3: 'absent' },
      visitorsCount: 1,
      guests: [{ id: 'g1', name: 'Convidado Especial', broughtByGroup: 'GP Aliança', attended: true }],
      completed: true,
    },
  };

  const overview = computeGuideOverviewMetrics({
    year: 2027,
    todayIso: '2027-03-10',
    couples: SAMPLE_COUPLES,
    events: SAMPLE_EVENTS,
    attendance,
    birthdays,
    monthlyThemes: themes,
    studies: SAMPLE_STUDIES,
  });

  assert.equal(overview.totalCouples, 4);
  assert.equal(overview.activeCouples, 2); // ativo + novo
  assert.equal(overview.newCouplesCount, 1);
  assert.equal(overview.visitorCouplesCount, 1);
  assert.equal(overview.inactiveCouplesCount, 1);
  assert.equal(overview.meetingsThisMonthCompleted, 1);
  assert.equal(overview.meetingsThisMonthPlanned, 3); // excludes canceled evt-3
  assert.equal(overview.nextMeeting?.id, 'evt-2');
  assert.equal(overview.nextMeetingStudy?.id, 'st-2');
  assert.equal(overview.currentMonthTheme?.title, 'Amor que fortalece a família');
  assert.equal(overview.birthdaysThisMonth.length, 1);

  const evolution = computeMonthlyGroupEvolution({
    year: 2027,
    couples: SAMPLE_COUPLES,
    events: SAMPLE_EVENTS,
    attendance,
    monthlyThemes: themes,
  });
  assert.equal(evolution.length, 12);
  const marchPoint = evolution.find((p) => p.month === 3)!;
  assert.equal(marchPoint.completedMeetings, 1);
  assert.equal(marchPoint.canceledMeetings, 1);
  assert.equal(marchPoint.visitorsCount, 1);

  const range = getReportDateRange({ preset: 'quarter', year: 2027, quarter: 1 });
  assert.equal(range.startDate, '2027-01-01');
  assert.equal(range.endDate, '2027-03-31');

  const report = computeGuideReportDataset({
    filter: { preset: 'quarter', year: 2027, quarter: 1 },
    couples: SAMPLE_COUPLES,
    events: SAMPLE_EVENTS,
    attendance,
    birthdays,
    monthlyThemes: themes,
    studies: SAMPLE_STUDIES,
  });

  assert.equal(report.completedMeetings.length, 1);
  assert.equal(report.canceledMeetings.length, 1);
  assert.equal(report.totalGuestsConfirmed, 1);
  assert.equal(report.themesWorked.length, 3);
  assert.equal(report.studiesConducted.length, 4);
  assert.equal(getEffectiveMeetingStatus(SAMPLE_EVENTS[2], attendance), 'cancelada');

  const csv = buildGuideReportExcelCsv('GP Aliança', report);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /Relatório Gerencial — GP Aliança/);
  assert.match(csv, /Amor que fortalece a família/);
  assert.match(csv, /Adenilson & Nauara/);
});

test('applyBatchMonthThemes updates titles in batch while preserving rich theme plan fields', () => {
  const initialSettingsThemes = { 1: 'Antigo Jan', 3: 'Tema antigo de Março', 4: 'Unidade no Lar' };
  const initialPlans = seedMonthlyThemePlans(2027, initialSettingsThemes);
  initialPlans['2027-03'] = {
    ...initialPlans['2027-03'],
    title: 'Tema antigo de Março',
    mainVerse: 'Efésios 5:25',
    description: 'Descrição personalizada preservada',
    imageUrl: 'data:image/png;base64,abc',
  };

  const result = applyBatchMonthThemes(
    2027,
    {
      1: 'Aliança Renovada',
      3: 'Amor que Fortalece o Lar',
      4: '   ', // blank should retain previous title
    },
    initialSettingsThemes,
    initialPlans
  );

  assert.equal(result.monthThemes[1], 'Aliança Renovada');
  assert.equal(result.monthThemes[3], 'Amor que Fortalece o Lar');
  assert.equal(result.monthThemes[4], 'Unidade no Lar');
  assert.equal(result.monthlyThemePlans['2027-03'].title, 'Amor que Fortalece o Lar');
  assert.equal(result.monthlyThemePlans['2027-03'].mainVerse, 'Efésios 5:25');
  assert.equal(
    result.monthlyThemePlans['2027-03'].description,
    'Descrição personalizada preservada'
  );
  assert.equal(result.monthlyThemePlans['2027-03'].imageUrl, 'data:image/png;base64,abc');
  assert.equal(result.changedCount, 2);
});


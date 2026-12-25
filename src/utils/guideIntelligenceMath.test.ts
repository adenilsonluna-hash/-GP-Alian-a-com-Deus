import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AttendanceMap,
  CalendarEvent,
  GroupAction,
  GroupCouple,
  ReadingProgressState,
} from '../types/calendar';
import { RoletaActiveRound, RoletaCategory } from '../types/roleta';
import {
  buildCoupleDetailProfile,
  computeGuideUnifiedIntelligence,
  resolveOverviewDateRange,
  resolvePreviousOverviewRange,
} from './guideIntelligenceMath';

const sampleCouples: GroupCouple[] = [
  {
    id: 'c-1',
    registrationCode: 'GP-001',
    names: 'João Silva & Maria Silva',
    spouse1: { name: 'João Silva', birthDate: '1988-03-15' },
    spouse2: { name: 'Maria Silva', birthDate: '1990-07-22' },
    active: true,
    groupStatus: 'ativo',
    familyMembers: [
      {
        id: 'f-1',
        name: 'Lucas Silva',
        relationship: 'Filho',
        showBirthdayInCalendar: true,
      },
    ],
  },
  {
    id: 'c-2',
    registrationCode: 'GP-002',
    names: 'Pedro Santos & Ana Santos',
    spouse1: { name: 'Pedro Santos', birthDate: '1985-11-05' },
    spouse2: { name: 'Ana Santos', birthDate: '1987-01-19' },
    active: true,
    groupStatus: 'ativo',
    familyMembers: [],
  },
];

const sampleEvents: CalendarEvent[] = [
  {
    id: 'ev-jan',
    date: '2027-01-15',
    time: '20:00',
    label: 'Estudo GP',
    title: 'Estudo Janeiro',
    category: 'study',
    location: 'Casa João e Maria',
    host: 'João e Maria',
    minister: 'Guilherme e Amanda',
    notes: '',
    checklist: [],
    status: 'realizada',
  },
  {
    id: 'ev-feb',
    date: '2027-02-12',
    time: '20:00',
    label: 'Estudo GP',
    title: 'Estudo Fevereiro',
    category: 'study',
    location: 'Casa Pedro e Ana',
    host: 'Pedro e Ana',
    minister: 'Guilherme e Amanda',
    notes: '',
    checklist: [],
    status: 'realizada',
  },
  {
    id: 'ev-mar',
    date: '2027-03-19',
    time: '20:00',
    label: 'Estudo GP',
    title: 'Estudo Março Planejado',
    category: 'study',
    location: 'Casa João e Maria',
    host: 'João e Maria',
    minister: 'Guilherme e Amanda',
    notes: '',
    checklist: [],
    status: 'planejada',
  },
];

const sampleAttendance: AttendanceMap = {
  'ev-jan': {
    eventId: 'ev-jan',
    completed: true,
    presentCoupleIds: ['c-1'],
    visitorsCount: 2,
    coupleStatuses: { 'c-1': 'present', 'c-2': 'absent' },
    guests: [
      { id: 'g-1', name: 'Visitante Carlos', broughtByGroup: 'GP Aliança com Deus', attended: true },
      { id: 'g-2', name: 'Visitante Júlia', broughtByGroup: 'GP Aliança com Deus', attended: true },
    ],
  },
  'ev-feb': {
    eventId: 'ev-feb',
    completed: true,
    presentCoupleIds: ['c-1', 'c-2'],
    visitorsCount: 1,
    coupleStatuses: { 'c-1': 'present', 'c-2': 'present' },
    guests: [
      { id: 'g-3', name: 'Visitante Marcos', broughtByGroup: 'GP Aliança com Deus', attended: true },
    ],
  },
};

const sampleCategories: RoletaCategory[] = [
  {
    id: 'cat-casamento',
    name: 'Casamento',
    color: '#d9b24c',
    description: '',
    icon: 'heart',
    priority: 1,
    active: true,
  },
];

const sampleRoletaHistory: RoletaActiveRound[] = [
  {
    id: 'round-1',
    title: 'Roleta de Fevereiro',
    createdAt: '2027-02-12T20:30:00.000Z',
    finishedAt: '2027-02-12T21:15:00.000Z',
    eventId: 'ev-feb',
    eventDate: '2027-02-12',
    status: 'finished',
    modalityId: 'classica',
    mainMode: 'conhecimento_geral',
    playScope: 'casais',
    timerEnabled: true,
    scoringEnabled: true,
    timerSec: 45,
    totalPlannedQuestions: 2,
    participants: [
      {
        id: 'p-1',
        coupleId: 'c-1',
        name: 'João e Maria',
        kind: 'couple',
        totalPoints: 20,
        correctCount: 1,
        wrongCount: 0,
        passedCount: 0,
        turnsPlayed: 1,
      },
      {
        id: 'p-2',
        coupleId: 'c-2',
        name: 'Pedro e Ana',
        kind: 'couple',
        totalPoints: 0,
        correctCount: 0,
        wrongCount: 1,
        passedCount: 0,
        turnsPlayed: 1,
      },
    ],
    currentParticipantIndex: 0,
    turns: [
      {
        id: 't-1',
        turnNumber: 1,
        answeringParticipantId: 'p-1',
        categoryId: 'cat-casamento',
        questionId: 'q-1',
        questionPrompt: 'Qual texto fala sobre o amor paciente?',
        bibleRefLabel: '1 Coríntios 13:4',
        difficulty: 'medio',
        outcome: 'correct',
        pointsAwarded: 20,
        timestamp: '2027-02-12T20:40:00.000Z',
      },
      {
        id: 't-2',
        turnNumber: 2,
        answeringParticipantId: 'p-2',
        categoryId: 'cat-casamento',
        questionId: 'q-2',
        questionPrompt: 'Quem construiu a arca?',
        bibleRefLabel: 'Gênesis 6',
        difficulty: 'facil',
        outcome: 'wrong',
        pointsAwarded: 0,
        timestamp: '2027-02-12T20:45:00.000Z',
      },
    ],
    activeCategoryIds: ['cat-casamento'],
  } as unknown as RoletaActiveRound,
];

const sampleReading: ReadingProgressState = {
  completedDays: [1, 2, 3, 4, 5],
  notes: { 1: 'Ótima leitura' },
};

const sampleActions: GroupAction[] = [
  {
    id: 'act-1',
    title: 'Visita Pastoral',
    category: 'visita',
    date: '2027-02-20',
    responsible: 'Guilherme e Amanda',
    targetAudience: 'Casal Pedro e Ana',
    objective: 'Visita de encorajamento',
    status: 'realizada',
    targetCoupleId: 'c-2',
  },
];

describe('guideIntelligenceMath', () => {
  it('resolves current and previous date ranges accurately', () => {
    const feb = resolveOverviewDateRange({
      periodType: 'month',
      year: 2027,
      month: 2,
      coupleOrMemberKey: 'all',
      activityType: 'all',
    });
    assert.equal(feb.startDate, '2027-02-01');
    assert.equal(feb.endDate, '2027-02-28');

    const prev = resolvePreviousOverviewRange({
      periodType: 'month',
      year: 2027,
      month: 2,
      coupleOrMemberKey: 'all',
      activityType: 'all',
    });
    assert.equal(prev?.startDate, '2027-01-01');
    assert.equal(prev?.endDate, '2027-01-31');
  });

  it('calculates real KPIs without counting guests as registered members and tracks period evolution', () => {
    const intelligence = computeGuideUnifiedIntelligence({
      filter: {
        periodType: 'month',
        year: 2027,
        month: 2,
        coupleOrMemberKey: 'all',
        activityType: 'all',
      },
      todayIso: '2027-02-25',
      couples: sampleCouples,
      events: sampleEvents,
      draftEvents: sampleEvents,
      attendance: sampleAttendance,
      birthdays: [],
      monthlyThemes: {},
      studies: [],
      actions: sampleActions,
      readingProgress: sampleReading,
      roletaHistory: sampleRoletaHistory,
      roletaCategories: sampleCategories,
      roletaAuditLog: [],
    });

    assert.equal(intelligence.kpis.totalCouplesRegistered, 2);
    assert.equal(intelligence.kpis.totalMembersRegistered, 4);
    assert.equal(intelligence.kpis.totalFamilyMembers, 1);
    assert.equal(intelligence.kpis.meetingsHeldCount, 1);
    assert.equal(intelligence.kpis.averagePresencePct, 100);
    assert.equal(intelligence.kpis.guestsReceivedCount, 1);
    assert.equal(intelligence.kpis.roletaAccumulatedPoints, 20);
    assert.equal(intelligence.kpis.groupEvolutionDeltaPct, 50);
    assert.equal(intelligence.kpis.groupEvolutionTrend, 'crescimento');

    assert.equal(intelligence.coupleEvolutionSeries.length, 2);
    assert.equal(intelligence.memberEvolutionSeries.length, 4);

    const detail = buildCoupleDetailProfile({
      couple: sampleCouples[0],
      intelligence,
      events: sampleEvents,
      attendance: sampleAttendance,
      roletaHistory: sampleRoletaHistory,
      roletaCategories: sampleCategories,
      actions: sampleActions,
      readingProgress: sampleReading,
    });
    assert.equal(detail.roletaRoundsParticipated, 1);
    assert.equal(detail.roletaPoints, 20);
    assert.equal(detail.roletaAccuracyPct, 100);
    assert.equal(detail.familyMembers.length, 1);
  });

  it('distinguishes null (Sem registro) from 0 when no meetings or Roleta rounds exist in range', () => {
    const emptyIntel = computeGuideUnifiedIntelligence({
      filter: {
        periodType: 'month',
        year: 2027,
        month: 11,
        coupleOrMemberKey: 'all',
        activityType: 'all',
      },
      todayIso: '2027-11-10',
      couples: sampleCouples,
      events: sampleEvents,
      draftEvents: sampleEvents,
      attendance: sampleAttendance,
      birthdays: [],
      monthlyThemes: {},
      studies: [],
      actions: [],
      readingProgress: { completedDays: [], notes: {} },
      roletaHistory: sampleRoletaHistory,
      roletaCategories: sampleCategories,
      roletaAuditLog: [],
    });

    assert.equal(emptyIntel.kpis.meetingsHeldCount, 0);
    assert.equal(emptyIntel.kpis.averagePresencePct, null);
    assert.equal(emptyIntel.kpis.roletaAccumulatedPoints, null);
    assert.equal(emptyIntel.kpis.groupEvolutionDeltaPct, null);
    assert.equal(emptyIntel.kpis.groupEvolutionTrend, 'sem_base');
  });
});

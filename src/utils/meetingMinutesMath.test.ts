import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AttendanceMap,
  CalendarEvent,
  GroupCouple,
  LeadershipConfig,
} from '../types/calendar';
import {
  buildMinutesAttendanceSummary,
  buildMinutesDocumentData,
  createDefaultMinutesDraft,
  extractMemberSpeakerOptions,
  extractMinutesVisitors,
  generateMeetingMinutesText,
} from './meetingMinutesMath';

const SAMPLE_COUPLES: GroupCouple[] = [
  {
    id: 'c1',
    names: 'Adenilson de Lima Luna e Nauara Sousa de Lima',
    spouse1: { name: 'Adenilson de Lima Luna' },
    spouse2: { name: 'Nauara Sousa de Lima' },
    address: 'Rua das Oliveiras, 120 · Centro',
    active: true,
    groupStatus: 'ativo',
  },
  {
    id: 'c2',
    names: 'Carlos Eduardo e Mariana Alves',
    spouse1: { name: 'Carlos Eduardo' },
    spouse2: { name: 'Mariana Alves' },
    address: 'Av. Esperança, 45',
    active: true,
    groupStatus: 'ativo',
  },
  {
    id: 'c3',
    names: 'Rafael e Priscila Visitantes',
    spouse1: { name: 'Rafael' },
    spouse2: { name: 'Priscila' },
    active: true,
    groupStatus: 'visitante',
  },
];

const SAMPLE_EVENT: CalendarEvent = {
  id: 'evt-jan-1',
  date: '2027-01-08',
  time: '19:30',
  category: 'study',
  label: 'Estudo',
  title: 'Aliança: o que Deus uniu',
  location: 'Rua das Oliveiras, 120 · Centro',
  host: 'Adenilson e Nauara',
  notes: '',
  checklist: [],
  program: [{ id: 'p1', title: 'Estudo Bíblico', responsible: 'Adenilson de Lima Luna' }],
};

const NEXT_EVENT: CalendarEvent = {
  id: 'evt-jan-2',
  date: '2027-01-22',
  time: '19:30',
  category: 'study',
  label: 'Estudo',
  title: 'Construindo o ano a dois',
  location: 'A definir pelo grupo',
  host: 'GP Aliança com Deus',
  notes: '',
  checklist: [],
};

const SAMPLE_LEADERSHIP: LeadershipConfig = {
  leaders: [
    {
      id: 'l1',
      role: 'guia',
      name: 'Adenilson de Lima Luna',
      phone: '11999999999',
      periodStart: '2027-01-01',
      isCurrent: true,
      historyNotes: '',
      coupleId: 'c1',
    },
  ],
  apprenticePermissions: {
    canPlanMeetings: true,
    canAccessCare: false,
    canPlanActions: true,
    canTakeAttendance: true,
  },
};

const SAMPLE_ATTENDANCE: AttendanceMap = {
  'evt-jan-1': {
    eventId: 'evt-jan-1',
    presentCoupleIds: ['c1', 'c2'],
    coupleStatuses: { c1: 'present', c2: 'partial', c3: 'present' },
    individualPresence: { c2: { spouse1: true, spouse2: false } },
    guests: [
      {
        id: 'g1',
        name: 'Lucas e Fernanda',
        broughtByCoupleId: 'c1',
        broughtByGroup: 'GP Aliança com Deus',
        attended: true,
      },
    ],
    visitorsCount: 1,
    completed: true,
  },
};

describe('meetingMinutesMath', () => {
  it('extracts individual members and couples from official Membros registry for speaker selection', () => {
    const speakers = extractMemberSpeakerOptions(SAMPLE_COUPLES);
    const labels = speakers.map((s) => s.label);
    assert.ok(labels.includes('Adenilson de Lima Luna'));
    assert.ok(labels.includes('Nauara Sousa de Lima'));
    assert.ok(labels.includes('Carlos Eduardo e Mariana Alves'));
  });

  it('merges visitors from attendance guests AND Membros cadastro de visitantes without duplicates', () => {
    const visitors = extractMinutesVisitors(SAMPLE_COUPLES, SAMPLE_ATTENDANCE['evt-jan-1']);
    assert.equal(visitors.length, 2);
    assert.ok(visitors.some((v) => v.name === 'Lucas e Fernanda' && v.source === 'chamada'));
    assert.ok(
      visitors.some(
        (v) => v.name === 'Rafael e Priscila Visitantes' && v.source === 'cadastro' && v.confirmedInCall
      )
    );
  });

  it('auto-populates draft and generates professional Ata with Cruzeiro do Sul - Acre date and single Guide signature footer', () => {
    const context = {
      groupName: 'GP Aliança com Deus',
      calendarYear: 2027,
      event: SAMPLE_EVENT,
      allEvents: [SAMPLE_EVENT, NEXT_EVENT],
      couples: SAMPLE_COUPLES,
      attendance: SAMPLE_ATTENDANCE,
      leadership: SAMPLE_LEADERSHIP,
    };

    const summary = buildMinutesAttendanceSummary(SAMPLE_COUPLES, SAMPLE_ATTENDANCE['evt-jan-1']);
    assert.equal(summary.presentCouples.length, 1);
    assert.equal(summary.partialCouples.length, 1);
    assert.equal(summary.attendingCount, 2);

    const draft = createDefaultMinutesDraft(context);
    draft.checklist.hadGames = true;
    draft.checklist.gamesDescription = 'Roleta da Verdade sobre Gênesis';
    draft.checklist.messageSpeaker = 'Adenilson de Lima Luna';

    const docData = buildMinutesDocumentData(draft, context);
    assert.equal(docData.signatureCityDate, 'Cruzeiro do Sul - Acre, 08 de janeiro de 2027.');
    assert.equal(docData.signatureRoleLabel, 'Líder');
    assert.equal(docData.signatureGuideName, 'Adenilson de Lima Luna');
    assert.equal(docData.signatureSignerLine, 'Adenilson de Lima Luna (Líder)');
    assert.equal(docData.signatureGroupBottom, 'GP Aliança com Deus');

    const formalText = generateMeetingMinutesText(draft, context, 'formal');
    assert.ok(formalText.includes('ATA DE REUNIÃO Nº 01/2027'));
    assert.ok(formalText.includes('Adenilson de Lima Luna e Nauara Sousa de Lima'));
    assert.ok(formalText.includes('Somente Carlos'));
    assert.ok(formalText.includes('Lucas e Fernanda'));
    assert.ok(formalText.includes('Rafael e Priscila Visitantes'));
    assert.ok(formalText.includes('Roleta da Verdade sobre Gênesis'));
    assert.ok(formalText.includes('Casa / Anfitrião: Casa de Adenilson e Nauara'));
    assert.ok(formalText.includes('Endereço: Rua das Oliveiras, 120 · Centro'));
    assert.ok(formalText.includes('22/01/2027'));
    assert.ok(formalText.includes('Cruzeiro do Sul - Acre, 08 de janeiro de 2027.'));
    assert.ok(
      formalText.includes(
        '________________________________________\nAdenilson de Lima Luna (Líder)\nGP Aliança com Deus'
      )
    );
    assert.equal(formalText.includes('DADOS DO GUIA E LOCAL DA REUNIÃO'), false);

    const waText = generateMeetingMinutesText(draft, context, 'whatsapp');
    assert.ok(waText.includes('*ATA DE REUNIÃO Nº 01/2027*'));
    assert.ok(waText.includes('*Adenilson de Lima Luna (Líder)*\nGP Aliança com Deus'));
  });
});

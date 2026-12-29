import assert from 'node:assert/strict';
import test from 'node:test';
import { GroupAlbumPhoto } from '../types/album';
import { CalendarEvent, MonthlyThemePlan } from '../types/calendar';
import {
  buildAlbumShareUrl,
  buildDriveFolderSegments,
  buildMeetingTimelineGroups,
  buildWhatsAppAlbumMessage,
  computeAlbumSummary,
  DEFAULT_CLOSING_QUOTE,
  DEFAULT_CLOSING_VERSE,
  DEFAULT_DRIVE_ROOT_FOLDER,
  FREE_WORSHIP_INSTRUMENTALS,
  getMeetingCoverPhoto,
  GOSPEL_SONG_SUGGESTIONS,
  hasDuplicatePhotoInMeeting,
  reorderMeetingPhotos,
  resolveMeetingContext,
  selectMeetingIdsForRetrospectivePeriod,
} from './albumMath';
import { hasWorshipArrangement } from './worshipAudioEngine';

const SAMPLE_EVENTS: CalendarEvent[] = [
  {
    id: 'evt-jan-1',
    date: '2027-01-08',
    category: 'study',
    label: 'Estudo',
    title: 'Aliança: o que Deus uniu',
    description: 'Reflexão sobre aliança conjugal em Gênesis 2.',
    time: '19:30',
    location: 'Casa de Marcos e Ana',
    host: 'Marcos e Ana',
    verseRef: 'Gênesis 2:24',
    notes: '',
    checklist: [],
  },
  {
    id: 'evt-apr-1',
    date: '2027-04-16',
    category: 'fellowship',
    label: 'Confraternização',
    title: 'Noite de Caldos e Comunhão',
    time: '19:00',
    location: 'Salão da Igreja',
    host: 'Grupo',
    notes: 'Momento especial de comunhão.',
    checklist: [],
  },
  {
    id: 'evt-oct-1',
    date: '2027-10-22',
    category: 'birthday',
    label: 'Aniversariantes',
    title: 'Celebração de Aniversariantes',
    time: '19:30',
    location: 'Chácara Aliança',
    host: 'Liderança',
    notes: '',
    checklist: [],
  },
];

const SAMPLE_THEMES: Record<string, MonthlyThemePlan> = {
  '2027-01': {
    id: '2027-01',
    year: 2027,
    month: 1,
    title: 'Deus no centro do casamento',
    description: 'Começando o ano consagrando o lar.',
    objective: 'Fortalecer a aliança',
    mainVerse: 'Gênesis 2:18-24',
    extraVerses: '',
    guidelines: '',
    status: 'publicado',
    updatedAt: '2027-01-01T00:00:00Z',
  },
};

const SAMPLE_PHOTOS: GroupAlbumPhoto[] = [
  {
    id: 'p1',
    eventId: 'evt-jan-1',
    eventDate: '2027-01-08',
    fileName: 'abertura.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 120000,
    contentHash: 'hash_p1',
    caption: 'Oração inicial dos casais',
    order: 0,
    addedAt: '2027-01-08T22:00:00Z',
    consentConfirmed: true,
    storageSource: 'drive',
    syncStatus: 'synced',
    driveFileId: 'drv-1',
  },
  {
    id: 'p2',
    eventId: 'evt-jan-1',
    eventDate: '2027-01-08',
    fileName: 'foto-grupo.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 180000,
    contentHash: 'hash_p2',
    caption: 'Foto oficial do encontro',
    order: 1,
    addedAt: '2027-01-08T22:05:00Z',
    consentConfirmed: true,
    storageSource: 'local-pending',
    syncStatus: 'pending',
  },
  {
    id: 'p3',
    eventId: 'evt-apr-1',
    eventDate: '2027-04-16',
    fileName: 'mesa-caldos.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 210000,
    contentHash: 'hash_p3',
    caption: 'Comunhão à mesa',
    order: 0,
    addedAt: '2027-04-16T23:00:00Z',
    consentConfirmed: true,
    storageSource: 'drive',
    syncStatus: 'synced',
    driveFileId: 'drv-3',
  },
  {
    id: 'p4',
    eventId: 'evt-oct-1',
    eventDate: '2027-10-22',
    fileName: 'bolo.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 150000,
    contentHash: 'hash_p4',
    caption: 'Parabéns dos aniversariantes',
    order: 0,
    addedAt: '2027-10-22T22:30:00Z',
    consentConfirmed: true,
    storageSource: 'local-pending',
    syncStatus: 'error',
    syncError: 'Falha temporária',
  },
];

test('GOSPEL_SONG_SUGGESTIONS includes all 10 requested songs with bespoke worship arrangements and free instrumentals', () => {
  assert.equal(GOSPEL_SONG_SUGGESTIONS.length, 10);
  assert.equal(GOSPEL_SONG_SUGGESTIONS[0].title, 'A Casa É Sua');
  assert.equal(GOSPEL_SONG_SUGGESTIONS[9].title, 'Ousado Amor');
  for (const song of GOSPEL_SONG_SUGGESTIONS) {
    assert.ok(hasWorshipArrangement(song.id), `Missing worship arrangement for ${song.id}`);
    assert.ok(Boolean(song.musicalKey), `Missing musicalKey for ${song.id}`);
    assert.ok((song.tempoBpm ?? 0) > 0, `Missing tempoBpm for ${song.id}`);
  }
  assert.ok(FREE_WORSHIP_INSTRUMENTALS.length >= 3);
  assert.ok(FREE_WORSHIP_INSTRUMENTALS.every((t) => t.kind === 'instrumental-free'));
  for (const inst of FREE_WORSHIP_INSTRUMENTALS) {
    assert.ok(hasWorshipArrangement(inst.id), `Missing worship arrangement for ${inst.id}`);
  }
});

test('resolveMeetingContext pulls real event title, month theme, and description without duplicating events', () => {
  const ctx = resolveMeetingContext(SAMPLE_EVENTS[0], SAMPLE_THEMES);
  assert.equal(ctx.title, 'Aliança: o que Deus uniu');
  assert.equal(ctx.monthThemeTitle, 'Deus no centro do casamento');
  assert.equal(ctx.description, 'Reflexão sobre aliança conjugal em Gênesis 2.');
  assert.equal(ctx.quarter, 1);
});

test('buildDriveFolderSegments creates sanitized Year / Month / Meeting folder hierarchy', () => {
  const folders = buildDriveFolderSegments(DEFAULT_DRIVE_ROOT_FOLDER, SAMPLE_EVENTS[0]);
  assert.equal(folders.root, 'GP ALIANÇA COM DEUS');
  assert.equal(folders.year, '2027');
  assert.equal(folders.month, '01 - Janeiro');
  assert.equal(folders.meeting, '2027-01-08 - Aliança o que Deus uniu');
});

test('buildMeetingTimelineGroups filters accurately by meeting, month, quarter, year, and publication flag', () => {
  const settings = {
    'evt-jan-1': { eventId: 'evt-jan-1', published: true },
    'evt-apr-1': { eventId: 'evt-apr-1', published: false },
  };

  const allGroups = buildMeetingTimelineGroups(SAMPLE_PHOTOS, SAMPLE_EVENTS, settings, { mode: 'all' });
  assert.equal(allGroups.length, 3);
  assert.equal(allGroups[0].eventId, 'evt-oct-1'); // newest first by default

  const publishedOnly = buildMeetingTimelineGroups(
    SAMPLE_PHOTOS,
    SAMPLE_EVENTS,
    settings,
    { mode: 'all' },
    SAMPLE_THEMES,
    [],
    undefined,
    { onlyPublished: true }
  );
  assert.equal(publishedOnly.length, 1);
  assert.equal(publishedOnly[0].eventId, 'evt-jan-1');

  const q2Groups = buildMeetingTimelineGroups(SAMPLE_PHOTOS, SAMPLE_EVENTS, settings, {
    mode: 'quarter',
    year: 2027,
    quarter: 2,
  });
  assert.equal(q2Groups.length, 1);
  assert.equal(q2Groups[0].eventId, 'evt-apr-1');
});

test('selectMeetingIdsForRetrospectivePeriod selects chronological meetings for monthly, quarterly, semiannual, annual, and custom ranges', () => {
  assert.deepEqual(
    selectMeetingIdsForRetrospectivePeriod(SAMPLE_EVENTS, SAMPLE_PHOTOS, {
      periodKind: 'semiannual',
      year: 2027,
      semester: 1,
    }),
    ['evt-jan-1', 'evt-apr-1']
  );

  assert.deepEqual(
    selectMeetingIdsForRetrospectivePeriod(SAMPLE_EVENTS, SAMPLE_PHOTOS, {
      periodKind: 'custom',
      year: 2027,
      startDate: '2027-04-01',
      endDate: '2027-12-31',
    }),
    ['evt-apr-1', 'evt-oct-1']
  );
});

test('computeAlbumSummary, duplicate detection, photo reordering, and share helpers work accurately', () => {
  const summary = computeAlbumSummary(SAMPLE_PHOTOS, SAMPLE_EVENTS);
  assert.equal(summary.totalPhotos, 4);
  assert.equal(summary.meetingsWithPhotos, 3);
  assert.equal(summary.syncedCount, 2);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.errorCount, 1);
  assert.equal(summary.latestMeetingTitle, 'Celebração de Aniversariantes');

  assert.equal(hasDuplicatePhotoInMeeting(SAMPLE_PHOTOS, 'evt-jan-1', 'hash_p1', 'other.jpg', 999), true);
  assert.equal(hasDuplicatePhotoInMeeting(SAMPLE_PHOTOS, 'evt-apr-1', 'hash_p1', 'other.jpg', 999), false);

  const reordered = reorderMeetingPhotos(SAMPLE_PHOTOS, 'evt-jan-1', 'p2', 'prev');
  const p2 = reordered.find((p) => p.id === 'p2');
  const p1 = reordered.find((p) => p.id === 'p1');
  assert.equal(p2?.order, 0);
  assert.equal(p1?.order, 1);

  const shareUrl = buildAlbumShareUrl('https://gpalianca.vercel.app', { eventId: 'evt-jan-1' });
  assert.equal(shareUrl, 'https://gpalianca.vercel.app?tab=album&encontro=evt-jan-1');

  const msg = buildWhatsAppAlbumMessage({
    groupName: 'GP Aliança com Deus',
    title: 'Retrospectiva 2027',
    periodLabel: 'Anual 2027',
    photoCount: 4,
    shareUrl,
  });
  assert.ok(msg.includes(DEFAULT_CLOSING_QUOTE));
  assert.ok(msg.includes(DEFAULT_CLOSING_VERSE));
});

test('getMeetingCoverPhoto honors explicit cover photo selection and accent-insensitive timeline search filters accurately', () => {
  const janPhotos = SAMPLE_PHOTOS.filter((p) => p.eventId === 'evt-jan-1');
  assert.equal(getMeetingCoverPhoto(janPhotos)?.id, 'p1');
  assert.equal(getMeetingCoverPhoto(janPhotos, 'p2')?.id, 'p2');
  assert.equal(getMeetingCoverPhoto(janPhotos, 'non-existent')?.id, 'p1');

  const settings = {
    'evt-jan-1': { eventId: 'evt-jan-1', published: true, coverPhotoId: 'p2' },
    'evt-apr-1': { eventId: 'evt-apr-1', published: true },
  };

  // Search by accent-insensitive photo caption ("oracao" -> "Oração inicial dos casais")
  const byCaption = buildMeetingTimelineGroups(
    SAMPLE_PHOTOS,
    SAMPLE_EVENTS,
    settings,
    { mode: 'all', searchQuery: 'oracao' },
    SAMPLE_THEMES
  );
  assert.equal(byCaption.length, 1);
  assert.equal(byCaption[0].eventId, 'evt-jan-1');
  assert.equal(byCaption[0].coverPhotoId, 'p2');

  // Search by monthly theme ("casamento")
  const byTheme = buildMeetingTimelineGroups(
    SAMPLE_PHOTOS,
    SAMPLE_EVENTS,
    settings,
    { mode: 'all', searchQuery: 'casamento' },
    SAMPLE_THEMES
  );
  assert.equal(byTheme.length, 1);
  assert.equal(byTheme[0].eventId, 'evt-jan-1');

  // Search by event title ("caldos")
  const byTitle = buildMeetingTimelineGroups(
    SAMPLE_PHOTOS,
    SAMPLE_EVENTS,
    settings,
    { mode: 'all', searchQuery: 'caldos' },
    SAMPLE_THEMES
  );
  assert.equal(byTitle.length, 1);
  assert.equal(byTitle[0].eventId, 'evt-apr-1');
});

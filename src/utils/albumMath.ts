import {
  AlbumFilterMode,
  AlbumSummaryStats,
  GospelSongSuggestion,
  GroupAlbumPhoto,
  GroupAlbumState,
  ResolvedMeetingContext,
  RetrospectiveConfig,
  RetrospectivePeriodKind,
} from '../types/album';
import {
  AnnualPlanningState,
  CalendarEvent,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../types/calendar';

export const DEFAULT_DRIVE_ROOT_FOLDER = 'GP ALIANÇA COM DEUS';

export const DEFAULT_OPENING_TITLE = 'GP ALIANÇA COM DEUS';
export const DEFAULT_OPENING_SUBTITLE =
  'Uma caminhada de fé, amor, comunhão e edificação.';
export const DEFAULT_CLOSING_QUOTE = 'Até aqui nos ajudou o Senhor!';
export const DEFAULT_CLOSING_VERSE = '1 Samuel 7:12';

export const PT_MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const GOSPEL_SONG_SUGGESTIONS: GospelSongSuggestion[] = [
  {
    id: 'gospel-01-a-casa-e-sua',
    title: 'A Casa É Sua',
    artist: 'Casa Worship',
    kind: 'gospel-catalog',
    mood: 'Adoração congregacional acolhedora',
    tempoBpm: 72,
    musicalKey: 'Sol Maior (G)',
  },
  {
    id: 'gospel-02-bondade-de-deus',
    title: 'Bondade de Deus',
    artist: 'Isaías Saad',
    kind: 'gospel-catalog',
    mood: 'Gratidão e fidelidade',
    tempoBpm: 63,
    musicalKey: 'Lá Maior (A)',
  },
  {
    id: 'gospel-03-todavia-me-alegrarei',
    title: 'Todavia Me Alegrarei',
    artist: 'Samuel Messias',
    kind: 'gospel-catalog',
    mood: 'Esperança e perseverança',
    tempoBpm: 74,
    musicalKey: 'Ré Maior (D)',
  },
  {
    id: 'gospel-04-ninguem-explica-deus',
    title: 'Ninguém Explica Deus',
    artist: 'Preto no Branco',
    kind: 'gospel-catalog',
    mood: 'Fé e testemunho',
    tempoBpm: 68,
    musicalKey: 'Dó Maior (C)',
  },
  {
    id: 'gospel-05-e-tudo-sobre-voce',
    title: 'É Tudo Sobre Você',
    artist: 'Morada',
    kind: 'gospel-catalog',
    mood: 'Devoção e entrega',
    tempoBpm: 66,
    musicalKey: 'Fá Maior (F)',
  },
  {
    id: 'gospel-06-lugar-secreto',
    title: 'Lugar Secreto',
    artist: 'Gabriela Rocha',
    kind: 'gospel-catalog',
    mood: 'Intimidade e oração',
    tempoBpm: 62,
    musicalKey: 'Mi Bemol (Eb)',
  },
  {
    id: 'gospel-07-yeshua',
    title: 'Yeshua',
    artist: 'Heloisa Rosa',
    kind: 'gospel-catalog',
    mood: 'Adoração serena',
    tempoBpm: 64,
    musicalKey: 'Mi Menor (Em)',
  },
  {
    id: 'gospel-08-acalma-o-meu-coracao',
    title: 'Acalma o Meu Coração',
    artist: 'Anderson Freire',
    kind: 'gospel-catalog',
    mood: 'Paz e cuidado pastoral',
    tempoBpm: 60,
    musicalKey: 'Si Bemol (Bb)',
  },
  {
    id: 'gospel-09-deus-de-promessas',
    title: 'Deus de Promessas',
    artist: 'Davi Sacer',
    kind: 'gospel-catalog',
    mood: 'Aliança e promessa',
    tempoBpm: 70,
    musicalKey: 'Dó Maior (C)',
  },
  {
    id: 'gospel-10-ousado-amor',
    title: 'Ousado Amor',
    artist: 'Isaias Saad',
    kind: 'gospel-catalog',
    mood: 'Celebração e graça',
    tempoBpm: 76,
    musicalKey: 'Sol Maior (G)',
  },
];

export const FREE_WORSHIP_INSTRUMENTALS: GospelSongSuggestion[] = [
  {
    id: 'instrumental-graca-suave',
    title: 'Graça Suave (Piano & Cordas)',
    artist: 'Trilha Instrumental Livre · GP Aliança',
    kind: 'instrumental-free',
    mood: 'Sereno e emocionante · Livre de direitos autorais',
    tempoBpm: 68,
  },
  {
    id: 'instrumental-alianca-de-paz',
    title: 'Aliança de Paz (Adoração Contemplativa)',
    artist: 'Trilha Instrumental Livre · GP Aliança',
    kind: 'instrumental-free',
    mood: 'Reflexivo e acolhedor · Livre de direitos autorais',
    tempoBpm: 62,
  },
  {
    id: 'instrumental-alegria-comunhao',
    title: 'Alegria em Comunhão (Celebração)',
    artist: 'Trilha Instrumental Livre · GP Aliança',
    kind: 'instrumental-free',
    mood: 'Luminoso e celebrativo · Livre de direitos autorais',
    tempoBpm: 76,
  },
];

export function createEmptyGroupAlbumState(): GroupAlbumState {
  return {
    photos: [],
    meetingSettings: {},
    driveConfig: {
      rootFolderName: DEFAULT_DRIVE_ROOT_FOLDER,
    },
    retrospectives: [],
  };
}

export function parseIsoDateParts(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr || '').trim());
  if (!match) {
    return { year: 2027, month: 1, day: 1 };
  }
  return {
    year: Number(match[1]),
    month: Math.min(12, Math.max(1, Number(match[2]))),
    day: Math.min(31, Math.max(1, Number(match[3]))),
  };
}

export function getQuarterForMonth(month: number): 1 | 2 | 3 | 4 {
  if (month <= 3) return 1;
  if (month <= 6) return 2;
  if (month <= 9) return 3;
  return 4;
}

export function formatIsoDateBr(dateStr: string): string {
  const { year, month, day } = parseIsoDateParts(dateStr);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function getMonthNamePt(month: number): string {
  return PT_MONTH_NAMES[Math.min(12, Math.max(1, month)) - 1] ?? 'Janeiro';
}

/**
 * Resolves full meeting metadata (title, monthly theme, study/devotional context)
 * directly from existing CalendarEvent + MonthlyThemePlan + AnnualPlanningState.
 * Never creates duplicate event records.
 */
export function resolveMeetingContext(
  event: CalendarEvent,
  monthlyThemes: Record<string, MonthlyThemePlan> = {},
  studies: MeetingStudyPlan[] = [],
  annualPlanning?: AnnualPlanningState
): ResolvedMeetingContext {
  const { year, month } = parseIsoDateParts(event.date);
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const themePlan = monthlyThemes[monthKey];

  let monthThemeTitle = themePlan?.title?.trim() || '';
  if (!monthThemeTitle && annualPlanning) {
    const yearPlan = annualPlanning.years?.[String(year)];
    const annualMonth = yearPlan?.months?.[month];
    if (annualMonth) {
      if (annualMonth.customThemeTitle?.trim()) {
        monthThemeTitle = annualMonth.customThemeTitle.trim();
      } else if (annualMonth.themeId) {
        const libTheme = annualPlanning.themes?.find((t) => t.id === annualMonth.themeId);
        if (libTheme?.title) {
          monthThemeTitle = libTheme.title;
        }
      }
    }
  }

  const linkedStudy = studies.find(
    (s) => (event.studyId && s.id === event.studyId) || s.eventId === event.id
  );

  const descriptionParts: string[] = [];
  if (event.description?.trim()) descriptionParts.push(event.description.trim());
  else if (linkedStudy?.objective?.trim()) descriptionParts.push(linkedStudy.objective.trim());
  else if (event.notes?.trim()) descriptionParts.push(event.notes.trim());
  else if (themePlan?.description?.trim()) descriptionParts.push(themePlan.description.trim());

  const bibleRef =
    event.verseRef?.trim() ||
    linkedStudy?.mainBibleText?.trim() ||
    themePlan?.mainVerse?.trim() ||
    '';

  return {
    eventId: event.id,
    date: event.date,
    year,
    month,
    quarter: getQuarterForMonth(month),
    title: event.title || event.label || 'Encontro do Grupo',
    label: event.label || 'Encontro',
    category: event.category,
    time: event.time || '',
    location: event.location || event.host || '',
    monthThemeTitle,
    description: descriptionParts[0] ?? '',
    bibleRef,
  };
}

export function sanitizeDriveFolderName(raw: string, fallback = 'Encontro'): string {
  const cleaned = String(raw || '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, 80);
}

export function buildDriveFolderSegments(
  rootFolderName: string,
  event: Pick<CalendarEvent, 'date' | 'title' | 'label'>
): {
  root: string;
  year: string;
  month: string;
  meeting: string;
} {
  const { year, month } = parseIsoDateParts(event.date);
  const monthNum = String(month).padStart(2, '0');
  const monthLabel = `${monthNum} - ${getMonthNamePt(month)}`;
  const safeTitle = sanitizeDriveFolderName(event.title || event.label, 'Encontro');
  return {
    root: sanitizeDriveFolderName(rootFolderName || DEFAULT_DRIVE_ROOT_FOLDER, DEFAULT_DRIVE_ROOT_FOLDER),
    year: String(year),
    month: monthLabel,
    meeting: `${event.date} - ${safeTitle}`,
  };
}

export interface TimelineMeetingGroup {
  eventId: string;
  context: ResolvedMeetingContext;
  photos: GroupAlbumPhoto[];
  published: boolean;
  coverPhotoId?: string;
}

export interface AlbumTimelineFilter {
  mode: AlbumFilterMode;
  eventId?: string;
  year?: number;
  month?: number;
  quarter?: 1 | 2 | 3 | 4;
  searchQuery?: string;
}

export function getMeetingCoverPhoto(
  photos: GroupAlbumPhoto[],
  coverPhotoId?: string
): GroupAlbumPhoto | null {
  if (photos.length === 0) return null;
  if (coverPhotoId) {
    const found = photos.find((p) => p.id === coverPhotoId);
    if (found) return found;
  }
  return photos[0];
}

export function sortPhotosChronologically(photos: GroupAlbumPhoto[]): GroupAlbumPhoto[] {
  return [...photos].sort((a, b) => {
    const dateCmp = a.eventDate.localeCompare(b.eventDate);
    if (dateCmp !== 0) return dateCmp;
    if (a.order !== b.order) return a.order - b.order;
    return a.addedAt.localeCompare(b.addedAt);
  });
}

export function buildMeetingTimelineGroups(
  photos: GroupAlbumPhoto[],
  events: CalendarEvent[],
  meetingSettings: GroupAlbumState['meetingSettings'],
  filter: AlbumTimelineFilter,
  monthlyThemes: Record<string, MonthlyThemePlan> = {},
  studies: MeetingStudyPlan[] = [],
  annualPlanning?: AnnualPlanningState,
  options?: { onlyPublished?: boolean; sortDirection?: 'asc' | 'desc' }
): TimelineMeetingGroup[] {
  const eventMap = new Map<string, CalendarEvent>(events.map((e) => [e.id, e]));
  const grouped = new Map<string, GroupAlbumPhoto[]>();

  for (const photo of photos) {
    if (options?.onlyPublished && !meetingSettings[photo.eventId]?.published) {
      continue;
    }
    const existing = grouped.get(photo.eventId);
    if (existing) {
      existing.push(photo);
    } else {
      grouped.set(photo.eventId, [photo]);
    }
  }

  const groups: TimelineMeetingGroup[] = [];

  for (const [eventId, rawList] of grouped.entries()) {
    const event = eventMap.get(eventId);
    const fallbackDate = rawList[0]?.eventDate || '2027-01-01';
    const syntheticEvent: CalendarEvent = event ?? {
      id: eventId,
      date: fallbackDate,
      category: 'study',
      label: 'Encontro',
      title: 'Encontro do Grupo',
      time: '',
      location: '',
      host: '',
      notes: '',
      checklist: [],
    };
    const context = resolveMeetingContext(syntheticEvent, monthlyThemes, studies, annualPlanning);

    if (filter.mode === 'meeting' && filter.eventId && eventId !== filter.eventId) {
      continue;
    }
    if (filter.mode === 'month') {
      if (filter.year && context.year !== filter.year) continue;
      if (filter.month && context.month !== filter.month) continue;
    }
    if (filter.mode === 'quarter') {
      if (filter.year && context.year !== filter.year) continue;
      if (filter.quarter && context.quarter !== filter.quarter) continue;
    }
    if (filter.mode === 'year') {
      if (filter.year && context.year !== filter.year) continue;
    }

    const orderedPhotos = [...rawList].sort(
      (a, b) => a.order - b.order || a.addedAt.localeCompare(b.addedAt)
    );

    if (filter.searchQuery?.trim()) {
      const q = filter.searchQuery
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      const haystack = [
        context.title,
        context.label,
        context.monthThemeTitle,
        context.description,
        context.bibleRef,
        formatIsoDateBr(context.date),
        ...orderedPhotos.map((p) => p.caption),
      ]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (!haystack.includes(q)) continue;
    }

    groups.push({
      eventId,
      context,
      photos: orderedPhotos,
      published: Boolean(meetingSettings[eventId]?.published),
      coverPhotoId: meetingSettings[eventId]?.coverPhotoId,
    });
  }

  const dir = options?.sortDirection === 'asc' ? 1 : -1;
  groups.sort((a, b) => dir * a.context.date.localeCompare(b.context.date));
  return groups;
}

export function selectMeetingIdsForRetrospectivePeriod(
  events: CalendarEvent[],
  photos: GroupAlbumPhoto[],
  params: {
    periodKind: RetrospectivePeriodKind;
    year: number;
    month?: number;
    quarter?: 1 | 2 | 3 | 4;
    semester?: 1 | 2;
    startDate?: string;
    endDate?: string;
  }
): string[] {
  const eventIdsWithPhotos = new Set(photos.map((p) => p.eventId));
  const eventMap = new Map(events.map((e) => [e.id, e]));

  const matching: Array<{ eventId: string; date: string }> = [];

  for (const eventId of eventIdsWithPhotos) {
    const evt = eventMap.get(eventId);
    const date = evt?.date || photos.find((p) => p.eventId === eventId)?.eventDate || '';
    if (!date) continue;
    const { year, month } = parseIsoDateParts(date);
    const quarter = getQuarterForMonth(month);
    const semester: 1 | 2 = month <= 6 ? 1 : 2;

    let include = false;
    switch (params.periodKind) {
      case 'monthly':
        include = year === params.year && month === (params.month ?? month);
        break;
      case 'quarterly':
        include = year === params.year && quarter === (params.quarter ?? quarter);
        break;
      case 'semiannual':
        include = year === params.year && semester === (params.semester ?? semester);
        break;
      case 'annual':
        include = year === params.year;
        break;
      case 'custom': {
        const afterStart = !params.startDate || date >= params.startDate;
        const beforeEnd = !params.endDate || date <= params.endDate;
        include = afterStart && beforeEnd;
        break;
      }
    }

    if (include) {
      matching.push({ eventId, date });
    }
  }

  matching.sort((a, b) => a.date.localeCompare(b.date));
  return matching.map((m) => m.eventId);
}

export function formatRetrospectivePeriodLabel(params: {
  periodKind: RetrospectivePeriodKind;
  year: number;
  month?: number;
  quarter?: 1 | 2 | 3 | 4;
  semester?: 1 | 2;
  startDate?: string;
  endDate?: string;
}): string {
  switch (params.periodKind) {
    case 'monthly':
      return `${getMonthNamePt(params.month ?? 1)} de ${params.year}`;
    case 'quarterly':
      return `${params.quarter ?? 1}º Trimestre de ${params.year}`;
    case 'semiannual':
      return `${params.semester ?? 1}º Semestre de ${params.year}`;
    case 'annual':
      return `Retrospectiva Anual ${params.year}`;
    case 'custom': {
      const start = params.startDate ? formatIsoDateBr(params.startDate) : 'Início';
      const end = params.endDate ? formatIsoDateBr(params.endDate) : 'Atual';
      return `Período ${start} a ${end}`;
    }
  }
}

export function computeAlbumSummary(
  photos: GroupAlbumPhoto[],
  events: CalendarEvent[]
): AlbumSummaryStats {
  if (photos.length === 0) {
    return {
      totalPhotos: 0,
      meetingsWithPhotos: 0,
      latestMeetingTitle: null,
      latestMeetingDate: null,
      latestPeriodLabel: null,
      syncedCount: 0,
      pendingCount: 0,
      errorCount: 0,
    };
  }

  const eventMap = new Map(events.map((e) => [e.id, e]));
  const uniqueMeetings = new Set<string>();
  let syncedCount = 0;
  let pendingCount = 0;
  let errorCount = 0;
  let latestDate = '';
  let latestEventId = '';

  for (const photo of photos) {
    uniqueMeetings.add(photo.eventId);
    if (photo.syncStatus === 'synced') syncedCount += 1;
    else if (photo.syncStatus === 'error') errorCount += 1;
    else pendingCount += 1;

    if (!latestDate || photo.eventDate > latestDate) {
      latestDate = photo.eventDate;
      latestEventId = photo.eventId;
    }
  }

  const latestEvent = eventMap.get(latestEventId);
  const { year, month } = parseIsoDateParts(latestDate);

  return {
    totalPhotos: photos.length,
    meetingsWithPhotos: uniqueMeetings.size,
    latestMeetingTitle: latestEvent?.title || latestEvent?.label || 'Encontro registrado',
    latestMeetingDate: latestDate,
    latestPeriodLabel: `${getMonthNamePt(month)}/${year} · ${getQuarterForMonth(month)}º Trimestre`,
    syncedCount,
    pendingCount,
    errorCount,
  };
}

export function reorderMeetingPhotos(
  photos: GroupAlbumPhoto[],
  eventId: string,
  photoId: string,
  direction: 'prev' | 'next'
): GroupAlbumPhoto[] {
  const meetingPhotos = photos
    .filter((p) => p.eventId === eventId)
    .sort((a, b) => a.order - b.order || a.addedAt.localeCompare(b.addedAt));

  const idx = meetingPhotos.findIndex((p) => p.id === photoId);
  if (idx === -1) return photos;

  const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= meetingPhotos.length) return photos;

  const reordered = [...meetingPhotos];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(targetIdx, 0, moved);

  const newOrderMap = new Map<string, number>();
  reordered.forEach((p, index) => {
    newOrderMap.set(p.id, index);
  });

  return photos.map((p) =>
    p.eventId === eventId && newOrderMap.has(p.id)
      ? { ...p, order: newOrderMap.get(p.id)! }
      : p
  );
}

export function hasDuplicatePhotoInMeeting(
  photos: GroupAlbumPhoto[],
  eventId: string,
  contentHash: string,
  fileName: string,
  sizeBytes: number
): boolean {
  return photos.some(
    (p) =>
      p.eventId === eventId &&
      ((contentHash && p.contentHash === contentHash) ||
        (p.fileName.toLowerCase() === fileName.toLowerCase() && p.sizeBytes === sizeBytes))
  );
}

export function buildAlbumShareUrl(
  baseUrl: string,
  options: { eventId?: string; retrospectiveTitle?: string }
): string {
  const cleanBase = baseUrl.split('?')[0].split('#')[0];
  const params = new URLSearchParams();
  params.set('tab', 'album');
  if (options.eventId) {
    params.set('encontro', options.eventId);
  }
  if (options.retrospectiveTitle) {
    params.set('retro', options.retrospectiveTitle);
  }
  return `${cleanBase}?${params.toString()}`;
}

export function buildWhatsAppAlbumMessage(params: {
  groupName: string;
  title: string;
  periodLabel: string;
  photoCount: number;
  shareUrl?: string;
  closingQuote?: string;
  closingVerse?: string;
}): string {
  const lines = [
    `*${params.groupName}*`,
    `📸 *${params.title}*`,
    `📅 ${params.periodLabel} · ${params.photoCount} ${params.photoCount === 1 ? 'fotografia' : 'fotografias'}`,
    '',
    `"${params.closingQuote || DEFAULT_CLOSING_QUOTE}" — ${params.closingVerse || DEFAULT_CLOSING_VERSE}`,
  ];
  if (params.shareUrl) {
    lines.push('', `🔗 Acesse o álbum do grupo: ${params.shareUrl}`);
  }
  return lines.join('\n');
}

export function getRetrospectivePhotos(
  photos: GroupAlbumPhoto[],
  selectedEventIds: string[]
): GroupAlbumPhoto[] {
  const selectedSet = new Set(selectedEventIds);
  return sortPhotosChronologically(photos.filter((p) => selectedSet.has(p.eventId)));
}

export function createDefaultRetrospectiveConfig(
  year: number,
  selectedEventIds: string[],
  periodKind: RetrospectivePeriodKind = 'annual'
): RetrospectiveConfig {
  const periodLabel = formatRetrospectivePeriodLabel({ periodKind, year });
  return {
    id: `retro-${Date.now()}`,
    title: `Retrospectiva ${year} — ${DEFAULT_OPENING_TITLE}`,
    periodKind,
    periodLabel,
    year,
    month: 1,
    quarter: 1,
    semester: 1,
    selectedEventIds,
    musicTrackId: GOSPEL_SONG_SUGGESTIONS[0].id,
    fallbackInstrumentalId: FREE_WORSHIP_INSTRUMENTALS[0].id,
    slideDurationSec: 5,
    transitionStyle: 'fade',
    kenBurnsMotion: true,
    openingTitle: DEFAULT_OPENING_TITLE,
    openingSubtitle: DEFAULT_OPENING_SUBTITLE,
    closingQuote: DEFAULT_CLOSING_QUOTE,
    closingVerse: DEFAULT_CLOSING_VERSE,
    noMusicMode: false,
    createdAt: new Date().toISOString(),
  };
}

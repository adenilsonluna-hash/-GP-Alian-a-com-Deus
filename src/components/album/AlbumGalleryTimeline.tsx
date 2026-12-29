import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Download,
  Eye,
  EyeOff,
  Film,
  Link2,
  Maximize2,
  Music,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { AlbumFilterMode, GroupAlbumPhoto, MeetingAlbumSettings } from '../../types/album';
import {
  AnnualPlanningState,
  CalendarEvent,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../../types/calendar';
import {
  buildMeetingTimelineGroups,
  formatIsoDateBr,
  FREE_WORSHIP_INSTRUMENTALS,
  getMeetingCoverPhoto,
  getMonthNamePt,
  GOSPEL_SONG_SUGGESTIONS,
  PT_MONTH_NAMES,
  TimelineMeetingGroup,
} from '../../utils/albumMath';

export interface AlbumGalleryTimelineProps {
  calendarYear: number;
  events: CalendarEvent[];
  photos: GroupAlbumPhoto[];
  meetingSettings: Record<string, MeetingAlbumSettings>;
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  annualPlanning?: AnnualPlanningState;
  isAdmin: boolean;
  photoSrcMap: Record<string, string>;
  initialOpenEventId?: string | null;
  onClearInitialOpenEventId?: () => void;
  onBackToOverview: () => void;
  onOpenManageMeeting: (eventId: string) => void;
  onOpenLightbox: (photos: GroupAlbumPhoto[], startIndex: number) => void;
  onDownloadPhoto: (photo: GroupAlbumPhoto) => Promise<void>;
  onCopyAlbumLink: (eventId: string, published: boolean) => void;
  onShareMeetingWhatsApp: (group: TimelineMeetingGroup) => void;
  onLaunchMeetingSlideshow: (group: TimelineMeetingGroup, trackId?: string) => void;
  onTogglePublishMeeting: (eventId: string) => void;
}

const FILTER_OPTIONS: Array<{ id: AlbumFilterMode; label: string }> = [
  { id: 'all', label: 'Histórico completo' },
  { id: 'meeting', label: 'Por encontro' },
  { id: 'month', label: 'Por mês' },
  { id: 'quarter', label: 'Por trimestre' },
  { id: 'year', label: 'Por ano' },
];

export function AlbumGalleryTimeline({
  calendarYear,
  events,
  photos,
  meetingSettings,
  monthlyThemes,
  studies,
  annualPlanning,
  isAdmin,
  photoSrcMap,
  initialOpenEventId,
  onClearInitialOpenEventId,
  onBackToOverview,
  onOpenManageMeeting,
  onOpenLightbox,
  onDownloadPhoto,
  onCopyAlbumLink,
  onShareMeetingWhatsApp,
  onLaunchMeetingSlideshow,
  onTogglePublishMeeting,
}: AlbumGalleryTimelineProps) {
  const [filterMode, setFilterMode] = useState<AlbumFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<number>(calendarYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [selectedQuarter, setSelectedQuarter] = useState<1 | 2 | 3 | 4>(1);
  const [openedEventId, setOpenedEventId] = useState<string | null>(initialOpenEventId ?? null);
  const [galleryMusicTrackId, setGalleryMusicTrackId] = useState<string>(
    GOSPEL_SONG_SUGGESTIONS[0].id
  );

  const availableYears = useMemo(() => {
    const years = new Set<number>([calendarYear]);
    photos.forEach((p) => {
      const y = Number(p.eventDate.slice(0, 4));
      if (y >= 2020) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [calendarYear, photos]);

  const allGroupsForDropdown = useMemo(
    () =>
      buildMeetingTimelineGroups(
        photos,
        events,
        meetingSettings,
        { mode: 'all' },
        monthlyThemes,
        studies,
        annualPlanning,
        { onlyPublished: !isAdmin, sortDirection: 'desc' }
      ),
    [photos, events, meetingSettings, monthlyThemes, studies, annualPlanning, isAdmin]
  );

  const timelineGroups = useMemo(
    () =>
      buildMeetingTimelineGroups(
        photos,
        events,
        meetingSettings,
        {
          mode: filterMode,
          eventId: filterMode === 'meeting' ? selectedEventId || undefined : undefined,
          year:
            filterMode === 'month' || filterMode === 'quarter' || filterMode === 'year'
              ? selectedYear
              : undefined,
          month: filterMode === 'month' ? selectedMonth : undefined,
          quarter: filterMode === 'quarter' ? selectedQuarter : undefined,
          searchQuery: searchQuery.trim() || undefined,
        },
        monthlyThemes,
        studies,
        annualPlanning,
        { onlyPublished: !isAdmin, sortDirection: 'desc' }
      ),
    [
      photos,
      events,
      meetingSettings,
      filterMode,
      selectedEventId,
      selectedYear,
      selectedMonth,
      selectedQuarter,
      searchQuery,
      monthlyThemes,
      studies,
      annualPlanning,
      isAdmin,
    ]
  );

  const openedGroup = useMemo(() => {
    const targetId = openedEventId || initialOpenEventId;
    if (!targetId) return null;
    return allGroupsForDropdown.find((g) => g.eventId === targetId) ?? null;
  }, [openedEventId, initialOpenEventId, allGroupsForDropdown]);

  // Single meeting full gallery view
  if (openedGroup) {
    return (
      <div className="space-y-5" data-testid="album-meeting-gallery-view">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setOpenedEventId(null);
                onClearInitialOpenEventId?.();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e3d7be] bg-white px-3 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Voltar à linha do tempo</span>
            </button>
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                {openedGroup.context.title}
              </h3>
              <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">
                {formatIsoDateBr(openedGroup.context.date)}
                {openedGroup.context.monthThemeTitle
                  ? ` · ${openedGroup.context.monthThemeTitle}`
                  : ''}
                {' · '}
                {openedGroup.photos.length}{' '}
                {openedGroup.photos.length === 1 ? 'fotografia' : 'fotografias'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Music
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8f6714] dark:text-[#f5dc8e]"
                aria-hidden="true"
              />
              <select
                aria-label="Música gospel para apresentação"
                data-testid="gallery-music-select"
                value={galleryMusicTrackId}
                onChange={(e) => setGalleryMusicTrackId(e.target.value)}
                className="min-h-[40px] max-w-[230px] rounded-lg border border-[#dfd2b6] bg-[#faf7f0] pl-8 pr-3 py-1.5 text-xs font-medium text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
              >
                <optgroup label="10 Louvores Sugeridos">
                  {GOSPEL_SONG_SUGGESTIONS.map((s, idx) => (
                    <option key={s.id} value={s.id}>
                      {idx + 1}. {s.title} — {s.artist}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Instrumentais Livres">
                  {FREE_WORSHIP_INSTRUMENTALS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
                <option value="none">Sem música (álbum navegável)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => onLaunchMeetingSlideshow(openedGroup, galleryMusicTrackId)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              <span>Apresentar em tela cheia</span>
            </button>

            <button
              type="button"
              onClick={() => onCopyAlbumLink(openedGroup.eventId, openedGroup.published)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e3d7be] bg-white px-3 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6]"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Copiar link</span>
            </button>

            <button
              type="button"
              onClick={() => onShareMeetingWhatsApp(openedGroup)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e3d7be] bg-white px-3 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => onTogglePublishMeeting(openedGroup.eventId)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e3d7be] bg-[#faf7f0] px-3 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6]"
                >
                  {openedGroup.published ? (
                    <>
                      <Eye className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Publicado</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-4 w-4 text-[#8c7e65]" aria-hidden="true" />
                      <span>Privado</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenManageMeeting(openedGroup.eventId)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#c8ab66] bg-[#faf4e4] px-3 py-2 text-xs font-semibold text-[#7b5810] hover:bg-[#f2e6c8] dark:border-[#6e551a] dark:bg-[#1f1809] dark:text-[#f5dc8e]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Gerenciar fotos</span>
                </button>
              </>
            )}
          </div>
        </div>

        {openedGroup.context.description && (
          <p className="text-sm leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
            {openedGroup.context.description}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {openedGroup.photos.map((photo, idx) => {
            const src = photoSrcMap[photo.id] || photo.previewDataUrl || '';
            return (
              <figure
                key={photo.id}
                className="group overflow-hidden rounded-2xl border border-[#e3d7be] bg-white shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#14110a]">
                  {src ? (
                    <img
                      src={src}
                      alt={photo.caption || openedGroup.context.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-[#a69d88]">
                      {photo.fileName}
                    </div>
                  )}

                  <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(openedGroup.photos, idx)}
                      aria-label={`Ampliar ${photo.fileName}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-black/65 text-white backdrop-blur-xs hover:bg-black hover:text-[#f5dc8e]"
                    >
                      <Maximize2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDownloadPhoto(photo)}
                      aria-label={`Baixar ${photo.fileName}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-black/65 text-white backdrop-blur-xs hover:bg-black hover:text-[#f5dc8e]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {photo.caption && (
                  <figcaption className="px-4 py-3 text-xs leading-relaxed text-[#4b4235] dark:text-[#d8cfb9]">
                    {photo.caption}
                  </figcaption>
                )}
              </figure>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="album-gallery-timeline">
      {/* Header + back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e3d7be] bg-white px-3 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar ao painel</span>
          </button>
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
              Linha do Tempo & Álbuns do Grupo
            </h3>
            <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">
              Memória cronológica dos encontros, celebrações e momentos de comunhão.
            </p>
          </div>
        </div>
      </div>

      {/* Simple period filters + search */}
      <div className="space-y-3 rounded-2xl border border-[#e3d7be] bg-white p-4 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar álbuns por período">
            {FILTER_OPTIONS.map((opt) => {
              const active = filterMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterMode(opt.id)}
                  data-testid={`album-filter-${opt.id}`}
                  className={`min-h-[38px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#9a6f18] font-semibold text-white dark:bg-[#d9b24c] dark:text-black'
                      : 'bg-[#faf7f0] text-[#5a5143] hover:bg-[#f2ead9] dark:bg-[#14110a] dark:text-[#c8bfa8] dark:hover:bg-[#1f190c]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c7e65]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="album-timeline-search"
              placeholder="Buscar encontro, tema ou legenda..."
              aria-label="Buscar na linha do tempo do álbum"
              className="gp-search-input min-h-[38px] w-full rounded-lg border border-[#cbb78c] bg-white pl-8 pr-8 py-1.5 text-xs font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6e614d] hover:text-[#14110c] dark:text-[#c8bfa8] dark:hover:text-[#fffdf7]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Contextual selector only when needed */}
        {filterMode === 'meeting' && (
          <select
            aria-label="Escolher encontro"
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="min-h-[38px] rounded-lg border border-[#cbb78c] bg-white px-3 py-1.5 text-xs font-medium text-[#14110c] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
          >
            <option value="">Todos os encontros com fotos</option>
            {allGroupsForDropdown.map((g) => (
              <option key={g.eventId} value={g.eventId}>
                {formatIsoDateBr(g.context.date)} · {g.context.title}
              </option>
            ))}
          </select>
        )}

        {filterMode === 'month' && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Mês"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="min-h-[38px] rounded-lg border border-[#dfd2b6] bg-[#faf7f0] px-3 py-1.5 text-xs text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            >
              {PT_MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Ano"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[38px] rounded-lg border border-[#dfd2b6] bg-[#faf7f0] px-3 py-1.5 text-xs text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}

        {filterMode === 'quarter' && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Trimestre"
              value={selectedQuarter}
              onChange={(e) => setSelectedQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)}
              className="min-h-[38px] rounded-lg border border-[#dfd2b6] bg-[#faf7f0] px-3 py-1.5 text-xs text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            >
              <option value={1}>1º Trimestre (Jan–Mar)</option>
              <option value={2}>2º Trimestre (Abr–Jun)</option>
              <option value={3}>3º Trimestre (Jul–Set)</option>
              <option value={4}>4º Trimestre (Out–Dez)</option>
            </select>
            <select
              aria-label="Ano"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[38px] rounded-lg border border-[#dfd2b6] bg-[#faf7f0] px-3 py-1.5 text-xs text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}

        {filterMode === 'year' && (
          <select
            aria-label="Ano"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="min-h-[38px] rounded-lg border border-[#dfd2b6] bg-[#faf7f0] px-3 py-1.5 text-xs text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Chronological Timeline */}
      {timelineGroups.length === 0 ? (
        <div className="rounded-2xl border border-[#e3d7be] bg-[#faf7f0]/60 px-6 py-12 text-center dark:border-[#2c2310] dark:bg-[#0d0c08]">
          <Calendar className="mx-auto h-8 w-8 text-[#a69369]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[#1e1b14] dark:text-[#f5efe0]">
            Nenhum álbum encontrado para este filtro.
          </p>
          <p className="mt-1 text-xs text-[#6f6452] dark:text-[#a69d88]">
            {isAdmin
              ? 'Adicione fotografias a um encontro do calendário para iniciar a linha do tempo do grupo.'
              : 'Os álbuns aparecem aqui assim que a liderança publicar os registros dos encontros.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {timelineGroups.map((group) => {
            const cover = getMeetingCoverPhoto(group.photos, group.coverPhotoId);
            const orderedForPreview = cover
              ? [cover, ...group.photos.filter((p) => p.id !== cover.id)]
              : group.photos;
            const previewPhotos = orderedForPreview.slice(0, 4);
            const remaining = Math.max(0, orderedForPreview.length - previewPhotos.length);

            return (
              <article
                key={group.eventId}
                className="overflow-hidden rounded-2xl border border-[#e3d7be] bg-white p-5 shadow-xs transition-colors hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none dark:hover:border-[#8f6f22]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6f6452] dark:text-[#a69d88]">
                      <span className="font-semibold tabular-nums text-[#8f6714] dark:text-[#f5dc8e]">
                        {formatIsoDateBr(group.context.date)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {getMonthNamePt(group.context.month)}/{group.context.year}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {group.photos.length}{' '}
                        {group.photos.length === 1 ? 'foto' : 'fotos'}
                      </span>
                      {isAdmin && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{group.published ? 'Publicado' : 'Privado'}</span>
                        </>
                      )}
                    </div>
                    <h4 className="mt-1 font-serif text-lg font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      {group.context.title}
                    </h4>
                    {group.context.monthThemeTitle && (
                      <p className="mt-0.5 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
                        Tema do mês: {group.context.monthThemeTitle}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenedEventId(group.eventId)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                    >
                      <span>Abrir galeria</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onOpenManageMeeting(group.eventId)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e3d7be] bg-[#faf7f0] px-3 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6]"
                      >
                        <span>Gerenciar</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Large, inviting photo preview strip */}
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {previewPhotos.map((photo, idx) => {
                    const src = photoSrcMap[photo.id] || photo.previewDataUrl || '';
                    const showMoreOverlay = idx === previewPhotos.length - 1 && remaining > 0;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() =>
                          showMoreOverlay
                            ? setOpenedEventId(group.eventId)
                            : onOpenLightbox(group.photos, idx)
                        }
                        className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-[#14110a] text-left focus-visible:outline-2 focus-visible:outline-[#d9b24c]"
                      >
                        {src ? (
                          <img
                            src={src}
                            alt={photo.caption || group.context.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs text-[#a69d88]">
                            {photo.fileName}
                          </div>
                        )}
                        {showMoreOverlay && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/65 font-serif text-lg font-semibold text-[#f5dc8e]">
                            +{remaining} fotos
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

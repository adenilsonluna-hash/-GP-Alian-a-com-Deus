import { ChangeEvent, DragEvent, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  Cloud,
  CloudOff,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Images,
  Loader2,
  Maximize2,
  RefreshCw,
  Star,
  Trash2,
} from 'lucide-react';
import { GroupAlbumPhoto, MeetingAlbumSettings } from '../../types/album';
import {
  AnnualPlanningState,
  CalendarEvent,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../../types/calendar';
import {
  buildDriveFolderSegments,
  DEFAULT_DRIVE_ROOT_FOLDER,
  formatIsoDateBr,
  resolveMeetingContext,
} from '../../utils/albumMath';

export interface AlbumUploadPanelProps {
  events: CalendarEvent[];
  photos: GroupAlbumPhoto[];
  meetingSettings: Record<string, MeetingAlbumSettings>;
  monthlyThemes: Record<string, MonthlyThemePlan>;
  studies: MeetingStudyPlan[];
  annualPlanning?: AnnualPlanningState;
  selectedEventId: string;
  onSelectEventId: (eventId: string) => void;
  driveConnected: boolean;
  driveRootFolderName: string;
  isUploading: boolean;
  onAddPhotos: (event: CalendarEvent, files: File[], caption: string, consentConfirmed: boolean) => Promise<void>;
  onUpdateCaption: (photoId: string, caption: string) => void;
  onReorderPhoto: (eventId: string, photoId: string, direction: 'prev' | 'next') => void;
  onRequestDeletePhoto: (photo: GroupAlbumPhoto) => void;
  onRetryPhotoSync: (photo: GroupAlbumPhoto) => Promise<void>;
  onDownloadPhoto: (photo: GroupAlbumPhoto) => Promise<void>;
  onTogglePublishMeeting: (eventId: string) => void;
  onSetCoverPhoto: (eventId: string, photoId: string) => void;
  onOpenGalleryForMeeting: (eventId: string) => void;
  onOpenLightbox: (photos: GroupAlbumPhoto[], startIndex: number) => void;
  onBackToOverview: () => void;
  photoSrcMap: Record<string, string>;
}

export function AlbumUploadPanel({
  events,
  photos,
  meetingSettings,
  monthlyThemes,
  studies,
  annualPlanning,
  selectedEventId,
  onSelectEventId,
  driveConnected,
  driveRootFolderName,
  isUploading,
  onAddPhotos,
  onUpdateCaption,
  onReorderPhoto,
  onRequestDeletePhoto,
  onRetryPhotoSync,
  onDownloadPhoto,
  onTogglePublishMeeting,
  onSetCoverPhoto,
  onOpenGalleryForMeeting,
  onOpenLightbox,
  onBackToOverview,
  photoSrcMap,
}: AlbumUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [batchCaption, setBatchCaption] = useState('');
  const [consentConfirmed, setConsentConfirmed] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const [dateJump, setDateJump] = useState('');
  const [editingCaptionId, setEditingCaptionId] = useState<string | null>(null);
  const [editingCaptionValue, setEditingCaptionValue] = useState('');

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  const selectedEvent = useMemo(
    () => sortedEvents.find((e) => e.id === selectedEventId) ?? sortedEvents[0] ?? null,
    [sortedEvents, selectedEventId]
  );

  const meetingContext = useMemo(
    () =>
      selectedEvent
        ? resolveMeetingContext(selectedEvent, monthlyThemes, studies, annualPlanning)
        : null,
    [selectedEvent, monthlyThemes, studies, annualPlanning]
  );

  const meetingPhotos = useMemo(() => {
    if (!selectedEvent) return [];
    return photos
      .filter((p) => p.eventId === selectedEvent.id)
      .sort((a, b) => a.order - b.order || a.addedAt.localeCompare(b.addedAt));
  }, [photos, selectedEvent]);

  const isPublished = selectedEvent
    ? Boolean(meetingSettings[selectedEvent.id]?.published)
    : false;
  const activeCoverPhotoId = selectedEvent
    ? meetingSettings[selectedEvent.id]?.coverPhotoId || meetingPhotos[0]?.id
    : undefined;

  const driveFolderPreview = useMemo(() => {
    if (!selectedEvent) return '';
    const seg = buildDriveFolderSegments(
      driveRootFolderName || DEFAULT_DRIVE_ROOT_FOLDER,
      selectedEvent
    );
    return `${seg.root} / ${seg.year} / ${seg.month} / ${seg.meeting}`;
  }, [driveRootFolderName, selectedEvent]);

  const handleDateJumpChange = (nextDate: string) => {
    setDateJump(nextDate);
    if (!nextDate) return;
    const exact = sortedEvents.find((e) => e.date === nextDate);
    if (exact) {
      onSelectEventId(exact.id);
      return;
    }
    const closest = sortedEvents.reduce<CalendarEvent | null>((best, curr) => {
      if (!best) return curr;
      const bestDiff = Math.abs(Date.parse(best.date) - Date.parse(nextDate));
      const currDiff = Math.abs(Date.parse(curr.date) - Date.parse(nextDate));
      return currDiff < bestDiff ? curr : best;
    }, null);
    if (closest) {
      onSelectEventId(closest.id);
    }
  };

  const processSelectedFiles = async (fileList: FileList | File[]) => {
    if (!selectedEvent) return;
    const imageFiles = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;
    await onAddPhotos(selectedEvent, imageFiles, batchCaption.trim(), consentConfirmed);
    setBatchCaption('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processSelectedFiles(e.target.files);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processSelectedFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-6" data-testid="album-upload-panel">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e3d7be] bg-white px-3 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] hover:bg-[#faf7f0] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6] dark:hover:border-[#8f6f22]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar ao painel</span>
          </button>
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
              Adicionar e organizar fotos por encontro
            </h3>
            <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">
              Conectado diretamente aos encontros oficiais do calendário do grupo.
            </p>
          </div>
        </div>

        {selectedEvent && (
          <div className="flex flex-wrap items-center gap-2">
            {meetingPhotos.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenGalleryForMeeting(selectedEvent.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#dfd2b6] bg-white px-3 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] hover:bg-[#faf7f0] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6]"
              >
                <Images className="h-4 w-4" aria-hidden="true" />
                <span>Abrir galeria</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onTogglePublishMeeting(selectedEvent.id)}
              data-testid="album-publish-toggle"
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                isPublished
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-[#dfd2b6] bg-[#faf7f0] text-[#5a5143] hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#c8bfa8]'
              }`}
            >
              {isPublished ? (
                <>
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>Publicado para participantes</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                  <span>Privado (somente liderança)</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Meeting selector (real CalendarEvents) */}
      <section className="rounded-2xl border border-[#e3d7be] bg-white p-5 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div>
            <label
              htmlFor="album-meeting-select"
              className="block text-xs font-semibold text-[#4b4235] dark:text-[#e5dcc6]"
            >
              Encontro do calendário
            </label>
            <select
              id="album-meeting-select"
              data-testid="album-meeting-select"
              value={selectedEvent?.id ?? ''}
              onChange={(e) => onSelectEventId(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3.5 py-2.5 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
            >
              {sortedEvents.map((evt) => {
                const count = photos.filter((p) => p.eventId === evt.id).length;
                return (
                  <option key={evt.id} value={evt.id}>
                    {formatIsoDateBr(evt.date)} · {evt.label} — {evt.title}
                    {count > 0 ? ` (${count} ${count === 1 ? 'foto' : 'fotos'})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label
              htmlFor="album-date-jump"
              className="block text-xs font-semibold text-[#4b4235] dark:text-[#e5dcc6]"
            >
              Localizar por data
            </label>
            <div className="relative mt-1.5">
              <Calendar
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c7e65]"
                aria-hidden="true"
              />
              <input
                id="album-date-jump"
                type="date"
                value={dateJump || selectedEvent?.date || ''}
                onChange={(e) => handleDateJumpChange(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] pl-9 pr-3 py-2 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
              />
            </div>
          </div>
        </div>

        {/* Auto-resolved event metadata (no duplicate creation) */}
        {meetingContext && (
          <div className="mt-4 border-t border-[#eee6d5] pt-4 dark:border-[#241d0f]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4
                className="font-serif text-lg font-semibold text-[#1e1b14] dark:text-[#f5dc8e]"
                data-testid="album-selected-meeting-title"
              >
                {meetingContext.title}
              </h4>
              <span className="text-xs tabular-nums text-[#6f6452] dark:text-[#a69d88]">
                {formatIsoDateBr(meetingContext.date)}
                {meetingContext.time ? ` · ${meetingContext.time}` : ''}
                {meetingContext.location ? ` · ${meetingContext.location}` : ''}
              </span>
            </div>

            <div className="mt-2 space-y-1 text-xs leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
              {meetingContext.monthThemeTitle && (
                <p>
                  <strong className="text-[#1e1b14] dark:text-[#f5efe0]">Tema do mês:</strong>{' '}
                  {meetingContext.monthThemeTitle}
                </p>
              )}
              {meetingContext.description && (
                <p>
                  <strong className="text-[#1e1b14] dark:text-[#f5efe0]">Descrição:</strong>{' '}
                  {meetingContext.description}
                </p>
              )}
              {meetingContext.bibleRef && (
                <p>
                  <strong className="text-[#1e1b14] dark:text-[#f5efe0]">Referência bíblica:</strong>{' '}
                  {meetingContext.bibleRef}
                </p>
              )}
              <p className="text-[11px] text-[#7a6f5b] dark:text-[#988e79]">
                Pasta no Google Drive: {driveFolderPreview}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Multi-photo Upload Dropzone */}
      <section className="rounded-2xl border border-[#e3d7be] bg-white p-5 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
            dragActive
              ? 'border-[#9a6f18] bg-[#faf4e4] dark:border-[#d9b24c] dark:bg-[#1a150a]'
              : 'border-[#dfd2b6] bg-[#faf7f0]/70 hover:border-[#c8ab66] dark:border-[#342a13] dark:bg-[#120f09]'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f5ebd1] text-[#8f6714] dark:bg-[#231b0b] dark:text-[#f5dc8e]">
            {isUploading ? (
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <p className="mt-3 text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
            {isUploading
              ? 'Salvando fotografias e organizando o encontro...'
              : 'Selecione várias fotos da galeria do celular ou computador'}
          </p>
          <p className="mt-1 max-w-md text-xs text-[#6f6452] dark:text-[#a69d88]">
            {driveConnected
              ? 'As fotografias serão enviadas automaticamente para o Google Drive e vinculadas a este encontro.'
              : 'Google Drive não conectado no momento: as fotos ficam salvas no aplicativo e prontas para sincronizar assim que você conectar o Drive.'}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            data-testid="album-file-input"
            onChange={handleFileChange}
            className="sr-only"
          />

          <button
            type="button"
            disabled={isUploading || !selectedEvent || !consentConfirmed}
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#9a6f18] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#825c12] disabled:opacity-50 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Escolher fotografias</span>
          </button>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <label
              htmlFor="album-batch-caption"
              className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]"
            >
              Legenda ou descrição opcional (aplicada às fotos enviadas agora)
            </label>
            <input
              id="album-batch-caption"
              type="text"
              value={batchCaption}
              onChange={(e) => setBatchCaption(e.target.value)}
              placeholder="Ex.: Momento de oração e comunhão dos casais"
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3.5 py-2 text-sm text-[#1e1b14] placeholder:text-[#968971] focus:border-[#9a6f18] focus:outline-none dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
            <input
              type="checkbox"
              checked={consentConfirmed}
              onChange={(e) => setConsentConfirmed(e.target.checked)}
              className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
            />
            <span>Autorização de uso de imagem dos participantes confirmada</span>
          </label>
        </div>
      </section>

      {/* Existing photos in this meeting */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
            Fotografias deste encontro ({meetingPhotos.length})
          </h4>
          {meetingPhotos.length > 1 && (
            <span className="text-xs text-[#6f6452] dark:text-[#a69d88]">
              Use as setas para reorganizar a ordem da galeria e da retrospectiva.
            </span>
          )}
        </div>

        {meetingPhotos.length === 0 ? (
          <div className="rounded-2xl border border-[#e3d7be] bg-[#faf7f0]/60 px-6 py-10 text-center text-sm text-[#6f6452] dark:border-[#2c2310] dark:bg-[#0d0c08] dark:text-[#a69d88]">
            Nenhuma fotografia registrada neste encontro ainda. Use o botão acima para adicionar fotos.
          </div>
        ) : (
          <div
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="album-meeting-photo-grid"
          >
            {meetingPhotos.map((photo, index) => {
              const imgSrc = photoSrcMap[photo.id] || photo.previewDataUrl || '';
              const isEditing = editingCaptionId === photo.id;

              return (
                <article
                  key={photo.id}
                  className="overflow-hidden rounded-2xl border border-[#e3d7be] bg-white shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none"
                >
                  <div className="group relative aspect-[4/3] w-full overflow-hidden bg-[#14110a]">
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={photo.caption || photo.fileName}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-[#a69d88]">
                        <Camera className="h-6 w-6 opacity-60" aria-hidden="true" />
                        <span>{photo.fileName}</span>
                      </div>
                    )}

                    {activeCoverPhotoId === photo.id && (
                      <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-1 text-[11px] font-semibold text-[#f5dc8e] backdrop-blur-xs">
                        <Star className="h-3 w-3 fill-[#f5dc8e]" aria-hidden="true" />
                        <span>Capa</span>
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenLightbox(meetingPhotos, index)}
                      aria-label={`Ampliar fotografia ${photo.fileName}`}
                      className="absolute right-2.5 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-black/65 text-white opacity-90 backdrop-blur-xs hover:bg-black hover:text-[#f5dc8e]"
                    >
                      <Maximize2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="space-y-3 p-3.5">
                    {/* Sync status line (clean unboxed text with icon) */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#5a5143] dark:text-[#c8bfa8]">
                        {photo.syncStatus === 'synced' ? (
                          <>
                            <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                            <span>Salva no Google Drive</span>
                          </>
                        ) : photo.syncStatus === 'uploading' ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                            <span>Enviando ao Drive...</span>
                          </>
                        ) : photo.syncStatus === 'error' ? (
                          <>
                            <CloudOff className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                            <span className="text-rose-700 dark:text-rose-300">Erro no envio</span>
                          </>
                        ) : (
                          <>
                            <CloudOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                            <span>Aguardando Google Drive</span>
                          </>
                        )}
                      </span>
                      <span className="tabular-nums text-[11px] text-[#8c7e65]">
                        #{index + 1}
                      </span>
                    </div>

                    {/* Caption edit/display */}
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingCaptionValue}
                          onChange={(e) => setEditingCaptionValue(e.target.value)}
                          placeholder="Legenda da foto..."
                          className="min-h-[36px] flex-1 rounded-lg border border-[#c8ab66] bg-[#faf7f0] px-2.5 text-xs text-[#1e1b14] dark:bg-[#14110a] dark:text-[#f5efe0]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateCaption(photo.id, editingCaptionValue.trim());
                            setEditingCaptionId(null);
                          }}
                          aria-label="Salvar legenda"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCaptionId(photo.id);
                          setEditingCaptionValue(photo.caption);
                        }}
                        className="w-full text-left text-xs text-[#4b4235] hover:text-[#9a6f18] dark:text-[#d8cfb9] dark:hover:text-[#f5dc8e]"
                      >
                        {photo.caption || 'Adicionar legenda...'}
                      </button>
                    )}

                    {/* Action row */}
                    <div className="flex items-center justify-between gap-1 border-t border-[#eee6d5] pt-2.5 dark:border-[#241d0f]">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => onReorderPhoto(photo.eventId, photo.id, 'prev')}
                          aria-label={`Mover ${photo.fileName} para antes`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e3d7be] text-[#5a5143] hover:bg-[#faf7f0] disabled:opacity-35 dark:border-[#2c2310] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a]"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={index === meetingPhotos.length - 1}
                          onClick={() => onReorderPhoto(photo.eventId, photo.id, 'next')}
                          aria-label={`Mover ${photo.fileName} para depois`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e3d7be] text-[#5a5143] hover:bg-[#faf7f0] disabled:opacity-35 dark:border-[#2c2310] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a]"
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSetCoverPhoto(photo.eventId, photo.id)}
                          data-testid={`album-set-cover-${index}`}
                          title={
                            activeCoverPhotoId === photo.id
                              ? 'Foto de capa do encontro'
                              : 'Definir como foto de capa'
                          }
                          aria-label={
                            activeCoverPhotoId === photo.id
                              ? `${photo.fileName} é a capa do encontro`
                              : `Definir ${photo.fileName} como capa`
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                            activeCoverPhotoId === photo.id
                              ? 'border-[#c8ab66] bg-[#faf4e4] text-[#9a6f18] dark:border-[#8f6f22] dark:bg-[#231b0b] dark:text-[#f5dc8e]'
                              : 'border-[#e3d7be] text-[#5a5143] hover:bg-[#faf7f0] dark:border-[#2c2310] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a]'
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              activeCoverPhotoId === photo.id ? 'fill-current' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        {photo.syncStatus !== 'synced' && driveConnected && (
                          <button
                            type="button"
                            onClick={() => void onRetryPhotoSync(photo)}
                            aria-label={`Sincronizar ${photo.fileName} com o Google Drive`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e3d7be] text-[#8f6714] hover:bg-[#faf7f0] dark:border-[#2c2310] dark:text-[#f5dc8e] dark:hover:bg-[#1a150a]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDownloadPhoto(photo)}
                          aria-label={`Baixar ${photo.fileName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e3d7be] text-[#5a5143] hover:bg-[#faf7f0] dark:border-[#2c2310] dark:text-[#c8bfa8] dark:hover:bg-[#1a150a]"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeletePhoto(photo)}
                          aria-label={`Excluir ${photo.fileName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

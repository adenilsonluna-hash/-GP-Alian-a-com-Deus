import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Film,
  Link2,
  Loader2,
  Music,
  Play,
  Share2,
  Square,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  GroupAlbumPhoto,
  MeetingAlbumSettings,
  RetrospectiveConfig,
  RetrospectivePeriodKind,
  RetrospectiveTransitionStyle,
  SongAudioAttachment,
} from '../../types/album';
import { CalendarEvent } from '../../types/calendar';
import {
  createDefaultRetrospectiveConfig,
  formatIsoDateBr,
  formatRetrospectivePeriodLabel,
  FREE_WORSHIP_INSTRUMENTALS,
  getRetrospectivePhotos,
  GOSPEL_SONG_SUGGESTIONS,
  PT_MONTH_NAMES,
  selectMeetingIdsForRetrospectivePeriod,
} from '../../utils/albumMath';
import { loadCustomAudioBlob, saveCustomAudioBlob } from '../../utils/albumBlobStore';
import {
  detectSupportedVideoExportFormat,
  ExportedRetrospectiveVideo,
  exportRetrospectiveVideo,
  RetrospectiveSlideAsset,
} from '../../utils/retrospectiveVideoExporter';
import { createWorshipAudioController, WorshipAudioController } from '../../utils/worshipAudioEngine';

export interface RetrospectiveStudioProps {
  calendarYear: number;
  groupName: string;
  events: CalendarEvent[];
  photos: GroupAlbumPhoto[];
  meetingSettings: Record<string, MeetingAlbumSettings>;
  isAdmin: boolean;
  photoSrcMap: Record<string, string>;
  songAudioAttachments: Record<string, SongAudioAttachment>;
  onAttachSongAudio: (songId: string, file: File) => Promise<void>;
  onRemoveSongAudio: (songId: string) => Promise<void>;
  onBackToOverview: () => void;
  onPresentCinema: (params: {
    config: RetrospectiveConfig;
    slides: RetrospectiveSlideAsset[];
    customAudioBlob: Blob | null;
    musicLabel: string;
  }) => void;
  onSaveRetrospectiveConfig: (config: RetrospectiveConfig) => void;
  onShareRetrospectiveWhatsApp: (config: RetrospectiveConfig, photoCount: number, hasPublished: boolean) => void;
  onCopyRetrospectiveLink: (config: RetrospectiveConfig, hasPublished: boolean) => void;
  onNotify?: (msg: string) => void;
}

const PERIOD_OPTIONS: Array<{ id: RetrospectivePeriodKind; label: string }> = [
  { id: 'monthly', label: 'Mensal' },
  { id: 'quarterly', label: 'Trimestral' },
  { id: 'semiannual', label: 'Semestral' },
  { id: 'annual', label: 'Anual' },
  { id: 'custom', label: 'Personalizado' },
];

export function RetrospectiveStudio({
  calendarYear,
  events,
  photos,
  meetingSettings,
  isAdmin,
  photoSrcMap,
  songAudioAttachments,
  onAttachSongAudio,
  onRemoveSongAudio,
  onBackToOverview,
  onPresentCinema,
  onSaveRetrospectiveConfig,
  onShareRetrospectiveWhatsApp,
  onCopyRetrospectiveLink,
  onNotify,
}: RetrospectiveStudioProps) {
  const visiblePhotos = useMemo(
    () =>
      isAdmin ? photos : photos.filter((p) => Boolean(meetingSettings[p.eventId]?.published)),
    [photos, meetingSettings, isAdmin]
  );

  const initialEventIds = useMemo(
    () =>
      selectMeetingIdsForRetrospectivePeriod(events, visiblePhotos, {
        periodKind: 'annual',
        year: calendarYear,
      }),
    [events, visiblePhotos, calendarYear]
  );

  const [config, setConfig] = useState<RetrospectiveConfig>(() =>
    createDefaultRetrospectiveConfig(calendarYear, initialEventIds, 'annual')
  );
  const [customAudioBlob, setCustomAudioBlob] = useState<Blob | null>(null);
  const [previewingAudioId, setPreviewingAudioId] = useState<string | null>(null);
  const previewAudioRef = useRef<WorshipAudioController | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const perSongAudioInputRef = useRef<HTMLInputElement | null>(null);
  const attachingSongIdRef = useRef<string | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStage, setExportStage] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedVideo, setExportedVideo] = useState<ExportedRetrospectiveVideo | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const videoSupport = useMemo(() => detectSupportedVideoExportFormat(), []);

  useEffect(() => {
    return () => {
      previewAudioRef.current?.stop();
      exportAbortRef.current?.abort();
    };
  }, []);

  const periodCandidateIds = useMemo(
    () =>
      selectMeetingIdsForRetrospectivePeriod(events, visiblePhotos, {
        periodKind: config.periodKind,
        year: config.year,
        month: config.month,
        quarter: config.quarter,
        semester: config.semester,
        startDate: config.startDate,
        endDate: config.endDate,
      }),
    [
      events,
      visiblePhotos,
      config.periodKind,
      config.year,
      config.month,
      config.quarter,
      config.semester,
      config.startDate,
      config.endDate,
    ]
  );

  const eventMap = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const meetingsWithPhotos = useMemo(() => {
    const ids = Array.from(new Set(visiblePhotos.map((p) => p.eventId)));
    return ids
      .map((id) => {
        const evt = eventMap.get(id);
        const count = visiblePhotos.filter((p) => p.eventId === id).length;
        const date = evt?.date || visiblePhotos.find((p) => p.eventId === id)?.eventDate || '';
        return {
          id,
          date,
          title: evt?.title || evt?.label || 'Encontro do Grupo',
          count,
          inPeriod: periodCandidateIds.includes(id),
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [visiblePhotos, eventMap, periodCandidateIds]);

  const effectiveSelectedEventIds = useMemo(() => {
    const valid = config.selectedEventIds.filter((id) =>
      meetingsWithPhotos.some((m) => m.id === id)
    );
    return valid.length > 0 ? valid : periodCandidateIds;
  }, [config.selectedEventIds, meetingsWithPhotos, periodCandidateIds]);

  const selectedPhotos = useMemo(
    () => getRetrospectivePhotos(visiblePhotos, effectiveSelectedEventIds),
    [visiblePhotos, effectiveSelectedEventIds]
  );

  const slides = useMemo<RetrospectiveSlideAsset[]>(
    () =>
      selectedPhotos.map((photo) => {
        const evt = eventMap.get(photo.eventId);
        return {
          id: photo.id,
          imageUrl: photoSrcMap[photo.id] || photo.previewDataUrl || '',
          meetingTitle: evt?.title || evt?.label || 'Encontro do Grupo',
          meetingDateLabel: formatIsoDateBr(photo.eventDate),
          caption: photo.caption,
        };
      }),
    [selectedPhotos, eventMap, photoSrcMap]
  );

  const hasPublishedSelection = useMemo(
    () => effectiveSelectedEventIds.some((id) => Boolean(meetingSettings[id]?.published)),
    [effectiveSelectedEventIds, meetingSettings]
  );

  const selectedMusicLabel = useMemo(() => {
    if (config.noMusicMode) return 'Sem música (álbum navegável)';
    const gospel = GOSPEL_SONG_SUGGESTIONS.find((s) => s.id === config.musicTrackId);
    const attachedForSong = gospel ? songAudioAttachments[gospel.id] : undefined;
    if (gospel && attachedForSong) {
      return `${gospel.title} — ${gospel.artist} (áudio anexado)`;
    }
    if (config.customAudioName) {
      return gospel
        ? `${gospel.title} — ${gospel.artist} (${config.customAudioName})`
        : config.customAudioName;
    }
    if (gospel) {
      return `${gospel.title} — ${gospel.artist} (arranjo instrumental devocional)`;
    }
    const inst = FREE_WORSHIP_INSTRUMENTALS.find(
      (t) => t.id === config.musicTrackId || t.id === config.fallbackInstrumentalId
    );
    return inst?.title ?? 'Graça Suave (Instrumental Livre)';
  }, [config, songAudioAttachments]);

  const updatePeriod = (patch: Partial<RetrospectiveConfig>) => {
    setExportedVideo(null);
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      const nextLabel = formatRetrospectivePeriodLabel({
        periodKind: next.periodKind,
        year: next.year,
        month: next.month,
        quarter: next.quarter,
        semester: next.semester,
        startDate: next.startDate,
        endDate: next.endDate,
      });
      const autoIds = selectMeetingIdsForRetrospectivePeriod(events, visiblePhotos, {
        periodKind: next.periodKind,
        year: next.year,
        month: next.month,
        quarter: next.quarter,
        semester: next.semester,
        startDate: next.startDate,
        endDate: next.endDate,
      });
      return {
        ...next,
        periodLabel: nextLabel,
        selectedEventIds: autoIds,
      };
    });
  };

  const toggleMeetingSelection = (eventId: string) => {
    setExportedVideo(null);
    setConfig((prev) => {
      const current = new Set(effectiveSelectedEventIds);
      if (current.has(eventId)) current.delete(eventId);
      else current.add(eventId);
      return { ...prev, selectedEventIds: Array.from(current) };
    });
  };

  const handleAttachAuthorizedAudio = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      onNotify?.('Selecione um arquivo de áudio válido (MP3, WAV, M4A ou OGG).');
      return;
    }
    const audioId = `audio-${Date.now()}`;
    await saveCustomAudioBlob(audioId, file);
    setCustomAudioBlob(file);
    setExportedVideo(null);
    setConfig((prev) => ({
      ...prev,
      customAudioId: audioId,
      customAudioName: file.name,
      noMusicMode: false,
    }));
    onNotify?.(`Música autorizada carregada: ${file.name}`);
  };

  const handleAttachPerSongAudio = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const songId = attachingSongIdRef.current;
    e.target.value = '';
    attachingSongIdRef.current = null;
    if (!file || !songId) return;
    if (!file.type.startsWith('audio/')) {
      onNotify?.('Selecione um arquivo de áudio válido (MP3, WAV, M4A ou OGG).');
      return;
    }
    await onAttachSongAudio(songId, file);
    setExportedVideo(null);
    setConfig((prev) => ({
      ...prev,
      musicTrackId: songId,
      noMusicMode: false,
    }));
  };

  const resolveActiveAudioBlob = async (): Promise<Blob | null> => {
    const perSong = config.musicTrackId ? songAudioAttachments[config.musicTrackId] : undefined;
    if (perSong) {
      const songBlob = await loadCustomAudioBlob(perSong.audioId);
      if (songBlob) return songBlob;
    }
    if (customAudioBlob) return customAudioBlob;
    if (config.customAudioId) {
      const loaded = await loadCustomAudioBlob(config.customAudioId);
      if (loaded) {
        setCustomAudioBlob(loaded);
        return loaded;
      }
    }
    return null;
  };

  const handleToggleAudioPreview = async (trackId: string, useCustom: boolean) => {
    if (previewingAudioId === trackId) {
      previewAudioRef.current?.stop();
      previewAudioRef.current = null;
      setPreviewingAudioId(null);
      return;
    }
    previewAudioRef.current?.stop();
    let blob: Blob | null = null;
    if (useCustom) {
      blob = customAudioBlob;
      if (!blob && config.customAudioId) {
        blob = await loadCustomAudioBlob(config.customAudioId);
        if (blob) setCustomAudioBlob(blob);
      }
    } else if (songAudioAttachments[trackId]) {
      blob = await loadCustomAudioBlob(songAudioAttachments[trackId].audioId);
    }
    const controller = createWorshipAudioController({
      customAudioBlob: blob,
      instrumentalId: blob ? undefined : trackId,
      initialVolume: 0.58,
    });
    previewAudioRef.current = controller;
    setPreviewingAudioId(trackId);
    await controller.start();
  };

  const handleLaunchCinema = async (overrideNoMusic?: boolean) => {
    previewAudioRef.current?.stop();
    setPreviewingAudioId(null);
    if (slides.length === 0) {
      onNotify?.('Selecione ao menos um encontro com fotografias para apresentar a retrospectiva.');
      return;
    }
    const noMusic = overrideNoMusic ?? config.noMusicMode;
    const blob = noMusic ? null : await resolveActiveAudioBlob();
    const finalConfig: RetrospectiveConfig = {
      ...config,
      selectedEventIds: effectiveSelectedEventIds,
      noMusicMode: noMusic,
    };
    onSaveRetrospectiveConfig(finalConfig);
    onPresentCinema({
      config: finalConfig,
      slides,
      customAudioBlob: blob,
      musicLabel: noMusic ? 'Sem música (álbum navegável)' : selectedMusicLabel,
    });
  };

  const handleGenerateVideo = async () => {
    previewAudioRef.current?.stop();
    setPreviewingAudioId(null);
    if (slides.length === 0) {
      onNotify?.('Adicione ou selecione fotografias antes de gerar o vídeo.');
      return;
    }
    setExportError(null);
    setExportedVideo(null);
    setIsExporting(true);
    setExportPct(2);
    setExportStage('Iniciando renderização...');
    const abortCtrl = new AbortController();
    exportAbortRef.current = abortCtrl;

    try {
      const blob = config.noMusicMode ? null : await resolveActiveAudioBlob();
      const finalConfig: RetrospectiveConfig = {
        ...config,
        selectedEventIds: effectiveSelectedEventIds,
      };
      const result = await exportRetrospectiveVideo({
        config: finalConfig,
        slides,
        customAudioBlob: blob,
        signal: abortCtrl.signal,
        onProgress: (pct, stage) => {
          setExportPct(pct);
          setExportStage(stage);
        },
      });
      setExportedVideo(result);
      onSaveRetrospectiveConfig(finalConfig);
      onNotify?.(
        `Vídeo da retrospectiva gerado com sucesso (${(result.sizeBytes / (1024 * 1024)).toFixed(1)} MB).`
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Não foi possível gerar o vídeo da retrospectiva.'
      );
    } finally {
      setIsExporting(false);
      exportAbortRef.current = null;
    }
  };

  const handleDownloadGeneratedVideo = () => {
    if (!exportedVideo || exportedVideo.blob.size === 0) return;
    const url = URL.createObjectURL(exportedVideo.blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (config.title || 'retrospectiva-gp-alianca')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.download = `${safeName || 'retrospectiva-gp-alianca'}.${exportedVideo.extension}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6" data-testid="retrospective-studio">
      {/* Header */}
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
            <h3 className="font-serif text-xl font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
              Estúdio de Retrospectiva do Grupo
            </h3>
            <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">
              Transforme os registros do GP Aliança com Deus em uma apresentação emocionante em tela cheia ou vídeo.
            </p>
          </div>
        </div>
      </div>

      {/* Step A & B: Period + Meetings */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-[#e3d7be] bg-white p-5 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
          <div>
            <h4 className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
              1. Selecionar o período
            </h4>
            <p className="mt-0.5 text-xs text-[#6f6452] dark:text-[#a69d88]">
              Escolha o recorte temporal da retrospectiva.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PERIOD_OPTIONS.map((opt) => {
              const active = config.periodKind === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updatePeriod({ periodKind: opt.id })}
                  className={`min-h-[38px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#9a6f18] font-semibold text-white dark:bg-[#d9b24c] dark:text-black'
                      : 'bg-[#faf7f0] text-[#5a5143] hover:bg-[#f2ead9] dark:bg-[#14110a] dark:text-[#c8bfa8]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {config.periodKind === 'monthly' && (
              <div>
                <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                  Mês
                </label>
                <select
                  value={config.month ?? 1}
                  onChange={(e) => updatePeriod({ month: Number(e.target.value) })}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
                >
                  {PT_MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {config.periodKind === 'quarterly' && (
              <div>
                <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                  Trimestre
                </label>
                <select
                  value={config.quarter ?? 1}
                  onChange={(e) =>
                    updatePeriod({ quarter: Number(e.target.value) as 1 | 2 | 3 | 4 })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
                >
                  <option value={1}>1º Trimestre (Jan–Mar)</option>
                  <option value={2}>2º Trimestre (Abr–Jun)</option>
                  <option value={3}>3º Trimestre (Jul–Set)</option>
                  <option value={4}>4º Trimestre (Out–Dez)</option>
                </select>
              </div>
            )}

            {config.periodKind === 'semiannual' && (
              <div>
                <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                  Semestre
                </label>
                <select
                  value={config.semester ?? 1}
                  onChange={(e) => updatePeriod({ semester: Number(e.target.value) as 1 | 2 })}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
                >
                  <option value={1}>1º Semestre (Jan–Jun)</option>
                  <option value={2}>2º Semestre (Jul–Dez)</option>
                </select>
              </div>
            )}

            {config.periodKind !== 'custom' && (
              <div>
                <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                  Ano
                </label>
                <input
                  type="number"
                  min={2024}
                  max={2035}
                  value={config.year}
                  onChange={(e) => updatePeriod({ year: Number(e.target.value) || calendarYear })}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm tabular-nums text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
                />
              </div>
            )}

            {config.periodKind === 'custom' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                    Data inicial
                  </label>
                  <input
                    type="date"
                    value={config.startDate ?? ''}
                    onChange={(e) => updatePeriod({ startDate: e.target.value })}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                    Data final
                  </label>
                  <input
                    type="date"
                    value={config.endDate ?? ''}
                    onChange={(e) => updatePeriod({ endDate: e.target.value })}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
                  />
                </div>
              </>
            )}
          </div>
        </section>

        {/* Step B: Select Meetings */}
        <section className="space-y-3 rounded-2xl border border-[#e3d7be] bg-white p-5 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                2. Encontros incluídos ({effectiveSelectedEventIds.length})
              </h4>
              <p className="mt-0.5 text-xs text-[#6f6452] dark:text-[#a69d88]">
                {selectedPhotos.length}{' '}
                {selectedPhotos.length === 1 ? 'fotografia selecionada' : 'fotografias selecionadas'}{' '}
                em ordem cronológica.
              </p>
            </div>
            {meetingsWithPhotos.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    selectedEventIds:
                      effectiveSelectedEventIds.length === meetingsWithPhotos.length
                        ? periodCandidateIds
                        : meetingsWithPhotos.map((m) => m.id),
                  }))
                }
                className="text-xs font-medium text-[#8f6714] hover:underline dark:text-[#f5dc8e]"
              >
                {effectiveSelectedEventIds.length === meetingsWithPhotos.length
                  ? 'Usar só do período'
                  : 'Selecionar todos'}
              </button>
            )}
          </div>

          {meetingsWithPhotos.length === 0 ? (
            <p className="rounded-xl border border-[#ece3cf] bg-[#faf7f0] p-4 text-xs text-[#6f6452] dark:border-[#2c2310] dark:bg-[#14110a] dark:text-[#a69d88]">
              Ainda não há encontros com fotografias registradas. Adicione fotos primeiro para montar a retrospectiva.
            </p>
          ) : (
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {meetingsWithPhotos.map((m) => {
                const checked = effectiveSelectedEventIds.includes(m.id);
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs transition-colors ${
                      checked
                        ? 'border-[#c8ab66] bg-[#faf4e4] text-[#1e1b14] dark:border-[#8f6f22] dark:bg-[#1a150a] dark:text-[#f5efe0]'
                        : 'border-[#eee6d5] bg-[#faf7f0]/60 text-[#5a5143] dark:border-[#241d0f] dark:bg-[#120f09] dark:text-[#a69d88]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMeetingSelection(m.id)}
                        className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
                      />
                      <span className="truncate font-medium">
                        {formatIsoDateBr(m.date)} · {m.title}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-[11px] opacity-80">
                      {m.count} {m.count === 1 ? 'foto' : 'fotos'}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Step C: Gospel Music Library + Free Instrumentals + Own Authorized Song */}
      <section className="space-y-4 rounded-2xl border border-[#e3d7be] bg-white p-5 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
              3. Música de fundo da retrospectiva
            </h4>
            <p className="mt-0.5 text-xs leading-relaxed text-[#6f6452] dark:text-[#a69d88]">
              Escolha uma das 10 sugestões gospel (com arquivo de áudio autorizado) ou reproduza uma trilha instrumental gospel livre de direitos autorais.
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#4b4235] dark:text-[#d8cfb9]">
            <input
              type="checkbox"
              checked={config.noMusicMode}
              onChange={(e) => setConfig((prev) => ({ ...prev, noMusicMode: e.target.checked }))}
              className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
            />
            <span>Álbum navegável sem música</span>
          </label>
        </div>

        {!config.noMusicMode && (
          <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
            {/* 10 Gospel Suggestions — each with bespoke playable devotional instrumental + optional MP3 attach */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                  Sugestões gospel evangélicas (10 louvores prontos para ouvir)
                </p>
                <span className="text-[11px] text-[#7a6f5b] dark:text-[#988e79]">
                  Toque a prévia ou anexe seu MP3 autorizado
                </span>
              </div>

              <input
                ref={perSongAudioInputRef}
                type="file"
                accept="audio/*"
                onChange={(e) => void handleAttachPerSongAudio(e)}
                className="sr-only"
              />

              <div className="grid gap-2 sm:grid-cols-2" data-testid="gospel-song-list">
                {GOSPEL_SONG_SUGGESTIONS.map((song, idx) => {
                  const selected = config.musicTrackId === song.id;
                  const playing = previewingAudioId === song.id;
                  const attached = songAudioAttachments[song.id];

                  return (
                    <div
                      key={song.id}
                      data-testid={`gospel-song-card-${idx}`}
                      className={`flex flex-col justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                        selected
                          ? 'border-[#9a6f18] bg-[#faf4e4] dark:border-[#d9b24c] dark:bg-[#1f1809]'
                          : 'border-[#ece3cf] bg-[#faf7f0]/60 hover:border-[#c8ab66] dark:border-[#241d0f] dark:bg-[#120f09] dark:hover:border-[#6e551a]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setExportedVideo(null);
                            setConfig((prev) => ({
                              ...prev,
                              musicTrackId: song.id,
                              noMusicMode: false,
                            }));
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-xs font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                            {idx + 1}. {song.title}
                          </p>
                          <p className="truncate text-[11px] text-[#6f6452] dark:text-[#a69d88]">
                            {song.artist}
                            {song.musicalKey ? ` · ${song.musicalKey}` : ''}
                          </p>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            data-testid={`gospel-play-${idx}`}
                            onClick={() => {
                              setConfig((prev) => ({
                                ...prev,
                                musicTrackId: song.id,
                                noMusicMode: false,
                              }));
                              void handleToggleAudioPreview(song.id, false);
                            }}
                            aria-label={
                              playing
                                ? `Parar prévia de ${song.title}`
                                : `Ouvir prévia de ${song.title}`
                            }
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                              playing
                                ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                                : 'border-[#dfd2b6] bg-white text-[#8f6714] hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5dc8e]'
                            }`}
                          >
                            {playing ? (
                              <Square className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>

                          {selected && (
                            <span className="inline-flex h-6 w-6 items-center justify-center text-[#9a6f18] dark:text-[#d9b24c]">
                              <Check className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#e8dec6]/70 pt-1.5 text-[11px] dark:border-[#2c2310]">
                        <span className="truncate text-[#7a6f5b] dark:text-[#988e79]">
                          {attached ? `MP3: ${attached.fileName}` : song.mood}
                        </span>

                        {attached ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (previewingAudioId === song.id) {
                                previewAudioRef.current?.stop();
                                setPreviewingAudioId(null);
                              }
                              void onRemoveSongAudio(song.id);
                            }}
                            aria-label={`Remover áudio anexado de ${song.title}`}
                            className="inline-flex shrink-0 items-center gap-0.5 font-medium text-rose-600 hover:underline dark:text-rose-400"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                            <span>Remover</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              attachingSongIdRef.current = song.id;
                              perSongAudioInputRef.current?.click();
                            }}
                            className="inline-flex shrink-0 items-center gap-1 font-medium text-[#8f6714] hover:underline dark:text-[#f5dc8e]"
                          >
                            <Upload className="h-3 w-3" aria-hidden="true" />
                            <span>Anexar MP3</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Authorized Audio Upload + Royalty-Free Worship Instrumentals */}
            <div className="space-y-4">
              {/* Attach authorized audio file */}
              <div className="rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-3.5 dark:border-[#2c2310] dark:bg-[#14110a]">
                <p className="text-xs font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                  Anexar música própria ou arquivo autorizado
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#6f6452] dark:text-[#a69d88]">
                  Por respeito aos direitos autorais, músicas comerciais são reproduzidas apenas quando você envia um arquivo legalmente autorizado (MP3, M4A ou WAV).
                </p>

                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={(e) => void handleAttachAuthorizedAudio(e)}
                  className="sr-only"
                />

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#c8ab66] bg-white px-3 py-1.5 text-xs font-semibold text-[#7b5810] hover:bg-[#f5ebd1] dark:border-[#6e551a] dark:bg-[#1d170a] dark:text-[#f5dc8e]"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{config.customAudioName ? 'Trocar áudio' : 'Enviar áudio autorizado'}</span>
                  </button>

                  {config.customAudioName && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleToggleAudioPreview('custom', true)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3 py-1.5 text-xs font-semibold text-white dark:bg-[#d9b24c] dark:text-black"
                      >
                        {previewingAudioId === 'custom' ? (
                          <Square className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span className="max-w-[140px] truncate">{config.customAudioName}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          previewAudioRef.current?.stop();
                          setPreviewingAudioId(null);
                          setCustomAudioBlob(null);
                          setConfig((prev) => ({
                            ...prev,
                            customAudioId: undefined,
                            customAudioName: undefined,
                          }));
                        }}
                        className="text-xs text-rose-600 hover:underline dark:text-rose-400"
                      >
                        Remover
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Royalty-Free Instrumentals */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#5a5143] dark:text-[#c8bfa8]">
                  Trilhas instrumentais gospel livres (prontas para tocar)
                </p>
                {FREE_WORSHIP_INSTRUMENTALS.map((track) => {
                  const selected =
                    config.musicTrackId === track.id || config.fallbackInstrumentalId === track.id;
                  const playing = previewingAudioId === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                        selected
                          ? 'border-[#9a6f18] bg-[#faf4e4] dark:border-[#d9b24c] dark:bg-[#1f1809]'
                          : 'border-[#ece3cf] bg-[#faf7f0]/60 dark:border-[#241d0f] dark:bg-[#120f09]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setExportedVideo(null);
                          setConfig((prev) => ({
                            ...prev,
                            musicTrackId: track.id,
                            fallbackInstrumentalId: track.id,
                            noMusicMode: false,
                          }));
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                          {track.title}
                        </p>
                        <p className="truncate text-[11px] text-[#6f6452] dark:text-[#a69d88]">
                          {track.mood}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleAudioPreview(track.id, false)}
                        aria-label={playing ? `Parar prévia de ${track.title}` : `Ouvir prévia de ${track.title}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b6] bg-white text-[#8f6714] hover:border-[#9a6f18] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5dc8e]"
                      >
                        {playing ? (
                          <Square className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Step D: Personalization */}
      <section className="space-y-4 rounded-2xl border border-[#e3d7be] bg-white p-5 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
        <h4 className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
          4. Personalização da abertura, transições e encerramento
        </h4>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
              Nome da retrospectiva
            </label>
            <input
              type="text"
              value={config.title}
              onChange={(e) => setConfig((prev) => ({ ...prev, title: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
              Tempo por foto ({config.slideDurationSec}s)
            </label>
            <input
              type="range"
              min={3}
              max={10}
              step={1}
              value={config.slideDurationSec}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, slideDurationSec: Number(e.target.value) }))
              }
              className="mt-3 w-full cursor-pointer accent-[#9a6f18] dark:accent-[#d9b24c]"
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
              Título de abertura
            </label>
            <input
              type="text"
              value={config.openingTitle}
              onChange={(e) => setConfig((prev) => ({ ...prev, openingTitle: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            />
            <label className="mt-3 block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
              Frase de abertura
            </label>
            <input
              type="text"
              value={config.openingSubtitle}
              onChange={(e) => setConfig((prev) => ({ ...prev, openingSubtitle: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
              Mensagem bíblica de encerramento
            </label>
            <input
              type="text"
              value={config.closingQuote}
              onChange={(e) => setConfig((prev) => ({ ...prev, closingQuote: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            />
            <label className="mt-3 block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]">
              Referência bíblica
            </label>
            <input
              type="text"
              value={config.closingVerse}
              onChange={(e) => setConfig((prev) => ({ ...prev, closingVerse: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#dfd2b6] bg-[#faf7f0] px-3 text-sm text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-[#5a5143] dark:text-[#c8bfa8]">
          <label className="flex items-center gap-2">
            <span>Transição:</span>
            <select
              value={config.transitionStyle}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  transitionStyle: e.target.value as RetrospectiveTransitionStyle,
                }))
              }
              className="min-h-[34px] rounded-lg border border-[#dfd2b6] bg-[#faf7f0] px-2.5 text-xs text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
            >
              <option value="fade">Dissolver suave</option>
              <option value="zoom">Aproximação elegante</option>
              <option value="slide">Transição fluida</option>
            </select>
          </label>

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={config.kenBurnsMotion}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, kenBurnsMotion: e.target.checked }))
              }
              className="h-4 w-4 rounded accent-[#9a6f18] dark:accent-[#d9b24c]"
            />
            <span>Movimento e aproximação discreta nas fotos</span>
          </label>
        </div>
      </section>

      {/* Presentation, Export & Sharing Actions */}
      <section className="rounded-2xl border border-[#c8ab66]/70 bg-[#faf4e4] p-5 dark:border-[#6e551a] dark:bg-[#161108]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-serif text-base font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
              Pronto para apresentar ou exportar
            </p>
            <p className="text-xs text-[#5a5143] dark:text-[#c8bfa8]">
              {config.periodLabel} · {slides.length}{' '}
              {slides.length === 1 ? 'foto' : 'fotos'} ·{' '}
              <Music className="inline h-3.5 w-3.5 align-text-bottom" aria-hidden="true" />{' '}
              {selectedMusicLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={slides.length === 0 || isExporting}
              onClick={() => void handleLaunchCinema(false)}
              data-testid="present-retrospective-btn"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#9a6f18] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#825c12] disabled:opacity-50 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              <span>Apresentar Retrospectiva</span>
            </button>

            <button
              type="button"
              disabled={slides.length === 0 || isExporting}
              onClick={() => void handleLaunchCinema(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#c8ab66] bg-white px-4 py-2.5 text-xs font-semibold text-[#4b4235] hover:bg-[#faf7f0] disabled:opacity-50 dark:border-[#4a3a14] dark:bg-[#0d0c08] dark:text-[#e5dcc6]"
            >
              <span>Álbum sem música</span>
            </button>

            {videoSupport.supported && (
              <button
                type="button"
                disabled={slides.length === 0 || isExporting}
                onClick={() => void handleGenerateVideo()}
                data-testid="generate-video-btn"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#c8ab66] bg-white px-4 py-2.5 text-xs font-semibold text-[#4b4235] hover:bg-[#faf7f0] disabled:opacity-50 dark:border-[#4a3a14] dark:bg-[#0d0c08] dark:text-[#e5dcc6]"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {isExporting
                    ? `Gerando (${exportPct}%)`
                    : `Gerar vídeo (${videoSupport.extension.toUpperCase()})`}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={slides.length === 0}
              onClick={() =>
                onShareRetrospectiveWhatsApp(config, slides.length, hasPublishedSelection)
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#dfd2b6] bg-white px-3.5 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] disabled:opacity-50 dark:border-[#3e3115] dark:bg-[#0d0c08] dark:text-[#e5dcc6]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              disabled={slides.length === 0}
              onClick={() => onCopyRetrospectiveLink(config, hasPublishedSelection)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#dfd2b6] bg-white px-3.5 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] disabled:opacity-50 dark:border-[#3e3115] dark:bg-[#0d0c08] dark:text-[#e5dcc6]"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Copiar link</span>
            </button>
          </div>
        </div>

        {/* Live video export progress */}
        {isExporting && (
          <div className="mt-4 space-y-2 rounded-xl border border-[#dfd2b6] bg-white p-3.5 dark:border-[#3e3115] dark:bg-[#0b0a07]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#1e1b14] dark:text-[#f5efe0]">{exportStage}</span>
              <div className="flex items-center gap-3">
                <span className="tabular-nums font-semibold text-[#8f6714] dark:text-[#f5dc8e]">
                  {exportPct}%
                </span>
                <button
                  type="button"
                  onClick={() => exportAbortRef.current?.abort()}
                  className="text-rose-600 hover:underline dark:text-rose-400"
                >
                  Cancelar
                </button>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#eee6d5] dark:bg-[#241d0f]">
              <div
                className="h-full rounded-full bg-[#9a6f18] transition-all duration-200 dark:bg-[#d9b24c]"
                style={{ width: `${exportPct}%` }}
              />
            </div>
          </div>
        )}

        {exportError && (
          <p className="mt-3 text-xs text-rose-700 dark:text-rose-300">{exportError}</p>
        )}

        {/* Download button ONLY appears after confirmed non-empty video file generation */}
        {exportedVideo && exportedVideo.blob.size > 0 && !isExporting && (
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 dark:border-emerald-800/70 dark:bg-emerald-950/40"
            data-testid="exported-video-ready"
          >
            <div className="text-xs text-emerald-900 dark:text-emerald-200">
              <strong>Arquivo de vídeo confirmado e pronto:</strong>{' '}
              {(exportedVideo.sizeBytes / (1024 * 1024)).toFixed(2)} MB ·{' '}
              {exportedVideo.durationSec}s · .{exportedVideo.extension}
            </div>
            <button
              type="button"
              onClick={handleDownloadGeneratedVideo}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-black"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Baixar vídeo (.{exportedVideo.extension})</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

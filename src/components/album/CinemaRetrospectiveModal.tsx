import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RetrospectiveConfig, SongAudioAttachment } from '../../types/album';
import { loadCustomAudioBlob } from '../../utils/albumBlobStore';
import { FREE_WORSHIP_INSTRUMENTALS, GOSPEL_SONG_SUGGESTIONS } from '../../utils/albumMath';
import { RetrospectiveSlideAsset } from '../../utils/retrospectiveVideoExporter';
import { createWorshipAudioController, WorshipAudioController } from '../../utils/worshipAudioEngine';

export interface CinemaRetrospectiveModalProps {
  open: boolean;
  config: RetrospectiveConfig;
  slides: RetrospectiveSlideAsset[];
  customAudioBlob?: Blob | null;
  songAudioAttachments?: Record<string, SongAudioAttachment>;
  musicLabel: string;
  onClose: () => void;
}

type CinemaStage =
  | { kind: 'opening' }
  | { kind: 'photo'; slideIndex: number }
  | { kind: 'closing' };

export function CinemaRetrospectiveModal({
  open,
  config,
  slides,
  customAudioBlob,
  songAudioAttachments = {},
  musicLabel,
  onClose,
}: CinemaRetrospectiveModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<WorshipAudioController | null>(null);

  const stages = useMemo<CinemaStage[]>(() => {
    const list: CinemaStage[] = [{ kind: 'opening' }];
    slides.forEach((_, idx) => list.push({ kind: 'photo', slideIndex: idx }));
    list.push({ kind: 'closing' });
    return list;
  }, [slides]);

  const initialTrackId = config.musicTrackId || config.fallbackInstrumentalId;
  const [activeTrackId, setActiveTrackId] = useState<string>(initialTrackId);
  const [musicPickerOpen, setMusicPickerOpen] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(!config.noMusicMode);
  const [volume, setVolume] = useState(0.68);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const currentStage = stages[stageIndex] ?? stages[0];

  const liveMusicLabel = useMemo(() => {
    if (config.noMusicMode) return 'Modo álbum navegável';
    const gospel = GOSPEL_SONG_SUGGESTIONS.find((s) => s.id === activeTrackId);
    if (gospel) {
      const hasAttachment = Boolean(songAudioAttachments[gospel.id]);
      return hasAttachment
        ? `${gospel.title} — ${gospel.artist}`
        : `${gospel.title} — ${gospel.artist} (instrumental)`;
    }
    const inst = FREE_WORSHIP_INSTRUMENTALS.find((t) => t.id === activeTrackId);
    if (inst) return inst.title;
    return musicLabel || 'Trilha devocional';
  }, [activeTrackId, config.noMusicMode, musicLabel, songAudioAttachments]);

  const stopAudio = useCallback(() => {
    audioRef.current?.stop();
    audioRef.current = null;
  }, []);

  const startTrackAudio = useCallback(
    async (trackId: string, useInitialCustomBlob: boolean) => {
      stopAudio();
      if (config.noMusicMode) return;
      let resolvedBlob: Blob | null = null;
      const attached = songAudioAttachments[trackId];
      if (attached) {
        resolvedBlob = await loadCustomAudioBlob(attached.audioId);
      } else if (useInitialCustomBlob && customAudioBlob) {
        resolvedBlob = customAudioBlob;
      }
      const controller = createWorshipAudioController({
        customAudioBlob: resolvedBlob,
        instrumentalId: resolvedBlob ? undefined : trackId,
        initialVolume: muted ? 0 : volume,
      });
      audioRef.current = controller;
      await controller.start();
    },
    [config.noMusicMode, customAudioBlob, muted, songAudioAttachments, stopAudio, volume]
  );

  useEffect(() => {
    if (!open) {
      stopAudio();
      return;
    }
    setStageIndex(0);
    setIsPlaying(!config.noMusicMode);
    setControlsVisible(true);
    setMusicPickerOpen(false);
    setActiveTrackId(initialTrackId);

    if (!config.noMusicMode) {
      void startTrackAudio(initialTrackId, true);
    }

    return () => {
      stopAudio();
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, config.id, config.noMusicMode, initialTrackId, customAudioBlob]);

  const handleSelectLiveTrack = (trackId: string) => {
    setActiveTrackId(trackId);
    setMusicPickerOpen(false);
    void startTrackAudio(trackId, trackId === initialTrackId);
  };

  useEffect(() => {
    audioRef.current?.setVolume(muted ? 0 : volume);
  }, [volume, muted]);

  useEffect(() => {
    if (!open || !isPlaying) return;
    const durationMs =
      currentStage.kind === 'opening'
        ? 3600
        : currentStage.kind === 'closing'
          ? 5200
          : Math.max(2500, (config.slideDurationSec || 5) * 1000);

    const timer = window.setTimeout(() => {
      setStageIndex((prev) => {
        if (prev + 1 < stages.length) return prev + 1;
        setIsPlaying(false);
        audioRef.current?.pause();
        return prev;
      });
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [open, isPlaying, stageIndex, currentStage.kind, config.slideDurationSec, stages.length]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setStageIndex((prev) => Math.min(stages.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setStageIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlayPause();
      }
    };
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  });

  const togglePlayPause = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        if (stageIndex >= stages.length - 1) {
          setStageIndex(0);
        }
        if (!config.noMusicMode) {
          void audioRef.current?.resume();
        }
      } else {
        audioRef.current?.pause();
      }
      return next;
    });
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in embedded iframes; modal still fills viewport cleanly
    }
  };

  if (!open) return null;

  const activePhotoSlide =
    currentStage.kind === 'photo' ? slides[currentStage.slideIndex] : null;
  const progressPct = stages.length > 1 ? Math.round((stageIndex / (stages.length - 1)) * 100) : 100;

  return (
    <div
      ref={containerRef}
      onMouseMove={() => setControlsVisible(true)}
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#050504] text-[#f5efe0] select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Cinema do Grupo — Retrospectiva"
      data-testid="cinema-retrospective-modal"
    >
      {/* Top Cinema Bar */}
      <header
        className={`relative z-20 flex items-center justify-between gap-4 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-4 py-4 transition-opacity duration-300 sm:px-8 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 hover:opacity-100'
        }`}
      >
        <div className="min-w-0">
          <p className="truncate font-serif text-base font-semibold tracking-wide text-[#f5dc8e] sm:text-lg">
            {config.title}
          </p>
          <p className="truncate text-xs text-[#cfc6b0]">
            {config.periodLabel} · {slides.length}{' '}
            {slides.length === 1 ? 'fotografia' : 'fotografias'} · {liveMusicLabel}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Sair da tela cheia' : 'Expandir para tela cheia'}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs font-medium text-[#f5efe0] backdrop-blur-xs hover:border-[#d9b24c] hover:text-[#f5dc8e]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Janela' : 'Tela cheia'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            data-testid="cinema-close-btn"
            aria-label="Sair da apresentação"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-black/60 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-xs hover:border-[#d9b24c] hover:bg-black"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        {currentStage.kind === 'opening' && (
          <div className="mx-auto flex max-w-3xl flex-col items-center px-6 text-center animate-in fade-in duration-700">
            <div className="mb-6 h-[2px] w-20 bg-[#d9b24c]" />
            <h1 className="font-serif text-3xl font-semibold tracking-wide text-[#f5dc8e] sm:text-5xl text-balance">
              {config.openingTitle}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#e7dfd0] sm:text-xl">
              {config.openingSubtitle}
            </p>
            <p className="mt-6 text-xs tracking-widest uppercase text-[#c8ab66]">
              {config.periodLabel}
            </p>
          </div>
        )}

        {currentStage.kind === 'photo' && activePhotoSlide && (
          <div
            key={activePhotoSlide.id}
            className={`relative flex h-full w-full items-center justify-center overflow-hidden animate-in duration-700 ${
              config.transitionStyle === 'zoom'
                ? 'fade-in zoom-in-95'
                : config.transitionStyle === 'slide'
                  ? 'fade-in slide-in-from-right-6'
                  : 'fade-in'
            }`}
          >
            {/* Ambient blurred backdrop for vertical/portrait photos */}
            <img
              src={activePhotoSlide.imageUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl"
            />
            <img
              src={activePhotoSlide.imageUrl}
              alt={activePhotoSlide.caption || activePhotoSlide.meetingTitle}
              referrerPolicy="no-referrer"
              className={`relative z-10 max-h-[78vh] max-w-[94vw] rounded-xl object-contain shadow-2xl transition-transform duration-[4800ms] ease-out ${
                config.kenBurnsMotion && isPlaying ? 'scale-[1.05]' : 'scale-100'
              }`}
            />

            {/* Measured bottom contrast scrim for meeting date and caption */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-6 pb-4 pt-16 sm:px-12">
              <p className="text-xs font-medium tracking-wide text-[#f5dc8e] sm:text-sm">
                {activePhotoSlide.meetingDateLabel} · {activePhotoSlide.meetingTitle}
              </p>
              {activePhotoSlide.caption && (
                <p className="mt-1 max-w-3xl font-serif text-base text-[#f5efe0] sm:text-xl">
                  {activePhotoSlide.caption}
                </p>
              )}
            </div>
          </div>
        )}

        {currentStage.kind === 'closing' && (
          <div className="mx-auto flex max-w-3xl flex-col items-center px-6 text-center animate-in fade-in duration-700">
            <div className="mb-6 h-[2px] w-20 bg-[#d9b24c]" />
            <blockquote className="font-serif text-3xl font-semibold italic leading-snug text-[#f5dc8e] sm:text-5xl text-balance">
              “{config.closingQuote}”
            </blockquote>
            <p className="mt-4 text-base font-medium tracking-wide text-[#e7dfd0] sm:text-xl">
              {config.closingVerse}
            </p>
            <p className="mt-8 text-xs tracking-widest uppercase text-[#c8ab66]">
              {config.openingTitle}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Cinema Controls */}
      <footer
        className={`relative z-20 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-4 pb-5 pt-4 transition-opacity duration-300 sm:px-8 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 hover:opacity-100'
        }`}
      >
        {/* Progress bar */}
        <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-[#d9b24c] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Playback controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStageIndex((prev) => Math.max(0, prev - 1))}
              disabled={stageIndex === 0}
              aria-label="Slide anterior"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:border-[#d9b24c] hover:text-[#f5dc8e] disabled:opacity-35"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              data-testid="cinema-play-pause"
              aria-label={isPlaying ? 'Pausar apresentação' : 'Reproduzir apresentação'}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#d9b24c] px-5 text-sm font-semibold text-black hover:bg-[#f2d98c]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Reproduzir</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setStageIndex((prev) => Math.min(stages.length - 1, prev + 1))}
              disabled={stageIndex >= stages.length - 1}
              aria-label="Próximo slide"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:border-[#d9b24c] hover:text-[#f5dc8e] disabled:opacity-35"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>

            <span className="ml-2 text-xs tabular-nums text-[#cfc6b0]">
              {stageIndex + 1} / {stages.length}
            </span>
          </div>

          {/* Live Music Switcher & Volume Controls */}
          {!config.noMusicMode && (
            <div className="relative flex items-center gap-2.5">
              {musicPickerOpen && (
                <div
                  data-testid="cinema-music-popover"
                  className="absolute bottom-13 right-0 z-30 w-72 max-w-[88vw] rounded-2xl border border-white/15 bg-[#0e0c07]/95 p-3 shadow-2xl backdrop-blur-md"
                >
                  <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="text-xs font-semibold text-[#f5dc8e]">
                      Louvores sugeridos (10)
                    </span>
                    <button
                      type="button"
                      onClick={() => setMusicPickerOpen(false)}
                      aria-label="Fechar lista de músicas"
                      className="text-[#cfc6b0] hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                    {GOSPEL_SONG_SUGGESTIONS.map((song, idx) => {
                      const active = activeTrackId === song.id;
                      return (
                        <button
                          key={song.id}
                          type="button"
                          onClick={() => handleSelectLiveTrack(song.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                            active
                              ? 'bg-[#d9b24c]/20 text-[#f5dc8e]'
                              : 'text-[#e7dfd0] hover:bg-white/10'
                          }`}
                        >
                          <span className="min-w-0 truncate">
                            <span className="font-medium">
                              {idx + 1}. {song.title}
                            </span>
                            <span className="block truncate text-[10px] text-[#b8ae99]">
                              {song.artist}
                            </span>
                          </span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" />}
                        </button>
                      );
                    })}

                    <div className="mt-2 border-t border-white/10 pt-2">
                      <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#b8ae99]">
                        Instrumentais livres
                      </p>
                      {FREE_WORSHIP_INSTRUMENTALS.map((inst) => {
                        const active = activeTrackId === inst.id;
                        return (
                          <button
                            key={inst.id}
                            type="button"
                            onClick={() => handleSelectLiveTrack(inst.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                              active
                                ? 'bg-[#d9b24c]/20 text-[#f5dc8e]'
                                : 'text-[#e7dfd0] hover:bg-white/10'
                            }`}
                          >
                            <span className="truncate">{inst.title}</span>
                            {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                data-testid="cinema-music-picker-btn"
                onClick={() => setMusicPickerOpen((prev) => !prev)}
                aria-label="Trocar música gospel da apresentação"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-medium text-[#f5dc8e] hover:border-[#d9b24c]"
              >
                <Music className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden max-w-[140px] truncate md:inline">Trocar louvor</span>
              </button>

              <button
                type="button"
                onClick={() => setMuted((prev) => !prev)}
                aria-label={muted ? 'Ativar som' : 'Silenciar música'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#f5efe0] hover:border-[#d9b24c]"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                aria-label="Volume da música"
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setVolume(next);
                  if (next > 0 && muted) setMuted(false);
                }}
                className="h-1.5 w-24 cursor-pointer accent-[#d9b24c]"
              />
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}

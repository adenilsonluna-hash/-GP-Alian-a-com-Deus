import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { RetrospectiveConfig } from '../../types/album';
import { RetrospectiveSlideAsset } from '../../utils/retrospectiveVideoExporter';
import { createWorshipAudioController, WorshipAudioController } from '../../utils/worshipAudioEngine';

export interface CinemaRetrospectiveModalProps {
  open: boolean;
  config: RetrospectiveConfig;
  slides: RetrospectiveSlideAsset[];
  customAudioBlob?: Blob | null;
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

  const [stageIndex, setStageIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(!config.noMusicMode);
  const [volume, setVolume] = useState(0.68);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const currentStage = stages[stageIndex] ?? stages[0];

  const stopAudio = useCallback(() => {
    audioRef.current?.stop();
    audioRef.current = null;
  }, []);

  useEffect(() => {
    if (!open) {
      stopAudio();
      return;
    }
    setStageIndex(0);
    setIsPlaying(!config.noMusicMode);
    setControlsVisible(true);

    if (!config.noMusicMode) {
      const controller = createWorshipAudioController({
        customAudioBlob,
        instrumentalId: config.fallbackInstrumentalId,
        initialVolume: muted ? 0 : volume,
      });
      audioRef.current = controller;
      void controller.start();
    }

    return () => {
      stopAudio();
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, config.id, config.noMusicMode, config.fallbackInstrumentalId, customAudioBlob]);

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
            {slides.length === 1 ? 'fotografia' : 'fotografias'}
            {!config.noMusicMode && musicLabel ? ` · ${musicLabel}` : ' · Modo álbum navegável'}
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
            className="relative flex h-full w-full items-center justify-center overflow-hidden animate-in fade-in duration-700"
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

          {/* Volume controls */}
          {!config.noMusicMode && (
            <div className="flex items-center gap-2.5">
              <Music className="hidden h-4 w-4 text-[#d9b24c] sm:block" aria-hidden="true" />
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

import { useState } from 'react';
import { ArrowRight, BookOpen, ExternalLink, ListMusic, Moon, Plus, Sun } from 'lucide-react';
import corinhosWallpaperDark from '../assets/images/corinhos_wallpaper_dark_1797521092347.jpg';
import corinhosWallpaperLight from '../assets/images/corinhos_wallpaper_light_1797521085936.jpg';
import {
  BUILTIN_SONGBOOK_ENTRIES,
  CORINHOS_TRADICIONAIS_CATALOG,
  PIB_CORINHOS_CATALOG,
} from '../data/songbookCatalog';
import { SongbookCategory, SongbookEntry } from '../types/songbook';
import { buildBananaCifrasUrl, SONGBOOK_MOMENT_LABELS } from '../utils/songbookMath';
import { AppThemeMode } from '../utils/theme';

const FEATURED_PIB_IDS = [
  'pib_a_alianca',
  'pib_abraca_me',
  'pib_coracao_igual_ao_teu',
  'pib_deus_de_promessas',
  'pib_meu_universo',
  'pib_nada_alem_do_sangue',
] as const;

interface SongbookCoverHeroProps {
  theme: AppThemeMode;
  onChangeTheme: (theme: AppThemeMode) => void;
  totalCount: number;
  customCount: number;
  onBrowseCategory: (category: 'all' | SongbookCategory) => void;
  onOpenSong: (song: SongbookEntry) => void;
  onOpenNewSongModal: () => void;
}

export function SongbookCoverHero({
  theme,
  onChangeTheme,
  totalCount,
  customCount,
  onBrowseCategory,
  onOpenSong,
  onOpenNewSongModal,
}: SongbookCoverHeroProps) {
  const [darkImgFailed, setDarkImgFailed] = useState(false);
  const [lightImgFailed, setLightImgFailed] = useState(false);

  const featuredCorinhos = CORINHOS_TRADICIONAIS_CATALOG.slice(0, 6);
  const featuredPibSongs = FEATURED_PIB_IDS.map((id) =>
    PIB_CORINHOS_CATALOG.find((song) => song.id === id)
  ).filter((song): song is SongbookEntry => Boolean(song));

  const traditionalCount = BUILTIN_SONGBOOK_ENTRIES.filter(
    (song) => song.category === 'corinho-tradicional'
  ).length;
  const biblicalCount = BUILTIN_SONGBOOK_ENTRIES.filter(
    (song) => song.category === 'cantico-biblico'
  ).length;

  return (
    <div className="space-y-6">
      {/* Full-Bleed Editorial Wallpaper Cover */}
      <section
        data-testid="songbook-wallpaper-cover"
        className="relative min-h-[470px] overflow-hidden rounded-2xl border border-[#dfd2b5] bg-[#f7f2e7] shadow-sm sm:min-h-[515px] lg:min-h-[545px] dark:border-[#3a2d10] dark:bg-[#070604] dark:shadow-none"
      >
        {/* Dark Mode Panoramic Wallpaper */}
        {!darkImgFailed ? (
          <img
            src={corinhosWallpaperDark}
            alt="Papel de parede escuro do Caderno de Corinhos com violão acústico, capotraste de latão e caderno aberto sob luz acolhedora"
            referrerPolicy="no-referrer"
            onError={() => setDarkImgFailed(true)}
            className="hidden h-full w-full object-cover object-center dark:absolute dark:inset-0 dark:block"
          />
        ) : (
          <div className="hidden dark:absolute dark:inset-0 dark:block dark:bg-[radial-gradient(circle_at_70%_50%,rgba(217,178,76,0.22),rgba(5,5,5,0.97)_70%)]" />
        )}

        {/* Light Mode Panoramic Wallpaper */}
        {!lightImgFailed ? (
          <img
            src={corinhosWallpaperLight}
            alt="Papel de parede claro do Caderno de Corinhos com caderno de linho marfim, violão claro e capotraste dourado sob luz natural"
            referrerPolicy="no-referrer"
            onError={() => setLightImgFailed(true)}
            className="absolute inset-0 block h-full w-full object-cover object-right-bottom dark:hidden"
          />
        ) : (
          <div className="absolute inset-0 block bg-[radial-gradient(circle_at_70%_50%,rgba(217,178,76,0.18),rgba(251,249,245,0.98)_72%)] dark:hidden" />
        )}

        {/* Measured Directional Scrims for WCAG AAA Legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#fbf9f5]/95 via-[#fbf9f5]/80 to-[#fbf9f5]/22 dark:from-black/92 dark:via-black/70 dark:to-black/22"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#fbf9f5]/90 via-transparent to-[#fbf9f5]/45 dark:from-black/88 dark:via-transparent dark:to-black/45"
        />

        {/* Editorial Content Overlay */}
        <div className="relative z-10 flex min-h-[470px] flex-col justify-between p-6 sm:min-h-[515px] sm:p-9 lg:min-h-[545px] lg:p-11">
          {/* Top Quiet Metadata Bar + Theme Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-balance text-[11px] font-semibold tracking-[0.16em] text-[#7a540e] uppercase sm:text-xs dark:text-[#e6c66a]">
              Corinhos Evangélicos 100% Cifrados · Transposição de Tom · Modo Projeção
            </p>

            <div
              role="group"
              aria-label="Alternar tema da capa e leitura do Caderno de Corinhos"
              className="inline-flex items-center rounded-lg border border-[#d6c49d] bg-white/85 p-0.5 backdrop-blur-xs dark:border-[#4a3a14] dark:bg-black/75"
            >
              <button
                type="button"
                data-testid="songbook-cover-theme-light"
                aria-pressed={theme === 'light'}
                onClick={() => onChangeTheme('light')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  theme === 'light'
                    ? 'bg-[#9a6f18] text-white'
                    : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Claro</span>
              </button>
              <button
                type="button"
                data-testid="songbook-cover-theme-dark"
                aria-pressed={theme === 'dark'}
                onClick={() => onChangeTheme('dark')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  theme === 'dark'
                    ? 'bg-[#d9b24c] text-black'
                    : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Escuro</span>
              </button>
            </div>
          </div>

          {/* Center-Left Editorial Focal Anchor */}
          <div className="my-7 max-w-2xl">
            <h2 className="font-serif-display text-balance text-4xl font-bold leading-[1.06] tracking-tight text-[#1a150e] sm:text-5xl lg:text-[3.45rem] dark:text-[#f5dc8e]">
              Caderno de Corinhos
            </h2>
            <p className="font-serif-display mt-2 text-lg font-medium text-[#6f4c0c] sm:text-2xl dark:text-[#f5efe0]">
              Acervo Completo 100% Cifrado para Violão e Louvor
            </p>
            <div
              className="mt-4 h-[1px] w-20 bg-[#9a6f18]/70 dark:bg-[#d9b24c]/75"
              aria-hidden="true"
            />

            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#372f23] sm:text-[15px] dark:text-[#e5decb]">
              Toque e cante{' '}
              <strong className="font-semibold text-[#1a150e] dark:text-[#f5dc8e]">
                {BUILTIN_SONGBOOK_ENTRIES.length} corinhos evangélicos e cânticos bíblicos com
                cifras completas
              </strong>{' '}
              — reunindo clássicos congregacionais e o{' '}
              <strong className="font-semibold text-[#1a150e] dark:text-[#f5dc8e]">
                Livro de Corinhos da PIB de Cruzeiro do Sul
              </strong>{' '}
              — com acordes sobre as sílabas, transposição em meio-tom e envio no WhatsApp.
            </p>

            {/* Primary Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="songbook-cover-corinhos-btn"
                onClick={() => onBrowseCategory('all')}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#9a6f18] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <ListMusic className="h-4 w-4" aria-hidden="true" />
                <span>Explorar Acervo Cifrado</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="songbook-cover-biblicos-btn"
                onClick={() => onBrowseCategory('cantico-biblico')}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white/85 px-4 py-2.5 text-sm font-medium text-[#1c1812] backdrop-blur-xs transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/75 dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <BookOpen className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Cânticos Bíblicos</span>
              </button>

              <button
                type="button"
                data-testid="songbook-cover-add-btn"
                onClick={onOpenNewSongModal}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white/85 px-4 py-2.5 text-sm font-medium text-[#1c1812] backdrop-blur-xs transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/75 dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <Plus className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Adicionar Corinho</span>
              </button>
            </div>
          </div>

          {/* Bottom Quiet Architectural Metadata Strip */}
          <div className="space-y-1.5 border-t border-[#cbb78c]/70 pt-3.5 text-xs text-[#4b4234] dark:border-[#4a3a14]/70 dark:text-[#c8bfa8]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="tabular-nums">
                {totalCount} louvores 100% cifrados · {traditionalCount} corinhos · {biblicalCount}{' '}
                cânticos bíblicos
                {customCount > 0 ? ` · ${customCount} do GP` : ''}
              </p>
              <a
                href={buildBananaCifrasUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#7a540e] hover:underline dark:text-[#e6c66a]"
              >
                <span>Referência BananaCifras</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
            <p className="text-[11px] leading-snug text-[#5a5143] dark:text-[#a69d88]">
              Fonte: Livro de Corinhos — Primeira Igreja Batista de Cruzeiro do Sul (Caixa Postal 32,
              Cruzeiro do Sul/AC ·{' '}
              <a
                href="https://www.pibczs.com.br"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#7a540e] underline hover:no-underline dark:text-[#e6c66a]"
              >
                www.pibczs.com.br
              </a>
              ) · Distribuição gratuita
            </p>
          </div>
        </div>
      </section>

      {/* Curated Preview 1: Corinhos Evangélicos Cifrados */}
      <section className="gp-card rounded-2xl border p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e5dac2] pb-3 dark:border-[#2a210d]">
          <div>
            <h3 className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              Corinhos Evangélicos Clássicos com Cifras
            </h3>
            <p className="mt-0.5 text-xs text-[#5a5143] dark:text-[#a69d88]">
              Acordes posicionados acima das sílabas, transposição de tom (−½ / +½) e modo projeção só letra
            </p>
          </div>
          <button
            type="button"
            onClick={() => onBrowseCategory('corinho-tradicional')}
            className="text-xs font-semibold text-[#8c6416] hover:underline dark:text-[#d9b24c]"
          >
            Ver todos os {traditionalCount} corinhos cifrados →
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {featuredCorinhos.map((song) => {
            const firstLine =
              song.lyrics
                ?.split('\n')
                .map((l) => l.trim())
                .find((l) => l && !l.startsWith('[')) ?? song.artist;

            return (
              <button
                key={song.id}
                type="button"
                data-testid={`songbook-featured-corinho-${song.id}`}
                onClick={() => onOpenSong(song)}
                className="group flex flex-col justify-between rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 text-left transition-all hover:border-[#9a6f18] hover:bg-white dark:border-[#2a210d] dark:bg-[#080808] dark:hover:border-[#d9b24c]/70 dark:hover:bg-[#0e0c07]"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2 text-[11px]">
                    <span className="font-semibold tracking-wide text-[#8c6416] uppercase dark:text-[#d9b24c]">
                      {SONGBOOK_MOMENT_LABELS[song.moment]}
                    </span>
                    <span className="font-mono font-semibold text-[#6f6452] dark:text-[#a69d88]">
                      Cifra · Tom {song.keySignature}
                    </span>
                  </div>
                  <p className="font-serif-display mt-1.5 text-lg font-semibold text-[#1c1812] group-hover:text-[#7a540e] dark:text-[#f5efe0] dark:group-hover:text-[#f5dc8e]">
                    {song.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5a5143] dark:text-[#b7ae96]">
                    {firstLine}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#8c6416] dark:text-[#d9b24c]">
                  <span>Abrir cifra e letra</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Curated Preview 2: Destaques do Livro de Corinhos (PIB Cruzeiro do Sul) */}
      <section className="gp-card rounded-2xl border p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e5dac2] pb-3 dark:border-[#2a210d]">
          <div>
            <h3 className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              Destaques Cifrados · Livro de Corinhos (PIB Cruzeiro do Sul)
            </h3>
            <p className="mt-0.5 text-xs text-[#5a5143] dark:text-[#a69d88]">
              {PIB_CORINHOS_CATALOG.length} novos louvores e corinhos com letra integral e cifra completa prontos para tocar no GP
            </p>
          </div>
          <button
            type="button"
            data-testid="songbook-cover-all-catalog"
            onClick={() => onBrowseCategory('all')}
            className="text-xs font-semibold text-[#8c6416] hover:underline dark:text-[#d9b24c]"
          >
            Ver todos os {BUILTIN_SONGBOOK_ENTRIES.length} de A a Z →
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {featuredPibSongs.map((song) => {
            const firstLine =
              song.lyrics
                ?.split('\n')
                .map((l) => l.trim())
                .find((l) => l && !l.startsWith('[')) ?? song.artist;

            return (
              <button
                key={song.id}
                type="button"
                data-testid={`songbook-featured-pib-${song.id}`}
                onClick={() => onOpenSong(song)}
                className="group flex flex-col justify-between rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 text-left transition-all hover:border-[#9a6f18] hover:bg-white dark:border-[#2a210d] dark:bg-[#080808] dark:hover:border-[#d9b24c]/70 dark:hover:bg-[#0e0c07]"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2 text-[11px]">
                    <span className="font-semibold tracking-wide text-[#8c6416] uppercase dark:text-[#d9b24c]">
                      {SONGBOOK_MOMENT_LABELS[song.moment]}
                    </span>
                    <span className="font-mono font-semibold text-[#6f6452] dark:text-[#a69d88]">
                      Cifra · Tom {song.keySignature}
                    </span>
                  </div>
                  <p className="font-serif-display mt-1.5 text-lg font-semibold text-[#1c1812] group-hover:text-[#7a540e] dark:text-[#f5efe0] dark:group-hover:text-[#f5dc8e]">
                    {song.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5a5143] dark:text-[#b7ae96]">
                    {firstLine}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#8c6416] dark:text-[#d9b24c]">
                  <span>Abrir cifra e letra</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}


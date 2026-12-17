import { FormEvent, useState } from 'react';
import { ArrowRight, BookOpen, Hash, ListMusic, Moon, Search, Sun } from 'lucide-react';
import hymnalWallpaperDark from '../assets/images/cantor_cristao_wallpaper_dark_1797519543951.jpg';
import hymnalWallpaperLight from '../assets/images/cantor_cristao_wallpaper_light_1797519546662.jpg';
import {
  CANTOR_CRISTAO_BY_ID,
  CANTOR_CRISTAO_FOUNDER,
  CANTOR_CRISTAO_FOUNDING_YEAR,
  CURATED_CANTOR_CRISTAO_CLASSICS,
  formatHymnNumberPadded,
  parseHymnNumberQuery,
  TOTAL_CANTOR_CRISTAO_HYMNS,
} from '../utils/hymnalMath';
import { AppThemeMode } from '../utils/theme';

interface HymnalCoverHeroProps {
  theme: AppThemeMode;
  onChangeTheme: (theme: AppThemeMode) => void;
  lastHymnNumber: number;
  onContinueReading: () => void;
  onOpenIndex: () => void;
  onOpenHymn: (hymnNumber: number) => void;
  onOpenSearch: () => void;
}

export function HymnalCoverHero({
  theme,
  onChangeTheme,
  lastHymnNumber,
  onContinueReading,
  onOpenIndex,
  onOpenHymn,
  onOpenSearch,
}: HymnalCoverHeroProps) {
  const [darkImgFailed, setDarkImgFailed] = useState(false);
  const [lightImgFailed, setLightImgFailed] = useState(false);
  const [quickNumber, setQuickNumber] = useState('');
  const [jumpError, setJumpError] = useState<string | null>(null);

  const lastHymn = CANTOR_CRISTAO_BY_ID[lastHymnNumber] ?? CANTOR_CRISTAO_BY_ID[1];

  const handleQuickJump = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseHymnNumberQuery(quickNumber);
    if (parsed === null) {
      setJumpError(`Informe um número entre 1 e ${TOTAL_CANTOR_CRISTAO_HYMNS}.`);
      return;
    }
    setJumpError(null);
    setQuickNumber('');
    onOpenHymn(parsed);
  };

  return (
    <div className="space-y-6">
      {/* Full-Bleed Editorial Wallpaper Cover */}
      <section
        data-testid="hymnal-wallpaper-cover"
        className="relative min-h-[470px] overflow-hidden rounded-2xl border border-[#dfd2b5] bg-[#f7f2e7] shadow-sm sm:min-h-[520px] lg:min-h-[550px] dark:border-[#3a2d10] dark:bg-[#070604] dark:shadow-none"
      >
        {/* Dark Mode Panoramic Wallpaper */}
        {!darkImgFailed ? (
          <img
            src={hymnalWallpaperDark}
            alt="Papel de parede escuro do hinário Cantor Cristão aberto sobre mesa de madeira sob luz de vela"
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
            src={hymnalWallpaperLight}
            alt="Papel de parede claro do hinário Cantor Cristão em linho marfim com partitura clássica e diapasão"
            referrerPolicy="no-referrer"
            onError={() => setLightImgFailed(true)}
            className="absolute inset-0 block h-full w-full object-cover object-right-bottom dark:hidden"
          />
        ) : (
          <div className="absolute inset-0 block bg-[radial-gradient(circle_at_70%_50%,rgba(217,178,76,0.18),rgba(251,249,245,0.98)_72%)] dark:hidden" />
        )}

        {/* Measured Directional Editorial Scrims for WCAG AAA Legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#fbf9f5]/95 via-[#fbf9f5]/80 to-[#fbf9f5]/20 dark:from-black/92 dark:via-black/68 dark:to-black/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#fbf9f5]/90 via-transparent to-[#fbf9f5]/45 dark:from-black/88 dark:via-transparent dark:to-black/45"
        />

        {/* Editorial Content Overlay */}
        <div className="relative z-10 flex min-h-[470px] flex-col justify-between p-6 sm:min-h-[520px] sm:p-9 lg:min-h-[550px] lg:p-11">
          {/* Top Quiet Metadata Bar + Theme Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-balance text-[11px] font-semibold tracking-[0.16em] text-[#7a540e] uppercase sm:text-xs dark:text-[#e6c66a]">
              Hinário Tradicional Batista · {CANTOR_CRISTAO_FOUNDING_YEAR} · {CANTOR_CRISTAO_FOUNDER}
            </p>

            <div
              role="group"
              aria-label="Alternar tema da capa e leitura do hinário"
              className="inline-flex items-center rounded-lg border border-[#d6c49d] bg-white/85 p-0.5 backdrop-blur-xs dark:border-[#4a3a14] dark:bg-black/75"
            >
              <button
                type="button"
                data-testid="hymnal-cover-theme-light"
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
                data-testid="hymnal-cover-theme-dark"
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
          <div className="my-7 max-w-xl">
            <h2 className="font-serif-display text-balance text-4xl font-bold leading-[1.06] tracking-tight text-[#1a150e] sm:text-5xl lg:text-[3.5rem] dark:text-[#f5dc8e]">
              Cantor Cristão
            </h2>
            <p className="font-serif-display mt-2 text-lg font-medium text-[#6f4c0c] sm:text-2xl dark:text-[#f5efe0]">
              Hinário Tradicional das Igrejas Batistas no Brasil
            </p>
            <div
              className="mt-4 h-[1px] w-20 bg-[#9a6f18]/70 dark:bg-[#d9b24c]/75"
              aria-hidden="true"
            />

            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#372f23] sm:text-[15px] dark:text-[#e5decb]">
              Publicado originalmente em{' '}
              <strong className="font-semibold text-[#1a150e] dark:text-[#f5dc8e]">
                {CANTOR_CRISTAO_FOUNDING_YEAR}
              </strong>{' '}
              pelo missionário{' '}
              <strong className="font-semibold text-[#1a150e] dark:text-[#f5dc8e]">
                {CANTOR_CRISTAO_FOUNDER}
              </strong>
              , reunindo os{' '}
              <strong className="font-semibold text-[#1a150e] dark:text-[#f5dc8e]">
                {TOTAL_CANTOR_CRISTAO_HYMNS} hinos completos
              </strong>{' '}
              com estrofes, coros, busca instantânea, modo projeção e compartilhamento no WhatsApp.
            </p>

            {/* Primary Actions + Quick Numeric Jump */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="hymnal-cover-continue-btn"
                onClick={onContinueReading}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#9a6f18] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>
                  Hino {lastHymn.id} · {lastHymn.title}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="hymnal-cover-index-btn"
                onClick={onOpenIndex}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white/85 px-4 py-2.5 text-sm font-medium text-[#1c1812] backdrop-blur-xs transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/75 dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <ListMusic className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Explorar os 581 hinos</span>
              </button>

              <button
                type="button"
                data-testid="hymnal-cover-search-btn"
                onClick={onOpenSearch}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white/85 px-4 py-2.5 text-sm font-medium text-[#1c1812] backdrop-blur-xs transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/75 dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <Search className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Buscar letra</span>
              </button>
            </div>

            {/* Direct Hymn Number Jump */}
            <form onSubmit={handleQuickJump} className="mt-4 flex flex-wrap items-center gap-2">
              <label htmlFor="hymnal-cover-jump-input" className="sr-only">
                Ir diretamente para o número do hino (1 a 581)
              </label>
              <div className="relative flex items-center">
                <Hash
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#7c715e] dark:text-[#a69d88]"
                  aria-hidden="true"
                />
                <input
                  id="hymnal-cover-jump-input"
                  data-testid="hymnal-cover-jump-input"
                  type="text"
                  inputMode="numeric"
                  value={quickNumber}
                  onChange={(e) => {
                    setQuickNumber(e.target.value);
                    if (jumpError) setJumpError(null);
                  }}
                  placeholder="Ir ao nº do hino (1–581)"
                  className="min-h-[40px] w-52 rounded-lg border border-[#cbb78c] bg-white/90 pl-8 pr-3 text-sm text-[#1c1812] tabular-nums placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black/80 dark:text-[#f5efe0] dark:placeholder:text-[#8f856e] dark:focus:border-[#d9b24c]"
                />
              </div>
              <button
                type="submit"
                data-testid="hymnal-cover-jump-submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white/90 px-3.5 py-2 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/80 dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
              >
                <span>Abrir hino</span>
              </button>
              {jumpError && (
                <p role="alert" className="w-full text-xs font-medium text-[#b91c1c] dark:text-[#fca5a5]">
                  {jumpError}
                </p>
              )}
            </form>
          </div>

          {/* Bottom Quiet Architectural Metadata Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#cbb78c]/70 pt-3.5 text-xs text-[#4b4234] dark:border-[#4a3a14]/70 dark:text-[#c8bfa8]">
            <p className="tabular-nums">
              1ª Edição: 1891 · 581 Hinos completos · Letras com estrofes e coro
            </p>
            <p className="font-medium text-[#7a540e] dark:text-[#e6c66a]">
              Patrimônio Hinódico Batista Brasileiro
            </p>
          </div>
        </div>
      </section>

      {/* Curated Classic Hymns for Couples & Church Worship */}
      <section className="gp-card rounded-2xl border p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e5dac2] pb-3 dark:border-[#2a210d]">
          <div>
            <h3 className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              Hinos Clássicos para Louvor no GP
            </h3>
            <p className="mt-0.5 text-xs text-[#5a5143] dark:text-[#a69d88]">
              Acesso imediato aos hinos mais cantados nas reuniões de casais e cultos tradicionais
            </p>
          </div>
          <span className="text-xs text-[#6f6452] tabular-nums dark:text-[#a69d88]">
            {CURATED_CANTOR_CRISTAO_CLASSICS.length} destaques · 581 no hinário
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CURATED_CANTOR_CRISTAO_CLASSICS.map((classic) => {
            const hymn = CANTOR_CRISTAO_BY_ID[classic.id];
            if (!hymn) return null;
            return (
              <button
                key={hymn.id}
                type="button"
                data-testid={`hymnal-classic-${hymn.id}`}
                onClick={() => onOpenHymn(hymn.id)}
                className="group flex flex-col justify-between rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 text-left transition-all hover:border-[#9a6f18] hover:bg-white dark:border-[#2a210d] dark:bg-[#080808] dark:hover:border-[#d9b24c]/70 dark:hover:bg-[#0e0c07]"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wide text-[#8c6416] uppercase dark:text-[#d9b24c]">
                      {classic.themeLabel}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#6f6452] tabular-nums dark:text-[#a69d88]">
                      #{formatHymnNumberPadded(hymn.id)}
                    </span>
                  </div>
                  <p className="font-serif-display mt-1.5 text-lg font-semibold text-[#1c1812] group-hover:text-[#7a540e] dark:text-[#f5efe0] dark:group-hover:text-[#f5dc8e]">
                    {hymn.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5a5143] dark:text-[#b7ae96]">
                    {hymn.firstLine}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#8c6416] dark:text-[#d9b24c]">
                  <span>Abrir letra completa</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quiet Historical Colophon */}
      <section className="rounded-xl border border-[#e5dac2] bg-[#f7f3ea]/70 px-5 py-4 dark:border-[#241c0a] dark:bg-[#060606]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-serif-display text-sm font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
            Nota Histórica · Cantor Cristão ({CANTOR_CRISTAO_FOUNDING_YEAR})
          </p>
          <span className="text-xs text-[#6f6452] tabular-nums dark:text-[#a69d88]">
            581 Hinos · Tradição Batista no Brasil
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#4b4234] dark:text-[#b7ae96]">
          A primeira edição do Cantor Cristão foi organizada em 1891 pelo missionário Salomão Luiz
          Ginsburg em Pernambuco, inicialmente com 16 hinos, expandindo-se ao longo das décadas até
          consolidar os 581 hinos clássicos que marcaram gerações de adoração, comunhão e louvor nas
          Igrejas Batistas do Brasil.
        </p>
      </section>
    </div>
  );
}

import { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileJson,
  Library,
  Moon,
  Search,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import bibleWallpaperDark from '../assets/images/bible_wallpaper_dark_1797518148993.jpg';
import bibleWallpaperLight from '../assets/images/bible_wallpaper_light_1797518147913.jpg';
import {
  BIBLE_BOOK_BY_ID,
  SBB_ARA_COPYRIGHT_NOTICE,
  TOTAL_BIBLE_BOOKS,
  TOTAL_BIBLE_CHAPTERS,
} from '../data/bibleBooks';
import { CURATED_ARA_PASSAGES } from '../data/bibleAraSample';
import { BibleApiStatus } from '../types/bible';
import { CorpusStats } from '../utils/bibleMath';
import { AppThemeMode } from '../utils/theme';

interface BibleCoverHeroProps {
  theme: AppThemeMode;
  onChangeTheme: (theme: AppThemeMode) => void;
  lastBookId: string;
  lastChapter: number;
  apiStatus: BibleApiStatus | null;
  corpusStats: CorpusStats;
  hasLocalLicensedCorpus: boolean;
  importFeedback: { tone: 'success' | 'error'; text: string } | null;
  onContinueReading: () => void;
  onOpenBookPicker: () => void;
  onOpenPassage: (bookId: string, chapter: number) => void;
  onOpenSearch: () => void;
  onImportLicensedJson: (file: File) => void;
  onClearLicensedJson: () => void;
}

export function BibleCoverHero({
  theme,
  onChangeTheme,
  lastBookId,
  lastChapter,
  apiStatus,
  corpusStats,
  hasLocalLicensedCorpus,
  importFeedback,
  onContinueReading,
  onOpenBookPicker,
  onOpenPassage,
  onOpenSearch,
  onImportLicensedJson,
  onClearLicensedJson,
}: BibleCoverHeroProps) {
  const [darkImgFailed, setDarkImgFailed] = useState(false);
  const [lightImgFailed, setLightImgFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastBook = BIBLE_BOOK_BY_ID[lastBookId] ?? BIBLE_BOOK_BY_ID.sl;

  const isIntegralReady = Boolean(apiStatus?.apiConfigured !== false || corpusStats.isCompleteBible);

  return (
    <div className="space-y-6">
      {/* Full-Bleed Editorial Wallpaper Cover */}
      <section
        data-testid="bible-wallpaper-cover"
        className="relative min-h-[460px] overflow-hidden rounded-2xl border border-[#dfd2b5] bg-[#f7f2e7] shadow-sm sm:min-h-[510px] lg:min-h-[550px] dark:border-[#3a2d10] dark:bg-[#070604] dark:shadow-none"
      >
        {/* Dark Mode Panoramic Wallpaper */}
        {!darkImgFailed ? (
          <img
            src={bibleWallpaperDark}
            alt="Papel de parede escuro da Bíblia Sagrada Almeida Revista e Atualizada aberta sob luz dourada"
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
            src={bibleWallpaperLight}
            alt="Papel de parede claro da Bíblia Sagrada Almeida Revista e Atualizada em linho marfim com ramo de oliveira"
            referrerPolicy="no-referrer"
            onError={() => setLightImgFailed(true)}
            className="absolute inset-0 block h-full w-full object-cover object-right-bottom dark:hidden"
          />
        ) : (
          <div className="absolute inset-0 block bg-[radial-gradient(circle_at_70%_50%,rgba(217,178,76,0.18),rgba(251,249,245,0.98)_72%)] dark:hidden" />
        )}

        {/* Measured Directional Editorial Scrims ensuring WCAG AAA contrast in both Light and Dark themes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#fbf9f5]/94 via-[#fbf9f5]/76 to-[#fbf9f5]/18 dark:from-black/90 dark:via-black/62 dark:to-black/18"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#fbf9f5]/88 via-transparent to-[#fbf9f5]/45 dark:from-black/85 dark:via-transparent dark:to-black/45"
        />

        {/* Editorial Content Overlay */}
        <div className="relative z-10 flex min-h-[460px] flex-col justify-between p-6 sm:min-h-[510px] sm:p-9 lg:min-h-[550px] lg:p-11">
          {/* Top Quiet Metadata Bar + Wallpaper Theme Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-balance text-[11px] font-semibold tracking-[0.18em] text-[#7a540e] uppercase sm:text-xs dark:text-[#e6c66a]">
              Edição Integral · GP Aliança com Deus
            </p>

            {/* Quick Light / Dark Wallpaper Switch */}
            <div
              role="group"
              aria-label="Alternar tema da capa e leitura"
              className="inline-flex items-center rounded-lg border border-[#d6c49d] bg-white/85 p-0.5 backdrop-blur-xs dark:border-[#4a3a14] dark:bg-black/75"
            >
              <button
                type="button"
                data-testid="bible-cover-theme-light"
                aria-pressed={theme === 'light'}
                onClick={() => onChangeTheme('light')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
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
                data-testid="bible-cover-theme-dark"
                aria-pressed={theme === 'dark'}
                onClick={() => onChangeTheme('dark')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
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

          {/* Center-Left Primary Hero Lockup */}
          <div className="my-8 max-w-xl">
            <h2 className="font-serif-display text-balance text-5xl font-semibold leading-[1.06] tracking-[0.02em] text-[#1c1812] sm:text-6xl dark:text-[#f9e7a8]">
              Bíblia Sagrada
            </h2>
            <p className="font-serif-display mt-2 text-xl font-medium text-[#7a540e] sm:text-2xl dark:text-[#f5efe0]">
              Almeida Revista e Atualizada (ARA)
            </p>
            <div
              aria-hidden="true"
              className="mt-4 h-px w-28 bg-gradient-to-r from-[#9a6f18] via-[#d9b24c] to-transparent"
            />
            <p className="mt-4 text-sm leading-relaxed text-[#3a3328] sm:text-[15px] dark:text-[#dfd6c1]">
              Texto integral completo com todos os{' '}
              <strong className="font-semibold text-[#1c1812] tabular-nums dark:text-[#f5dc8e]">
                {TOTAL_BIBLE_BOOKS} livros
              </strong>{' '}
              e{' '}
              <strong className="font-semibold text-[#1c1812] tabular-nums dark:text-[#f5dc8e]">
                {TOTAL_BIBLE_CHAPTERS.toLocaleString('pt-BR')} capítulos
              </strong>{' '}
              — sem faltar nenhum versículo. Personalize a fonte, destaque trechos em cores, salve
              anotações na sua conta e compartilhe diretamente no WhatsApp.
            </p>

            {/* Primary & Secondary Reading Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onContinueReading}
                data-testid="bible-cover-continue-btn"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#9a6f18] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#7d5911] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>
                  Continuar em {lastBook.name} {lastChapter}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenBookPicker}
                data-testid="bible-cover-books-btn"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#cbb78c] bg-white/90 px-4 py-2.5 text-sm font-medium text-[#1c1812] backdrop-blur-xs transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/80 dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <Library className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Livro, Capítulo e Versículo</span>
              </button>

              <button
                type="button"
                onClick={onOpenSearch}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#cbb78c] bg-white/90 px-4 py-2.5 text-sm font-medium text-[#1c1812] backdrop-blur-xs transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/80 dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <Search className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Pesquisar</span>
              </button>
            </div>
          </div>

          {/* Bottom Quiet Edition Attribution */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#9a6f18]/20 pt-3.5 text-xs text-[#4b4234] dark:border-[#d9b24c]/20 dark:text-[#c8bfa8]">
            <span className="tabular-nums">
              Versão ARA · 2ª Edição · 39 Antigo Testamento · 27 Novo Testamento
            </span>
            <span>Sociedade Bíblica do Brasil (SBB)</span>
          </div>
        </div>
      </section>

      {/* Curated Passages for Couples & Families */}
      <section className="gp-card rounded-2xl border p-5 sm:p-6">
        <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-[#8a6012] uppercase dark:text-[#d9b24c]">
              Passagens em destaque para o GP (ARA)
            </p>
            <h3 className="font-serif-display mt-0.5 text-2xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
              Capítulos integrais prontos para leitura
            </h3>
          </div>
          <span className="text-xs text-[#6f6452] dark:text-[#a69d88]">
            Clique para abrir o capítulo completo no leitor
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {CURATED_ARA_PASSAGES.slice(0, 6).map((item) => (
            <button
              key={`${item.bookId}-${item.chapter}`}
              type="button"
              onClick={() => onOpenPassage(item.bookId, item.chapter)}
              className="group flex items-center justify-between gap-3 rounded-xl border border-[#e5dac2] bg-[#faf7f0] px-4 py-3 text-left transition-colors hover:border-[#9a6f18] hover:bg-[#f4ede0] dark:border-[#2b220f] dark:bg-[#060606] dark:hover:border-[#8f6f22] dark:hover:bg-[#0c0a04]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#1c1812] group-hover:text-[#7a540e] dark:text-[#f5efe0] dark:group-hover:text-[#f5dc8e]">
                  {item.title}
                </p>
                <p className="truncate text-xs text-[#6f6452] dark:text-[#a69d88]">{item.theme}</p>
              </div>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-[#8a7c64] transition-transform group-hover:translate-x-0.5 group-hover:text-[#9a6f18] dark:text-[#a69d88] dark:group-hover:text-[#d9b24c]"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </section>

      {/* Quiet Editorial Edition & Optional Local Offline Archive Strip */}
      <section className="gp-card rounded-2xl border p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-[#166534] uppercase dark:text-[#72e0a1]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {hasLocalLicensedCorpus && corpusStats.isCompleteBible
                  ? 'Bíblia ARA Completa Offline Ativa (66 livros · 1.189 capítulos)'
                  : isIntegralReady
                    ? 'Bíblia Sagrada ARA Completa Ativa (66 livros · 1.189 capítulos · todos os versículos)'
                    : 'Bíblia Sagrada · Almeida Revista e Atualizada (ARA)'}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[#5a5143] dark:text-[#c8bfa8]">
              {SBB_ARA_COPYRIGHT_NOTICE} Todos os capítulos lidos ficam armazenados automaticamente
              no dispositivo para abertura rápida e leitura contínua.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              aria-label="Importar arquivo JSON ARA offline"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportLicensedJson(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-3.5 py-1.5 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {hasLocalLicensedCorpus
                  ? 'Atualizar arquivo offline (.json)'
                  : 'Carregar arquivo ARA offline (.json)'}
              </span>
            </button>

            {hasLocalLicensedCorpus && (
              <button
                type="button"
                onClick={onClearLicensedJson}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:border-rose-500 dark:border-[#3a2222] dark:bg-black dark:text-[#fda4af] dark:hover:border-[#fb7185]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remover arquivo local</span>
              </button>
            )}
          </div>
        </div>

        {importFeedback && (
          <div
            role="status"
            className={`mt-3 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
              importFeedback.tone === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-[#1e7f46]/70 dark:bg-[#07150d] dark:text-[#86efac]'
                : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-[#7f1d1d] dark:bg-[#1a0808] dark:text-[#fca5a5]'
            }`}
          >
            <FileJson className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{importFeedback.text}</span>
          </div>
        )}
      </section>
    </div>
  );
}

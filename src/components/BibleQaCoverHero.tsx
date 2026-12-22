import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileDown,
  Moon,
  Search,
  Shuffle,
  Sun,
} from 'lucide-react';
import coverImageUrl from '../assets/images/bible_qa_1001_cover_1797950217074.jpg';
import { BibleQaDataset, BibleQaSectionId } from '../types/bibleQa';
import { AppThemeMode } from '../utils/theme';

interface BibleQaCoverHeroProps {
  dataset: BibleQaDataset;
  theme: AppThemeMode;
  onChangeTheme: (theme: AppThemeMode) => void;
  lastQuestionNumber: number;
  readCount: number;
  readPercent: number;
  onContinueReading: () => void;
  onOpenSection: (sectionId: BibleQaSectionId) => void;
  onOpenSearch: () => void;
  onOpenRandom: () => void;
  onOpenPdfModal: () => void;
}

export function BibleQaCoverHero({
  dataset,
  theme,
  onChangeTheme,
  lastQuestionNumber,
  readCount,
  readPercent,
  onContinueReading,
  onOpenSection,
  onOpenSearch,
  onOpenRandom,
  onOpenPdfModal,
}: BibleQaCoverHeroProps) {
  const [coverImgFailed, setCoverImgFailed] = useState(false);
  const [introExpanded, setIntroExpanded] = useState(false);

  const visibleIntroParagraphs = introExpanded
    ? dataset.introduction.paragraphs
    : dataset.introduction.paragraphs.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Editorial Book Hero */}
      <section
        data-testid="bible-qa-cover-hero"
        className="relative overflow-hidden rounded-2xl border border-[#dfd2b5] bg-gradient-to-br from-[#fbf8f1] via-[#f6efe0] to-[#efe3c8] shadow-sm dark:border-[#3a2d10] dark:bg-gradient-to-br dark:from-[#090806] dark:via-[#120e07] dark:to-[#070604] dark:shadow-none"
      >
        {/* Subtle Editorial Radial Accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-[#d9b24c]/15 blur-3xl dark:bg-[#d9b24c]/10"
        />

        <div className="relative z-10 p-5 sm:p-8 lg:p-10">
          {/* Quiet Top Bar + Theme Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfd2b5]/80 pb-4 dark:border-[#2a210d]">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-[#7a540e] uppercase sm:text-xs dark:text-[#e6c66a]">
              Biblioteca Digital · {dataset.book.author} · {dataset.book.publisher} ({dataset.book.year})
            </p>

            <div
              role="group"
              aria-label="Alternar tema de leitura do livro"
              className="inline-flex items-center rounded-lg border border-[#d6c49d] bg-white/85 p-0.5 backdrop-blur-xs dark:border-[#4a3a14] dark:bg-black/75"
            >
              <button
                type="button"
                data-testid="bible-qa-theme-light"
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
                data-testid="bible-qa-theme-dark"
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

          {/* Main 2-Column Book Showcase */}
          <div className="mt-6 grid grid-cols-1 items-center gap-7 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
            {/* Restored 3:4 Book Cover Frame */}
            <div className="mx-auto w-full max-w-[235px] lg:mx-0 lg:max-w-[260px]">
              <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-[#cbb78c] bg-[#f4ebd6] shadow-lg dark:border-[#4a3a14] dark:bg-[#141008]">
                {!coverImgFailed ? (
                  <img
                    src={coverImageUrl}
                    alt="Capa restaurada do livro 1001 Perguntas e Respostas da Bíblia de Venâncio Josiel dos Santos"
                    data-testid="bible-qa-cover-image"
                    referrerPolicy="no-referrer"
                    onError={() => setCoverImgFailed(true)}
                    className="h-full w-full object-cover object-center"
                  />
                ) : (
                  <div
                    data-testid="bible-qa-cover-fallback"
                    className="flex h-full w-full flex-col items-center justify-between bg-gradient-to-b from-[#1e2640] via-[#171d32] to-[#0f1322] p-5 text-center text-[#f5dc8e]"
                  >
                    <span className="text-[10px] font-semibold tracking-[0.2em] uppercase opacity-80">
                      {dataset.book.publisher}
                    </span>
                    <div>
                      <p className="font-serif-display text-5xl font-bold leading-none">1001</p>
                      <p className="font-serif-display mt-2 text-sm font-semibold text-white">
                        Perguntas e Respostas da Bíblia
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-[#e6c66a]">
                      {dataset.book.author}
                    </span>
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-center text-[11px] text-[#5a5143] dark:text-[#a69d88]">
                Capa restaurada em alta definição · {dataset.book.totalPages} págs. originais
              </p>
            </div>

            {/* Book Identity, Progress & Primary Actions */}
            <div className="min-w-0">
              <h2 className="font-serif-display text-balance text-3xl font-bold leading-[1.08] tracking-tight text-[#1a150e] sm:text-4xl lg:text-[2.75rem] dark:text-[#f5dc8e]">
                {dataset.book.title}
              </h2>
              <p className="font-serif-display mt-2 text-lg font-medium text-[#6f4c0c] sm:text-xl dark:text-[#f5efe0]">
                {dataset.book.subtitle}
              </p>
              <div
                className="mt-3.5 h-[1px] w-20 bg-[#9a6f18]/70 dark:bg-[#d9b24c]/75"
                aria-hidden="true"
              />

              <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-[#372f23] sm:text-[15px] dark:text-[#e5decb]">
                Edição digital integral e pesquisável de{' '}
                <strong className="font-semibold text-[#1a150e] dark:text-[#f5dc8e]">
                  {dataset.book.author}
                </strong>
                , organizada em {dataset.sections.length} partes temáticas com{' '}
                <strong className="font-semibold tabular-nums text-[#1a150e] dark:text-[#f5dc8e]">
                  {dataset.book.totalItems} questões
                </strong>{' '}
                (#1 a #{dataset.book.highestNumber}), modo dinâmica para reuniões do grupo, links
                diretos para a Bíblia Sagrada (ARA) e anotações sincronizadas.
              </p>

              {/* Reading Progress Bar */}
              <div className="mt-5 rounded-xl border border-[#dfd2b5] bg-white/75 p-3.5 backdrop-blur-xs dark:border-[#2e240e] dark:bg-black/45">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#5a4419] dark:text-[#e6c66a]">
                    Progresso de Leitura
                  </span>
                  <span
                    data-testid="bible-qa-progress-summary"
                    className="font-mono font-semibold tabular-nums text-[#1c1812] dark:text-[#f5efe0]"
                  >
                    {readCount} de {dataset.book.totalItems} lidas · {readPercent}%
                  </span>
                </div>
                <div
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#e8dcc2] dark:bg-[#231b0b]"
                  role="progressbar"
                  aria-valuenow={readPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progresso de leitura do livro"
                >
                  <div
                    className="h-full rounded-full bg-[#9a6f18] transition-all duration-300 dark:bg-[#d9b24c]"
                    style={{ width: `${Math.max(readPercent, readCount > 0 ? 2 : 0)}%` }}
                  />
                </div>
              </div>

              {/* Primary CTA Row */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-testid="bible-qa-continue-btn"
                  onClick={onContinueReading}
                  className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#9a6f18] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span className="tabular-nums">
                    {readCount > 0
                      ? `Continuar Leitura (#${lastQuestionNumber})`
                      : 'Iniciar Leitura (#1)'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-testid="bible-qa-hero-search-btn"
                  onClick={onOpenSearch}
                  className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white/85 px-4 py-2.5 text-sm font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/70 dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <Search className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Pesquisar</span>
                </button>

                <button
                  type="button"
                  data-testid="bible-qa-hero-random-btn"
                  onClick={onOpenRandom}
                  className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white/85 px-4 py-2.5 text-sm font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/70 dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <Shuffle className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Questão Aleatória</span>
                </button>

                <button
                  type="button"
                  data-testid="bible-qa-hero-pdf-btn"
                  onClick={onOpenPdfModal}
                  className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white/85 px-4 py-2.5 text-sm font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black/70 dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <FileDown className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Ver / Baixar PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Book Opening Page: Interactive Table of Contents + Authentic Introduction & Editorial Credits */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sumário Interativo */}
        <section
          data-testid="bible-qa-toc-section"
          className="gp-card rounded-2xl border p-5 sm:p-6 lg:col-span-7"
        >
          <div className="border-b border-[#e5dac2] pb-3 dark:border-[#2a210d]">
            <p className="text-[11px] font-semibold tracking-[0.15em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
              Página de Abertura · Sumário Original
            </p>
            <h3 className="font-serif-display mt-1 text-xl font-semibold text-[#1a150e] dark:text-[#f5dc8e]">
              Partes do Livro
            </h3>
            <p className="mt-0.5 text-xs text-[#5a5143] dark:text-[#a69d88]">
              Selecione qualquer parte abaixo para abrir diretamente o leitor na primeira questão da seção
            </p>
          </div>

          <div className="mt-4 space-y-3">
            {dataset.sections.map((section, idx) => (
              <button
                key={section.id}
                type="button"
                data-testid={`bible-qa-toc-${section.id}`}
                onClick={() => onOpenSection(section.id)}
                className="group flex w-full flex-col gap-2 rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 text-left transition-all hover:border-[#9a6f18] hover:bg-white sm:flex-row sm:items-center sm:justify-between dark:border-[#2a210d] dark:bg-[#080808] dark:hover:border-[#d9b24c]/70 dark:hover:bg-[#0e0c07]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wide text-[#8c6416] uppercase dark:text-[#d9b24c]">
                    <span>Parte {idx + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      #{section.startNumber} a #{section.endNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{section.count} questões</span>
                  </div>
                  <p className="font-serif-display mt-1 text-lg font-semibold text-[#1c1812] group-hover:text-[#7a540e] dark:text-[#f5efe0] dark:group-hover:text-[#f5dc8e]">
                    {section.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#5a5143] dark:text-[#b7ae96]">
                    {section.description}
                  </p>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#8c6416] dark:text-[#d9b24c]">
                  <span>Abrir</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </button>
            ))}
          </div>

          {dataset.book.skippedNumbersNote && (
            <p className="mt-4 border-t border-[#e5dac2] pt-3 text-xs leading-relaxed text-[#5a5143] dark:border-[#2a210d] dark:text-[#a69d88]">
              <strong className="font-semibold text-[#1c1812] dark:text-[#e6c66a]">
                Nota de fidelidade editorial:
              </strong>{' '}
              {dataset.book.skippedNumbersNote}
            </p>
          )}
        </section>

        {/* Introdução do Autor & Ficha Editorial */}
        <div className="space-y-6 lg:col-span-5">
          <section
            data-testid="bible-qa-introduction"
            className="gp-card rounded-2xl border p-5 sm:p-6"
          >
            <div className="border-b border-[#e5dac2] pb-3 dark:border-[#2a210d]">
              <p className="text-[11px] font-semibold tracking-[0.15em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                Texto Integral Original
              </p>
              <h3 className="font-serif-display mt-1 text-xl font-semibold text-[#1a150e] dark:text-[#f5dc8e]">
                {dataset.introduction.title}
              </h3>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#372f23] dark:text-[#e5decb]">
              {visibleIntroParagraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
              {introExpanded && (
                <p className="font-serif-display pt-1 text-right text-sm font-semibold italic text-[#7a540e] dark:text-[#f5dc8e]">
                  — {dataset.introduction.signature}
                </p>
              )}
            </div>

            {dataset.introduction.paragraphs.length > 3 && (
              <button
                type="button"
                data-testid="bible-qa-intro-toggle"
                onClick={() => setIntroExpanded((prev) => !prev)}
                className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#8c6416] hover:underline dark:text-[#d9b24c]"
              >
                {introExpanded ? (
                  <>
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    <span>Recolher introdução</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    <span>
                      Ler introdução completa ({dataset.introduction.paragraphs.length} parágrafos)
                    </span>
                  </>
                )}
              </button>
            )}
          </section>

          <section className="gp-card rounded-2xl border p-5 sm:p-6">
            <h3 className="font-serif-display text-base font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              Ficha Editorial
            </h3>
            <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[#6f6452] dark:text-[#a69d88]">Autor</dt>
                <dd className="font-medium text-[#1c1812] dark:text-[#f5efe0]">
                  {dataset.book.author}
                </dd>
              </div>
              <div>
                <dt className="text-[#6f6452] dark:text-[#a69d88]">Editora</dt>
                <dd className="font-medium text-[#1c1812] dark:text-[#f5efe0]">
                  {dataset.book.publisher} · {dataset.book.city}
                </dd>
              </div>
              <div>
                <dt className="text-[#6f6452] dark:text-[#a69d88]">ISBN / CDD</dt>
                <dd className="font-mono tabular-nums font-medium text-[#1c1812] dark:text-[#f5efe0]">
                  {dataset.book.isbn} · CDD {dataset.book.cdd}
                </dd>
              </div>
              <div>
                <dt className="text-[#6f6452] dark:text-[#a69d88]">Edição</dt>
                <dd className="font-medium text-[#1c1812] dark:text-[#f5efe0]">
                  {dataset.book.edition}
                </dd>
              </div>
              <div>
                <dt className="text-[#6f6452] dark:text-[#a69d88]">Capa Original</dt>
                <dd className="font-medium text-[#1c1812] dark:text-[#f5efe0]">
                  {dataset.book.coverCredit}
                </dd>
              </div>
              <div>
                <dt className="text-[#6f6452] dark:text-[#a69d88]">Coordenação / Diagramação</dt>
                <dd className="font-medium text-[#1c1812] dark:text-[#f5efe0]">
                  {dataset.book.editorialCoordination} · {dataset.book.epubLayout}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

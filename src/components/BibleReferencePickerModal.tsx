import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, ChevronLeft, Loader2, Search, X } from 'lucide-react';
import {
  BIBLE_BOOK_BY_ID,
  SBB_ARA_COPYRIGHT_NOTICE,
} from '../data/bibleBooks';
import { VERIFIED_ARA_SAMPLE_CORPUS } from '../data/bibleAraSample';
import {
  BibleChapterContent,
  BibleCorpusMap,
  BibleCorpusSource,
  BibleTestament,
  BibleVerse,
} from '../types/bible';
import {
  filterBibleBooks,
  formatFullBibleSelectionLabel,
  parseBibleReference,
  sanitizeRemoteVerseText,
} from '../utils/bibleMath';
import { loadCachedAraChapter, saveCachedAraChapter } from '../utils/bibleStorage';

export type BiblePickerStep = 'book' | 'chapter' | 'verse';

interface BibleReferencePickerModalProps {
  open: boolean;
  currentBookId: string;
  currentChapter: number;
  currentVerse?: number | null;
  initialStep?: BiblePickerStep;
  localLicensedCorpus: BibleCorpusMap | null;
  remoteChapterCache: Record<string, BibleChapterContent>;
  onChapterLoaded: (cacheKey: string, content: BibleChapterContent) => void;
  onSelectReference: (bookId: string, chapter: number, verse?: number) => void;
  onClose: () => void;
}

export function BibleReferencePickerModal({
  open,
  currentBookId,
  currentChapter,
  currentVerse,
  initialStep = 'book',
  localLicensedCorpus,
  remoteChapterCache,
  onChapterLoaded,
  onSelectReference,
  onClose,
}: BibleReferencePickerModalProps) {
  const [step, setStep] = useState<BiblePickerStep>(initialStep);
  const [testament, setTestament] = useState<'all' | BibleTestament>('all');
  const [selectedBookId, setSelectedBookId] = useState<string>(currentBookId);
  const [selectedChapter, setSelectedChapter] = useState<number>(currentChapter);
  const [query, setQuery] = useState('');
  const [previewVerse, setPreviewVerse] = useState<BibleVerse | null>(null);
  const [loadingVerses, setLoadingVerses] = useState(false);
  const [versesError, setVersesError] = useState<string | null>(null);

  // Sync internal state whenever modal opens
  useEffect(() => {
    if (!open) return;
    const book = BIBLE_BOOK_BY_ID[currentBookId] ?? BIBLE_BOOK_BY_ID.sl;
    setSelectedBookId(book.id);
    setSelectedChapter(Math.min(book.chaptersCount, Math.max(1, currentChapter)));
    setTestament(book.testament);
    setStep(initialStep);
    setQuery('');
    setPreviewVerse(null);
    setVersesError(null);
  }, [open, currentBookId, currentChapter, initialStep]);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const selectedBook = BIBLE_BOOK_BY_ID[selectedBookId] ?? BIBLE_BOOK_BY_ID.sl;
  const cacheKey = `${selectedBook.id}_${selectedChapter}`;

  // Resolve verses for Step 3 from local licensed corpus, memory cache, or sample
  const resolvedVerses = useMemo<BibleVerse[] | null>(() => {
    const licensed = localLicensedCorpus?.[selectedBook.id]?.[selectedChapter];
    if (licensed && licensed.length > 0) return licensed;
    const cached = remoteChapterCache[cacheKey]?.verses;
    if (cached && cached.length > 0) return cached;
    return null;
  }, [cacheKey, localLicensedCorpus, remoteChapterCache, selectedBook.id, selectedChapter]);

  // Fetch exact verses for selected chapter when entering Step 3
  useEffect(() => {
    if (!open || step !== 'verse') return;
    if (resolvedVerses && resolvedVerses.length > 0) {
      setLoadingVerses(false);
      setVersesError(null);
      return;
    }

    let cancelled = false;
    setLoadingVerses(true);
    setVersesError(null);

    const loadVerses = async () => {
      const idbVerses = await loadCachedAraChapter(cacheKey);
      if (cancelled) return;
      if (idbVerses && idbVerses.length > 0) {
        onChapterLoaded(cacheKey, {
          bookId: selectedBook.id,
          chapter: selectedChapter,
          verses: idbVerses,
          source: 'bolls-ara',
          isPartialExcerpt: false,
          copyright: SBB_ARA_COPYRIGHT_NOTICE,
        });
        setLoadingVerses(false);
        return;
      }

      try {
        const res = await fetch(
          `/api/bible/ara/chapter/${encodeURIComponent(selectedBook.usfm)}/${selectedChapter}`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = (await res.json()) as {
          verses?: BibleVerse[];
          source?: BibleCorpusSource;
          copyright?: string;
        };
        if (cancelled) return;
        if (payload.verses && payload.verses.length > 0) {
          const clean = payload.verses.map((v) => ({
            verse: v.verse,
            text: sanitizeRemoteVerseText(v.text),
          }));
          onChapterLoaded(cacheKey, {
            bookId: selectedBook.id,
            chapter: selectedChapter,
            verses: clean,
            source: payload.source ?? 'bolls-ara',
            isPartialExcerpt: false,
            copyright: payload.copyright || SBB_ARA_COPYRIGHT_NOTICE,
          });
          void saveCachedAraChapter(cacheKey, clean);
        } else {
          setVersesError('Não foi possível listar os versículos deste capítulo agora.');
        }
      } catch {
        if (cancelled) return;
        const sample = VERIFIED_ARA_SAMPLE_CORPUS[selectedBook.id]?.[selectedChapter];
        if (sample && sample.length > 0) {
          onChapterLoaded(cacheKey, {
            bookId: selectedBook.id,
            chapter: selectedChapter,
            verses: sample,
            source: 'sbb-sample',
            isPartialExcerpt: false,
            copyright: SBB_ARA_COPYRIGHT_NOTICE,
          });
        } else {
          setVersesError('Não foi possível carregar os versículos. Você pode abrir o capítulo inteiro.');
        }
      } finally {
        if (!cancelled) setLoadingVerses(false);
      }
    };

    void loadVerses();
    return () => {
      cancelled = true;
    };
  }, [
    cacheKey,
    onChapterLoaded,
    open,
    resolvedVerses,
    selectedBook.id,
    selectedBook.usfm,
    selectedChapter,
    step,
  ]);

  const filteredBooks = useMemo(
    () => filterBibleBooks(query, testament),
    [query, testament]
  );

  // Detect direct reference like "Jo 3:16", "Salmos 23:4", "Rm 8"
  const parsedQuickRef = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed || !/\d/.test(trimmed)) return null;
    return parseBibleReference(trimmed);
  }, [query]);

  if (!open) return null;

  const handleQuickJumpSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (parsedQuickRef) {
      onSelectReference(
        parsedQuickRef.book.id,
        parsedQuickRef.chapter,
        parsedQuickRef.verseStart
      );
      onClose();
      return;
    }
    if (step === 'book' && filteredBooks.length === 1) {
      handlePickBook(filteredBooks[0].id);
    }
  };

  const handlePickBook = (nextBookId: string) => {
    const nextBook = BIBLE_BOOK_BY_ID[nextBookId];
    if (!nextBook) return;
    setSelectedBookId(nextBook.id);
    setQuery('');
    setPreviewVerse(null);
    if (nextBook.chaptersCount === 1) {
      setSelectedChapter(1);
      setStep('verse');
    } else {
      setSelectedChapter(nextBook.id === currentBookId ? currentChapter : 1);
      setStep('chapter');
    }
  };

  const handlePickChapter = (nextChapter: number) => {
    setSelectedChapter(nextChapter);
    setPreviewVerse(null);
    setStep('verse');
  };

  const handlePickVerse = (verseNum?: number) => {
    onSelectReference(selectedBook.id, selectedChapter, verseNum);
    onClose();
  };

  const versesList = resolvedVerses ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs sm:p-4 dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label="Selecionar livro, capítulo e versículo da Bíblia"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="gp-card flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#dfcfa9] bg-white shadow-2xl dark:border-[#4a3a14] dark:bg-[#080705]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#ece3d0] px-4 py-3.5 sm:px-5 sm:py-4 dark:border-[#261e0c]">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8a6012] uppercase dark:text-[#d9b24c]">
              Ir para passagem · Bíblia ARA
            </p>
            <h3 className="font-serif-display truncate text-xl font-semibold text-[#1c1812] sm:text-2xl dark:text-[#f5dc8e]">
              Livro, Capítulo e Versículo
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seletor bíblico"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b5] bg-[#faf6ee] text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Guided 3-Step Bar + Instant Reference Jump */}
        <div className="space-y-3 border-b border-[#ece3d0] bg-[#faf7f0]/75 px-4 py-3 sm:px-5 dark:border-[#261e0c] dark:bg-[#0c0a06]">
          {/* Step Tabs: 1. Livro -> 2. Capítulo -> 3. Versículo */}
          <div
            role="tablist"
            aria-label="Etapas de seleção bíblica"
            className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#dfd2b5] bg-white p-1 dark:border-[#3a2d10] dark:bg-black"
          >
            {(
              [
                {
                  id: 'book' as BiblePickerStep,
                  stepNum: '1',
                  title: 'Livro',
                  value: selectedBook.name,
                },
                {
                  id: 'chapter' as BiblePickerStep,
                  stepNum: '2',
                  title: 'Capítulo',
                  value: `Cap. ${selectedChapter}`,
                },
                {
                  id: 'verse' as BiblePickerStep,
                  stepNum: '3',
                  title: 'Versículo',
                  value:
                    selectedBook.id === currentBookId &&
                    selectedChapter === currentChapter &&
                    currentVerse
                      ? `v. ${currentVerse}`
                      : 'Escolher',
                },
              ]
            ).map((item) => {
              const active = step === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`bible-picker-step-${item.id}`}
                  onClick={() => setStep(item.id)}
                  className={`flex min-h-[44px] flex-col items-start justify-center rounded-lg px-2.5 py-1.5 text-left transition-colors sm:px-3 ${
                    active
                      ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                      : 'text-[#4b4234] hover:bg-[#faf6ee] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:bg-[#141008] dark:hover:text-[#f5dc8e]'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold tracking-wider uppercase ${
                      active
                        ? 'text-white/85 dark:text-black/75'
                        : 'text-[#8a6012] dark:text-[#d9b24c]'
                    }`}
                  >
                    {item.stepNum}. {item.title}
                  </span>
                  <span className="w-full truncate text-xs font-semibold tabular-nums sm:text-sm">
                    {item.value}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Unified Quick Jump / Book Filter Input */}
          <form onSubmit={handleQuickJumpSubmit} className="space-y-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8c6416] dark:text-[#e6c25e]"
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="bible-book-filter-input"
                aria-label="Filtrar livro ou digitar referência direta como João 3:16"
                value={query}
                onChange={(e) => {
                  const next = e.target.value;
                  setQuery(next);
                  if (next.trim() && !/\d/.test(next) && step !== 'book') {
                    setStep('book');
                  }
                }}
                placeholder="Digite o livro ou referência direta (ex.: Salmos, João 3:16, Rm 8:28)..."
                className="gp-search-input min-h-[42px] w-full rounded-xl border border-[#cbb78c] bg-white py-2 pr-9 pl-10 text-sm font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpar busca do seletor bíblico"
                  className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#6e614d] transition-colors hover:bg-[#f2ead9] hover:text-[#14110c] dark:text-[#c8bfa8] dark:hover:bg-[#241c0d] dark:hover:text-[#fffdf7]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {parsedQuickRef && (
              <button
                type="submit"
                data-testid="bible-picker-direct-jump-btn"
                className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-[#9a6f18] bg-[#9a6f18] px-4 py-2 text-left text-xs font-semibold text-white transition-colors hover:bg-[#7d5911] sm:text-sm dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Ir direto para{' '}
                    {formatFullBibleSelectionLabel(
                      parsedQuickRef.book.name,
                      parsedQuickRef.chapter,
                      parsedQuickRef.verseStart
                    )}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </form>
        </div>

        {/* Dynamic Step Content Area */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {/* STEP 1: SELECT BOOK */}
          {step === 'book' && (
            <div className="space-y-3.5" data-testid="bible-picker-books-panel">
              {!query.trim() && (
                <div
                  role="group"
                  aria-label="Filtrar livros por testamento"
                  className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#dfd2b5] bg-[#faf6ee] p-1 dark:border-[#3a2d10] dark:bg-black"
                >
                  {(
                    [
                      { id: 'all', label: 'Todos (66)' },
                      { id: 'AT', label: 'Antigo (39)' },
                      { id: 'NT', label: 'Novo (27)' },
                    ] as Array<{ id: 'all' | BibleTestament; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={testament === opt.id}
                      onClick={() => setTestament(opt.id)}
                      className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                        testament === opt.id
                          ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                          : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {filteredBooks.length === 0 ? (
                <div className="rounded-xl border border-[#ece3d0] bg-[#faf7f0] px-4 py-8 text-center dark:border-[#261e0c] dark:bg-[#0d0b07]">
                  <p className="text-sm font-medium text-[#1c1812] dark:text-[#f5efe0]">
                    Nenhum livro encontrado para “{query.trim()}”.
                  </p>
                  <p className="mt-1 text-xs text-[#6f6452] dark:text-[#a69d88]">
                    Experimente digitar o nome do livro (ex.: Gênesis, Salmos, João) ou a abreviação
                    (ex.: Sl, Jo, Rm).
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {filteredBooks.map((book) => {
                    const isPicked = selectedBook.id === book.id;
                    return (
                      <button
                        key={book.id}
                        type="button"
                        data-testid={`bible-picker-book-${book.id}`}
                        onClick={() => handlePickBook(book.id)}
                        className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                          isPicked
                            ? 'border-[#9a6f18] bg-amber-50 font-semibold text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1a1305] dark:text-[#f5dc8e]'
                            : 'border-[#e5dac2] bg-[#faf7f0] text-[#2a241b] hover:border-[#9a6f18] hover:bg-amber-50/70 dark:border-[#2a210d] dark:bg-[#0d0b07] dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                        }`}
                      >
                        <span className="min-w-0 truncate text-xs font-semibold sm:text-sm">
                          {book.name}
                        </span>
                        <span className="shrink-0 text-[11px] text-[#7c715e] tabular-nums dark:text-[#9c917c]">
                          {book.chaptersCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* STEP 2: SELECT CHAPTER */}
          {step === 'chapter' && (
            <div className="space-y-4" data-testid="bible-picker-chapters-panel">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-serif-display text-xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
                    {selectedBook.name}
                  </h4>
                  <p className="text-xs text-[#6f6452] tabular-nums dark:text-[#a69d88]">
                    {selectedBook.testament === 'AT' ? 'Antigo Testamento' : 'Novo Testamento'} ·{' '}
                    {selectedBook.group} · {selectedBook.chaptersCount}{' '}
                    {selectedBook.chaptersCount === 1 ? 'capítulo' : 'capítulos'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setStep('book')}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-3 py-1.5 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Trocar livro</span>
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
                {Array.from({ length: selectedBook.chaptersCount }, (_, i) => i + 1).map((ch) => {
                  const isCurrent =
                    selectedBook.id === currentBookId && ch === currentChapter;
                  return (
                    <button
                      key={ch}
                      type="button"
                      data-testid={`bible-picker-chapter-${ch}`}
                      onClick={() => handlePickChapter(ch)}
                      className={`flex h-11 items-center justify-center rounded-xl border text-sm font-semibold tabular-nums transition-colors ${
                        isCurrent
                          ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                          : 'border-[#e5dac2] bg-[#faf7f0] text-[#1c1812] hover:border-[#9a6f18] hover:bg-amber-50 hover:text-[#7a540e] dark:border-[#2f2510] dark:bg-[#0e0c08] dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                      }`}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: SELECT VERSE */}
          {step === 'verse' && (
            <div className="space-y-4" data-testid="bible-picker-verses-panel">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <h4 className="font-serif-display text-xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
                    {selectedBook.name} {selectedChapter}
                  </h4>
                  <p className="text-xs text-[#6f6452] tabular-nums dark:text-[#a69d88]">
                    {loadingVerses
                      ? 'Carregando versículos do capítulo...'
                      : versesList.length > 0
                        ? `Escolha um dos ${versesList.length} versículos ou abra o capítulo inteiro`
                        : 'Selecione para abrir o capítulo no leitor'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedBook.chaptersCount > 1 && (
                    <button
                      type="button"
                      onClick={() => setStep('chapter')}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-3 py-1.5 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Capítulos</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="bible-picker-open-full-chapter"
                    onClick={() => handlePickVerse(undefined)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#7d5911] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ler capítulo inteiro</span>
                  </button>
                </div>
              </div>

              {loadingVerses ? (
                <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-[#5a5143] dark:text-[#c8bfa8]">
                  <Loader2
                    className="h-5 w-5 animate-spin text-[#9a6f18] dark:text-[#d9b24c]"
                    aria-hidden="true"
                  />
                  <span>
                    Carregando versículos de {selectedBook.name} {selectedChapter}...
                  </span>
                </div>
              ) : versesList.length > 0 ? (
                <>
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
                    {versesList.map((v) => {
                      const isCurrent =
                        selectedBook.id === currentBookId &&
                        selectedChapter === currentChapter &&
                        currentVerse === v.verse;
                      return (
                        <button
                          key={v.verse}
                          type="button"
                          data-testid={`bible-picker-verse-${v.verse}`}
                          onMouseEnter={() => setPreviewVerse(v)}
                          onFocus={() => setPreviewVerse(v)}
                          onClick={() => handlePickVerse(v.verse)}
                          className={`flex h-11 items-center justify-center rounded-xl border text-sm font-semibold tabular-nums transition-colors ${
                            isCurrent
                              ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                              : 'border-[#e5dac2] bg-[#faf7f0] text-[#1c1812] hover:border-[#9a6f18] hover:bg-amber-50 hover:text-[#7a540e] dark:border-[#2f2510] dark:bg-[#0e0c08] dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                          }`}
                        >
                          {v.verse}
                        </button>
                      );
                    })}
                  </div>

                  {/* Subtle Verse Preview Strip */}
                  {previewVerse && (
                    <div className="rounded-xl border border-[#e5dac2] bg-[#faf7f0] px-3.5 py-2.5 text-xs leading-relaxed text-[#3a3328] dark:border-[#2f2510] dark:bg-[#0e0c08] dark:text-[#e5dcc5]">
                      <span className="mr-1.5 font-semibold text-[#8a6012] tabular-nums dark:text-[#f5dc8e]">
                        {selectedBook.name} {selectedChapter}:{previewVerse.verse}
                      </span>
                      <span className="line-clamp-2">{previewVerse.text}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl border border-[#ece3d0] bg-[#faf7f0] px-4 py-8 text-center dark:border-[#261e0c] dark:bg-[#0d0b07]">
                  <p className="text-sm text-[#4b4234] dark:text-[#c8bfa8]">
                    {versesError || 'Clique acima para abrir o capítulo inteiro no leitor.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

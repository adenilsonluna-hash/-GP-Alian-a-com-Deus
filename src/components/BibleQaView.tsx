import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  FileDown,
  Filter,
  HelpCircle,
  Highlighter,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Search,
  Share2,
  Shuffle,
  Star,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutFirebaseUser } from '../firebase';
import {
  BibleQaBibleTarget,
  BibleQaDataset,
  BibleQaFavorite,
  BibleQaFilterState,
  BibleQaHighlight,
  BibleQaHighlightColor,
  BibleQaItem,
  BibleQaNote,
  BibleQaPersonalScope,
  BibleQaSectionId,
  BibleQaUserData,
} from '../types/bibleQa';
import { ensureUserProfileDoc } from '../utils/bibleCloudSync';
import {
  loadBibleQaCloudData,
  saveBibleQaPreferencesCloud,
  setBibleQaFavoriteCloud,
  setBibleQaHighlightCloud,
  setBibleQaNoteCloud,
} from '../utils/bibleQaCloudSync';
import {
  BIBLE_QA_HIGHLIGHT_SWATCHES,
  BIBLE_QA_MAX_FONT,
  BIBLE_QA_MIN_FONT,
  calculateQaReadingProgress,
  clampBibleQaFontSize,
  createDefaultBibleQaFilter,
  extractUniqueQaFacets,
  hasActiveBibleQaFilters,
  makeQaKey,
  parseBibleReferenceToTarget,
  pickRandomBibleQaItem,
  sanitizeBibleQaNoteContent,
  sanitizeBibleQaSnapshot,
  sanitizeBibleQaThemeTag,
  searchAndFilterBibleQa,
  splitQaHighlightSegments,
} from '../utils/bibleQaMath';
import {
  loadBibleQaUserData,
  markBibleQaQuestionRead,
  saveBibleQaUserData,
} from '../utils/bibleQaStorage';
import { AppThemeMode } from '../utils/theme';
import { BibleQaCoverHero } from './BibleQaCoverHero';
import { BibleQaPdfModal } from './BibleQaPdfModal';
import { BibleQaShareModal } from './BibleQaShareModal';

type BibleQaSubTab = 'cover' | 'reader' | 'search' | 'saved';
type SavedSubTab = 'favorites' | 'highlights' | 'notes';

const PAGE_SIZE = 25;

interface BibleQaViewProps {
  theme: AppThemeMode;
  onChangeTheme: (theme: AppThemeMode) => void;
  groupName?: string;
  onOpenBibleTarget: (target: BibleQaBibleTarget) => void;
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = useMemo(() => splitQaHighlightSegments(text, query), [text, query]);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.highlighted ? (
          <mark
            key={idx}
            className="rounded-xs bg-[#d9b24c]/35 px-0.5 text-inherit dark:bg-[#d9b24c]/40"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        )
      )}
    </>
  );
}

export function BibleQaView({
  theme,
  onChangeTheme,
  groupName = 'GP Aliança com Deus',
  onOpenBibleTarget,
}: BibleQaViewProps) {
  const [dataset, setDataset] = useState<BibleQaDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<BibleQaSubTab>('cover');
  const [userData, setUserData] = useState<BibleQaUserData>(() => loadBibleQaUserData());
  const [currentNumber, setCurrentNumber] = useState<number>(
    () => loadBibleQaUserData().preferences.lastQuestionNumber || 1
  );

  // Reader UI states (answers hidden by default until clicking "Ver resposta")
  const [quizMode, setQuizMode] = useState(true);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [revealedSearchNumbers, setRevealedSearchNumbers] = useState<number[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [jumpInput, setJumpInput] = useState('');
  const [jumpFeedback, setJumpFeedback] = useState<string | null>(null);
  const [readerListPage, setReaderListPage] = useState(1);

  // Inline note editor states for the active question
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [themeTagDraft, setThemeTagDraft] = useState('');
  const [noteSaveFeedback, setNoteSaveFeedback] = useState<string | null>(null);

  // Search & Filter states
  const [filter, setFilter] = useState<BibleQaFilterState>(() => createDefaultBibleQaFilter());
  const [searchPage, setSearchPage] = useState(1);

  // Saved Tab states
  const [savedTab, setSavedTab] = useState<SavedSubTab>('favorites');
  const [highlightColorFilter, setHighlightColorFilter] = useState<BibleQaHighlightColor | 'all'>('all');
  const [noteThemeFilter, setNoteThemeFilter] = useState('');

  // Modals
  const [shareItem, setShareItem] = useState<BibleQaItem | null>(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  // Firebase Auth sync
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);

  const prefSyncTimerRef = useRef<number | null>(null);
  const lastSyncedPrefSigRef = useRef<string>('');
  const noteAutoSaveTimerRef = useRef<number | null>(null);
  const readerCardRef = useRef<HTMLDivElement | null>(null);

  // Fetch dataset once on mount
  const fetchDataset = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/data/bible-qa-1001.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as BibleQaDataset;
      setDataset(json);
    } catch {
      setLoadError('Não foi possível carregar o acervo de 1001 Perguntas e Respostas da Bíblia.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDataset();
  }, [fetchDataset]);

  // Persist userData locally whenever it changes
  useEffect(() => {
    saveBibleQaUserData(userData);
  }, [userData]);

  // Subscribe to Firebase Auth & hydrate cloud data
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setCloudSynced(false);
        return;
      }
      try {
        await ensureUserProfileDoc(user);
        const merged = await loadBibleQaCloudData(user.uid, loadBibleQaUserData());
        setUserData(merged);
        setCurrentNumber(merged.preferences.lastQuestionNumber || 1);
        lastSyncedPrefSigRef.current = `${merged.preferences.fontSize}:${merged.preferences.lastQuestionNumber}:${merged.preferences.readQuestionNumbers.length}`;
        setCloudSynced(true);
      } catch {
        setCloudSynced(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Debounced Firestore sync for reader preferences (>= 1200ms)
  useEffect(() => {
    if (!firebaseUser) return;
    const sig = `${userData.preferences.fontSize}:${userData.preferences.lastQuestionNumber}:${userData.preferences.readQuestionNumbers.length}`;
    if (sig === lastSyncedPrefSigRef.current) return;

    if (prefSyncTimerRef.current) {
      window.clearTimeout(prefSyncTimerRef.current);
    }
    prefSyncTimerRef.current = window.setTimeout(() => {
      lastSyncedPrefSigRef.current = sig;
      void saveBibleQaPreferencesCloud(firebaseUser.uid, userData.preferences);
    }, 1200);

    return () => {
      if (prefSyncTimerRef.current) {
        window.clearTimeout(prefSyncTimerRef.current);
      }
    };
  }, [firebaseUser, userData.preferences]);

  const items = dataset?.items ?? [];
  const sections = dataset?.sections ?? [];

  const sectionById = useMemo(() => {
    const map = new Map<BibleQaSectionId, (typeof sections)[number]>();
    for (const sec of sections) map.set(sec.id, sec);
    return map;
  }, [sections]);

  const facets = useMemo(() => extractUniqueQaFacets(items), [items]);

  const currentIndex = useMemo(() => {
    if (items.length === 0) return -1;
    const idx = items.findIndex((it) => it.number === currentNumber);
    return idx >= 0 ? idx : 0;
  }, [items, currentNumber]);

  const currentItem: BibleQaItem | null = currentIndex >= 0 ? items[currentIndex] : null;
  const currentKey = currentItem ? makeQaKey(currentItem.number) : '';
  const currentFavorite = currentKey ? userData.favorites[currentKey] : undefined;
  const currentHighlight = currentKey ? userData.highlights[currentKey] : undefined;
  const currentNote = currentKey ? userData.notes[currentKey] : undefined;

  // Sync note editor draft whenever active question changes
  useEffect(() => {
    if (!currentItem) return;
    const existing = userData.notes[makeQaKey(currentItem.number)];
    setNoteDraft(existing?.content ?? '');
    setThemeTagDraft(existing?.themeTag ?? '');
    setNoteSaveFeedback(null);
  }, [currentItem?.number]); // eslint-disable-line react-hooks/exhaustive-deps

  // Helper to open a specific question in the reader
  const openQuestion = useCallback(
    (questionNumber: number, switchTab = true) => {
      if (items.length === 0) return;
      const target =
        items.find((it) => it.number === questionNumber) ??
        items.find((it) => it.number >= questionNumber) ??
        items[0];
      setCurrentNumber(target.number);
      setUserData((prev) => markBibleQaQuestionRead(prev, target.number));
      if (quizMode) {
        setAnswerRevealed(false);
      } else {
        setAnswerRevealed(true);
      }
      setJumpFeedback(null);
      if (switchTab) {
        setActiveTab('reader');
      }
      const targetIdx = items.findIndex((it) => it.number === target.number);
      if (targetIdx >= 0) {
        setReaderListPage(Math.floor(targetIdx / PAGE_SIZE) + 1);
      }
    },
    [items, quizMode]
  );

  // Mark initial question read when entering reader tab
  useEffect(() => {
    if (activeTab === 'reader' && currentItem) {
      setUserData((prev) => {
        if (
          prev.preferences.lastQuestionNumber === currentItem.number &&
          prev.preferences.readQuestionNumbers.includes(currentItem.number)
        ) {
          return prev;
        }
        return markBibleQaQuestionRead(prev, currentItem.number);
      });
    }
  }, [activeTab, currentItem]);

  // Keyboard navigation in Reader (ArrowLeft / ArrowRight + Escape exits fullscreen)
  useEffect(() => {
    if (activeTab !== 'reader' || items.length === 0) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (shareItem || pdfModalOpen) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (event.key === 'ArrowLeft' && currentIndex > 0) {
        event.preventDefault();
        openQuestion(items[currentIndex - 1].number, false);
      } else if (event.key === 'ArrowRight' && currentIndex >= 0 && currentIndex < items.length - 1) {
        event.preventDefault();
        openQuestion(items[currentIndex + 1].number, false);
      } else if (event.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, currentIndex, isFullscreen, items, openQuestion, pdfModalOpen, shareItem]);

  // Progress metrics
  const progress = useMemo(
    () => calculateQaReadingProgress(userData.preferences.readQuestionNumbers, items.length || 1001),
    [userData.preferences.readQuestionNumbers, items.length]
  );

  // Filtered search results
  const filteredResults = useMemo(
    () => searchAndFilterBibleQa(items, filter, userData),
    [items, filter, userData]
  );

  useEffect(() => {
    setSearchPage(1);
    setRevealedSearchNumbers([]);
  }, [filter]);

  const totalSearchPages = Math.max(1, Math.ceil(filteredResults.length / PAGE_SIZE));
  const pagedSearchResults = useMemo(() => {
    const start = (searchPage - 1) * PAGE_SIZE;
    return filteredResults.slice(start, start + PAGE_SIZE);
  }, [filteredResults, searchPage]);

  const totalReaderPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const pagedReaderItems = useMemo(() => {
    const start = (readerListPage - 1) * PAGE_SIZE;
    return items.slice(start, start + PAGE_SIZE);
  }, [items, readerListPage]);

  // Actions
  const handleFontSizeChange = (delta: number) => {
    setUserData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        fontSize: clampBibleQaFontSize(prev.preferences.fontSize + delta),
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleToggleQuizMode = () => {
    setQuizMode((prev) => {
      const next = !prev;
      setAnswerRevealed(!next);
      setRevealedSearchNumbers([]);
      return next;
    });
  };

  const handleToggleSearchAnswer = (questionNumber: number) => {
    setRevealedSearchNumbers((prev) =>
      prev.includes(questionNumber)
        ? prev.filter((n) => n !== questionNumber)
        : [...prev, questionNumber]
    );
  };

  const handleOpenRandom = (pool: BibleQaItem[] = items) => {
    const picked = pickRandomBibleQaItem(pool, currentItem?.number);
    if (!picked) return;
    openQuestion(picked.number, true);
  };

  const handleJumpSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = jumpInput.replace(/[^\d]/g, '');
    const num = Number(cleaned);
    if (!Number.isInteger(num) || num < 1 || num > 1001) {
      setJumpFeedback('Digite um número entre 1 e 1001.');
      return;
    }
    const exact = items.find((it) => it.number === num);
    if (!exact) {
      setJumpFeedback(`Questão #${num} não encontrada. Abrindo a questão mais próxima.`);
      openQuestion(num, false);
      setJumpInput('');
      return;
    }
    openQuestion(exact.number, false);
    setJumpInput('');
    setJumpFeedback(null);
  };

  const handleToggleFavorite = () => {
    if (!currentItem) return;
    const key = makeQaKey(currentItem.number);
    const exists = Boolean(userData.favorites[key]);
    if (exists) {
      setUserData((prev) => {
        const nextFavs = { ...prev.favorites };
        delete nextFavs[key];
        return { ...prev, favorites: nextFavs };
      });
      if (firebaseUser) {
        void setBibleQaFavoriteCloud(firebaseUser.uid, null, key);
      }
    } else {
      const fav: BibleQaFavorite = {
        qaKey: key,
        questionNumber: currentItem.number,
        questionSnapshot: sanitizeBibleQaSnapshot(currentItem.question),
        sectionId: currentItem.sectionId,
        createdAt: new Date().toISOString(),
      };
      setUserData((prev) => ({
        ...prev,
        favorites: { ...prev.favorites, [key]: fav },
      }));
      if (firebaseUser) {
        void setBibleQaFavoriteCloud(firebaseUser.uid, fav, key);
      }
    }
  };

  const handleSelectHighlight = (color: BibleQaHighlightColor) => {
    if (!currentItem) return;
    const key = makeQaKey(currentItem.number);
    const existing = userData.highlights[key];
    if (existing && existing.color === color) {
      setUserData((prev) => {
        const nextHl = { ...prev.highlights };
        delete nextHl[key];
        return { ...prev, highlights: nextHl };
      });
      if (firebaseUser) {
        void setBibleQaHighlightCloud(firebaseUser.uid, null, key);
      }
      return;
    }

    const highlight: BibleQaHighlight = {
      qaKey: key,
      questionNumber: currentItem.number,
      color,
      questionSnapshot: sanitizeBibleQaSnapshot(currentItem.question),
      updatedAt: new Date().toISOString(),
    };
    setUserData((prev) => ({
      ...prev,
      highlights: { ...prev.highlights, [key]: highlight },
    }));
    if (firebaseUser) {
      void setBibleQaHighlightCloud(firebaseUser.uid, highlight, key);
    }
  };

  const commitNoteSave = useCallback(
    (item: BibleQaItem, rawContent: string, rawTag: string, showSavedLabel = true) => {
      const key = makeQaKey(item.number);
      const cleanContent = sanitizeBibleQaNoteContent(rawContent);
      const cleanTag = sanitizeBibleQaThemeTag(rawTag);

      if (!cleanContent) {
        setUserData((prev) => {
          if (!prev.notes[key]) return prev;
          const nextNotes = { ...prev.notes };
          delete nextNotes[key];
          return { ...prev, notes: nextNotes };
        });
        if (firebaseUser) {
          void setBibleQaNoteCloud(firebaseUser.uid, null, key);
        }
        if (showSavedLabel) setNoteSaveFeedback('Anotação removida.');
        return;
      }

      const existing = userData.notes[key];
      if (existing && existing.content === cleanContent && existing.themeTag === cleanTag) {
        if (showSavedLabel) setNoteSaveFeedback('Anotação salva.');
        return;
      }

      const note: BibleQaNote = {
        qaKey: key,
        questionNumber: item.number,
        questionSnapshot: sanitizeBibleQaSnapshot(item.question),
        content: cleanContent,
        themeTag: cleanTag,
        updatedAt: new Date().toISOString(),
      };
      setUserData((prev) => ({
        ...prev,
        notes: { ...prev.notes, [key]: note },
      }));
      if (firebaseUser) {
        void setBibleQaNoteCloud(firebaseUser.uid, note, key);
      }
      if (showSavedLabel) {
        setNoteSaveFeedback('Anotação salva automaticamente.');
      }
    },
    [firebaseUser, userData.notes]
  );

  // Debounced note auto-save (>= 1200ms) while editing
  useEffect(() => {
    if (!noteEditorOpen || !currentItem) return;
    const key = makeQaKey(currentItem.number);
    const existing = userData.notes[key];
    const cleanDraft = sanitizeBibleQaNoteContent(noteDraft);
    const cleanTag = sanitizeBibleQaThemeTag(themeTagDraft);
    if (
      (existing?.content ?? '') === cleanDraft &&
      (existing?.themeTag ?? '') === cleanTag
    ) {
      return;
    }

    if (noteAutoSaveTimerRef.current) {
      window.clearTimeout(noteAutoSaveTimerRef.current);
    }
    noteAutoSaveTimerRef.current = window.setTimeout(() => {
      commitNoteSave(currentItem, noteDraft, themeTagDraft, true);
    }, 1200);

    return () => {
      if (noteAutoSaveTimerRef.current) {
        window.clearTimeout(noteAutoSaveTimerRef.current);
      }
    };
  }, [noteEditorOpen, currentItem, noteDraft, themeTagDraft, commitNoteSave, userData.notes]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      // Handled gracefully if popup is closed
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutFirebaseUser();
    } finally {
      setAuthBusy(false);
    }
  };

  // Saved lists derived
  const favoritesList = useMemo(
    () =>
      Object.values(userData.favorites).sort((a, b) => a.questionNumber - b.questionNumber),
    [userData.favorites]
  );

  const highlightsList = useMemo(
    () =>
      Object.values(userData.highlights)
        .filter((h) => highlightColorFilter === 'all' || h.color === highlightColorFilter)
        .sort((a, b) => a.questionNumber - b.questionNumber),
    [userData.highlights, highlightColorFilter]
  );

  const noteThemes = useMemo(() => {
    const set = new Set<string>();
    for (const n of Object.values(userData.notes)) {
      if (n.themeTag) set.add(n.themeTag);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [userData.notes]);

  const notesList = useMemo(
    () =>
      Object.values(userData.notes)
        .filter((n) => !noteThemeFilter || n.themeTag === noteThemeFilter)
        .sort((a, b) => a.questionNumber - b.questionNumber),
    [userData.notes, noteThemeFilter]
  );

  const totalSavedCount =
    Object.keys(userData.favorites).length +
    Object.keys(userData.highlights).length +
    Object.keys(userData.notes).length;

  // Loading & Error States
  if (loading) {
    return (
      <div className="space-y-4">
        <div className="gp-card animate-pulse rounded-2xl border p-8">
          <div className="h-5 w-48 rounded bg-[#e5dac2] dark:bg-[#2a210d]" />
          <div className="mt-4 h-10 w-3/4 rounded bg-[#e5dac2] dark:bg-[#2a210d]" />
          <div className="mt-3 h-24 w-full rounded bg-[#ede4d1] dark:bg-[#1a1409]" />
        </div>
      </div>
    );
  }

  if (loadError || !dataset) {
    return (
      <div className="gp-card rounded-2xl border p-6 text-center">
        <HelpCircle className="mx-auto h-10 w-10 text-[#9a6f18] dark:text-[#d9b24c]" />
        <h2 className="font-serif-display mt-3 text-xl font-semibold text-[#1a150e] dark:text-[#f5dc8e]">
          Erro ao carregar a biblioteca
        </h2>
        <p className="mt-1.5 text-sm text-[#5a5143] dark:text-[#b7ae96]">
          {loadError ?? 'Acervo temporariamente indisponível.'}
        </p>
        <button
          type="button"
          onClick={() => void fetchDataset()}
          className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#9a6f18] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Tentar Novamente</span>
        </button>
      </div>
    );
  }

  const activeHighlightSwatch = currentHighlight
    ? BIBLE_QA_HIGHLIGHT_SWATCHES.find((s) => s.color === currentHighlight.color)
    : undefined;

  const containerClasses = isFullscreen
    ? 'fixed inset-0 z-40 overflow-y-auto bg-[#faf6ee] p-4 sm:p-8 dark:bg-black'
    : 'space-y-5';

  return (
    <div data-testid="bible-qa-view" className={containerClasses}>
      {/* Top Sub-Navigation & Utility Bar */}
      <div className="gp-card flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <nav
          aria-label="Navegação do livro 1001 Perguntas e Respostas da Bíblia"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { id: 'cover', label: 'Capa e Sumário', icon: BookOpen },
              { id: 'reader', label: 'Leitor Digital', icon: HelpCircle },
              { id: 'search', label: 'Pesquisar e Filtrar', icon: Search },
              {
                id: 'saved',
                label:
                  totalSavedCount > 0
                    ? `Favoritos e Notas (${totalSavedCount})`
                    : 'Favoritos e Notas',
                icon: Bookmark,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`bible-qa-tab-${tab.id}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                    : 'text-[#5a5143] hover:bg-[#f2ead8] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:bg-[#19140a] dark:hover:text-[#f5dc8e]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Quick Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="bible-qa-quick-random"
            onClick={() => handleOpenRandom(items)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 py-1.5 text-xs font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#f5efe0] dark:hover:border-[#d9b24c]"
          >
            <Shuffle className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
            <span>Aleatória</span>
          </button>

          <button
            type="button"
            data-testid="bible-qa-quick-pdf"
            onClick={() => setPdfModalOpen(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 py-1.5 text-xs font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#f5efe0] dark:hover:border-[#d9b24c]"
          >
            <FileDown className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
            <span>PDF</span>
          </button>

          {activeTab === 'reader' && (
            <button
              type="button"
              data-testid="bible-qa-fullscreen-btn"
              onClick={() => setIsFullscreen((prev) => !prev)}
              aria-label={isFullscreen ? 'Sair da tela cheia' : 'Leitura em tela cheia'}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 py-1.5 text-xs font-medium text-[#1c1812] transition-colors hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#f5efe0] dark:hover:border-[#d9b24c]"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sair</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Tela Cheia</span>
                </>
              )}
            </button>
          )}

          {/* Subtle Cloud Sync Button */}
          {firebaseUser ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignOut}
              title={`Sincronizado na nuvem como ${firebaseUser.email ?? 'usuário'}. Clique para sair.`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]"
            >
              {cloudSynced ? (
                <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignIn}
              title="Entrar com Google para sincronizar favoritos, destaques e notas na nuvem"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5a5143] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Sincronizar</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: COVER & TABLE OF CONTENTS */}
      {activeTab === 'cover' && (
        <BibleQaCoverHero
          dataset={dataset}
          theme={theme}
          onChangeTheme={onChangeTheme}
          lastQuestionNumber={userData.preferences.lastQuestionNumber || 1}
          readCount={progress.readCount}
          readPercent={progress.percent}
          onContinueReading={() => openQuestion(userData.preferences.lastQuestionNumber || 1, true)}
          onOpenSection={(sectionId) => {
            const sec = sectionById.get(sectionId);
            if (sec) openQuestion(sec.startNumber, true);
          }}
          onOpenSearch={() => setActiveTab('search')}
          onOpenRandom={() => handleOpenRandom(items)}
          onOpenPdfModal={() => setPdfModalOpen(true)}
        />
      )}

      {/* TAB 2: INTERACTIVE DIGITAL READER */}
      {activeTab === 'reader' && currentItem && (
        <div className="space-y-5">
          {/* Reader Toolbar */}
          <div className="gp-card space-y-3 rounded-2xl border p-4">
            {/* Section Switcher + Reading Progress */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {sections.map((sec, idx) => {
                  const isCurrentSection = currentItem.sectionId === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      data-testid={`bible-qa-section-btn-${sec.id}`}
                      onClick={() => openQuestion(sec.startNumber, false)}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                        isCurrentSection
                          ? 'border-[#9a6f18] bg-[#9a6f18]/12 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#d9b24c]/18 dark:text-[#f5dc8e]'
                          : 'border-[#e3d7be] bg-[#faf7f0] text-[#5a5143] hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
                      }`}
                    >
                      <span>Parte {idx + 1}:</span>
                      <span>{sec.shortTitle}</span>
                    </button>
                  );
                })}
              </div>

              <span className="font-mono text-xs tabular-nums text-[#6f6452] dark:text-[#a69d88]">
                {progress.readCount}/{progress.totalCount} lidas ({progress.percent}%)
              </span>
            </div>

            {/* Jump, Font Size, Quiz Mode & Navigation Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e5dac2] pt-3 dark:border-[#2a210d]">
              <form onSubmit={handleJumpSubmit} className="flex items-center gap-1.5">
                <label htmlFor="bible-qa-jump-input" className="sr-only">
                  Ir para o número da questão
                </label>
                <input
                  id="bible-qa-jump-input"
                  data-testid="bible-qa-jump-input"
                  type="text"
                  inputMode="numeric"
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  placeholder="Ir para #1–1001"
                  className="h-9 w-32 rounded-lg border border-[#d6c49d] bg-white px-2.5 text-xs tabular-nums text-[#1c1812] placeholder:text-[#8c7f68] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#f5efe0] dark:placeholder:text-[#847a66] dark:focus:border-[#d9b24c]"
                />
                <button
                  type="submit"
                  data-testid="bible-qa-jump-submit"
                  className="inline-flex h-9 items-center rounded-lg border border-[#cbb78c] bg-[#faf7f0] px-3 text-xs font-semibold text-[#1c1812] transition-colors hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-[#120e07] dark:text-[#f5efe0] dark:hover:border-[#d9b24c]"
                >
                  Ir
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-2">
                {/* Font Size Controls */}
                <div
                  role="group"
                  aria-label="Tamanho da fonte de leitura"
                  className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] p-0.5 dark:border-[#2a210d] dark:bg-[#080808]"
                >
                  <button
                    type="button"
                    data-testid="bible-qa-font-decrease"
                    aria-label="Diminuir fonte"
                    title="Diminuir fonte"
                    disabled={userData.preferences.fontSize <= BIBLE_QA_MIN_FONT}
                    onClick={() => handleFontSizeChange(-2)}
                    className="h-8 rounded-md px-2.5 text-xs font-bold text-[#372f23] hover:bg-white disabled:opacity-40 dark:text-[#e5decb] dark:hover:bg-[#17120a]"
                  >
                    A−
                  </button>
                  <span
                    data-testid="bible-qa-font-size-value"
                    className="px-2 font-mono text-[11px] font-semibold tabular-nums text-[#6f6452] dark:text-[#a69d88]"
                  >
                    {userData.preferences.fontSize}px
                  </span>
                  <button
                    type="button"
                    data-testid="bible-qa-font-increase"
                    aria-label="Aumentar fonte"
                    title="Aumentar fonte"
                    disabled={userData.preferences.fontSize >= BIBLE_QA_MAX_FONT}
                    onClick={() => handleFontSizeChange(2)}
                    className="h-8 rounded-md px-2.5 text-xs font-bold text-[#372f23] hover:bg-white disabled:opacity-40 dark:text-[#e5decb] dark:hover:bg-[#17120a]"
                  >
                    A+
                  </button>
                </div>

                {/* Ocultar / Mostrar Respostas */}
                <button
                  type="button"
                  data-testid="bible-qa-quiz-mode-toggle"
                  aria-pressed={quizMode}
                  title={
                    quizMode
                      ? 'Respostas ocultas até clicar em Ver resposta — clique para exibir automaticamente'
                      : 'Respostas visíveis automaticamente — clique para ocultar até clicar em Ver resposta'
                  }
                  onClick={handleToggleQuizMode}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    quizMode
                      ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                      : 'border-[#dfd2b5] bg-[#faf7f0] text-[#372f23] hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#e5decb] dark:hover:border-[#d9b24c]'
                  }`}
                >
                  {quizMode ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{quizMode ? 'Ocultar respostas' : 'Respostas visíveis'}</span>
                </button>
              </div>
            </div>

            {jumpFeedback && (
              <p className="text-xs font-medium text-[#8c6416] dark:text-[#e6c66a]" role="status">
                {jumpFeedback}
              </p>
            )}
          </div>

          {/* Focused Question & Answer Editorial Reading Card */}
          <article
            ref={readerCardRef}
            data-testid="bible-qa-reader-card"
            className={`gp-card rounded-2xl border p-5 transition-colors sm:p-8 ${
              activeHighlightSwatch ? activeHighlightSwatch.cardClass : ''
            }`}
          >
            {/* Card Header: Number + Section + Actions */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e5dac2] pb-4 dark:border-[#2a210d]">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                  {sectionById.get(currentItem.sectionId)?.title}
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                  <span
                    data-testid="bible-qa-current-number"
                    className="font-serif-display text-2xl font-bold tabular-nums text-[#7a540e] sm:text-3xl dark:text-[#f5dc8e]"
                  >
                    Questão #{currentItem.number}
                  </span>
                  <span
                    data-testid="bible-qa-current-position"
                    className="font-mono text-xs tabular-nums text-[#6f6452] dark:text-[#a69d88]"
                  >
                    ({currentIndex + 1} de {items.length})
                  </span>
                </div>
                {currentItem.isEditorialComplement && (
                  <p
                    data-testid="bible-qa-editorial-complement-note"
                    className="mt-1.5 text-[11px] leading-snug text-[#7a540e] dark:text-[#d9b24c]"
                  >
                    Complemento editorial — na edição original de 2016 (pág. 70), a numeração
                    saltou da #370 para a #382.
                  </p>
                )}
              </div>

              {/* Favorite, Highlight Swatches, Note, Share */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="bible-qa-favorite-btn"
                  aria-pressed={Boolean(currentFavorite)}
                  onClick={handleToggleFavorite}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    currentFavorite
                      ? 'border-[#9a6f18] bg-[#9a6f18]/15 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#d9b24c]/20 dark:text-[#f5dc8e]'
                      : 'border-[#dfd2b5] bg-white/80 text-[#5a5143] hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
                  }`}
                >
                  <Star
                    className={`h-4 w-4 ${currentFavorite ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{currentFavorite ? 'Favorita' : 'Favoritar'}</span>
                </button>

                {/* 5-color Highlight Swatches */}
                <div
                  role="group"
                  aria-label="Destacar questão com cor"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-white/80 px-2.5 py-1 dark:border-[#2a210d] dark:bg-[#080808]"
                >
                  <Highlighter
                    className="h-3.5 w-3.5 text-[#6f6452] dark:text-[#a69d88]"
                    aria-hidden="true"
                  />
                  {BIBLE_QA_HIGHLIGHT_SWATCHES.map((swatch) => {
                    const selected = currentHighlight?.color === swatch.color;
                    return (
                      <button
                        key={swatch.color}
                        type="button"
                        data-testid={`bible-qa-highlight-${swatch.color}`}
                        aria-label={swatch.label}
                        aria-pressed={selected}
                        title={swatch.label}
                        onClick={() => handleSelectHighlight(swatch.color)}
                        className={`h-5 w-5 rounded-full transition-transform ${swatch.dotClass} ${
                          selected
                            ? 'scale-110 ring-2 ring-[#1a150e] ring-offset-2 ring-offset-[#faf7f0] dark:ring-[#f5dc8e] dark:ring-offset-[#080808]'
                            : 'opacity-75 hover:scale-105 hover:opacity-100'
                        }`}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid="bible-qa-note-toggle-btn"
                  aria-expanded={noteEditorOpen}
                  onClick={() => setNoteEditorOpen((prev) => !prev)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    currentNote || noteEditorOpen
                      ? 'border-[#9a6f18] bg-[#9a6f18]/12 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#d9b24c]/18 dark:text-[#f5dc8e]'
                      : 'border-[#dfd2b5] bg-white/80 text-[#5a5143] hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
                  }`}
                >
                  <StickyNote className="h-4 w-4" aria-hidden="true" />
                  <span>{currentNote ? 'Ver Nota' : 'Anotar'}</span>
                </button>

                <button
                  type="button"
                  data-testid="bible-qa-share-btn"
                  onClick={() => setShareItem(currentItem)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>Compartilhar</span>
                </button>
              </div>
            </div>

            {/* Question Text */}
            <div className="mt-6">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                Pergunta
              </p>
              <h3
                data-testid="bible-qa-question-text"
                style={{ fontSize: `${Math.round(userData.preferences.fontSize * 1.24)}px` }}
                className="font-serif-display mt-2 font-bold leading-snug text-[#1a150e] dark:text-[#f5efe0]"
              >
                {currentItem.question}
              </h3>
            </div>

            {/* Answer Block (hidden by default until clicking "Ver resposta") */}
            <div className="mt-6 rounded-xl border border-[#e3d7be] bg-[#faf7f0]/90 p-5 sm:p-6 dark:border-[#2a210d] dark:bg-[#080808]/90">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                  Resposta
                </p>
                {quizMode && answerRevealed && (
                  <button
                    type="button"
                    data-testid="bible-qa-hide-answer-btn"
                    onClick={() => setAnswerRevealed(false)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6f6452] transition-colors hover:text-[#1c1812] dark:text-[#a69d88] dark:hover:text-[#f5dc8e]"
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ocultar resposta</span>
                  </button>
                )}
              </div>

              {quizMode && !answerRevealed ? (
                <div data-testid="bible-qa-quiz-hidden" className="py-6 text-center">
                  <p className="text-sm text-[#5a5143] dark:text-[#c8bfa8]">
                    Resposta oculta — tente responder e clique abaixo para conferir.
                  </p>
                  <button
                    type="button"
                    data-testid="bible-qa-reveal-answer-btn"
                    onClick={() => setAnswerRevealed(true)}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#9a6f18] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    <span>Ver resposta</span>
                  </button>
                </div>
              ) : (
                <div
                  data-testid="bible-qa-answer-text"
                  style={{ fontSize: `${userData.preferences.fontSize}px` }}
                  className="mt-2.5 space-y-3 leading-relaxed text-[#241e16] dark:text-[#ebe4d3]"
                >
                  {currentItem.answer.split(/\n+/).map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
              )}
            </div>

            {/* Clickable Bible References -> Direct Jump to Bíblia Sagrada (ARA) */}
            {currentItem.bibleReferences.length > 0 && (!quizMode || answerRevealed) && (
              <div className="mt-5">
                <p className="text-xs font-semibold text-[#5a4419] dark:text-[#e6c66a]">
                  Referências Bíblicas (clique para abrir na Bíblia Sagrada ARA):
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {currentItem.bibleReferences.map((refText, idx) => {
                    const target = parseBibleReferenceToTarget(refText);
                    if (!target) {
                      return (
                        <span
                          key={`${refText}-${idx}`}
                          className="rounded-lg border border-[#e3d7be] bg-[#faf7f0] px-2.5 py-1 text-xs text-[#5a5143] dark:border-[#2a210d] dark:bg-[#0b0906] dark:text-[#b7ae96]"
                        >
                          {refText}
                        </span>
                      );
                    }
                    return (
                      <button
                        key={`${refText}-${idx}`}
                        type="button"
                        data-testid={`bible-qa-ref-btn-${idx}`}
                        onClick={() => onOpenBibleTarget(target)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#cbb78c] bg-white px-3 py-1 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-[#9a6f18] hover:text-white dark:border-[#3a2d10] dark:bg-[#110d07] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c] dark:hover:bg-[#d9b24c] dark:hover:text-black"
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{refText}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quiet Metadata Footer (Books, Characters, Themes) */}
            {(currentItem.themes.length > 0 || currentItem.characters.length > 0) &&
              (!quizMode || answerRevealed) && (
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-[#e5dac2] pt-3.5 text-xs text-[#6f6452] dark:border-[#2a210d] dark:text-[#a69d88]">
                  {currentItem.themes.length > 0 && (
                    <span>
                      <strong className="font-semibold text-[#372f23] dark:text-[#e5decb]">
                        Temas:
                      </strong>{' '}
                      {currentItem.themes.join(' · ')}
                    </span>
                  )}
                  {currentItem.characters.length > 0 && (
                    <span>
                      <strong className="font-semibold text-[#372f23] dark:text-[#e5decb]">
                        Personagens:
                      </strong>{' '}
                      {currentItem.characters.join(', ')}
                    </span>
                  )}
                </div>
              )}

            {/* Personal Note & Study Topic Panel */}
            {noteEditorOpen && (
              <div
                data-testid="bible-qa-note-panel"
                className="mt-5 rounded-xl border border-[#d6c49d] bg-white/85 p-4 dark:border-[#3a2d10] dark:bg-[#0a0805]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                    Anotação Pessoal · Questão #{currentItem.number}
                  </p>
                  {noteSaveFeedback && (
                    <span
                      data-testid="bible-qa-note-status"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {noteSaveFeedback}
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-3">
                  <div>
                    <label
                      htmlFor="bible-qa-note-theme"
                      className="block text-[11px] font-medium text-[#5a5143] dark:text-[#b7ae96]"
                    >
                      Tema / Grupo de Estudo (opcional)
                    </label>
                    <input
                      id="bible-qa-note-theme"
                      data-testid="bible-qa-note-theme-input"
                      type="text"
                      value={themeTagDraft}
                      maxLength={60}
                      onChange={(e) => setThemeTagDraft(e.target.value)}
                      placeholder="Ex.: Dinâmica de Casais, Estudo de Romanos..."
                      className="mt-1 h-9 w-full rounded-lg border border-[#d6c49d] bg-white px-3 text-xs text-[#1c1812] placeholder:text-[#8c7f68] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-[#050505] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bible-qa-note-content"
                      className="block text-[11px] font-medium text-[#5a5143] dark:text-[#b7ae96]"
                    >
                      Comentário ou aplicação para a reunião
                    </label>
                    <textarea
                      id="bible-qa-note-content"
                      data-testid="bible-qa-note-textarea"
                      rows={3}
                      maxLength={2000}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Escreva observações, aplicações práticas ou perguntas extras para o grupo..."
                      className="mt-1 w-full rounded-lg border border-[#d6c49d] bg-white p-3 text-xs leading-relaxed text-[#1c1812] placeholder:text-[#8c7f68] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-[#050505] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="bible-qa-note-save-btn"
                      onClick={() => commitNoteSave(currentItem, noteDraft, themeTagDraft, true)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Salvar Anotação</span>
                    </button>

                    {currentNote && (
                      <button
                        type="button"
                        data-testid="bible-qa-note-delete-btn"
                        onClick={() => {
                          setNoteDraft('');
                          setThemeTagDraft('');
                          commitNoteSave(currentItem, '', '', true);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/35 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-500/10 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remover</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Prev / Next Bottom Navigation */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5dac2] pt-4 dark:border-[#2a210d]">
              <button
                type="button"
                data-testid="bible-qa-prev-btn"
                disabled={currentIndex <= 0}
                onClick={() => openQuestion(items[currentIndex - 1].number, false)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-white px-4 py-2 text-xs font-semibold text-[#1c1812] transition-colors hover:border-[#9a6f18] disabled:opacity-40 dark:border-[#3a2d10] dark:bg-[#0b0906] dark:text-[#f5efe0] dark:hover:border-[#d9b24c]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">
                  {currentIndex > 0 ? `Anterior (#${items[currentIndex - 1].number})` : 'Anterior'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenRandom(items)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3.5 py-2 text-xs font-medium text-[#5a5143] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sortear outra</span>
              </button>

              <button
                type="button"
                data-testid="bible-qa-next-btn"
                disabled={currentIndex < 0 || currentIndex >= items.length - 1}
                onClick={() => openQuestion(items[currentIndex + 1].number, false)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] disabled:opacity-40 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <span className="tabular-nums">
                  {currentIndex >= 0 && currentIndex < items.length - 1
                    ? `Próxima (#${items[currentIndex + 1].number})`
                    : 'Próxima'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Paginated Book Index below Reader */}
          {!isFullscreen && (
            <section className="gp-card rounded-2xl border p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dac2] pb-3 dark:border-[#2a210d]">
                <div>
                  <h3 className="font-serif-display text-base font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                    Índice Sequencial das Questões
                  </h3>
                  <p className="text-xs tabular-nums text-[#6f6452] dark:text-[#a69d88]">
                    Página {readerListPage} de {totalReaderPages} · {items.length} questões
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={readerListPage <= 1}
                    onClick={() => setReaderListPage((p) => Math.max(1, p - 1))}
                    aria-label="Página anterior do índice"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#372f23] disabled:opacity-40 dark:border-[#2a210d] dark:text-[#e5decb]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={readerListPage >= totalReaderPages}
                    onClick={() => setReaderListPage((p) => Math.min(totalReaderPages, p + 1))}
                    aria-label="Próxima página do índice"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#372f23] disabled:opacity-40 dark:border-[#2a210d] dark:text-[#e5decb]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <ul className="mt-3 divide-y divide-[#ede4d1] dark:divide-[#1f180b]">
                {pagedReaderItems.map((it) => {
                  const key = makeQaKey(it.number);
                  const isCurrent = it.number === currentItem.number;
                  const isRead = userData.preferences.readQuestionNumbers.includes(it.number);
                  const isFav = Boolean(userData.favorites[key]);
                  const hasNote = Boolean(userData.notes[key]);
                  const hl = userData.highlights[key];
                  const hlDot = hl
                    ? BIBLE_QA_HIGHLIGHT_SWATCHES.find((s) => s.color === hl.color)?.dotClass
                    : undefined;

                  return (
                    <li key={it.number}>
                      <button
                        type="button"
                        onClick={() => {
                          openQuestion(it.number, false);
                          readerCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors ${
                          isCurrent
                            ? 'bg-[#9a6f18]/12 text-[#7a540e] dark:bg-[#d9b24c]/18 dark:text-[#f5dc8e]'
                            : 'hover:bg-[#faf7f0] dark:hover:bg-[#0f0c07]'
                        }`}
                      >
                        <div className="flex min-w-0 items-baseline gap-2.5">
                          <span className="w-12 shrink-0 font-mono text-xs font-bold tabular-nums text-[#8c6416] dark:text-[#d9b24c]">
                            #{it.number}
                          </span>
                          <span className="truncate text-sm text-[#1c1812] dark:text-[#f5efe0]">
                            {it.question}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {hlDot && (
                            <span
                              className={`h-2.5 w-2.5 rounded-full ${hlDot}`}
                              aria-label="Questão destacada"
                            />
                          )}
                          {isFav && (
                            <Star
                              className="h-3.5 w-3.5 fill-[#d9b24c] text-[#9a6f18] dark:text-[#d9b24c]"
                              aria-label="Favorita"
                            />
                          )}
                          {hasNote && (
                            <StickyNote
                              className="h-3.5 w-3.5 text-[#8c6416] dark:text-[#d9b24c]"
                              aria-label="Com anotação"
                            />
                          )}
                          {isRead && !isCurrent && (
                            <Check
                              className="h-3.5 w-3.5 text-emerald-600/75 dark:text-emerald-400/75"
                              aria-label="Lida"
                            />
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: SMART SEARCH & MULTI-FACET FILTERS */}
      {activeTab === 'search' && (
        <div className="space-y-5">
          <section className="gp-card space-y-4 rounded-2xl border p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Pesquisa Inteligente e Filtros
                </h2>
                <p className="text-xs text-[#5a5143] dark:text-[#a69d88]">
                  Busque por número, palavra-chave, referência bíblica, livro, personagem ou tema
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {filteredResults.length > 0 && (
                  <button
                    type="button"
                    data-testid="bible-qa-random-from-filter"
                    onClick={() => handleOpenRandom(filteredResults)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                  >
                    <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sortear entre resultados</span>
                  </button>
                )}

                {hasActiveBibleQaFilters(filter) && (
                  <button
                    type="button"
                    data-testid="bible-qa-clear-filters"
                    onClick={() => setFilter(createDefaultBibleQaFilter())}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#cbb78c] px-3 py-1.5 text-xs font-semibold text-[#5a5143] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Limpar Filtros</span>
                  </button>
                )}
              </div>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8c6416] dark:text-[#d9b24c]"
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="bible-qa-search-input"
                value={filter.query}
                onChange={(e) => setFilter((prev) => ({ ...prev, query: e.target.value }))}
                placeholder="Ex.: Moisés, 701, Salvação, Apocalipse 21, Davi, batismo..."
                className="h-11 w-full rounded-xl border border-[#d6c49d] bg-white pr-4 pl-10 text-sm text-[#1c1812] placeholder:text-[#8c7f68] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#f5efe0] dark:placeholder:text-[#847a66] dark:focus:border-[#d9b24c]"
              />
            </div>

            {/* Filter Selects */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label
                  htmlFor="qa-filter-section"
                  className="block text-[11px] font-semibold text-[#5a5143] dark:text-[#b7ae96]"
                >
                  Parte do Livro
                </label>
                <select
                  id="qa-filter-section"
                  data-testid="bible-qa-filter-section"
                  value={filter.sectionId}
                  onChange={(e) =>
                    setFilter((prev) => ({
                      ...prev,
                      sectionId: e.target.value as BibleQaSectionId | 'all',
                    }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-[#d6c49d] bg-white px-2.5 text-xs text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  <option value="all">Todas as partes ({items.length})</option>
                  {sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.shortTitle} ({sec.count})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="qa-filter-book"
                  className="block text-[11px] font-semibold text-[#5a5143] dark:text-[#b7ae96]"
                >
                  Livro Bíblico
                </label>
                <select
                  id="qa-filter-book"
                  data-testid="bible-qa-filter-book"
                  value={filter.book}
                  onChange={(e) => setFilter((prev) => ({ ...prev, book: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#d6c49d] bg-white px-2.5 text-xs text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  <option value="">Todos os livros ({facets.books.length})</option>
                  {facets.books.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value} ({opt.count})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="qa-filter-character"
                  className="block text-[11px] font-semibold text-[#5a5143] dark:text-[#b7ae96]"
                >
                  Personagem
                </label>
                <select
                  id="qa-filter-character"
                  data-testid="bible-qa-filter-character"
                  value={filter.character}
                  onChange={(e) => setFilter((prev) => ({ ...prev, character: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#d6c49d] bg-white px-2.5 text-xs text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  <option value="">Todos ({facets.characters.length})</option>
                  {facets.characters.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value} ({opt.count})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="qa-filter-theme"
                  className="block text-[11px] font-semibold text-[#5a5143] dark:text-[#b7ae96]"
                >
                  Tema Bíblico
                </label>
                <select
                  id="qa-filter-theme"
                  data-testid="bible-qa-filter-theme"
                  value={filter.theme}
                  onChange={(e) => setFilter((prev) => ({ ...prev, theme: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#d6c49d] bg-white px-2.5 text-xs text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  <option value="">Todos ({facets.themes.length})</option>
                  {facets.themes.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value} ({opt.count})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="qa-filter-scope"
                  className="block text-[11px] font-semibold text-[#5a5143] dark:text-[#b7ae96]"
                >
                  Meus Registros
                </label>
                <select
                  id="qa-filter-scope"
                  data-testid="bible-qa-filter-scope"
                  value={filter.personalScope}
                  onChange={(e) =>
                    setFilter((prev) => ({
                      ...prev,
                      personalScope: e.target.value as BibleQaPersonalScope,
                    }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-[#d6c49d] bg-white px-2.5 text-xs text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  <option value="all">Todas as questões</option>
                  <option value="favorites">Somente Favoritas</option>
                  <option value="highlighted">Somente Destacadas</option>
                  <option value="noted">Somente com Anotações</option>
                </select>
              </div>
            </div>
          </section>

          {/* Search Results List */}
          <section className="gp-card rounded-2xl border p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dac2] pb-3 dark:border-[#2a210d]">
              <div className="flex flex-wrap items-center gap-3">
                <p
                  data-testid="bible-qa-search-count"
                  className="text-xs font-semibold tabular-nums text-[#5a4419] dark:text-[#e6c66a]"
                >
                  {filteredResults.length}{' '}
                  {filteredResults.length === 1 ? 'questão encontrada' : 'questões encontradas'}
                </p>
                <button
                  type="button"
                  data-testid="bible-qa-search-visibility-toggle"
                  aria-pressed={quizMode}
                  onClick={handleToggleQuizMode}
                  className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    quizMode
                      ? 'border-[#9a6f18]/50 bg-[#9a6f18]/10 text-[#7a540e] dark:border-[#d9b24c]/50 dark:bg-[#d9b24c]/15 dark:text-[#f5dc8e]'
                      : 'border-[#dfd2b5] bg-[#faf7f0] text-[#5a5143] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#c8bfa8]'
                  }`}
                >
                  {quizMode ? (
                    <EyeOff className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{quizMode ? 'Respostas ocultas' : 'Respostas visíveis'}</span>
                </button>
              </div>

              {totalSearchPages > 1 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="tabular-nums text-[#6f6452] dark:text-[#a69d88]">
                    Página {searchPage} de {totalSearchPages}
                  </span>
                  <button
                    type="button"
                    disabled={searchPage <= 1}
                    onClick={() => setSearchPage((p) => Math.max(1, p - 1))}
                    aria-label="Página anterior dos resultados"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dfd2b5] disabled:opacity-40 dark:border-[#2a210d]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={searchPage >= totalSearchPages}
                    onClick={() => setSearchPage((p) => Math.min(totalSearchPages, p + 1))}
                    aria-label="Próxima página dos resultados"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dfd2b5] disabled:opacity-40 dark:border-[#2a210d]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {pagedSearchResults.length === 0 ? (
              <div className="py-10 text-center">
                <Filter className="mx-auto h-8 w-8 text-[#9a6f18]/60 dark:text-[#d9b24c]/60" />
                <p className="mt-2 text-sm font-medium text-[#372f23] dark:text-[#e5decb]">
                  Nenhuma questão corresponde aos filtros atuais.
                </p>
                <button
                  type="button"
                  onClick={() => setFilter(createDefaultBibleQaFilter())}
                  className="mt-3 text-xs font-semibold text-[#8c6416] hover:underline dark:text-[#d9b24c]"
                >
                  Limpar todos os filtros
                </button>
              </div>
            ) : (
              <ul data-testid="bible-qa-search-results" className="mt-3 space-y-3">
                {pagedSearchResults.map((it) => {
                  const key = makeQaKey(it.number);
                  const isFav = Boolean(userData.favorites[key]);
                  const isCardAnswerVisible =
                    !quizMode || revealedSearchNumbers.includes(it.number);
                  return (
                    <li
                      key={it.number}
                      className="rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 transition-colors hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:hover:border-[#d9b24c]/70"
                    >
                      <button
                        type="button"
                        data-testid={`bible-qa-result-${it.number}`}
                        onClick={() => openQuestion(it.number, true)}
                        className="group block w-full text-left"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2 font-semibold text-[#8c6416] dark:text-[#d9b24c]">
                            <span className="font-mono tabular-nums">Questão #{it.number}</span>
                            <span aria-hidden="true">·</span>
                            <span>{sectionById.get(it.sectionId)?.shortTitle}</span>
                          </div>
                          {isFav && (
                            <Star
                              className="h-3.5 w-3.5 fill-[#d9b24c] text-[#9a6f18] dark:text-[#d9b24c]"
                              aria-label="Favorita"
                            />
                          )}
                        </div>

                        <p className="font-serif-display mt-1.5 text-base font-semibold text-[#1c1812] group-hover:text-[#7a540e] dark:text-[#f5efe0] dark:group-hover:text-[#f5dc8e]">
                          <HighlightedText text={it.question} query={filter.query} />
                        </p>
                      </button>

                      {isCardAnswerVisible ? (
                        <div className="mt-2.5 border-t border-[#e5dac2]/70 pt-2.5 dark:border-[#2a210d]">
                          <p
                            data-testid={`bible-qa-result-answer-${it.number}`}
                            className="text-xs leading-relaxed text-[#372f23] dark:text-[#e5decb]"
                          >
                            <HighlightedText text={it.answer} query={filter.query} />
                          </p>
                          {quizMode && (
                            <div className="mt-2 flex flex-wrap items-center gap-3">
                              <button
                                type="button"
                                data-testid={`bible-qa-search-toggle-answer-${it.number}`}
                                onClick={() => handleToggleSearchAnswer(it.number)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6f6452] hover:text-[#1c1812] dark:text-[#a69d88] dark:hover:text-[#f5dc8e]"
                              >
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Ocultar resposta</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openQuestion(it.number, true)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#8c6416] hover:underline dark:text-[#d9b24c]"
                              >
                                <span>Abrir no leitor</span>
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#e5dac2]/70 pt-2.5 dark:border-[#2a210d]">
                          <button
                            type="button"
                            data-testid={`bible-qa-search-toggle-answer-${it.number}`}
                            onClick={() => handleToggleSearchAnswer(it.number)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#cbb78c] bg-white px-3 py-1 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-[#9a6f18] hover:text-white dark:border-[#3a2d10] dark:bg-[#110d07] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c] dark:hover:bg-[#d9b24c] dark:hover:text-black"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Ver resposta</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openQuestion(it.number, true)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#8c6416] hover:underline dark:text-[#d9b24c]"
                          >
                            <span>Abrir no leitor</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: FAVORITES, HIGHLIGHTS & PERSONAL NOTES */}
      {activeTab === 'saved' && (
        <section className="gp-card space-y-4 rounded-2xl border p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dac2] pb-3.5 dark:border-[#2a210d]">
            <div>
              <h2 className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                Favoritos, Destaques e Anotações
              </h2>
              <p className="text-xs text-[#5a5143] dark:text-[#a69d88]">
                {firebaseUser
                  ? 'Seus registros pessoais estão sincronizados com sua conta Google.'
                  : 'Salvos automaticamente neste dispositivo. Entre com Google no topo para sincronizar na nuvem.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'favorites', label: `Favoritas (${favoritesList.length})`, icon: Star },
                  {
                    id: 'highlights',
                    label: `Destaques (${Object.keys(userData.highlights).length})`,
                    icon: Highlighter,
                  },
                  {
                    id: 'notes',
                    label: `Anotações (${Object.keys(userData.notes).length})`,
                    icon: StickyNote,
                  },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                const active = savedTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    data-testid={`bible-qa-saved-subtab-${sub.id}`}
                    onClick={() => setSavedTab(sub.id)}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                        : 'border border-[#dfd2b5] bg-[#faf7f0] text-[#5a5143] hover:border-[#9a6f18] dark:border-[#2a210d] dark:bg-[#080808] dark:text-[#c8bfa8]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{sub.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Favorites List */}
          {savedTab === 'favorites' &&
            (favoritesList.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5a5143] dark:text-[#a69d88]">
                Você ainda não favoritou nenhuma questão. Use o botão “Favoritar” no leitor para
                montar sua lista de dinâmicas e estudos.
              </p>
            ) : (
              <ul data-testid="bible-qa-favorites-list" className="space-y-2.5">
                {favoritesList.map((fav) => (
                  <li key={fav.qaKey}>
                    <button
                      type="button"
                      onClick={() => openQuestion(fav.questionNumber, true)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 text-left transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#2a210d] dark:bg-[#080808] dark:hover:border-[#d9b24c]"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-bold tabular-nums text-[#8c6416] dark:text-[#d9b24c]">
                          Questão #{fav.questionNumber} · {sectionById.get(fav.sectionId)?.shortTitle}
                        </span>
                        <p className="font-serif-display mt-1 text-base font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                          {fav.questionSnapshot}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#8c6416] dark:text-[#d9b24c]" />
                    </button>
                  </li>
                ))}
              </ul>
            ))}

          {/* Highlights List */}
          {savedTab === 'highlights' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHighlightColorFilter('all')}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                    highlightColorFilter === 'all'
                      ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                      : 'border-[#dfd2b5] text-[#5a5143] dark:border-[#2a210d] dark:text-[#c8bfa8]'
                  }`}
                >
                  Todas as cores
                </button>
                {BIBLE_QA_HIGHLIGHT_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.color}
                    type="button"
                    onClick={() => setHighlightColorFilter(swatch.color)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium ${
                      highlightColorFilter === swatch.color
                        ? 'border-[#9a6f18] bg-[#9a6f18]/12 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#d9b24c]/18 dark:text-[#f5dc8e]'
                        : 'border-[#dfd2b5] text-[#5a5143] dark:border-[#2a210d] dark:text-[#c8bfa8]'
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${swatch.dotClass}`} />
                    <span>{swatch.label}</span>
                  </button>
                ))}
              </div>

              {highlightsList.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#5a5143] dark:text-[#a69d88]">
                  Nenhum destaque encontrado para este filtro.
                </p>
              ) : (
                <ul data-testid="bible-qa-highlights-list" className="space-y-2.5">
                  {highlightsList.map((hl) => {
                    const sw = BIBLE_QA_HIGHLIGHT_SWATCHES.find((s) => s.color === hl.color);
                    return (
                      <li key={hl.qaKey}>
                        <button
                          type="button"
                          onClick={() => openQuestion(hl.questionNumber, true)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border border-[#e3d7be] p-4 text-left transition-colors hover:border-[#9a6f18] dark:border-[#2a210d] dark:hover:border-[#d9b24c] ${
                            sw?.cardClass ?? ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2.5 w-2.5 rounded-full ${sw?.dotClass ?? 'bg-[#d9b24c]'}`}
                              />
                              <span className="font-mono text-xs font-bold tabular-nums text-[#8c6416] dark:text-[#d9b24c]">
                                Questão #{hl.questionNumber}
                              </span>
                              <span className="text-[11px] text-[#6f6452] dark:text-[#a69d88]">
                                {sw?.label}
                              </span>
                            </div>
                            <p className="font-serif-display mt-1 text-base font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                              {hl.questionSnapshot}
                            </p>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-[#8c6416] dark:text-[#d9b24c]" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* Notes List */}
          {savedTab === 'notes' && (
            <div className="space-y-4">
              {noteThemes.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="qa-note-theme-filter"
                    className="text-xs font-semibold text-[#5a5143] dark:text-[#b7ae96]"
                  >
                    Filtrar por tema:
                  </label>
                  <select
                    id="qa-note-theme-filter"
                    value={noteThemeFilter}
                    onChange={(e) => setNoteThemeFilter(e.target.value)}
                    className="h-9 rounded-lg border border-[#d6c49d] bg-white px-2.5 text-xs text-[#1c1812] dark:border-[#3a2d10] dark:bg-[#080808] dark:text-[#f5efe0]"
                  >
                    <option value="">Todos os temas</option>
                    {noteThemes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {notesList.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#5a5143] dark:text-[#a69d88]">
                  Nenhuma anotação cadastrada ainda. Clique em “Anotar” em qualquer questão no
                  leitor.
                </p>
              ) : (
                <ul data-testid="bible-qa-notes-list" className="space-y-3">
                  {notesList.map((note) => (
                    <li key={note.qaKey}>
                      <button
                        type="button"
                        onClick={() => {
                          openQuestion(note.questionNumber, true);
                          setNoteEditorOpen(true);
                        }}
                        className="block w-full rounded-xl border border-[#e3d7be] bg-[#faf7f0] p-4 text-left transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#2a210d] dark:bg-[#080808] dark:hover:border-[#d9b24c]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold tabular-nums text-[#8c6416] dark:text-[#d9b24c]">
                            Questão #{note.questionNumber}
                          </span>
                          {note.themeTag && (
                            <span className="font-semibold text-[#7a540e] dark:text-[#e6c66a]">
                              {note.themeTag}
                            </span>
                          )}
                        </div>
                        <p className="font-serif-display mt-1 text-sm font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                          {note.questionSnapshot}
                        </p>
                        <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[#4b4234] dark:text-[#c8bfa8]">
                          {note.content}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      {/* Share Modal */}
      <BibleQaShareModal
        item={shareItem}
        sectionTitle={shareItem ? sectionById.get(shareItem.sectionId)?.shortTitle ?? '' : ''}
        defaultTheme={theme}
        groupName={groupName}
        onClose={() => setShareItem(null)}
      />

      {/* Complete Book PDF Modal */}
      <BibleQaPdfModal
        isOpen={pdfModalOpen}
        dataset={dataset}
        onClose={() => setPdfModalOpen(false)}
      />
    </div>
  );
}

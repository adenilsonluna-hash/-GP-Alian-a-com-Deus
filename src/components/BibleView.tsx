import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  FileText,
  Highlighter,
  Library,
  Loader2,
  LogIn,
  LogOut,
  Minus,
  Moon,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Star,
  StickyNote,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutFirebaseUser } from '../firebase';
import {
  BIBLE_BOOKS,
  BIBLE_BOOK_BY_ID,
  SBB_ARA_COPYRIGHT_NOTICE,
  TOTAL_BIBLE_BOOKS,
  TOTAL_BIBLE_CHAPTERS,
} from '../data/bibleBooks';
import {
  BIBLE_THEMATIC_GUIDES,
  VERIFIED_ARA_SAMPLE_CORPUS,
} from '../data/bibleAraSample';
import {
  BibleApiStatus,
  BibleChapterContent,
  BibleCorpusMap,
  BibleCorpusSource,
  BibleFavorite,
  BibleHighlight,
  BibleHighlightColor,
  BibleNote,
  BibleSearchResult,
  BibleTestament,
  BibleUserData,
  BibleVerse,
} from '../types/bible';
import { BibleQaBibleTarget } from '../types/bibleQa';
import {
  BIBLE_FONT_MAX,
  BIBLE_FONT_MIN,
  BIBLE_NOTE_MAX_LENGTH,
  HIGHLIGHT_COLOR_META,
  clampBibleFontSize,
  countCorpusStats,
  formatVerseReferenceLabel,
  makeVerseKey,
  parseLicensedAraJson,
  sanitizeBibleNoteContent,
  sanitizeBibleTextSnapshot,
  sanitizeRemoteVerseText,
  searchBibleCorpus,
} from '../utils/bibleMath';
import {
  clearLicensedAraCorpusFromDevice,
  loadCachedAraChapter,
  loadLicensedAraCorpusFromDevice,
  loadLocalBibleUserData,
  saveCachedAraChapter,
  saveLicensedAraCorpusToDevice,
  saveLocalBibleUserData,
} from '../utils/bibleStorage';
import {
  deleteCloudBibleFavorite,
  deleteCloudBibleHighlight,
  deleteCloudBibleNote,
  ensureUserProfileDoc,
  saveCloudBibleFavorite,
  saveCloudBibleHighlight,
  saveCloudBibleNote,
  saveCloudBiblePreferences,
  subscribeToCloudBibleData,
} from '../utils/bibleCloudSync';
import { AppThemeMode } from '../utils/theme';
import { TabDashboardSummary } from './TabDashboardSummary';
import { BibleCoverHero } from './BibleCoverHero';
import { BibleShareModal } from './BibleShareModal';

type BibleSubTab = 'cover' | 'reader' | 'search' | 'library';
type LibraryFilter = 'favorites' | 'highlights' | 'notes';

const HIGHLIGHT_COLORS: BibleHighlightColor[] = ['gold', 'emerald', 'sky', 'rose', 'violet'];

interface BibleViewProps {
  theme: AppThemeMode;
  onChangeTheme: (theme: AppThemeMode) => void;
  initialTarget?: BibleQaBibleTarget | null;
  onClearInitialTarget?: () => void;
}

export function BibleView({
  theme,
  onChangeTheme,
  initialTarget,
  onClearInitialTarget,
}: BibleViewProps) {
  // --- Auth & Cloud Sync State ---
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSavedToast, setSyncSavedToast] = useState<string | null>(null);

  // --- User Study Data (auto-saved locally + synced to Firestore when signed in) ---
  const [userData, setUserData] = useState<BibleUserData>(() => loadLocalBibleUserData());

  // --- Active View & Navigation ---
  const [activeTab, setActiveTab] = useState<BibleSubTab>(() => (initialTarget ? 'reader' : 'cover'));
  const [bookId, setBookId] = useState<string>(
    () => initialTarget?.bookId || userData.preferences.lastBookId || 'sl'
  );
  const [chapter, setChapter] = useState<number>(
    () => initialTarget?.chapter || userData.preferences.lastChapter || 23
  );
  const [focusedVerse, setFocusedVerse] = useState<number | null>(() => initialTarget?.verse ?? null);

  useEffect(() => {
    if (!initialTarget) return;
    setBookId(initialTarget.bookId);
    setChapter(initialTarget.chapter);
    setFocusedVerse(initialTarget.verse ?? null);
    setActiveTab('reader');
    onClearInitialTarget?.();
  }, [initialTarget, onClearInitialTarget]);

  // --- Book / Chapter Picker Modal ---
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTestament, setPickerTestament] = useState<BibleTestament>('AT');
  const [pickerBookId, setPickerBookId] = useState<string>('sl');
  const [pickerBookFilter, setPickerBookFilter] = useState('');

  // --- Complete Integral ARA Corpus & Server Cache State ---
  const [apiStatus, setApiStatus] = useState<BibleApiStatus | null>(null);
  const [localLicensedCorpus, setLocalLicensedCorpus] = useState<BibleCorpusMap | null>(null);
  const [remoteChapterCache, setRemoteChapterCache] = useState<Record<string, BibleChapterContent>>(
    {}
  );
  const [loadingChapter, setLoadingChapter] = useState(false);
  const [chapterLoadError, setChapterLoadError] = useState<string | null>(null);
  const [chapterRetryNonce, setChapterRetryNonce] = useState(0);
  const [importFeedback, setImportFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  // --- Verse Selection, Note Editor & Share Modal ---
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [noteModalVerse, setNoteModalVerse] = useState<BibleVerse | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [sharePayload, setSharePayload] = useState<{
    bookName: string;
    chapter: number;
    verses: BibleVerse[];
  } | null>(null);

  // --- Advanced Search State ---
  const [searchQuery, setSearchQuery] = useState('');
  const [searchTestament, setSearchTestament] = useState<'all' | BibleTestament>('all');
  const [searchBookId, setSearchBookId] = useState<string>('all');
  const [remoteSearchResults, setRemoteSearchResults] = useState<BibleSearchResult[]>([]);
  const [remoteSearchTotal, setRemoteSearchTotal] = useState<number | null>(null);
  const [searchingRemote, setSearchingRemote] = useState(false);

  // --- Personal Organization State ---
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('favorites');
  const [highlightColorFilter, setHighlightColorFilter] = useState<'all' | BibleHighlightColor>(
    'all'
  );

  const prefSyncTimerRef = useRef<number | null>(null);

  const flashSaved = useCallback((label: string) => {
    setSyncSavedToast(label);
    window.setTimeout(() => {
      setSyncSavedToast((prev) => (prev === label ? null : prev));
    }, 2400);
  }, []);

  // --- Load optional local offline JSON corpus & check server integral ARA status ---
  useEffect(() => {
    let active = true;
    void loadLicensedAraCorpusFromDevice().then((stored) => {
      if (active && stored) {
        setLocalLicensedCorpus(stored);
      }
    });

    void fetch('/api/bible/ara/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BibleApiStatus | null) => {
        if (active && data) {
          setApiStatus(data);
        }
      })
      .catch(() => {
        // Handled gracefully
      });

    return () => {
      active = false;
    };
  }, []);

  // --- Persist local study data automatically ---
  useEffect(() => {
    saveLocalBibleUserData(userData);
  }, [userData]);

  // --- Firebase Auth listener ---
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // --- Subscribe to Firestore private user collections when signed in ---
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    let cancelled = false;
    let unsubCloud: (() => void) | null = null;

    void ensureUserProfileDoc(firebaseUser)
      .then(() => {
        if (cancelled) return;
        setSyncError(null);
        unsubCloud = subscribeToCloudBibleData(firebaseUser.uid, {
          onPreferences: (prefs) => {
            setUserData((prev) => ({ ...prev, preferences: prefs }));
          },
          onHighlights: (highlights) => {
            setUserData((prev) => ({ ...prev, highlights }));
          },
          onNotes: (notes) => {
            setUserData((prev) => ({ ...prev, notes }));
          },
          onFavorites: (favorites) => {
            setUserData((prev) => ({ ...prev, favorites }));
          },
          onError: (err) => {
            setSyncError(
              err.message.includes('Quota exceeded')
                ? 'Limite diário do Firestore atingido. Seus dados continuam salvos localmente.'
                : 'Não foi possível sincronizar com a nuvem no momento. Salvamento local mantido.'
            );
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setSyncError(
            'Sua conta precisa estar com e-mail verificado para sincronização na nuvem. Seus dados permanecem salvos localmente.'
          );
        }
      });

    return () => {
      cancelled = true;
      if (unsubCloud) unsubCloud();
    };
  }, [authReady, firebaseUser]);

  // --- Active Local Corpus ---
  const activeCorpus = useMemo<BibleCorpusMap>(() => {
    if (!localLicensedCorpus) return VERIFIED_ARA_SAMPLE_CORPUS;
    return localLicensedCorpus;
  }, [localLicensedCorpus]);

  const corpusStats = useMemo(() => countCorpusStats(activeCorpus), [activeCorpus]);

  const currentBook = BIBLE_BOOK_BY_ID[bookId] ?? BIBLE_BOOK_BY_ID.sl;
  const currentCacheKey = `${currentBook.id}_${chapter}`;

  // --- Always load the COMPLETE integral ARA chapter (IndexedDB cache -> Server integral ARA proxy) ---
  useEffect(() => {
    if (localLicensedCorpus?.[currentBook.id]?.[chapter]?.length) return;
    if (remoteChapterCache[currentCacheKey]) return;

    let cancelled = false;
    setLoadingChapter(true);
    setChapterLoadError(null);

    const loadIntegralChapter = async () => {
      // 1. Check browser IndexedDB chapter cache first for instant repeat opens
      const cachedVerses = await loadCachedAraChapter(currentCacheKey);
      if (cancelled) return;
      if (cachedVerses && cachedVerses.length > 0) {
        setRemoteChapterCache((prev) => ({
          ...prev,
          [currentCacheKey]: {
            bookId: currentBook.id,
            chapter,
            verses: cachedVerses,
            source: 'bolls-ara',
            isPartialExcerpt: false,
            copyright: SBB_ARA_COPYRIGHT_NOTICE,
          },
        }));
        setLoadingChapter(false);
        return;
      }

      // 2. Fetch full chapter from Express integral ARA endpoint
      try {
        const res = await fetch(
          `/api/bible/ara/chapter/${encodeURIComponent(currentBook.usfm)}/${chapter}`
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const payload = (await res.json()) as {
          verses?: BibleVerse[];
          source?: BibleCorpusSource;
          copyright?: string;
        };
        if (cancelled) return;
        if (payload.verses && payload.verses.length > 0) {
          const cleanVerses = payload.verses.map((v) => ({
            verse: v.verse,
            text: sanitizeRemoteVerseText(v.text),
          }));
          setRemoteChapterCache((prev) => ({
            ...prev,
            [currentCacheKey]: {
              bookId: currentBook.id,
              chapter,
              verses: cleanVerses,
              source: payload.source ?? 'bolls-ara',
              isPartialExcerpt: false,
              copyright: payload.copyright || SBB_ARA_COPYRIGHT_NOTICE,
            },
          }));
          void saveCachedAraChapter(currentCacheKey, cleanVerses);
        } else {
          setChapterLoadError('Não foi possível obter os versículos deste capítulo no momento.');
        }
      } catch {
        if (!cancelled) {
          setChapterLoadError(
            'Não foi possível conectar ao servidor para carregar este capítulo. Verifique sua conexão e tente novamente.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingChapter(false);
        }
      }
    };

    void loadIntegralChapter();

    return () => {
      cancelled = true;
    };
  }, [
    chapter,
    chapterRetryNonce,
    currentBook.id,
    currentBook.usfm,
    currentCacheKey,
    localLicensedCorpus,
    remoteChapterCache,
  ]);

  // --- Resolve Current Chapter Content (always preferring full integral chapter over sample) ---
  const currentChapterContent = useMemo<BibleChapterContent | null>(() => {
    const localLicensedVerses = localLicensedCorpus?.[currentBook.id]?.[chapter];
    if (localLicensedVerses && localLicensedVerses.length > 0) {
      return {
        bookId: currentBook.id,
        chapter,
        verses: localLicensedVerses,
        source: 'local-licensed',
        isPartialExcerpt: false,
        copyright: SBB_ARA_COPYRIGHT_NOTICE,
      };
    }

    if (remoteChapterCache[currentCacheKey]) {
      return remoteChapterCache[currentCacheKey];
    }

    // Immediate offline fallback only if server fetch failed and sample exists
    if (!loadingChapter) {
      const sampleVerses = VERIFIED_ARA_SAMPLE_CORPUS[currentBook.id]?.[chapter];
      if (sampleVerses && sampleVerses.length > 0) {
        return {
          bookId: currentBook.id,
          chapter,
          verses: sampleVerses,
          source: 'sbb-sample',
          isPartialExcerpt: false,
          copyright: SBB_ARA_COPYRIGHT_NOTICE,
        };
      }
    }

    return null;
  }, [chapter, currentBook.id, currentCacheKey, loadingChapter, localLicensedCorpus, remoteChapterCache]);

  // --- Sync preferences (debounced >= 1s for Firestore quota efficiency) ---
  const schedulePreferencesSync = useCallback(
    (nextPrefs: { fontSize: number; lastBookId: string; lastChapter: number }) => {
      setUserData((prev) => ({
        ...prev,
        preferences: {
          ...nextPrefs,
          updatedAt: new Date().toISOString(),
        },
      }));

      if (!firebaseUser?.uid) return;
      if (prefSyncTimerRef.current) {
        window.clearTimeout(prefSyncTimerRef.current);
      }
      prefSyncTimerRef.current = window.setTimeout(() => {
        void saveCloudBiblePreferences(firebaseUser.uid, nextPrefs).catch(() => {
          // Handled safely
        });
      }, 1100);
    },
    [firebaseUser]
  );

  // --- Navigation Helpers ---
  const navigateToChapter = useCallback(
    (nextBookId: string, nextChapter: number, verseToFocus?: number) => {
      const targetBook = BIBLE_BOOK_BY_ID[nextBookId] ?? BIBLE_BOOK_BY_ID.sl;
      const safeChapter = Math.min(targetBook.chaptersCount, Math.max(1, nextChapter));
      setBookId(targetBook.id);
      setChapter(safeChapter);
      setSelectedVerses(verseToFocus ? [verseToFocus] : []);
      setFocusedVerse(verseToFocus ?? null);
      setActiveTab('reader');
      schedulePreferencesSync({
        fontSize: userData.preferences.fontSize,
        lastBookId: targetBook.id,
        lastChapter: safeChapter,
      });

      if (verseToFocus) {
        window.setTimeout(() => {
          const el = document.getElementById(
            `bible-verse-${targetBook.id}-${safeChapter}-${verseToFocus}`
          );
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 220);
      }
    },
    [schedulePreferencesSync, userData.preferences.fontSize]
  );

  const openBookPickerModal = () => {
    setPickerTestament(currentBook.testament);
    setPickerBookId(currentBook.id);
    setPickerBookFilter('');
    setPickerOpen(true);
  };

  const handlePrevChapter = () => {
    if (chapter > 1) {
      navigateToChapter(currentBook.id, chapter - 1);
      return;
    }
    const idx = BIBLE_BOOKS.findIndex((b) => b.id === currentBook.id);
    if (idx > 0) {
      const prevBook = BIBLE_BOOKS[idx - 1];
      navigateToChapter(prevBook.id, prevBook.chaptersCount);
    }
  };

  const handleNextChapter = () => {
    if (chapter < currentBook.chaptersCount) {
      navigateToChapter(currentBook.id, chapter + 1);
      return;
    }
    const idx = BIBLE_BOOKS.findIndex((b) => b.id === currentBook.id);
    if (idx >= 0 && idx < BIBLE_BOOKS.length - 1) {
      const nextBook = BIBLE_BOOKS[idx + 1];
      navigateToChapter(nextBook.id, 1);
    }
  };

  const handleChangeFontSize = (delta: number) => {
    const nextSize = clampBibleFontSize(userData.preferences.fontSize + delta);
    schedulePreferencesSync({
      fontSize: nextSize,
      lastBookId: currentBook.id,
      lastChapter: chapter,
    });
  };

  // --- Verse Selection ---
  const toggleSelectVerse = (verseNum: number) => {
    setFocusedVerse(null);
    setSelectedVerses((prev) =>
      prev.includes(verseNum)
        ? prev.filter((v) => v !== verseNum)
        : [...prev, verseNum].sort((a, b) => a - b)
    );
  };

  const selectedVerseObjects = useMemo(() => {
    if (!currentChapterContent) return [];
    return currentChapterContent.verses.filter((v) => selectedVerses.includes(v.verse));
  }, [currentChapterContent, selectedVerses]);

  // --- Highlights ---
  const applyHighlightColor = async (color: BibleHighlightColor | null) => {
    if (selectedVerseObjects.length === 0) return;
    const nowIso = new Date().toISOString();

    setUserData((prev) => {
      const nextHighlights = { ...prev.highlights };
      for (const v of selectedVerseObjects) {
        const key = makeVerseKey(currentBook.id, chapter, v.verse);
        if (!color) {
          delete nextHighlights[key];
        } else {
          nextHighlights[key] = {
            verseKey: key,
            bookId: currentBook.id,
            chapter,
            verse: v.verse,
            color,
            referenceLabel: formatVerseReferenceLabel(currentBook.id, chapter, v.verse),
            textSnapshot: sanitizeBibleTextSnapshot(v.text),
            updatedAt: nowIso,
          };
        }
      }
      return { ...prev, highlights: nextHighlights };
    });

    if (firebaseUser?.uid) {
      for (const v of selectedVerseObjects) {
        const key = makeVerseKey(currentBook.id, chapter, v.verse);
        try {
          if (!color) {
            await deleteCloudBibleHighlight(firebaseUser.uid, key);
          } else {
            await saveCloudBibleHighlight(firebaseUser.uid, {
              verseKey: key,
              bookId: currentBook.id,
              chapter,
              verse: v.verse,
              color,
              referenceLabel: formatVerseReferenceLabel(currentBook.id, chapter, v.verse),
              textSnapshot: sanitizeBibleTextSnapshot(v.text),
            });
          }
        } catch {
          setSyncError('Erro ao sincronizar destaque na nuvem.');
        }
      }
    }

    flashSaved(color ? 'Destaque salvo' : 'Destaque removido');
  };

  const removeHighlightByKey = async (key: string) => {
    setUserData((prev) => {
      const next = { ...prev.highlights };
      delete next[key];
      return { ...prev, highlights: next };
    });
    if (firebaseUser?.uid) {
      try {
        await deleteCloudBibleHighlight(firebaseUser.uid, key);
      } catch {
        setSyncError('Erro ao remover destaque na nuvem.');
      }
    }
    flashSaved('Destaque removido');
  };

  // --- Favorites ---
  const toggleFavoritesForSelection = async () => {
    if (selectedVerseObjects.length === 0) return;
    const allAlreadyFav = selectedVerseObjects.every((v) =>
      Boolean(userData.favorites[makeVerseKey(currentBook.id, chapter, v.verse)])
    );
    const nowIso = new Date().toISOString();

    setUserData((prev) => {
      const nextFavs = { ...prev.favorites };
      for (const v of selectedVerseObjects) {
        const key = makeVerseKey(currentBook.id, chapter, v.verse);
        if (allAlreadyFav) {
          delete nextFavs[key];
        } else {
          nextFavs[key] = {
            verseKey: key,
            bookId: currentBook.id,
            chapter,
            verse: v.verse,
            referenceLabel: formatVerseReferenceLabel(currentBook.id, chapter, v.verse),
            textSnapshot: sanitizeBibleTextSnapshot(v.text),
            createdAt: nowIso,
          };
        }
      }
      return { ...prev, favorites: nextFavs };
    });

    if (firebaseUser?.uid) {
      for (const v of selectedVerseObjects) {
        const key = makeVerseKey(currentBook.id, chapter, v.verse);
        try {
          if (allAlreadyFav) {
            await deleteCloudBibleFavorite(firebaseUser.uid, key);
          } else {
            await saveCloudBibleFavorite(firebaseUser.uid, {
              verseKey: key,
              bookId: currentBook.id,
              chapter,
              verse: v.verse,
              referenceLabel: formatVerseReferenceLabel(currentBook.id, chapter, v.verse),
              textSnapshot: sanitizeBibleTextSnapshot(v.text),
            });
          }
        } catch {
          setSyncError('Erro ao sincronizar favorito na nuvem.');
        }
      }
    }

    flashSaved(allAlreadyFav ? 'Removido dos favoritos' : 'Adicionado aos favoritos');
  };

  const removeFavoriteByKey = async (key: string) => {
    setUserData((prev) => {
      const next = { ...prev.favorites };
      delete next[key];
      return { ...prev, favorites: next };
    });
    if (firebaseUser?.uid) {
      try {
        await deleteCloudBibleFavorite(firebaseUser.uid, key);
      } catch {
        setSyncError('Erro ao remover favorito na nuvem.');
      }
    }
    flashSaved('Favorito removido');
  };

  // --- Personal Notes ---
  const openNoteEditor = (v: BibleVerse) => {
    const key = makeVerseKey(currentBook.id, chapter, v.verse);
    setNoteModalVerse(v);
    setNoteDraft(userData.notes[key]?.content ?? '');
  };

  const handleSaveNote = async () => {
    if (!noteModalVerse) return;
    const key = makeVerseKey(currentBook.id, chapter, noteModalVerse.verse);
    const clean = sanitizeBibleNoteContent(noteDraft);

    if (!clean) {
      await handleDeleteNote(key);
      setNoteModalVerse(null);
      return;
    }

    const nowIso = new Date().toISOString();
    const refLabel = formatVerseReferenceLabel(currentBook.id, chapter, noteModalVerse.verse);

    setUserData((prev) => ({
      ...prev,
      notes: {
        ...prev.notes,
        [key]: {
          verseKey: key,
          bookId: currentBook.id,
          chapter,
          verse: noteModalVerse.verse,
          referenceLabel: refLabel,
          content: clean,
          updatedAt: nowIso,
        },
      },
    }));

    if (firebaseUser?.uid) {
      try {
        await saveCloudBibleNote(firebaseUser.uid, {
          verseKey: key,
          bookId: currentBook.id,
          chapter,
          verse: noteModalVerse.verse,
          referenceLabel: refLabel,
          content: clean,
        });
      } catch {
        setSyncError('Erro ao sincronizar anotação na nuvem.');
      }
    }

    setNoteModalVerse(null);
    flashSaved('Anotação salva');
  };

  const handleDeleteNote = async (key: string) => {
    setUserData((prev) => {
      const next = { ...prev.notes };
      delete next[key];
      return { ...prev, notes: next };
    });
    if (firebaseUser?.uid) {
      try {
        await deleteCloudBibleNote(firebaseUser.uid, key);
      } catch {
        setSyncError('Erro ao remover anotação na nuvem.');
      }
    }
    flashSaved('Anotação excluída');
  };

  // --- Optional Local Offline ARA JSON Import ---
  const handleImportLicensedJson = async (file: File) => {
    setImportFeedback(null);
    try {
      const text = await file.text();
      const parsedJson = JSON.parse(text) as unknown;
      const result = parseLicensedAraJson(parsedJson);
      if (!result.ok) {
        setImportFeedback({ tone: 'error', text: result.error });
        return;
      }
      await saveLicensedAraCorpusToDevice(result.corpus);
      setLocalLicensedCorpus(result.corpus);
      setImportFeedback({
        tone: 'success',
        text: `Arquivo ARA carregado offline: ${result.stats.booksCount} livros, ${result.stats.chaptersCount.toLocaleString('pt-BR')} capítulos e ${result.stats.versesCount.toLocaleString('pt-BR')} versículos.`,
      });
    } catch {
      setImportFeedback({
        tone: 'error',
        text: 'Não foi possível ler o arquivo selecionado. Envie um JSON válido da versão ARA.',
      });
    }
  };

  const handleClearLicensedJson = async () => {
    await clearLicensedAraCorpusFromDevice();
    setLocalLicensedCorpus(null);
    setImportFeedback({
      tone: 'success',
      text: 'Arquivo local removido. A leitura integral continua ativa automaticamente.',
    });
  };

  // --- Google Auth ---
  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setSyncError(null);
    try {
      const cred = await signInWithGoogle();
      if (cred.user?.uid) {
        await ensureUserProfileDoc(cred.user);
        await saveCloudBiblePreferences(cred.user.uid, userData.preferences);
        flashSaved('Sincronização ativada');
      }
    } catch {
      setSyncError('Não foi possível concluir o login com o Google.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutFirebaseUser();
      flashSaved('Desconectado da nuvem');
    } finally {
      setAuthBusy(false);
    }
  };

  // --- Advanced Full-Bible Search Execution ---
  const localSearchOutput = useMemo(
    () =>
      searchBibleCorpus(searchQuery, activeCorpus, {
        testament: searchTestament,
        bookId: searchBookId,
        source: localLicensedCorpus ? 'local-licensed' : 'sbb-sample',
      }),
    [activeCorpus, localLicensedCorpus, searchBookId, searchQuery, searchTestament]
  );

  // Automatically query the full 66-book / 31,102-verse ARA search endpoint as the user types!
  useEffect(() => {
    if (activeTab !== 'search') return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setRemoteSearchResults([]);
      setRemoteSearchTotal(null);
      setSearchingRemote(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchingRemote(true);
      try {
        // If user entered a direct reference (e.g. "Jo 3:16" or "Gn 1:1-5"), fetch that exact chapter!
        if (localSearchOutput.parsedRef) {
          const ref = localSearchOutput.parsedRef;
          const resp = await fetch(
            `/api/bible/ara/chapter/${encodeURIComponent(ref.book.usfm)}/${ref.chapter}`
          );
          if (resp.ok && !cancelled) {
            const payload = (await resp.json()) as {
              verses?: BibleVerse[];
              source?: BibleCorpusSource;
            };
            const allVerses = payload.verses ?? [];
            const filtered = allVerses.filter((v) => {
              if (ref.verseStart === undefined) return true;
              const end = ref.verseEnd ?? ref.verseStart;
              return v.verse >= ref.verseStart && v.verse <= end;
            });
            const mappedRef: BibleSearchResult[] = filtered.slice(0, 40).map((v) => ({
              verseKey: makeVerseKey(ref.book.id, ref.chapter, v.verse),
              bookId: ref.book.id,
              bookName: ref.book.name,
              chapter: ref.chapter,
              verse: v.verse,
              referenceLabel: `${ref.book.name} ${ref.chapter}:${v.verse}`,
              text: sanitizeRemoteVerseText(v.text),
              source: payload.source ?? 'bolls-ara',
              matchedBy: 'reference',
            }));
            setRemoteSearchResults(mappedRef);
            setRemoteSearchTotal(filtered.length);
            setSearchingRemote(false);
            return;
          }
        }

        const params = new URLSearchParams({ q: trimmed });
        if (searchBookId !== 'all') {
          const b = BIBLE_BOOK_BY_ID[searchBookId];
          if (b) params.set('book', b.usfm);
        } else if (searchTestament !== 'all') {
          params.set('testament', searchTestament);
        }

        const resp = await fetch(`/api/bible/ara/search?${params.toString()}`);
        if (!resp.ok || cancelled) return;
        const data = (await resp.json()) as {
          total?: number;
          source?: BibleCorpusSource;
          verses?: Array<{
            usfm?: string;
            chapter?: number;
            verse?: number;
            text?: string;
          }>;
        };

        const mapped: BibleSearchResult[] = [];
        for (const item of data.verses ?? []) {
          const usfm = (item.usfm || '').toUpperCase();
          const book = BIBLE_BOOKS.find((b) => b.usfm === usfm);
          if (!book) continue;
          const chNum = Number(item.chapter || 1);
          const vNum = Number(item.verse || 1);
          const text = sanitizeRemoteVerseText(item.text || '');
          if (!text) continue;
          mapped.push({
            verseKey: makeVerseKey(book.id, chNum, vNum),
            bookId: book.id,
            bookName: book.name,
            chapter: chNum,
            verse: vNum,
            referenceLabel: `${book.name} ${chNum}:${vNum}`,
            text,
            source: data.source ?? 'bolls-ara',
            matchedBy: 'text',
          });
        }
        if (!cancelled) {
          setRemoteSearchResults(mapped);
          setRemoteSearchTotal(data.total ?? mapped.length);
        }
      } catch {
        // Keep local results if offline
      } finally {
        if (!cancelled) {
          setSearchingRemote(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeTab, localSearchOutput.parsedRef, searchBookId, searchQuery, searchTestament]);

  const combinedSearchResults = useMemo(() => {
    const map = new Map<string, BibleSearchResult>();
    // Put full-Bible remote results first for references and text, then supplement with thematic matches
    for (const r of remoteSearchResults) map.set(r.verseKey, r);
    for (const r of localSearchOutput.results) {
      if (!map.has(r.verseKey)) map.set(r.verseKey, r);
    }
    return Array.from(map.values());
  }, [localSearchOutput.results, remoteSearchResults]);

  // --- Sorted Personal Organization Collections ---
  const sortedFavorites = useMemo<BibleFavorite[]>(
    () =>
      Object.values(userData.favorites).sort((a, b) =>
        (b.createdAt || '').localeCompare(a.createdAt || '')
      ),
    [userData.favorites]
  );

  const sortedHighlights = useMemo<BibleHighlight[]>(() => {
    const list = Object.values(userData.highlights).sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || '')
    );
    if (highlightColorFilter === 'all') return list;
    return list.filter((h) => h.color === highlightColorFilter);
  }, [highlightColorFilter, userData.highlights]);

  const sortedNotes = useMemo<BibleNote[]>(
    () =>
      Object.values(userData.notes).sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      ),
    [userData.notes]
  );

  const favoritesCount = sortedFavorites.length;
  const highlightsCount = Object.keys(userData.highlights).length;
  const notesCount = sortedNotes.length;

  const pickerBooks = useMemo(() => {
    const q = pickerBookFilter.trim().toLowerCase();
    return BIBLE_BOOKS.filter((b) => {
      if (b.testament !== pickerTestament) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.abbrev.toLowerCase().includes(q) ||
        b.group.toLowerCase().includes(q)
      );
    });
  }, [pickerBookFilter, pickerTestament]);

  const selectedPickerBook = BIBLE_BOOK_BY_ID[pickerBookId] ?? currentBook;

  const allSelectedAreFavorites =
    selectedVerseObjects.length > 0 &&
    selectedVerseObjects.every((v) =>
      Boolean(userData.favorites[makeVerseKey(currentBook.id, chapter, v.verse)])
    );

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 px-4 pb-16 pt-5 sm:px-6">
      {/* Top KPI Dashboard Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo da Bíblia Sagrada (ARA)"
        testId="bible-dashboard-summary"
        items={[
          {
            id: 'bible-canon',
            label: 'Bíblia Sagrada (ARA)',
            value: TOTAL_BIBLE_BOOKS,
            subtext: `${TOTAL_BIBLE_CHAPTERS.toLocaleString('pt-BR')} capítulos · Completa`,
            tone: 'gold',
          },
          {
            id: 'bible-highlights',
            label: 'Destaques salvos',
            value: highlightsCount,
            subtext: 'Marcações coloridas',
            tone: 'amber',
            testId: 'bible-kpi-highlights',
          },
          {
            id: 'bible-notes',
            label: 'Anotações pessoais',
            value: notesCount,
            subtext: 'Reflexões vinculadas',
            tone: 'emerald',
            testId: 'bible-kpi-notes',
          },
          {
            id: 'bible-favorites',
            label: 'Versículos favoritos',
            value: favoritesCount,
            subtext: firebaseUser ? 'Sincronizado na nuvem' : 'Salvo no dispositivo',
            tone: 'neutral',
            testId: 'bible-kpi-favorites',
          },
        ]}
      />

      {/* Workspace Sub-Navigation + Theme Switch + Per-User Google Cloud Sync Bar */}
      <div className="gp-card flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div
          role="tablist"
          aria-label="Áreas da Bíblia Sagrada"
          className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center"
        >
          {(
            [
              { id: 'cover', label: 'Capa', shortLabel: 'Capa', icon: BookMarked },
              { id: 'reader', label: 'Leitura', shortLabel: 'Leitura', icon: BookOpen },
              { id: 'search', label: 'Busca Avançada', shortLabel: 'Busca Avançada', icon: Search },
              {
                id: 'library',
                label: `Minha Organização (${favoritesCount + highlightsCount + notesCount})`,
                shortLabel: `Organização (${favoritesCount + highlightsCount + notesCount})`,
                icon: Library,
              },
            ] as Array<{ id: BibleSubTab; label: string; shortLabel: string; icon: typeof BookOpen }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`bible-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors sm:justify-start sm:gap-2 sm:px-3.5 sm:text-sm ${
                  active
                    ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                    : 'border border-[#e3d7be] bg-[#faf7f0] text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] sm:border-transparent sm:bg-transparent dark:border-[#261e0c] dark:bg-[#080705] dark:text-[#c8bfa8] dark:hover:border-[#3a2d10] dark:hover:bg-black dark:hover:text-[#f5dc8e] dark:sm:border-transparent dark:sm:bg-transparent'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Controls: Theme Toggle + Per-User Firebase Cloud Sync */}
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {syncSavedToast && (
            <span
              role="status"
              className="text-xs font-medium text-[#166534] dark:text-[#86efac]"
            >
              {syncSavedToast}
            </span>
          )}

          <button
            type="button"
            data-testid="bible-theme-toggle"
            onClick={() => onChangeTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Mudar para versão clara' : 'Mudar para versão escura'}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-3 py-1.5 text-xs font-medium text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                <span>Claro</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#9a6f18]" aria-hidden="true" />
                <span>Escuro</span>
              </>
            )}
          </button>

          {firebaseUser ? (
            <div className="flex flex-1 items-center justify-between gap-2.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs sm:flex-initial sm:justify-start dark:border-[#1e7f46]/55 dark:bg-[#06120b]">
              <div className="flex min-w-0 items-center gap-2">
                <Cloud
                  className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-[#4ade80]"
                  aria-hidden="true"
                />
                <span className="max-w-[160px] truncate text-emerald-950 dark:text-[#e6f7ec]">
                  {firebaseUser.displayName || firebaseUser.email}
                </span>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleSignOut}
                className="inline-flex shrink-0 items-center gap-1 text-emerald-800 hover:text-emerald-950 dark:text-[#a6d4b6] dark:hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignIn}
              data-testid="bible-google-sync-btn"
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-[#faf6ee] px-3.5 py-1.5 text-xs font-medium text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-[#f2ead8] sm:flex-initial dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c] dark:hover:bg-[#110d04]"
            >
              {authBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
              )}
              <span>Sincronizar com Google</span>
            </button>
          )}
        </div>
      </div>

      {syncError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 dark:border-[#5a3b12] dark:bg-[#140d04] dark:text-[#ffd18a]"
        >
          <span className="flex items-center gap-2">
            <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{syncError}</span>
          </span>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            aria-label="Fechar aviso de sincronização"
            className="text-amber-800 hover:text-amber-950 dark:text-[#c8bfa8] dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ==================== TAB 1: WALLPAPER COVER ==================== */}
      {activeTab === 'cover' && (
        <BibleCoverHero
          theme={theme}
          onChangeTheme={onChangeTheme}
          lastBookId={bookId}
          lastChapter={chapter}
          apiStatus={apiStatus}
          corpusStats={corpusStats}
          hasLocalLicensedCorpus={Boolean(localLicensedCorpus)}
          importFeedback={importFeedback}
          onContinueReading={() => setActiveTab('reader')}
          onOpenBookPicker={openBookPickerModal}
          onOpenPassage={(bId, ch) => navigateToChapter(bId, ch)}
          onOpenSearch={() => setActiveTab('search')}
          onImportLicensedJson={handleImportLicensedJson}
          onClearLicensedJson={handleClearLicensedJson}
        />
      )}

      {/* ==================== TAB 2: BIBLE READER ==================== */}
      {activeTab === 'reader' && (
        <section className="space-y-4">
          {/* Reader Control Toolbar: Book/Chapter Selector + Prev/Next + Font Size */}
          <div className="gp-card sticky top-14 z-20 rounded-xl border bg-white/97 p-3.5 shadow-sm backdrop-blur-md lg:top-0 dark:bg-black/97 dark:shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Left: Book + Chapter Selector & Prev/Next */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="bible-open-book-picker"
                  onClick={openBookPickerModal}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-[#faf6ee] px-3.5 py-2 text-sm font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-[#090805] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                >
                  <BookOpen className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>
                    {currentBook.name} {chapter}
                  </span>
                </button>

                <label className="sr-only" htmlFor="bible-quick-book-select">
                  Selecionar livro bíblico
                </label>
                <select
                  id="bible-quick-book-select"
                  value={currentBook.id}
                  onChange={(e) => navigateToChapter(e.target.value, 1)}
                  className="min-h-[40px] rounded-lg border border-[#dfd2b5] bg-white px-2.5 py-2 text-xs text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  <optgroup label="Antigo Testamento (39)">
                    {BIBLE_BOOKS.filter((b) => b.testament === 'AT').map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Novo Testamento (27)">
                    {BIBLE_BOOKS.filter((b) => b.testament === 'NT').map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </optgroup>
                </select>

                <label className="sr-only" htmlFor="bible-quick-chapter-select">
                  Selecionar capítulo
                </label>
                <select
                  id="bible-quick-chapter-select"
                  value={chapter}
                  onChange={(e) => navigateToChapter(currentBook.id, Number(e.target.value))}
                  className="min-h-[40px] rounded-lg border border-[#dfd2b5] bg-white px-2.5 py-2 text-xs text-[#1c1812] tabular-nums focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  {Array.from({ length: currentBook.chaptersCount }, (_, i) => i + 1).map((ch) => (
                    <option key={ch} value={ch}>
                      Cap. {ch}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-white dark:border-[#3a2d10] dark:bg-black">
                  <button
                    type="button"
                    onClick={handlePrevChapter}
                    aria-label="Capítulo anterior"
                    className="flex h-10 w-10 items-center justify-center text-[#5a5143] transition-colors hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="h-5 w-px bg-[#ece3d0] dark:bg-[#261e0c]" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={handleNextChapter}
                    aria-label="Próximo capítulo"
                    className="flex h-10 w-10 items-center justify-center text-[#5a5143] transition-colors hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Right: Font Size Controls (A- / A+) */}
              <div className="flex items-center gap-2">
                <div
                  role="group"
                  aria-label="Tamanho da fonte de leitura"
                  className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-white dark:border-[#3a2d10] dark:bg-black"
                >
                  <button
                    type="button"
                    data-testid="bible-font-decrease"
                    disabled={userData.preferences.fontSize <= BIBLE_FONT_MIN}
                    onClick={() => handleChangeFontSize(-2)}
                    aria-label="Diminuir tamanho da fonte"
                    className="flex h-10 items-center gap-1 px-3 text-xs font-semibold text-[#5a5143] transition-colors hover:text-[#1c1812] disabled:opacity-40 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>A</span>
                  </button>
                  <span
                    data-testid="bible-font-size-value"
                    className="border-x border-[#ece3d0] px-2.5 text-xs font-semibold text-[#7a540e] tabular-nums dark:border-[#261e0c] dark:text-[#f5dc8e]"
                  >
                    {userData.preferences.fontSize}px
                  </span>
                  <button
                    type="button"
                    data-testid="bible-font-increase"
                    disabled={userData.preferences.fontSize >= BIBLE_FONT_MAX}
                    onClick={() => handleChangeFontSize(2)}
                    aria-label="Aumentar tamanho da fonte"
                    className="flex h-10 items-center gap-1 px-3 text-xs font-semibold text-[#5a5143] transition-colors hover:text-[#1c1812] disabled:opacity-40 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="text-sm">A</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Verse Study Bar (visible when 1+ verses selected) */}
            {selectedVerseObjects.length > 0 && (
              <div
                data-testid="bible-verse-action-bar"
                className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#ece3d0] pt-3 dark:border-[#261e0c]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#7a540e] tabular-nums dark:text-[#f5dc8e]">
                    {selectedVerseObjects.length}{' '}
                    {selectedVerseObjects.length === 1
                      ? 'versículo selecionado'
                      : 'versículos selecionados'}
                  </span>
                  <span aria-hidden="true" className="text-[#c5b695] dark:text-[#4a3a14]">
                    ·
                  </span>
                  <div className="flex items-center gap-1.5" role="group" aria-label="Cores de marcador">
                    {HIGHLIGHT_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        data-testid={`bible-highlight-${color}`}
                        onClick={() => void applyHighlightColor(color)}
                        aria-label={`Destacar em ${HIGHLIGHT_COLOR_META[color].label}`}
                        title={`Destacar em ${HIGHLIGHT_COLOR_META[color].label}`}
                        className={`h-7 w-7 rounded-full border-2 border-white shadow-xs transition-transform hover:scale-110 dark:border-black/80 ${HIGHLIGHT_COLOR_META[color].swatchClass}`}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => void applyHighlightColor(null)}
                      aria-label="Remover destaque"
                      title="Remover destaque"
                      className="inline-flex h-7 items-center rounded-md border border-[#dfd2b5] px-2 text-[11px] text-[#5a5143] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-white"
                    >
                      Limpar cor
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="bible-action-favorite"
                    onClick={() => void toggleFavoritesForSelection()}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      allSelectedAreFavorites
                        ? 'border-[#b98c2b] bg-amber-50 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1b1405] dark:text-[#f5dc8e]'
                        : 'border-[#dfd2b5] bg-white text-[#4b4234] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        allSelectedAreFavorites
                          ? 'fill-[#9a6f18] text-[#9a6f18] dark:fill-[#d9b24c] dark:text-[#d9b24c]'
                          : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>{allSelectedAreFavorites ? 'Favoritado' : 'Favoritar'}</span>
                  </button>

                  {selectedVerseObjects.length === 1 && (
                    <button
                      type="button"
                      data-testid="bible-action-note"
                      onClick={() => openNoteEditor(selectedVerseObjects[0])}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                    >
                      <PencilLine className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                      <span>
                        {userData.notes[
                          makeVerseKey(currentBook.id, chapter, selectedVerseObjects[0].verse)
                        ]
                          ? 'Editar anotação'
                          : 'Anotar'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="bible-action-share"
                    onClick={() =>
                      setSharePayload({
                        bookName: currentBook.name,
                        chapter,
                        verses: selectedVerseObjects,
                      })
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#7d5911] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Compartilhar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedVerses([])}
                    aria-label="Limpar seleção de versículos"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#6f6452] hover:text-[#1c1812] dark:border-[#2f2510] dark:text-[#a69d88] dark:hover:text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Editorial Scripture Reading Sheet */}
          <article className="gp-card rounded-2xl border px-5 py-7 sm:px-10 sm:py-10">
            <header className="mx-auto max-w-[70ch] border-b border-[#ece3d0] pb-5 dark:border-[#261e0c]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6f6452] dark:text-[#a69d88]">
                <span>
                  {currentBook.testament === 'AT' ? 'Antigo Testamento' : 'Novo Testamento'} ·{' '}
                  {currentBook.group}
                </span>
                <span className="tabular-nums">
                  Almeida Revista e Atualizada (ARA)
                  {currentChapterContent ? ` · ${currentChapterContent.verses.length} versículos` : ''}
                </span>
              </div>
              <h2 className="font-serif-display mt-2 text-3xl font-semibold text-[#1c1812] sm:text-4xl dark:text-[#f5dc8e]">
                {currentBook.name} {chapter}
              </h2>
              <p className="mt-1.5 text-xs text-[#6f6452] dark:text-[#9c927d]">
                Toque em qualquer versículo para destacar com cores, favoritar, criar anotação ou
                compartilhar no WhatsApp.
              </p>
            </header>

            {loadingChapter ? (
              <div className="mx-auto flex max-w-[70ch] items-center justify-center gap-3 py-16 text-sm text-[#5a5143] dark:text-[#c8bfa8]">
                <Loader2 className="h-5 w-5 animate-spin text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>
                  Carregando {currentBook.name} {chapter} (ARA)...
                </span>
              </div>
            ) : currentChapterContent ? (
              <div className="mx-auto mt-6 max-w-[70ch] space-y-2" data-testid="bible-chapter-verses">
                {currentChapterContent.verses.map((v) => {
                  const key = makeVerseKey(currentBook.id, chapter, v.verse);
                  const highlight = userData.highlights[key];
                  const note = userData.notes[key];
                  const isFav = Boolean(userData.favorites[key]);
                  const isSelected = selectedVerses.includes(v.verse);
                  const isFocused = focusedVerse === v.verse;

                  const hlStyle = highlight ? HIGHLIGHT_COLOR_META[highlight.color] : null;

                  return (
                    <div
                      key={key}
                      id={`bible-verse-${currentBook.id}-${chapter}-${v.verse}`}
                      data-testid={`bible-verse-${v.verse}`}
                      className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
                        isSelected
                          ? 'border-[#9a6f18] bg-amber-50/90 dark:border-[#d9b24c] dark:bg-[#161105]'
                          : isFocused
                            ? 'border-[#b98c2b] bg-amber-50/70 dark:border-[#d9b24c]/80 dark:bg-[#120e04]'
                            : hlStyle
                              ? `${hlStyle.verseBorderClass} ${hlStyle.verseBgClass}`
                              : 'border-transparent hover:border-[#e6dcc6] hover:bg-[#faf6ee] dark:hover:border-[#2a210d] dark:hover:bg-[#090805]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSelectVerse(v.verse)}
                        aria-pressed={isSelected}
                        className="w-full text-left focus:outline-none"
                      >
                        <p
                          style={{ fontSize: `${userData.preferences.fontSize}px` }}
                          className="leading-[1.85] text-[#1c1812] dark:text-[#f5efe0]"
                        >
                          <sup
                            className={`mr-2 font-sans text-[0.72em] font-bold tabular-nums ${
                              hlStyle
                                ? hlStyle.textAccentClass
                                : 'text-[#8a6012] dark:text-[#d9b24c]'
                            }`}
                          >
                            {v.verse}
                          </sup>
                          <span>{v.text}</span>
                        </p>
                      </button>

                      {(isFav || note || highlight) && (
                        <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-[#1c1812]/8 pt-2 text-xs text-[#5a5143] dark:border-white/5 dark:text-[#b5ac96]">
                          {isFav && (
                            <span className="inline-flex items-center gap-1 text-[#7a540e] dark:text-[#f5dc8e]">
                              <Star
                                className="h-3 w-3 fill-[#9a6f18] text-[#9a6f18] dark:fill-[#d9b24c] dark:text-[#d9b24c]"
                                aria-hidden="true"
                              />
                              <span>Favorito</span>
                            </span>
                          )}
                          {highlight && (
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className={`h-2.5 w-2.5 rounded-full ${HIGHLIGHT_COLOR_META[highlight.color].swatchClass}`}
                                aria-hidden="true"
                              />
                              <span>Destaque {HIGHLIGHT_COLOR_META[highlight.color].label}</span>
                            </span>
                          )}
                          {note && (
                            <button
                              type="button"
                              onClick={() => openNoteEditor(v)}
                              className="inline-flex max-w-full items-center gap-1.5 text-left text-[#166534] hover:underline dark:text-[#86efac]"
                            >
                              <StickyNote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">{note.content}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                <footer className="mt-8 border-t border-[#ece3d0] pt-5 text-xs text-[#6f6452] dark:border-[#261e0c] dark:text-[#9c927d]">
                  <p>{currentChapterContent.copyright}</p>
                </footer>
              </div>
            ) : (
              <div className="mx-auto my-10 max-w-[58ch] rounded-2xl border border-[#dfd2b5] bg-[#faf6ee] p-6 text-center dark:border-[#3a2d10] dark:bg-[#080704]">
                <p className="text-sm font-medium text-[#1c1812] dark:text-[#f5efe0]">
                  {chapterLoadError || 'Capítulo temporariamente indisponível.'}
                </p>
                <button
                  type="button"
                  onClick={() => setChapterRetryNonce((n) => n + 1)}
                  className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7d5911] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tentar novamente</span>
                </button>
              </div>
            )}

            {/* Bottom Prev / Next Chapter Bar */}
            <div className="mx-auto mt-8 flex max-w-[70ch] items-center justify-between border-t border-[#ece3d0] pt-5 dark:border-[#261e0c]">
              <button
                type="button"
                onClick={handlePrevChapter}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-3.5 py-2 text-xs font-semibold text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Capítulo anterior</span>
              </button>

              <button
                type="button"
                onClick={handleNextChapter}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-3.5 py-2 text-xs font-semibold text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <span>Próximo capítulo</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        </section>
      )}

      {/* ==================== TAB 3: ADVANCED SEARCH ==================== */}
      {activeTab === 'search' && (
        <section className="space-y-5">
          <div className="gp-card rounded-2xl border p-5 sm:p-6">
            <h2 className="font-serif-display text-2xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
              Busca Avançada em Toda a Bíblia (ARA)
            </h2>
            <p className="mt-1 text-xs text-[#6f6452] dark:text-[#a69d88]">
              Pesquise instantaneamente nos 66 livros e 1.189 capítulos por palavras, frases,
              referências (ex.: “Jo 3:16”, “Sl 23:1”, “1Co 13:4-7”, “Ap 21:4”) ou temas.
            </p>

            <form
              onSubmit={(e) => e.preventDefault()}
              className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12"
            >
              <div className="relative md:col-span-6">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7c715e] dark:text-[#a69d88]"
                  aria-hidden="true"
                />
                <label className="sr-only" htmlFor="bible-search-input">
                  Pesquisar na Bíblia ARA
                </label>
                <input
                  id="bible-search-input"
                  data-testid="bible-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ex.: amor, pastor, Jo 3:16, Sl 91, Ap 21:4..."
                  className="min-h-[44px] w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] py-2.5 pr-4 pl-10 text-sm text-[#1c1812] placeholder:text-[#8a7d68] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7a715e] dark:focus:border-[#d9b24c] dark:focus:bg-black"
                />
              </div>

              <div className="md:col-span-3">
                <label className="sr-only" htmlFor="bible-search-testament">
                  Filtrar por testamento
                </label>
                <select
                  id="bible-search-testament"
                  value={searchTestament}
                  onChange={(e) => {
                    setSearchTestament(e.target.value as 'all' | BibleTestament);
                    setSearchBookId('all');
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#dfd2b5] bg-white px-3 py-2.5 text-sm text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  <option value="all">Toda a Bíblia (AT e NT)</option>
                  <option value="AT">Antigo Testamento</option>
                  <option value="NT">Novo Testamento</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="sr-only" htmlFor="bible-search-book">
                  Filtrar por livro
                </label>
                <select
                  id="bible-search-book"
                  value={searchBookId}
                  onChange={(e) => setSearchBookId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#dfd2b5] bg-white px-3 py-2.5 text-sm text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  <option value="all">Todos os livros (66)</option>
                  {BIBLE_BOOKS.filter(
                    (b) => searchTestament === 'all' || b.testament === searchTestament
                  ).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </form>

            {/* Quick Thematic Guides */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#6f6452] dark:text-[#a69d88]">Temas rápidos:</span>
              {BIBLE_THEMATIC_GUIDES.map((themeItem) => (
                <button
                  key={themeItem.id}
                  type="button"
                  onClick={() => setSearchQuery(themeItem.label.split(' ')[0])}
                  className="rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-3 py-1.5 text-xs font-medium text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#e5dcc5] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  {themeItem.label}
                </button>
              ))}
            </div>
          </div>

          {/* Direct Reference Jump Banner */}
          {localSearchOutput.parsedRef && (
            <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#b98c2b]/60 bg-amber-50/70 px-5 py-3.5 dark:border-[#d9b24c]/55 dark:bg-[#120d04]">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#8a6012] uppercase dark:text-[#d9b24c]">
                  Referência identificada
                </p>
                <p className="font-serif-display text-xl font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                  {localSearchOutput.parsedRef.book.name} {localSearchOutput.parsedRef.chapter}
                  {localSearchOutput.parsedRef.verseStart
                    ? `:${localSearchOutput.parsedRef.verseStart}${
                        localSearchOutput.parsedRef.verseEnd &&
                        localSearchOutput.parsedRef.verseEnd !==
                          localSearchOutput.parsedRef.verseStart
                          ? `–${localSearchOutput.parsedRef.verseEnd}`
                          : ''
                      }`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigateToChapter(
                    localSearchOutput.parsedRef!.book.id,
                    localSearchOutput.parsedRef!.chapter,
                    localSearchOutput.parsedRef!.verseStart
                  )
                }
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7d5911] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
              >
                <span>Abrir no leitor</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Search Results List */}
          <div className="space-y-2.5" data-testid="bible-search-results">
            {searchQuery.trim().length === 0 ? (
              <div className="gp-card rounded-2xl border p-8 text-center">
                <Search
                  className="mx-auto h-7 w-7 text-[#9a6f18]/80 dark:text-[#d9b24c]/80"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-[#1c1812] dark:text-[#f5efe0]">
                  Digite uma palavra, frase ou referência para pesquisar em toda a Bíblia ARA
                </p>
                <p className="mt-1 text-xs text-[#6f6452] dark:text-[#a69d88]">
                  Pesquisa integral ativa nos{' '}
                  <strong className="text-[#7a540e] tabular-nums dark:text-[#f5dc8e]">
                    66 livros e 1.189 capítulos
                  </strong>{' '}
                  da Almeida Revista e Atualizada.
                </p>
              </div>
            ) : searchingRemote && combinedSearchResults.length === 0 ? (
              <div className="gp-card flex items-center justify-center gap-3 rounded-2xl border p-10 text-sm text-[#5a5143] dark:text-[#c8bfa8]">
                <Loader2 className="h-5 w-5 animate-spin text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Pesquisando em toda a Bíblia ARA...</span>
              </div>
            ) : combinedSearchResults.length === 0 ? (
              <div className="gp-card rounded-2xl border p-8 text-center">
                <p className="text-sm font-medium text-[#1c1812] dark:text-[#f5efe0]">
                  Nenhum versículo encontrado para “{searchQuery.trim()}”.
                </p>
                <p className="mt-1.5 text-xs text-[#6f6452] dark:text-[#a69d88]">
                  Tente outro termo ou uma referência direta (ex.: “João 3:16”, “Salmos 23”, “1Co
                  13:4”).
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between px-1 text-xs text-[#6f6452] tabular-nums dark:text-[#a69d88]">
                  <span>
                    Exibindo {combinedSearchResults.length}
                    {remoteSearchTotal && remoteSearchTotal > combinedSearchResults.length
                      ? ` de ${remoteSearchTotal.toLocaleString('pt-BR')} ocorrências`
                      : combinedSearchResults.length === 1
                        ? ' versículo encontrado'
                        : ' versículos encontrados'}
                  </span>
                  {searchingRemote && (
                    <span className="inline-flex items-center gap-1.5 text-[#8a6012] dark:text-[#d9b24c]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Atualizando...</span>
                    </span>
                  )}
                </div>
                {combinedSearchResults.map((res) => (
                  <div
                    key={res.verseKey}
                    className="gp-card rounded-xl border p-4 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigateToChapter(res.bookId, res.chapter, res.verse)}
                        className="font-serif-display text-lg font-semibold text-[#7a540e] hover:underline dark:text-[#f5dc8e]"
                      >
                        {res.referenceLabel} (ARA)
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSharePayload({
                              bookName: res.bookName,
                              chapter: res.chapter,
                              verses: [{ verse: res.verse, text: res.text }],
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[#dfd2b5] px-2.5 py-1 text-xs text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                        >
                          <Share2 className="h-3 w-3" aria-hidden="true" />
                          <span>Compartilhar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateToChapter(res.bookId, res.chapter, res.verse)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#f5eedd] px-2.5 py-1 text-xs font-medium text-[#7a540e] hover:bg-[#ebdfc5] dark:bg-[#181205] dark:text-[#f5dc8e] dark:hover:bg-[#2a200a]"
                        >
                          <span>Ler capítulo</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#1c1812] dark:text-[#f5efe0]">
                      {res.text}
                    </p>
                  </div>
                ))}
              </>
            )}
          </div>
        </section>
      )}

      {/* ==================== TAB 4: PERSONAL ORGANIZATION ==================== */}
      {activeTab === 'library' && (
        <section className="space-y-4">
          <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'favorites', label: `Favoritos (${favoritesCount})`, icon: Star },
                  { id: 'highlights', label: `Destaques (${highlightsCount})`, icon: Highlighter },
                  { id: 'notes', label: `Anotações (${notesCount})`, icon: FileText },
                ] as Array<{ id: LibraryFilter; label: string; icon: typeof Star }>
              ).map((item) => {
                const Icon = item.icon;
                const active = libraryFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`bible-library-tab-${item.id}`}
                    onClick={() => setLibraryFilter(item.id)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                        : 'border border-[#dfd2b5] bg-[#faf6ee] text-[#4b4234] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {libraryFilter === 'highlights' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHighlightColorFilter('all')}
                  className={`rounded-md px-2.5 py-1 text-xs ${
                    highlightColorFilter === 'all'
                      ? 'bg-[#efe6d2] font-semibold text-[#7a540e] dark:bg-[#2a210d] dark:text-[#f5dc8e]'
                      : 'text-[#6f6452] hover:text-[#1c1812] dark:text-[#a69d88] dark:hover:text-white'
                  }`}
                >
                  Todas as cores
                </button>
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setHighlightColorFilter(c)}
                    aria-label={`Filtrar por ${HIGHLIGHT_COLOR_META[c].label}`}
                    className={`h-6 w-6 rounded-full border-2 ${HIGHLIGHT_COLOR_META[c].swatchClass} ${
                      highlightColorFilter === c
                        ? 'scale-110 border-[#1c1812] dark:border-white'
                        : 'border-white opacity-85 dark:border-black/70'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Favorites List */}
          {libraryFilter === 'favorites' && (
            <div className="space-y-2.5" data-testid="bible-library-favorites">
              {sortedFavorites.length === 0 ? (
                <div className="gp-card rounded-2xl border p-8 text-center">
                  <Bookmark
                    className="mx-auto h-7 w-7 text-[#9a6f18]/75 dark:text-[#d9b24c]/70"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm font-medium text-[#1c1812] dark:text-[#f5efe0]">
                    Nenhum versículo favoritado ainda
                  </p>
                  <p className="mt-1 text-xs text-[#6f6452] dark:text-[#a69d88]">
                    Abra um capítulo na aba Leitura, toque em um versículo e clique em “Favoritar”.
                  </p>
                </div>
              ) : (
                sortedFavorites.map((fav) => (
                  <div key={fav.verseKey} className="gp-card rounded-xl border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigateToChapter(fav.bookId, fav.chapter, fav.verse)}
                        className="font-serif-display inline-flex items-center gap-2 text-lg font-semibold text-[#7a540e] hover:underline dark:text-[#f5dc8e]"
                      >
                        <Star
                          className="h-4 w-4 fill-[#9a6f18] text-[#9a6f18] dark:fill-[#d9b24c] dark:text-[#d9b24c]"
                          aria-hidden="true"
                        />
                        <span>{fav.referenceLabel} (ARA)</span>
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSharePayload({
                              bookName: BIBLE_BOOK_BY_ID[fav.bookId]?.name || fav.bookId,
                              chapter: fav.chapter,
                              verses: [{ verse: fav.verse, text: fav.textSnapshot }],
                            })
                          }
                          className="rounded-md border border-[#dfd2b5] px-2.5 py-1 text-xs text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                        >
                          Compartilhar
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeFavoriteByKey(fav.verseKey)}
                          aria-label={`Remover favorito ${fav.referenceLabel}`}
                          className="rounded-md border border-rose-300 p-1.5 text-rose-700 hover:border-rose-500 dark:border-[#3a2222] dark:text-[#fda4af] dark:hover:border-[#fb7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#1c1812] dark:text-[#f5efe0]">
                      {fav.textSnapshot}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Highlights List */}
          {libraryFilter === 'highlights' && (
            <div className="space-y-2.5" data-testid="bible-library-highlights">
              {sortedHighlights.length === 0 ? (
                <div className="gp-card rounded-2xl border p-8 text-center">
                  <Highlighter
                    className="mx-auto h-7 w-7 text-[#9a6f18]/75 dark:text-[#d9b24c]/70"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm font-medium text-[#1c1812] dark:text-[#f5efe0]">
                    Nenhum destaque salvo nesta cor
                  </p>
                  <p className="mt-1 text-xs text-[#6f6452] dark:text-[#a69d88]">
                    Selecione um ou mais versículos durante a leitura e escolha uma cor de marcador.
                  </p>
                </div>
              ) : (
                sortedHighlights.map((hl) => {
                  const meta = HIGHLIGHT_COLOR_META[hl.color];
                  return (
                    <div
                      key={hl.verseKey}
                      className={`rounded-xl border p-4 ${meta.verseBorderClass} ${meta.verseBgClass}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => navigateToChapter(hl.bookId, hl.chapter, hl.verse)}
                          className="font-serif-display inline-flex items-center gap-2 text-lg font-semibold text-[#1c1812] hover:underline dark:text-[#f5dc8e]"
                        >
                          <span className={`h-3 w-3 rounded-full ${meta.swatchClass}`} aria-hidden="true" />
                          <span>{hl.referenceLabel} (ARA)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeHighlightByKey(hl.verseKey)}
                          aria-label={`Remover destaque ${hl.referenceLabel}`}
                          className="rounded-md border border-rose-300 bg-white/70 p-1.5 text-rose-700 hover:border-rose-500 dark:border-black/40 dark:bg-black/40 dark:text-[#fda4af] dark:hover:border-[#fb7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#1c1812] dark:text-[#f5efe0]">
                        {hl.textSnapshot}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Notes List */}
          {libraryFilter === 'notes' && (
            <div className="space-y-2.5" data-testid="bible-library-notes">
              {sortedNotes.length === 0 ? (
                <div className="gp-card rounded-2xl border p-8 text-center">
                  <StickyNote
                    className="mx-auto h-7 w-7 text-[#9a6f18]/75 dark:text-[#d9b24c]/70"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm font-medium text-[#1c1812] dark:text-[#f5efe0]">
                    Nenhuma anotação pessoal salva ainda
                  </p>
                  <p className="mt-1 text-xs text-[#6f6452] dark:text-[#a69d88]">
                    Selecione um versículo na aba Leitura e clique em “Anotar” para registrar suas
                    reflexões.
                  </p>
                </div>
              ) : (
                sortedNotes.map((note) => (
                  <div key={note.verseKey} className="gp-card rounded-xl border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigateToChapter(note.bookId, note.chapter, note.verse)}
                        className="font-serif-display text-lg font-semibold text-[#7a540e] hover:underline dark:text-[#f5dc8e]"
                      >
                        {note.referenceLabel} (ARA)
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigateToChapter(note.bookId, note.chapter, note.verse);
                            setNoteModalVerse({ verse: note.verse, text: '' });
                            setNoteDraft(note.content);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#dfd2b5] px-2.5 py-1 text-xs text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                        >
                          <PencilLine className="h-3 w-3" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteNote(note.verseKey)}
                          aria-label={`Excluir anotação ${note.referenceLabel}`}
                          className="rounded-md border border-rose-300 p-1.5 text-rose-700 hover:border-rose-500 dark:border-[#3a2222] dark:text-[#fda4af] dark:hover:border-[#fb7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#2a241b] dark:text-[#e9e1ce]">
                      {note.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      )}

      {/* ==================== BOOK & CHAPTER PICKER MODAL ==================== */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs dark:bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-label="Navegar por livros e capítulos da Bíblia"
        >
          <div className="gp-card flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#dfcfa9] shadow-2xl dark:border-[#4a3a14]">
            <div className="flex items-center justify-between gap-3 border-b border-[#ece3d0] px-5 py-4 dark:border-[#261e0c]">
              <div>
                <p className="text-xs font-semibold tracking-[0.14em] text-[#8a6012] uppercase dark:text-[#d9b24c]">
                  Navegação Bíblica · Versão ARA Completa
                </p>
                <h3 className="font-serif-display text-2xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
                  66 Livros e 1.189 Capítulos
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Fechar seletor de livros"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] bg-[#faf6ee] text-[#5a5143] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
              {/* Left: Books Column */}
              <div className="border-b border-[#ece3d0] p-4 md:col-span-6 md:border-r md:border-b-0 dark:border-[#261e0c]">
                <div className="flex items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf6ee] p-1 dark:border-[#3a2d10] dark:bg-black">
                  {(['AT', 'NT'] as BibleTestament[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setPickerTestament(t)}
                      className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                        pickerTestament === t
                          ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                          : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                      }`}
                    >
                      {t === 'AT' ? 'Antigo Testamento (39)' : 'Novo Testamento (27)'}
                    </button>
                  ))}
                </div>

                <input
                  type="search"
                  value={pickerBookFilter}
                  onChange={(e) => setPickerBookFilter(e.target.value)}
                  placeholder="Filtrar livro..."
                  className="mt-3 min-h-[38px] w-full rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs text-[#1c1812] placeholder:text-[#8a7d68] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7a715e] dark:focus:border-[#d9b24c]"
                />

                <div className="mt-3 grid max-h-[340px] grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                  {pickerBooks.map((b) => {
                    const isPicked = pickerBookId === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setPickerBookId(b.id)}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                          isPicked
                            ? 'border-[#9a6f18] bg-amber-50 font-semibold text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1a1305] dark:text-[#f5dc8e]'
                            : 'border-[#ece3d0] bg-[#faf7f0] text-[#3a3328] hover:border-[#b98c2b] dark:border-[#221a0b] dark:bg-[#060606] dark:text-[#d4cbb5] dark:hover:border-[#6e561c]'
                        }`}
                      >
                        <span className="truncate">{b.name}</span>
                        <span className="ml-1 shrink-0 text-[10px] text-[#7c715e] tabular-nums dark:text-[#8a806b]">
                          {b.chaptersCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Chapters Grid */}
              <div className="p-4 md:col-span-6">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="font-serif-display text-xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
                    {selectedPickerBook.name}
                  </h4>
                  <span className="text-xs text-[#6f6452] tabular-nums dark:text-[#a69d88]">
                    {selectedPickerBook.chaptersCount}{' '}
                    {selectedPickerBook.chaptersCount === 1 ? 'capítulo' : 'capítulos'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#7c715e] dark:text-[#8a806b]">
                  {selectedPickerBook.group}
                </p>

                <div className="mt-4 grid max-h-[360px] grid-cols-5 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-6">
                  {Array.from({ length: selectedPickerBook.chaptersCount }, (_, i) => i + 1).map(
                    (ch) => {
                      const isCurrent =
                        selectedPickerBook.id === currentBook.id && ch === chapter;
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => {
                            navigateToChapter(selectedPickerBook.id, ch);
                            setPickerOpen(false);
                          }}
                          className={`flex h-10 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums transition-colors ${
                            isCurrent
                              ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                              : 'border-[#e5dac2] bg-[#faf7f0] text-[#2a241b] hover:border-[#9a6f18] hover:bg-amber-50 hover:text-[#7a540e] dark:border-[#2a210d] dark:bg-[#070707] dark:text-[#d4cbb5] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PERSONAL NOTE MODAL ==================== */}
      {noteModalVerse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs dark:bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bible-note-modal-title"
        >
          <div className="gp-card w-full max-w-lg rounded-2xl border border-[#dfcfa9] p-5 shadow-2xl sm:p-6 dark:border-[#4a3a14]">
            <div className="flex items-start justify-between gap-3 border-b border-[#ece3d0] pb-4 dark:border-[#261e0c]">
              <div>
                <p className="text-xs font-semibold tracking-[0.14em] text-[#8a6012] uppercase dark:text-[#d9b24c]">
                  Anotação Pessoal · Versão ARA
                </p>
                <h3
                  id="bible-note-modal-title"
                  className="font-serif-display mt-1 text-2xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]"
                >
                  {formatVerseReferenceLabel(currentBook.id, chapter, noteModalVerse.verse)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalVerse(null)}
                aria-label="Fechar anotação"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] bg-[#faf6ee] text-[#5a5143] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {noteModalVerse.text && (
              <p className="mt-4 rounded-xl border border-[#e3d7be] bg-[#faf7f0] px-3.5 py-2.5 text-xs italic leading-relaxed text-[#4b4234] dark:border-[#2a210d] dark:bg-[#070604] dark:text-[#d4cbb5]">
                “{noteModalVerse.text}”
              </p>
            )}

            <div className="mt-4">
              <label
                htmlFor="bible-note-textarea"
                className="mb-1.5 block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]"
              >
                Sua reflexão ou estudo sobre este versículo:
              </label>
              <textarea
                id="bible-note-textarea"
                data-testid="bible-note-textarea"
                rows={5}
                maxLength={BIBLE_NOTE_MAX_LENGTH}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Escreva sua reflexão, aplicação para o casamento ou pedido de oração..."
                className="w-full rounded-xl border border-[#cbb78c] bg-white p-3.5 text-sm leading-relaxed text-[#1c1812] placeholder:text-[#8a7d68] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7a715e] dark:focus:border-[#d9b24c]"
              />
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#6f6452] tabular-nums dark:text-[#9c927d]">
                <span>Salvamento automático vinculado à sua conta</span>
                <span>
                  {noteDraft.length}/{BIBLE_NOTE_MAX_LENGTH}
                </span>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#ece3d0] pt-4 dark:border-[#261e0c]">
              {userData.notes[makeVerseKey(currentBook.id, chapter, noteModalVerse.verse)] ? (
                <button
                  type="button"
                  onClick={() => {
                    void handleDeleteNote(
                      makeVerseKey(currentBook.id, chapter, noteModalVerse.verse)
                    );
                    setNoteModalVerse(null);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:border-rose-500 dark:border-[#3a2222] dark:bg-black dark:text-[#fda4af] dark:hover:border-[#fb7185]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Excluir anotação</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNoteModalVerse(null)}
                  className="min-h-[40px] rounded-lg border border-[#dfd2b5] bg-[#faf6ee] px-4 py-2 text-xs font-medium text-[#5a5143] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  data-testid="bible-note-save-btn"
                  onClick={() => void handleSaveNote()}
                  className="min-h-[40px] rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7d5911] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f5dc8e]"
                >
                  Salvar anotação
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SHARE MODAL ==================== */}
      {sharePayload && (
        <BibleShareModal
          bookName={sharePayload.bookName}
          chapter={sharePayload.chapter}
          verses={sharePayload.verses}
          onClose={() => setSharePayload(null)}
        />
      )}
    </div>
  );
}

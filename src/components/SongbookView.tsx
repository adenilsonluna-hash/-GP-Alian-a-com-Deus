import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  ExternalLink,
  FileEdit,
  Heart,
  ListChecks,
  ListMusic,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Music2,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  StickyNote,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { BUILTIN_SONGBOOK_ENTRIES } from '../data/songbookCatalog';
import { auth, googleProvider } from '../firebase';
import {
  SongbookCategory,
  SongbookEntry,
  SongbookMoment,
  SongbookUserData,
} from '../types/songbook';
import { ensureUserProfileDoc } from '../utils/bibleCloudSync';
import {
  deleteCloudCustomSong,
  deleteCloudSongbookFavorite,
  deleteCloudSongbookNote,
  saveCloudCustomSong,
  saveCloudSongbookFavorite,
  saveCloudSongbookNote,
  subscribeToCloudSongbookData,
} from '../utils/songbookCloudSync';
import {
  buildBananaCifrasUrl,
  buildCifraClubSearchUrl,
  buildYouTubeSearchUrl,
  clampSongbookFontSize,
  createCustomSongId,
  extractUniqueChords,
  filterAndSearchSongbook,
  formatSetlistForWhatsApp,
  formatSongForWhatsApp,
  getAllSongbookEntries,
  getEffectiveLyrics,
  getEffectiveSourceText,
  getSemitoneDiff,
  hasChordProTags,
  MUSICAL_KEYS,
  parseChordLineIntoWords,
  parseSongLyrics,
  sanitizeSongText,
  SONGBOOK_CATEGORY_META,
  SONGBOOK_FONT_MAX,
  SONGBOOK_FONT_MIN,
  SONGBOOK_LYRICS_MAX_LENGTH,
  SONGBOOK_MOMENT_LABELS,
  SONGBOOK_NOTE_MAX_LENGTH,
  songHasChords,
  stripChords,
  transposeChordPro,
  transposeKey,
} from '../utils/songbookMath';
import {
  loadLocalSongbookUserData,
  saveLocalSongbookUserData,
} from '../utils/songbookStorage';
import { AppThemeMode } from '../utils/theme';
import { SongbookCoverHero } from './SongbookCoverHero';
import { SongbookShareModal } from './SongbookShareModal';
import { TabDashboardSummary } from './TabDashboardSummary';

type SongbookSubTab = 'cover' | 'catalog' | 'reader' | 'setlist';
type SavedSection = 'setlist' | 'favorites' | 'notes' | 'custom';

interface SongbookViewProps {
  theme: AppThemeMode;
  onChangeTheme: (theme: AppThemeMode) => void;
  groupName?: string;
}

const CATEGORY_FILTER_OPTIONS: Array<{ id: 'all' | SongbookCategory; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'corinho-tradicional', label: 'Corinhos Evangélicos' },
  { id: 'cantico-biblico', label: 'Cânticos Bíblicos' },
  { id: 'meu-gp', label: 'Meus Corinhos' },
];

const MOMENT_OPTIONS: Array<{ id: 'all' | SongbookMoment; label: string }> = [
  { id: 'all', label: 'Todos os momentos' },
  { id: 'abertura', label: 'Abertura' },
  { id: 'adoracao', label: 'Adoração' },
  { id: 'celebracao', label: 'Celebração' },
  { id: 'comunhao', label: 'Comunhão' },
  { id: 'consagracao', label: 'Consagração' },
];

function ChordedLyricLine({ line, centered = false }: { line: string; centered?: boolean }) {
  const words = useMemo(() => parseChordLineIntoWords(line), [line]);
  const lineHasChords = useMemo(() => hasChordProTags(line), [line]);

  if (!lineHasChords) {
    return <p>{line}</p>;
  }

  return (
    <div
      className={`flex flex-wrap items-end gap-x-[0.28em] gap-y-2 pt-1.5 leading-[1.35] ${
        centered ? 'justify-center' : ''
      }`}
    >
      {words.map((wordSegments, wIdx) => (
        <span key={wIdx} className="inline-flex items-end whitespace-nowrap">
          {wordSegments.map((seg, sIdx) => (
            <span key={sIdx} className="inline-flex flex-col items-start justify-end">
              {seg.chord ? (
                <span
                  data-chord={seg.chord}
                  className="mb-0.5 pr-1 font-mono text-[0.72em] font-bold not-italic leading-none tracking-tight text-[#8c5d0b] select-none dark:text-[#f5dc8e]"
                >
                  {seg.chord}
                </span>
              ) : null}
              <span>{seg.text || '\u00A0'}</span>
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}

export function SongbookView({
  theme,
  onChangeTheme,
  groupName = 'GP Aliança com Deus',
}: SongbookViewProps) {
  const [userData, setUserData] = useState<SongbookUserData>(() => loadLocalSongbookUserData());
  const [activeTab, setActiveTab] = useState<SongbookSubTab>('cover');
  const [currentSongId, setCurrentSongId] = useState<string>(
    () => loadLocalSongbookUserData().preferences.lastSongId
  );

  // Catalog search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SongbookCategory>('all');
  const [momentFilter, setMomentFilter] = useState<'all' | SongbookMoment>('all');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Saved / Setlist section
  const [savedSection, setSavedSection] = useState<SavedSection>('setlist');

  // Modals, live chords transposition & presentation mode
  const [transposeSteps, setTransposeSteps] = useState(0);
  const [projectionMode, setProjectionMode] = useState(false);
  const [projectionFromSetlist, setProjectionFromSetlist] = useState(false);
  const [projectionShowChords, setProjectionShowChords] = useState(false);
  const [sharePayload, setSharePayload] = useState<{
    heading: string;
    eyebrow: string;
    text: string;
    chordedText?: string;
    defaultIncludeChords?: boolean;
  } | null>(null);

  // Note & Custom Key modal
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [customKeyDraft, setCustomKeyDraft] = useState('');

  // Custom GP Lyrics modal (for 2026 songs or custom edits)
  const [lyricsModalOpen, setLyricsModalOpen] = useState(false);
  const [lyricsDraft, setLyricsDraft] = useState('');

  // Add / Edit Custom Corinho modal
  const [newSongModalOpen, setNewSongModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newArtist, setNewArtist] = useState('');
  const [newKey, setNewKey] = useState('G');
  const [newMoment, setNewMoment] = useState<SongbookMoment>('adoracao');
  const [newBibleRef, setNewBibleRef] = useState('');
  const [newLyrics, setNewLyrics] = useState('');

  // Status feedback & Firebase Auth
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Persist localStorage on changes
  useEffect(() => {
    saveLocalSongbookUserData(userData);
  }, [userData]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  // Subscribe to cloud Firestore songbook data when signed in
  useEffect(() => {
    if (!firebaseUser?.uid) return;
    let unsubCloud: (() => void) | null = null;
    let cancelled = false;

    const initCloud = async () => {
      try {
        await ensureUserProfileDoc(firebaseUser);
        if (cancelled) return;
        unsubCloud = subscribeToCloudSongbookData(firebaseUser.uid, {
          onFavorites: (cloudFavs) => {
            setUserData((prev) => ({
              ...prev,
              favorites: { ...prev.favorites, ...cloudFavs },
            }));
          },
          onNotesAndLyrics: (cloudNotes, cloudLyrics) => {
            setUserData((prev) => ({
              ...prev,
              notes: { ...prev.notes, ...cloudNotes },
              customLyrics: { ...prev.customLyrics, ...cloudLyrics },
            }));
          },
          onCustomSongs: (cloudSongs) => {
            if (cloudSongs.length === 0) return;
            setUserData((prev) => {
              const byId = new Map<string, SongbookEntry>();
              for (const s of prev.customSongs) byId.set(s.id, s);
              for (const s of cloudSongs) byId.set(s.id, s);
              return { ...prev, customSongs: Array.from(byId.values()) };
            });
          },
          onError: () => {
            setSyncError('Não foi possível sincronizar o caderno de corinhos na nuvem agora.');
          },
        });
      } catch {
        setSyncError('Sincronização com a nuvem temporariamente indisponível.');
      }
    };

    initCloud();
    return () => {
      cancelled = true;
      if (unsubCloud) unsubCloud();
    };
  }, [firebaseUser]);

  const allSongs = useMemo(
    () => getAllSongbookEntries(userData.customSongs),
    [userData.customSongs]
  );

  const songsById = useMemo(() => {
    const map: Record<string, SongbookEntry> = {};
    for (const s of allSongs) map[s.id] = s;
    return map;
  }, [allSongs]);

  const currentSong = songsById[currentSongId] ?? allSongs[0];
  const currentNote = userData.notes[currentSong.id];
  const savedBaseKey = currentNote?.customKey?.trim() || currentSong.keySignature;
  const isCurrentFavorite = Boolean(userData.favorites[currentSong.id]);
  const isCurrentInSetlist = userData.setlistIds.includes(currentSong.id);

  // Sync initial transposition offset whenever the song or its saved custom GP key changes
  useEffect(() => {
    setTransposeSteps(getSemitoneDiff(currentSong.keySignature, savedBaseKey));
  }, [currentSong.id, currentSong.keySignature, savedBaseKey]);

  const activeKey = useMemo(
    () => transposeKey(currentSong.keySignature, transposeSteps),
    [currentSong.keySignature, transposeSteps]
  );

  const effectiveSourceText = useMemo(
    () => getEffectiveSourceText(currentSong, userData.customLyrics),
    [currentSong, userData.customLyrics]
  );

  const currentSongHasChords = useMemo(
    () => hasChordProTags(effectiveSourceText),
    [effectiveSourceText]
  );

  const transposedSourceText = useMemo(
    () =>
      currentSongHasChords
        ? transposeChordPro(effectiveSourceText, transposeSteps, activeKey)
        : effectiveSourceText,
    [currentSongHasChords, effectiveSourceText, transposeSteps, activeKey]
  );

  const effectiveLyrics = useMemo(
    () => (currentSongHasChords ? stripChords(transposedSourceText) : transposedSourceText),
    [currentSongHasChords, transposedSourceText]
  );

  const uniqueChords = useMemo(
    () => (currentSongHasChords ? extractUniqueChords(transposedSourceText) : []),
    [currentSongHasChords, transposedSourceText]
  );

  const effectiveShowChords = currentSongHasChords && userData.preferences.showChords;

  const parsedReaderStanzas = useMemo(
    () => parseSongLyrics(effectiveShowChords ? transposedSourceText : effectiveLyrics),
    [effectiveShowChords, transposedSourceText, effectiveLyrics]
  );

  const parsedProjectionStanzas = useMemo(
    () =>
      parseSongLyrics(
        projectionShowChords && currentSongHasChords ? transposedSourceText : effectiveLyrics
      ),
    [projectionShowChords, currentSongHasChords, transposedSourceText, effectiveLyrics]
  );

  const filteredMatches = useMemo(
    () =>
      filterAndSearchSongbook(
        allSongs,
        searchQuery,
        categoryFilter,
        momentFilter,
        userData.customLyrics
      ),
    [allSongs, searchQuery, categoryFilter, momentFilter, userData.customLyrics]
  );

  const setlistSongs = useMemo(
    () =>
      userData.setlistIds
        .map((id) => songsById[id])
        .filter((s): s is SongbookEntry => Boolean(s)),
    [userData.setlistIds, songsById]
  );

  // Ordered navigation list for Prev/Next in Reader and Projection
  const activeNavList = useMemo(() => {
    if (projectionMode && projectionFromSetlist && setlistSongs.length > 0) {
      return setlistSongs;
    }
    return allSongs;
  }, [projectionMode, projectionFromSetlist, setlistSongs, allSongs]);

  const currentNavIndex = activeNavList.findIndex((s) => s.id === currentSong.id);
  const prevSong = currentNavIndex > 0 ? activeNavList[currentNavIndex - 1] : null;
  const nextSong =
    currentNavIndex >= 0 && currentNavIndex < activeNavList.length - 1
      ? activeNavList[currentNavIndex + 1]
      : null;

  // Keyboard shortcuts in Projection Mode
  useEffect(() => {
    if (!projectionMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProjectionMode(false);
      if (event.key === 'ArrowRight' && nextSong) openSong(nextSong, false);
      if (event.key === 'ArrowLeft' && prevSong) openSong(prevSong, false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [projectionMode, prevSong, nextSong]);

  const flashSaved = (message: string) => {
    setSaveNotice(message);
    window.setTimeout(() => {
      setSaveNotice((curr) => (curr === message ? null : curr));
    }, 2600);
  };

  const openSong = (song: SongbookEntry, switchToReader: boolean = true) => {
    setCurrentSongId(song.id);
    setUserData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        lastSongId: song.id,
        updatedAt: new Date().toISOString(),
      },
    }));
    if (switchToReader) {
      setActiveTab('reader');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBrowseCategory = (cat: 'all' | SongbookCategory) => {
    setCategoryFilter(cat);
    setMomentFilter('all');
    setActiveTab('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdjustFontSize = (delta: number) => {
    setUserData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        fontSize: clampSongbookFontSize(prev.preferences.fontSize + delta),
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleSetShowChords = (showChords: boolean) => {
    setUserData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        showChords,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleTranspose = (delta: number) => {
    setTransposeSteps((prev) => {
      const next = prev + delta;
      if (next > 6) return next - 12;
      if (next < -6) return next + 12;
      return next;
    });
  };

  const handleToggleFavorite = async (song: SongbookEntry) => {
    const exists = Boolean(userData.favorites[song.id]);
    const nowIso = new Date().toISOString();

    setUserData((prev) => {
      const nextFavs = { ...prev.favorites };
      if (exists) {
        delete nextFavs[song.id];
      } else {
        nextFavs[song.id] = {
          songId: song.id,
          title: song.title,
          artist: song.artist,
          category: song.category,
          createdAt: nowIso,
        };
      }
      return { ...prev, favorites: nextFavs };
    });

    if (firebaseUser?.uid) {
      try {
        if (exists) {
          await deleteCloudSongbookFavorite(firebaseUser.uid, song.id);
        } else {
          await saveCloudSongbookFavorite(firebaseUser.uid, {
            songId: song.id,
            title: song.title,
            artist: song.artist,
            category: song.category,
          });
        }
      } catch {
        setSyncError('Erro ao sincronizar favorito na nuvem.');
      }
    }

    flashSaved(exists ? 'Removido dos favoritos' : `"${song.title}" favoritado`);
  };

  const handleToggleSetlist = (song: SongbookEntry) => {
    const exists = userData.setlistIds.includes(song.id);
    setUserData((prev) => ({
      ...prev,
      setlistIds: exists
        ? prev.setlistIds.filter((id) => id !== song.id)
        : [...prev.setlistIds, song.id],
    }));
    flashSaved(
      exists
        ? 'Removido do repertório do encontro'
        : `"${song.title}" adicionado ao repertório`
    );
  };

  const handleMoveSetlistItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= userData.setlistIds.length) return;
    setUserData((prev) => {
      const next = [...prev.setlistIds];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, setlistIds: next };
    });
  };

  const openNoteModal = () => {
    setNoteDraft(currentNote?.content ?? '');
    setCustomKeyDraft(activeKey || currentSong.keySignature);
    setNoteModalOpen(true);
  };

  const handleSaveNote = async (event: FormEvent) => {
    event.preventDefault();
    const cleanedContent = sanitizeSongText(noteDraft, SONGBOOK_NOTE_MAX_LENGTH);
    const cleanedKey = sanitizeSongText(customKeyDraft, 12);
    const existingLyrics = userData.customLyrics[currentSong.id]?.lyrics ?? '';

    const keyChanged = cleanedKey && cleanedKey !== currentSong.keySignature;

    if (!cleanedContent && !keyChanged) {
      setUserData((prev) => {
        const nextNotes = { ...prev.notes };
        delete nextNotes[currentSong.id];
        return { ...prev, notes: nextNotes };
      });
      if (firebaseUser?.uid && !existingLyrics) {
        try {
          await deleteCloudSongbookNote(firebaseUser.uid, currentSong.id);
        } catch {
          setSyncError('Erro ao atualizar nota na nuvem.');
        }
      }
      setNoteModalOpen(false);
      flashSaved('Nota removida');
      return;
    }

    const nowIso = new Date().toISOString();
    setUserData((prev) => ({
      ...prev,
      notes: {
        ...prev.notes,
        [currentSong.id]: {
          songId: currentSong.id,
          title: currentSong.title,
          customKey: cleanedKey || undefined,
          content: cleanedContent,
          updatedAt: nowIso,
        },
      },
    }));
    setNoteModalOpen(false);

    if (firebaseUser?.uid) {
      try {
        await saveCloudSongbookNote(firebaseUser.uid, {
          songId: currentSong.id,
          title: currentSong.title,
          customKey: cleanedKey,
          content: cleanedContent,
          customLyrics: existingLyrics,
        });
      } catch {
        setSyncError('Erro ao sincronizar anotação e tom na nuvem.');
      }
    }

    flashSaved('Tom e anotação salvos');
  };

  const openLyricsEditor = () => {
    setLyricsDraft(effectiveSourceText);
    setLyricsModalOpen(true);
  };

  const handleSaveCustomLyrics = async (event: FormEvent) => {
    event.preventDefault();
    const cleanedLyrics = sanitizeSongText(lyricsDraft, SONGBOOK_LYRICS_MAX_LENGTH);
    const nowIso = new Date().toISOString();

    setUserData((prev) => {
      const nextMap = { ...prev.customLyrics };
      if (cleanedLyrics) {
        nextMap[currentSong.id] = {
          songId: currentSong.id,
          lyrics: cleanedLyrics,
          updatedAt: nowIso,
        };
      } else {
        delete nextMap[currentSong.id];
      }
      return { ...prev, customLyrics: nextMap };
    });

    setLyricsModalOpen(false);

    if (firebaseUser?.uid) {
      try {
        const note = userData.notes[currentSong.id];
        if (!cleanedLyrics && !note?.content && !note?.customKey) {
          await deleteCloudSongbookNote(firebaseUser.uid, currentSong.id);
        } else {
          await saveCloudSongbookNote(firebaseUser.uid, {
            songId: currentSong.id,
            title: currentSong.title,
            customKey: note?.customKey ?? '',
            content: note?.content ?? '',
            customLyrics: cleanedLyrics,
          });
        }
      } catch {
        setSyncError('Erro ao sincronizar letra personalizada na nuvem.');
      }
    }

    flashSaved(
      cleanedLyrics ? 'Letra do GP salva para leitura e projeção' : 'Letra personalizada removida'
    );
  };

  const handleCreateCustomSong = async (event: FormEvent) => {
    event.preventDefault();
    const title = sanitizeSongText(newTitle, 140);
    const lyrics = sanitizeSongText(newLyrics, SONGBOOK_LYRICS_MAX_LENGTH);
    if (!title || !lyrics) return;

    const artist = sanitizeSongText(newArtist, 140) || `Repertório ${groupName}`;
    const bibleReference = sanitizeSongText(newBibleRef, 120) || undefined;
    const nowIso = new Date().toISOString();

    const created: SongbookEntry = {
      id: createCustomSongId(title),
      title,
      artist,
      category: 'meu-gp',
      moment: newMoment,
      keySignature: newKey || 'G',
      bibleReference,
      lyrics,
      isCustom: true,
      createdAt: nowIso,
    };

    setUserData((prev) => ({
      ...prev,
      customSongs: [created, ...prev.customSongs],
      preferences: {
        ...prev.preferences,
        lastSongId: created.id,
        updatedAt: nowIso,
      },
    }));

    setCurrentSongId(created.id);
    setNewTitle('');
    setNewArtist('');
    setNewKey('G');
    setNewMoment('adoracao');
    setNewBibleRef('');
    setNewLyrics('');
    setNewSongModalOpen(false);
    setActiveTab('reader');

    if (firebaseUser?.uid) {
      try {
        await saveCloudCustomSong(firebaseUser.uid, created);
      } catch {
        setSyncError('Erro ao sincronizar novo corinho na nuvem.');
      }
    }

    flashSaved(`Corinho "${created.title}" adicionado ao caderno`);
  };

  const handleDeleteCustomSong = async (songId: string) => {
    setUserData((prev) => ({
      ...prev,
      customSongs: prev.customSongs.filter((s) => s.id !== songId),
      setlistIds: prev.setlistIds.filter((id) => id !== songId),
    }));
    if (currentSongId === songId) {
      setCurrentSongId(BUILTIN_SONGBOOK_ENTRIES[0].id);
    }
    if (firebaseUser?.uid) {
      try {
        await deleteCloudCustomSong(firebaseUser.uid, songId);
      } catch {
        setSyncError('Erro ao remover corinho personalizado da nuvem.');
      }
    }
    flashSaved('Corinho personalizado removido');
  };

  const handleSignInGoogle = async () => {
    setAuthBusy(true);
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      flashSaved('Conta Google conectada');
    } catch {
      setSyncError('Não foi possível conectar com o Google agora.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOutGoogle = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      flashSaved('Desconectado da nuvem');
    } finally {
      setAuthBusy(false);
    }
  };

  const favoriteList = useMemo(
    () =>
      Object.values(userData.favorites).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')),
    [userData.favorites]
  );

  const noteList = useMemo(
    () =>
      Object.values(userData.notes).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')),
    [userData.notes]
  );

  const openShareCurrentSong = () => {
    const plainShare = formatSongForWhatsApp(
      currentSong,
      transposedSourceText,
      activeKey,
      groupName,
      false
    );
    const chordedShare = currentSongHasChords
      ? formatSongForWhatsApp(currentSong, transposedSourceText, activeKey, groupName, true)
      : undefined;

    setSharePayload({
      eyebrow: `${SONGBOOK_CATEGORY_META[currentSong.category].label} · Tom ${activeKey}`,
      heading: currentSong.title,
      text: plainShare,
      chordedText: chordedShare,
      defaultIncludeChords: effectiveShowChords,
    });
  };

  const openShareSetlist = () => {
    if (setlistSongs.length === 0) return;
    setSharePayload({
      eyebrow: `Repertório do Encontro · ${setlistSongs.length} ${setlistSongs.length === 1 ? 'louvor' : 'louvores'}`,
      heading: `Louvor · ${groupName}`,
      text: formatSetlistForWhatsApp(setlistSongs, userData.notes, groupName),
    });
  };

  const handleStartSetlistProjection = () => {
    if (setlistSongs.length === 0) return;
    openSong(setlistSongs[0], false);
    setProjectionFromSetlist(true);
    setProjectionMode(true);
  };

  const totalSavedBadge = setlistSongs.length + favoriteList.length + userData.customSongs.length;
  const traditionalCount = useMemo(
    () => allSongs.filter((song) => song.category === 'corinho-tradicional').length,
    [allSongs]
  );
  const biblicalCount = useMemo(
    () => allSongs.filter((song) => song.category === 'cantico-biblico').length,
    [allSongs]
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 px-4 pb-16 pt-2 sm:px-6">
      {/* Top KPI Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo do Caderno de Corinhos"
        testId="songbook-kpi-summary"
        items={[
          {
            id: 'total-songs',
            label: 'Acervo cifrado',
            value: allSongs.length,
            subtext:
              userData.customSongs.length > 0
                ? `Inclui ${userData.customSongs.length} do GP`
                : '100% com cifras e transposição',
            tone: 'gold',
          },
          {
            id: 'corinhos-count',
            label: 'Corinhos Evangélicos',
            value: traditionalCount,
            subtext: 'Letra e cifra completa',
            tone: 'amber',
          },
          {
            id: 'biblicos-count',
            label: 'Cânticos Bíblicos',
            value: biblicalCount,
            subtext: 'Salmos e Escrituras',
            tone: 'emerald',
          },
          {
            id: 'setlist-count',
            label: 'Repertório do GP',
            value: setlistSongs.length,
            subtext:
              setlistSongs.length === 1
                ? '1 música na escala'
                : `${setlistSongs.length} músicas na escala`,
            tone: 'neutral',
          },
        ]}
      />

      {/* Top Navigation Tabs + Actions */}
      <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-2.5 sm:px-3.5">
        <nav
          aria-label="Seções do Caderno de Corinhos"
          className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
        >
          {(
            [
              { id: 'cover', label: 'Capa', icon: BookOpen },
              { id: 'catalog', label: 'Acervo Cifrado', icon: ListMusic },
              { id: 'reader', label: 'Leitura', icon: Music2 },
              {
                id: 'setlist',
                label: `Repertório (${totalSavedBadge})`,
                icon: ListChecks,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`songbook-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                    : 'text-[#4b4234] hover:bg-[#f3ede0] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:bg-[#14120c] dark:hover:text-[#f5dc8e]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          <button
            type="button"
            data-testid="songbook-new-song-btn"
            onClick={() => setNewSongModalOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Novo Corinho</span>
          </button>

          <button
            type="button"
            data-testid="songbook-theme-toggle"
            onClick={() => onChangeTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3 py-1.5 text-xs font-medium text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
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
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-[#166534] dark:text-[#72e0a1]">
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="max-w-[120px] truncate">
                  {firebaseUser.displayName || firebaseUser.email}
                </span>
              </span>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignOutGoogle}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 py-1.5 text-xs font-medium text-[#5a5143] hover:border-[#b45309] hover:text-[#b45309] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={handleSignInGoogle}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white px-3 py-1.5 text-xs font-medium text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-[#faf7f0] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sincronizar</span>
            </button>
          )}
        </div>
      </div>

      {saveNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-2 text-xs font-medium text-[#166534] dark:border-[#1e5c37] dark:bg-[#071a0f] dark:text-[#72e0a1]"
        >
          <span>{saveNotice}</span>
          <button
            type="button"
            onClick={() => setSaveNotice(null)}
            aria-label="Fechar aviso"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {syncError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-[#5e4716] dark:bg-[#1a1306] dark:text-[#f5dc8e]"
        >
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            className="underline hover:no-underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* ==================== TAB 1: COVER ==================== */}
      {activeTab === 'cover' && (
        <SongbookCoverHero
          theme={theme}
          onChangeTheme={onChangeTheme}
          totalCount={allSongs.length}
          customCount={userData.customSongs.length}
          onBrowseCategory={handleBrowseCategory}
          onOpenSong={(song) => openSong(song, true)}
          onOpenNewSongModal={() => setNewSongModalOpen(true)}
        />
      )}

      {/* ==================== TAB 2: ACERVO CIFRADO ==================== */}
      {activeTab === 'catalog' && (
        <section className="space-y-4">
          <div className="gp-card space-y-4 rounded-2xl border p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[240px] flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c715e] dark:text-[#a69d88]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  data-testid="songbook-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por título, tom (ex: G, Dm), Salmo ou trecho da letra..."
                  aria-label="Pesquisar no Acervo Cifrado do Caderno de Corinhos"
                  className="min-h-[44px] w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] pl-10 pr-10 text-sm text-[#1c1812] placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#8f856e] dark:focus:border-[#d9b24c] dark:focus:bg-[#0d0b08]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#7c715e] hover:text-[#1c1812] dark:text-[#a69d88] dark:hover:text-[#f5dc8e]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <p className="text-xs text-[#5a5143] tabular-nums dark:text-[#a69d88]">
                {filteredMatches.length}{' '}
                {filteredMatches.length === 1 ? 'louvor encontrado' : 'louvores encontrados'}
              </p>
            </div>

            {/* Category & Moment Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Filtrar por categoria do caderno"
                className="flex flex-wrap items-center gap-1.5"
              >
                {CATEGORY_FILTER_OPTIONS.map((opt) => {
                  const active = categoryFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`songbook-cat-${opt.id}`}
                      onClick={() => setCategoryFilter(opt.id)}
                      className={`min-h-[36px] whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                          : 'border-[#e3d7be] bg-[#faf7f0] text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#2a210d] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 text-xs text-[#5a5143] dark:text-[#a69d88]">
                <span className="whitespace-nowrap">Momento:</span>
                <select
                  data-testid="songbook-moment-select"
                  value={momentFilter}
                  onChange={(e) => setMomentFilter(e.target.value as 'all' | SongbookMoment)}
                  className="min-h-[36px] rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-2.5 py-1 text-xs font-medium text-[#1c1812] focus:border-[#9a6f18] focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  {MOMENT_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {filteredMatches.length === 0 ? (
            <div className="gp-card rounded-2xl border p-10 text-center">
              <p className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                Nenhum louvor encontrado com estes filtros
              </p>
              <p className="mt-2 text-sm text-[#5a5143] dark:text-[#a69d88]">
                Limpe a busca ou cadastre um novo corinho do seu GP agora mesmo.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                    setMomentFilter('all');
                  }}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-[#cbb78c] px-4 py-2 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
                >
                  Limpar filtros
                </button>
                <button
                  type="button"
                  onClick={() => setNewSongModalOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Adicionar corinho do GP</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="gp-card overflow-hidden rounded-2xl border">
              <div className="divide-y divide-[#ebe2cf] dark:divide-[#20190a]">
                {filteredMatches.map(({ song, matchKind, snippet }) => {
                  const isFav = Boolean(userData.favorites[song.id]);
                  const inSetlist = userData.setlistIds.includes(song.id);
                  const customKey = userData.notes[song.id]?.customKey?.trim() || song.keySignature;
                  const hasChords = songHasChords(song, userData.customLyrics);
                  const hasLyrics = Boolean(getEffectiveLyrics(song, userData.customLyrics));

                  return (
                    <div
                      key={song.id}
                      data-testid={`songbook-row-${song.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#faf7f0] sm:flex-nowrap sm:px-5 dark:hover:bg-[#0c0a06]"
                    >
                      <button
                        type="button"
                        onClick={() => openSong(song, true)}
                        className="flex min-w-0 flex-1 items-start gap-3.5 text-left"
                      >
                        <div className="mt-0.5 w-14 shrink-0 font-mono text-xs font-semibold text-[#8c6416] tabular-nums dark:text-[#d9b24c]">
                          Tom {customKey}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <p className="font-serif-display text-base font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                              {song.title}
                            </p>
                            <span className="text-xs text-[#6f6452] dark:text-[#a69d88]">
                              · {song.artist}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#7c715e] dark:text-[#9c927d]">
                            {SONGBOOK_CATEGORY_META[song.category].shortLabel} ·{' '}
                            {SONGBOOK_MOMENT_LABELS[song.moment]} · Tom {customKey}
                            {song.bibleReference ? ` · ${song.bibleReference}` : ''}
                            {hasChords
                              ? ' · Com cifra'
                              : hasLyrics
                                ? ' · Letra pronta'
                                : ' · YouTube e Cifra'}
                          </p>
                          <p className="mt-1 truncate text-xs text-[#5a5143] dark:text-[#b7ae96]">
                            {matchKind === 'lyrics' ? `“… ${snippet} …”` : snippet}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`songbook-row-setlist-${song.id}`}
                          onClick={() => handleToggleSetlist(song)}
                          aria-pressed={inSetlist}
                          className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                            inSetlist
                              ? 'border-[#166534] bg-emerald-50 text-[#166534] dark:border-[#22c55e]/60 dark:bg-emerald-950/50 dark:text-[#72e0a1]'
                              : 'border-[#dfd2b5] bg-white text-[#5a5143] hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                          }`}
                        >
                          {inSetlist ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>No repertório</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Repertório</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(song)}
                          aria-label={
                            isFav
                              ? `Remover ${song.title} dos favoritos`
                              : `Favoritar ${song.title}`
                          }
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                            isFav
                              ? 'border-[#d9b24c] bg-amber-50 text-[#9a6f18] dark:border-[#d9b24c]/70 dark:bg-[#1f1809] dark:text-[#f5dc8e]'
                              : 'border-transparent text-[#8a7d68] hover:border-[#dfd2b5] hover:text-[#9a6f18] dark:text-[#7a715c] dark:hover:border-[#3a2d10] dark:hover:text-[#d9b24c]'
                          }`}
                        >
                          <Heart
                            className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ==================== TAB 3: READER & WORSHIP SHEET ==================== */}
      {activeTab === 'reader' && (
        <section className="space-y-4">
          {/* Flush Sticky Reader Toolbar (sticky on desktop, static on mobile for full lyric space) */}
          <div className="gp-card rounded-xl border bg-white/97 p-2.5 shadow-sm backdrop-blur-md lg:sticky lg:top-0 lg:z-20 dark:bg-black/97 dark:shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Left: Prev/Next + Catalog return + Chords Mode + Live Transposition */}
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] dark:border-[#3a2d10] dark:bg-black">
                  <button
                    type="button"
                    data-testid="songbook-prev-btn"
                    disabled={!prevSong}
                    onClick={() => prevSong && openSong(prevSong, false)}
                    aria-label="Louvor anterior"
                    className="flex h-9 w-8 items-center justify-center rounded-l-lg text-[#4b4234] transition-colors hover:text-[#7a540e] disabled:opacity-35 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    className="flex h-9 items-center gap-1 border-x border-[#dfd2b5] px-2 text-xs font-medium text-[#4b4234] hover:text-[#7a540e] dark:border-[#3a2d10] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <ListMusic className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span>Acervo</span>
                  </button>
                  <button
                    type="button"
                    data-testid="songbook-next-btn"
                    disabled={!nextSong}
                    onClick={() => nextSong && openSong(nextSong, false)}
                    aria-label="Próximo louvor"
                    className="flex h-9 w-8 items-center justify-center rounded-r-lg text-[#4b4234] transition-colors hover:text-[#7a540e] disabled:opacity-35 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {currentSongHasChords && (
                  <>
                    <div
                      role="group"
                      aria-label="Exibição de cifras ou somente letra"
                      className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] p-0.5 dark:border-[#3a2d10] dark:bg-black"
                    >
                      <button
                        type="button"
                        data-testid="songbook-mode-chords-btn"
                        aria-pressed={effectiveShowChords}
                        onClick={() => handleSetShowChords(true)}
                        className={`min-h-[30px] whitespace-nowrap rounded-md px-2 text-xs font-semibold transition-colors ${
                          effectiveShowChords
                            ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                            : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                        }`}
                      >
                        Com Cifras
                      </button>
                      <button
                        type="button"
                        data-testid="songbook-mode-lyrics-btn"
                        aria-pressed={!effectiveShowChords}
                        onClick={() => handleSetShowChords(false)}
                        className={`min-h-[30px] whitespace-nowrap rounded-md px-2 text-xs font-semibold transition-colors ${
                          !effectiveShowChords
                            ? 'bg-[#9a6f18] text-white dark:bg-[#d9b24c] dark:text-black'
                            : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                        }`}
                      >
                        Só Letra
                      </button>
                    </div>

                    {effectiveShowChords && (
                      <div
                        role="group"
                        aria-label="Transpor tom da cifra"
                        className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] dark:border-[#3a2d10] dark:bg-black"
                      >
                        <button
                          type="button"
                          data-testid="songbook-transpose-down"
                          onClick={() => handleTranspose(-1)}
                          aria-label="Descer meio tom"
                          className="flex h-9 items-center px-2 font-mono text-xs font-semibold text-[#4b4234] hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                        >
                          −½
                        </button>
                        <span
                          data-testid="songbook-active-key"
                          className="border-x border-[#dfd2b5] px-2 font-mono text-xs font-bold text-[#7a540e] tabular-nums dark:border-[#3a2d10] dark:text-[#f5dc8e]"
                        >
                          Tom {activeKey}
                        </span>
                        <button
                          type="button"
                          data-testid="songbook-transpose-up"
                          onClick={() => handleTranspose(1)}
                          aria-label="Subir meio tom"
                          className="flex h-9 items-center px-2 font-mono text-xs font-semibold text-[#4b4234] hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                        >
                          +½
                        </button>
                        {transposeSteps !== 0 && (
                          <button
                            type="button"
                            data-testid="songbook-transpose-reset"
                            onClick={() => setTransposeSteps(0)}
                            aria-label={`Voltar ao tom original ${currentSong.keySignature}`}
                            title={`Voltar ao tom original (${currentSong.keySignature})`}
                            className="flex h-9 w-7 items-center justify-center border-l border-[#dfd2b5] text-[#8c6416] hover:text-[#1c1812] dark:border-[#3a2d10] dark:text-[#d9b24c] dark:hover:text-[#f5dc8e]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Right: Font + Setlist + Favorite + Note/Tom + Projection + Share */}
              <div className="flex flex-wrap items-center gap-1.5">
                <div
                  role="group"
                  aria-label="Ajustar tamanho da fonte"
                  className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] dark:border-[#3a2d10] dark:bg-black"
                >
                  <button
                    type="button"
                    data-testid="songbook-font-decrease"
                    disabled={userData.preferences.fontSize <= SONGBOOK_FONT_MIN}
                    onClick={() => handleAdjustFontSize(-2)}
                    aria-label="Diminuir tamanho da fonte"
                    className="flex h-9 items-center gap-0.5 rounded-l-lg px-2 text-xs font-semibold text-[#4b4234] hover:text-[#7a540e] disabled:opacity-35 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                    <span>A</span>
                  </button>
                  <span className="border-x border-[#dfd2b5] px-1.5 text-xs font-semibold text-[#7a540e] tabular-nums dark:border-[#3a2d10] dark:text-[#f5dc8e]">
                    {userData.preferences.fontSize}
                  </span>
                  <button
                    type="button"
                    data-testid="songbook-font-increase"
                    disabled={userData.preferences.fontSize >= SONGBOOK_FONT_MAX}
                    onClick={() => handleAdjustFontSize(2)}
                    aria-label="Aumentar tamanho da fonte"
                    className="flex h-9 items-center gap-0.5 rounded-r-lg px-2 text-xs font-semibold text-[#4b4234] hover:text-[#7a540e] disabled:opacity-35 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>A</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="songbook-reader-setlist-btn"
                  onClick={() => handleToggleSetlist(currentSong)}
                  aria-pressed={isCurrentInSetlist}
                  className={`inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                    isCurrentInSetlist
                      ? 'border-[#166534] bg-emerald-50 text-[#166534] dark:border-[#22c55e]/60 dark:bg-emerald-950/50 dark:text-[#72e0a1]'
                      : 'border-[#dfd2b5] bg-white text-[#4b4234] hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
                  }`}
                >
                  {isCurrentInSetlist ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isCurrentInSetlist ? 'Na Escala' : 'Repertório'}</span>
                </button>

                <button
                  type="button"
                  data-testid="songbook-reader-favorite-btn"
                  onClick={() => handleToggleFavorite(currentSong)}
                  aria-pressed={isCurrentFavorite}
                  aria-label={isCurrentFavorite ? 'Remover dos favoritos' : 'Favoritar louvor'}
                  title={isCurrentFavorite ? 'Favorito' : 'Favoritar'}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                    isCurrentFavorite
                      ? 'border-[#d9b24c] bg-amber-50 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1f1809] dark:text-[#f5dc8e]'
                      : 'border-[#dfd2b5] bg-white text-[#4b4234] hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${isCurrentFavorite ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  data-testid="songbook-reader-note-btn"
                  onClick={openNoteModal}
                  className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-2.5 text-xs font-medium text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <StickyNote className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Nota</span>
                </button>

                {effectiveLyrics && (
                  <button
                    type="button"
                    data-testid="songbook-reader-projection-btn"
                    onClick={() => {
                      setProjectionFromSetlist(false);
                      setProjectionMode(true);
                    }}
                    className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-2.5 text-xs font-medium text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                    <span>Projeção</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="songbook-reader-share-btn"
                  onClick={openShareCurrentSong}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Compartilhar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Editorial Lyric / Worship Sheet */}
          <article
            data-testid="songbook-reader-sheet"
            className="gp-card rounded-2xl border px-5 py-8 sm:px-10 sm:py-10"
          >
            <div className="mx-auto max-w-[66ch]">
              <header className="border-b border-[#e5dac2] pb-6 text-center dark:border-[#2a210d]">
                <p className="text-xs font-semibold tracking-[0.16em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                  {SONGBOOK_CATEGORY_META[currentSong.category].label} ·{' '}
                  {SONGBOOK_MOMENT_LABELS[currentSong.moment]}
                </p>
                <h2
                  data-testid="songbook-reader-title"
                  className="font-serif-display mt-2 text-balance text-3xl font-bold text-[#1c1812] sm:text-4xl dark:text-[#f5dc8e]"
                >
                  {currentSong.title}
                </h2>
                <p className="mt-2 text-sm font-medium text-[#5a5143] dark:text-[#c8bfa8]">
                  {currentSong.artist}
                </p>
                <p className="mt-2 text-xs text-[#6f6452] tabular-nums dark:text-[#a69d88]">
                  Tom: <strong className="text-[#7a540e] dark:text-[#f5dc8e]">{activeKey}</strong>
                  {transposeSteps !== 0 ? ` (original: ${currentSong.keySignature})` : ''}
                  {currentSong.rhythmLabel ? ` · ${currentSong.rhythmLabel}` : ''}
                  {currentSong.bibleReference ? ` · ${currentSong.bibleReference}` : ''}
                </p>
              </header>

              {/* Official Audio & Chord Resource Strip */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <a
                  href={buildYouTubeSearchUrl(currentSong.title, currentSong.artist)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3.5 py-1.5 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-[#0b0905] dark:text-[#e5decb] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <Play className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Ouvir no YouTube</span>
                  <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                </a>

                <a
                  href={buildBananaCifrasUrl(currentSong)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="songbook-bananacifras-link"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3.5 py-1.5 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-[#0b0905] dark:text-[#e5decb] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <Music2 className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>BananaCifras</span>
                  <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                </a>

                <a
                  href={buildCifraClubSearchUrl(currentSong.title, currentSong.artist)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-3.5 py-1.5 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-[#0b0905] dark:text-[#e5decb] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <Music2 className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Cifra Club</span>
                  <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  data-testid="songbook-edit-gp-lyrics-btn"
                  onClick={openLyricsEditor}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#cbb78c] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-[#faf7f0] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                >
                  <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {userData.customLyrics[currentSong.id]
                      ? 'Editar cifra / letra'
                      : 'Personalizar cifra / letra'}
                  </span>
                </button>
              </div>

              {/* Quiet Architectural Chords Summary Strip */}
              {effectiveShowChords && uniqueChords.length > 0 && (
                <div
                  data-testid="songbook-chords-summary"
                  className="mt-5 flex flex-wrap items-baseline justify-between gap-2 border-y border-[#e5dac2] py-3 text-xs dark:border-[#2a210d]"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-[11px] font-semibold tracking-wider text-[#8c6416] uppercase dark:text-[#d9b24c]">
                      Acordes ({activeKey}):
                    </span>
                    <span className="font-mono font-bold tracking-tight text-[#1c1812] dark:text-[#f5dc8e]">
                      {uniqueChords.join('  ·  ')}
                    </span>
                  </div>
                  {transposeSteps !== 0 && (
                    <button
                      type="button"
                      onClick={() => setTransposeSteps(0)}
                      className="text-[11px] font-semibold text-[#8c6416] underline hover:no-underline dark:text-[#d9b24c]"
                    >
                      Restaurar tom {currentSong.keySignature}
                    </button>
                  )}
                </div>
              )}

              {/* Liturgical & Personal Note Banners */}
              {currentSong.liturgicalNote && (
                <div className="mt-5 rounded-xl border border-[#e5dac2] bg-[#faf7f0]/80 px-4 py-3 text-xs leading-relaxed text-[#4b4234] dark:border-[#2a210d] dark:bg-[#0a0905] dark:text-[#c8bfa8]">
                  <span className="font-semibold text-[#7a540e] dark:text-[#d9b24c]">
                    Sugestão para o GP:{' '}
                  </span>
                  {currentSong.liturgicalNote}
                </div>
              )}

              {currentNote?.content && (
                <div className="mt-4 rounded-xl border border-[#dfd2b5] bg-[#faf7f0] px-4 py-3.5 dark:border-[#3a2d10] dark:bg-[#0c0a05]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold tracking-wider text-[#8c6416] uppercase dark:text-[#d9b24c]">
                      Anotação da equipe de louvor · Tom {activeKey}
                    </p>
                    <button
                      type="button"
                      onClick={openNoteModal}
                      className="text-xs font-medium text-[#7a540e] underline hover:no-underline dark:text-[#f5dc8e]"
                    >
                      Editar
                    </button>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#372f23] dark:text-[#e5decb]">
                    {currentNote.content}
                  </p>
                </div>
              )}

              {/* Lyrics & Chords Body OR Licensed-Notice Worship Sheet for 2026 Hits */}
              {parsedReaderStanzas.length > 0 ? (
                <div
                  data-testid="songbook-lyrics-body"
                  className="mt-8 space-y-7"
                  style={{
                    fontSize: `${userData.preferences.fontSize}px`,
                    lineHeight: effectiveShowChords ? 1.55 : 1.75,
                  }}
                >
                  {parsedReaderStanzas.map((stanza, idx) =>
                    stanza.type === 'chorus' || stanza.type === 'bridge' ? (
                      <div
                        key={`${stanza.type}-${idx}`}
                        data-testid={`songbook-stanza-${stanza.type}`}
                        className="rounded-xl border border-[#e0cfa9] bg-[#faf6ec] px-5 py-4 sm:px-6 sm:py-5 dark:border-[#3d3012] dark:bg-[#0d0a04]"
                      >
                        <p className="mb-2 text-[11px] font-semibold tracking-[0.18em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                          {stanza.type === 'chorus' ? 'Coro' : 'Ponte'}
                        </p>
                        <div className="space-y-2 font-medium italic text-[#231d14] dark:text-[#f5e7be]">
                          {stanza.lines.map((line, lineIdx) =>
                            effectiveShowChords ? (
                              <ChordedLyricLine key={lineIdx} line={line} />
                            ) : (
                              <p key={lineIdx}>{line}</p>
                            )
                          )}
                        </div>
                      </div>
                    ) : (
                      <div
                        key={`verse-${idx}`}
                        data-testid={`songbook-stanza-${stanza.number ?? idx + 1}`}
                        className="flex items-start gap-4"
                      >
                        <span
                          className={`w-6 shrink-0 font-mono text-xs font-semibold text-[#8c6416] tabular-nums dark:text-[#d9b24c] ${
                            effectiveShowChords ? 'mt-5' : 'mt-1.5'
                          }`}
                        >
                          {stanza.number}
                        </span>
                        <div className="min-w-0 flex-1 space-y-2 text-[#1c1812] dark:text-[#f3ede0]">
                          {stanza.lines.map((line, lineIdx) =>
                            effectiveShowChords ? (
                              <ChordedLyricLine key={lineIdx} line={line} />
                            ) : (
                              <p key={lineIdx}>{line}</p>
                            )
                          )}
                        </div>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div
                  data-testid="songbook-empty-sheet"
                  className="mt-8 rounded-2xl border border-[#e0cfa9] bg-[#faf7f0] p-6 text-center sm:p-8 dark:border-[#3d3012] dark:bg-[#0a0804]"
                >
                  <p className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                    Adicione a cifra e letra deste louvor
                  </p>
                  <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#4b4234] dark:text-[#c8bfa8]">
                    Cole abaixo a letra cifrada com acordes entre colchetes (ex.: [G], [D/F#], [Em])
                    para tocar com transposição automática e projetar nas reuniões do grupo.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      data-testid="songbook-paste-lyrics-cta"
                      onClick={openLyricsEditor}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#9a6f18] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                    >
                      <FileEdit className="h-4 w-4" aria-hidden="true" />
                      <span>Colar letra ou cifra usada pelo GP</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom Navigation */}
              <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5dac2] pt-6 dark:border-[#2a210d]">
                <button
                  type="button"
                  disabled={!prevSong}
                  onClick={() => prevSong && openSong(prevSong, true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-[#faf7f0] px-4 py-2 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] disabled:opacity-40 dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span className="max-w-[180px] truncate">
                    {prevSong ? prevSong.title : 'Início do caderno'}
                  </span>
                </button>

                {currentSong.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomSong(currentSong.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Excluir corinho</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!nextSong}
                  onClick={() => nextSong && openSong(nextSong, true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-[#faf7f0] px-4 py-2 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] disabled:opacity-40 dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <span className="max-w-[180px] truncate">
                    {nextSong ? nextSong.title : 'Fim do caderno'}
                  </span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </footer>
            </div>
          </article>
        </section>
      )}

      {/* ==================== TAB 4: REPERTÓRIO, FAVORITOS & MEUS CORINHOS ==================== */}
      {activeTab === 'setlist' && (
        <section className="space-y-4">
          <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#f3ede0] p-1 dark:bg-[#100e09]">
              {(
                [
                  { id: 'setlist', label: `Repertório (${setlistSongs.length})` },
                  { id: 'favorites', label: `Favoritos (${favoriteList.length})` },
                  { id: 'notes', label: `Tons e Notas (${noteList.length})` },
                  { id: 'custom', label: `Meus Corinhos (${userData.customSongs.length})` },
                ] as const
              ).map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  data-testid={`songbook-saved-tab-${sec.id}`}
                  onClick={() => setSavedSection(sec.id)}
                  className={`min-h-[36px] whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    savedSection === sec.id
                      ? 'bg-white text-[#7a540e] shadow-xs dark:bg-[#d9b24c] dark:text-black'
                      : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>

            {savedSection === 'setlist' && setlistSongs.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="songbook-project-setlist-btn"
                  onClick={handleStartSetlistProjection}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Projetar Repertório</span>
                </button>
                <button
                  type="button"
                  data-testid="songbook-share-setlist-btn"
                  onClick={openShareSetlist}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enviar no WhatsApp</span>
                </button>
              </div>
            )}
          </div>

          {savedSection === 'setlist' &&
            (setlistSongs.length === 0 ? (
              <div className="gp-card rounded-2xl border p-10 text-center">
                <p className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Monte o repertório do próximo encontro
                </p>
                <p className="mt-2 text-sm text-[#5a5143] dark:text-[#a69d88]">
                  Clique em “+ Repertório” em qualquer corinho ou cântico cifrado para montar a
                  sequência da noite e compartilhar no WhatsApp do grupo.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('catalog')}
                  className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black"
                >
                  <ListMusic className="h-4 w-4" aria-hidden="true" />
                  <span>Escolher louvores</span>
                </button>
              </div>
            ) : (
              <div className="gp-card overflow-hidden rounded-2xl border">
                <div className="divide-y divide-[#ebe2cf] dark:divide-[#20190a]">
                  {setlistSongs.map((song, idx) => {
                    const key = userData.notes[song.id]?.customKey?.trim() || song.keySignature;
                    return (
                      <div
                        key={song.id}
                        data-testid={`songbook-setlist-item-${song.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                      >
                        <button
                          type="button"
                          onClick={() => openSong(song, true)}
                          className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#dfd2b5] bg-[#faf7f0] font-mono text-xs font-bold text-[#7a540e] tabular-nums dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e]">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-serif-display truncate text-base font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                              {song.title}
                            </p>
                            <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">
                              {song.artist} · Tom {key} · {SONGBOOK_MOMENT_LABELS[song.moment]}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveSetlistItem(idx, -1)}
                            aria-label="Subir na ordem"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] hover:border-[#9a6f18] disabled:opacity-35 dark:border-[#3a2d10] dark:text-[#c8bfa8]"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === setlistSongs.length - 1}
                            onClick={() => handleMoveSetlistItem(idx, 1)}
                            aria-label="Descer na ordem"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] hover:border-[#9a6f18] disabled:opacity-35 dark:border-[#3a2d10] dark:text-[#c8bfa8]"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSetlist(song)}
                            aria-label={`Remover ${song.title} do repertório`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#8a7d68] hover:border-red-200 hover:text-red-700 dark:text-[#9c927d] dark:hover:border-red-900 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

          {savedSection === 'favorites' &&
            (favoriteList.length === 0 ? (
              <div className="gp-card rounded-2xl border p-10 text-center">
                <p className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Nenhum louvor favoritado ainda
                </p>
                <p className="mt-2 text-sm text-[#5a5143] dark:text-[#a69d88]">
                  Toque no coração em qualquer corinho cifrado para manter seus preferidos sempre à
                  mão.
                </p>
              </div>
            ) : (
              <div className="gp-card divide-y divide-[#ebe2cf] overflow-hidden rounded-2xl border dark:divide-[#20190a]">
                {favoriteList.map((fav) => {
                  const song = songsById[fav.songId];
                  if (!song) return null;
                  return (
                    <div
                      key={fav.songId}
                      className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                    >
                      <button
                        type="button"
                        onClick={() => openSong(song, true)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="font-serif-display text-base font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                          {song.title}
                        </p>
                        <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">
                          {song.artist} · {SONGBOOK_CATEGORY_META[song.category].label}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(song)}
                        aria-label={`Remover ${song.title} dos favoritos`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9a6f18] hover:bg-amber-50 dark:text-[#f5dc8e] dark:hover:bg-[#1f1809]"
                      >
                        <Heart className="h-4 w-4 fill-current" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}

          {savedSection === 'notes' &&
            (noteList.length === 0 ? (
              <div className="gp-card rounded-2xl border p-10 text-center">
                <p className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Nenhuma anotação de tom ou observação salva
                </p>
                <p className="mt-2 text-sm text-[#5a5143] dark:text-[#a69d88]">
                  Abra qualquer louvor e clique em “Tom / Nota” para registrar o tom do violão,
                  capotraste ou observações da equipe de louvor.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {noteList.map((note) => {
                  const song = songsById[note.songId];
                  return (
                    <div
                      key={note.songId}
                      className="gp-card flex flex-col justify-between rounded-xl border p-4"
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="font-serif-display text-base font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                            {note.title}
                          </p>
                          {note.customKey && (
                            <span className="font-mono text-xs font-semibold text-[#6f6452] dark:text-[#c8bfa8]">
                              Tom {note.customKey}
                            </span>
                          )}
                        </div>
                        {note.content && (
                          <p className="mt-2 whitespace-pre-wrap text-sm text-[#372f23] dark:text-[#e5decb]">
                            {note.content}
                          </p>
                        )}
                      </div>
                      {song && (
                        <button
                          type="button"
                          onClick={() => openSong(song, true)}
                          className="mt-3 self-start text-xs font-semibold text-[#8c6416] hover:underline dark:text-[#d9b24c]"
                        >
                          Abrir louvor →
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}

          {savedSection === 'custom' &&
            (userData.customSongs.length === 0 ? (
              <div className="gp-card rounded-2xl border p-10 text-center">
                <p className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Nenhum corinho personalizado cadastrado
                </p>
                <p className="mt-2 text-sm text-[#5a5143] dark:text-[#a69d88]">
                  Adicione os corinhos e músicas próprias que o {groupName} costuma cantar nos
                  encontros.
                </p>
                <button
                  type="button"
                  onClick={() => setNewSongModalOpen(true)}
                  className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Adicionar primeiro corinho</span>
                </button>
              </div>
            ) : (
              <div className="gp-card divide-y divide-[#ebe2cf] overflow-hidden rounded-2xl border dark:divide-[#20190a]">
                {userData.customSongs.map((song) => (
                  <div
                    key={song.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                  >
                    <button
                      type="button"
                      onClick={() => openSong(song, true)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="font-serif-display text-base font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                        {song.title}
                      </p>
                      <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">
                        {song.artist} · Tom {song.keySignature} · {SONGBOOK_MOMENT_LABELS[song.moment]}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomSong(song.id)}
                      aria-label={`Excluir ${song.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8a7d68] hover:bg-red-50 hover:text-red-700 dark:text-[#a69d88] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ))}
        </section>
      )}

      {/* ==================== MODAL: NOTE & CUSTOM MUSICAL KEY ==================== */}
      {noteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs dark:bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-label={`Anotação e tom de ${currentSong.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setNoteModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveNote}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-2xl dark:border-[#4a3a14] dark:bg-[#080808]"
          >
            <div className="flex items-center justify-between border-b border-[#e5dac2] px-5 py-4 dark:border-[#2a210d]">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider text-[#8c6416] uppercase dark:text-[#d9b24c]">
                  Tom e Anotação do Louvor
                </p>
                <h3 className="font-serif-display truncate text-xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
                  {currentSong.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                aria-label="Fechar"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] dark:border-[#3a2d10] dark:text-[#c8bfa8]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label
                  htmlFor="songbook-custom-key"
                  className="mb-1.5 block text-xs font-semibold text-[#4b4234] dark:text-[#c8bfa8]"
                >
                  Tom usado no GP (original: {currentSong.keySignature})
                </label>
                <select
                  id="songbook-custom-key"
                  data-testid="songbook-custom-key-select"
                  value={customKeyDraft}
                  onChange={(e) => setCustomKeyDraft(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] px-3 text-sm font-medium text-[#1c1812] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  {MUSICAL_KEYS.map((k) => (
                    <option key={k} value={k}>
                      Tom {k}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="songbook-note-textarea"
                  className="mb-1.5 block text-xs font-semibold text-[#4b4234] dark:text-[#c8bfa8]"
                >
                  Observações (capotraste, dinâmica, entrada de vozes, etc.)
                </label>
                <textarea
                  id="songbook-note-textarea"
                  data-testid="songbook-note-textarea"
                  rows={4}
                  maxLength={SONGBOOK_NOTE_MAX_LENGTH}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Ex: Capo na 2ª casa em G · Começar suave no violão e repetir o coro no final..."
                  className="w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] p-3 text-sm text-[#1c1812] placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#8f856e] dark:focus:border-[#d9b24c]"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNoteModalOpen(false)}
                  className="min-h-[40px] rounded-lg border border-[#dfd2b5] px-4 py-2 text-xs font-medium text-[#5a5143] dark:border-[#3a2d10] dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="songbook-note-save-btn"
                  className="min-h-[40px] rounded-lg bg-[#9a6f18] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  Salvar tom e nota
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: PASTE / EDIT GP LYRICS & CHORDS ==================== */}
      {lyricsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs dark:bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-label={`Letra do GP para ${currentSong.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLyricsModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveCustomLyrics}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-2xl dark:border-[#4a3a14] dark:bg-[#080808]"
          >
            <div className="flex items-center justify-between border-b border-[#e5dac2] px-5 py-4 dark:border-[#2a210d]">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider text-[#8c6416] uppercase dark:text-[#d9b24c]">
                  Letra / Cifra do GP · Projeção e Leitura
                </p>
                <h3 className="font-serif-display truncate text-xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
                  {currentSong.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLyricsModalOpen(false)}
                aria-label="Fechar"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] dark:border-[#3a2d10] dark:text-[#c8bfa8]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <p className="text-xs leading-relaxed text-[#5a5143] dark:text-[#a69d88]">
                Separe estrofes com linha em branco. Use{' '}
                <code className="rounded bg-[#f3ede0] px-1 py-0.5 font-mono text-[11px] dark:bg-[#19150b]">
                  [coro]
                </code>{' '}
                ou{' '}
                <code className="rounded bg-[#f3ede0] px-1 py-0.5 font-mono text-[11px] dark:bg-[#19150b]">
                  [ponte]
                </code>{' '}
                para seções, e colchetes de acordes como{' '}
                <code className="rounded bg-[#f3ede0] px-1 py-0.5 font-mono text-[11px] dark:bg-[#19150b]">
                  [G]Deus é [D/F#]bom
                </code>{' '}
                para ativar cifra e transposição automática.
              </p>

              <textarea
                data-testid="songbook-custom-lyrics-textarea"
                rows={12}
                maxLength={SONGBOOK_LYRICS_MAX_LENGTH}
                value={lyricsDraft}
                onChange={(e) => setLyricsDraft(e.target.value)}
                placeholder={'Cole aqui a letra ou cifra usada pela sua igreja...\n\n[coro]\nEscreva o refrão aqui'}
                className="w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] p-3.5 font-sans text-sm leading-relaxed text-[#1c1812] placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#8f856e] dark:focus:border-[#d9b24c]"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLyricsModalOpen(false)}
                  className="min-h-[40px] rounded-lg border border-[#dfd2b5] px-4 py-2 text-xs font-medium text-[#5a5143] dark:border-[#3a2d10] dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="songbook-custom-lyrics-save-btn"
                  className="min-h-[40px] rounded-lg bg-[#9a6f18] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  Salvar letra no caderno
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: ADD NEW CUSTOM CORINHO ==================== */}
      {newSongModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs dark:bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-label="Adicionar novo corinho ao caderno"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNewSongModalOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateCustomSong}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#dfd2b5] bg-white shadow-2xl dark:border-[#4a3a14] dark:bg-[#080808]"
          >
            <div className="flex items-center justify-between border-b border-[#e5dac2] px-5 py-4 dark:border-[#2a210d]">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#8c6416] uppercase dark:text-[#d9b24c]">
                  Caderno do Grupo
                </p>
                <h3 className="font-serif-display text-xl font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
                  Adicionar Novo Corinho ou Louvor
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewSongModalOpen(false)}
                aria-label="Fechar"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] dark:border-[#3a2d10] dark:text-[#c8bfa8]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="new-song-title"
                    className="mb-1 block text-xs font-semibold text-[#4b4234] dark:text-[#c8bfa8]"
                  >
                    Título do louvor *
                  </label>
                  <input
                    id="new-song-title"
                    data-testid="songbook-new-title"
                    required
                    type="text"
                    maxLength={140}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Ex: Quão Grande É o Meu Deus"
                    className="min-h-[42px] w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] px-3 text-sm text-[#1c1812] placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-song-artist"
                    className="mb-1 block text-xs font-semibold text-[#4b4234] dark:text-[#c8bfa8]"
                  >
                    Ministério / Cantor / Origem
                  </label>
                  <input
                    id="new-song-artist"
                    data-testid="songbook-new-artist"
                    type="text"
                    maxLength={140}
                    value={newArtist}
                    onChange={(e) => setNewArtist(e.target.value)}
                    placeholder="Ex: Corinho da Igreja ou cantor"
                    className="min-h-[42px] w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] px-3 text-sm text-[#1c1812] placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="new-song-key"
                    className="mb-1 block text-xs font-semibold text-[#4b4234] dark:text-[#c8bfa8]"
                  >
                    Tom sugerido
                  </label>
                  <select
                    id="new-song-key"
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] px-3 text-sm text-[#1c1812] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0]"
                  >
                    {MUSICAL_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="new-song-moment"
                    className="mb-1 block text-xs font-semibold text-[#4b4234] dark:text-[#c8bfa8]"
                  >
                    Momento no GP
                  </label>
                  <select
                    id="new-song-moment"
                    value={newMoment}
                    onChange={(e) => setNewMoment(e.target.value as SongbookMoment)}
                    className="min-h-[42px] w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] px-3 text-sm text-[#1c1812] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0]"
                  >
                    {MOMENT_OPTIONS.filter((m) => m.id !== 'all').map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="new-song-ref"
                    className="mb-1 block text-xs font-semibold text-[#4b4234] dark:text-[#c8bfa8]"
                  >
                    Referência bíblica
                  </label>
                  <input
                    id="new-song-ref"
                    type="text"
                    maxLength={120}
                    value={newBibleRef}
                    onChange={(e) => setNewBibleRef(e.target.value)}
                    placeholder="Ex: Salmos 100:1"
                    className="min-h-[42px] w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] px-3 text-sm text-[#1c1812] placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-song-lyrics"
                  className="mb-1 block text-xs font-semibold text-[#4b4234] dark:text-[#c8bfa8]"
                >
                  Letra e cifra opcional * (use [coro] e acordes como [G]Deus é [C]bom)
                </label>
                <textarea
                  id="new-song-lyrics"
                  data-testid="songbook-new-lyrics"
                  required
                  rows={8}
                  maxLength={SONGBOOK_LYRICS_MAX_LENGTH}
                  value={newLyrics}
                  onChange={(e) => setNewLyrics(e.target.value)}
                  placeholder={'[G]Primeira estrofe com [D/F#]cifra opcional...\n\n[coro]\n[C]Refrão do corinho...'}
                  className="w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] p-3 text-sm leading-relaxed text-[#1c1812] placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewSongModalOpen(false)}
                  className="min-h-[40px] rounded-lg border border-[#dfd2b5] px-4 py-2 text-xs font-medium text-[#5a5143] dark:border-[#3a2d10] dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="songbook-new-submit-btn"
                  className="min-h-[40px] rounded-lg bg-[#9a6f18] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  Salvar no Caderno
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: WHATSAPP SHARE ==================== */}
      <SongbookShareModal
        isOpen={sharePayload !== null}
        eyebrow={sharePayload?.eyebrow ?? ''}
        heading={sharePayload?.heading ?? ''}
        formattedText={sharePayload?.text ?? ''}
        chordedText={sharePayload?.chordedText}
        defaultIncludeChords={sharePayload?.defaultIncludeChords}
        onClose={() => setSharePayload(null)}
      />

      {/* ==================== FULLSCREEN PROJECTION OVERLAY ==================== */}
      {projectionMode && (
        <div
          data-testid="songbook-projection-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Projeção · ${currentSong.title}`}
          className="fixed inset-0 z-50 flex flex-col bg-[#fbf9f5] text-[#1c1812] dark:bg-black dark:text-[#f5efe0]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dac2] px-5 py-3.5 dark:border-[#2a210d]">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                {projectionFromSetlist
                  ? `Projeção do Repertório (${currentNavIndex + 1}/${activeNavList.length})`
                  : 'Modo Projeção · Caderno de Corinhos'}{' '}
                · Tom {activeKey}
              </p>
              <h2 className="font-serif-display truncate text-xl font-bold text-[#1c1812] sm:text-2xl dark:text-[#f5dc8e]">
                {currentSong.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentSongHasChords && (
                <button
                  type="button"
                  data-testid="songbook-projection-chords-toggle"
                  aria-pressed={projectionShowChords}
                  onClick={() => setProjectionShowChords((prev) => !prev)}
                  className={`flex h-9 items-center rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    projectionShowChords
                      ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                      : 'border-[#dfd2b5] text-[#4b4234] dark:border-[#3a2d10] dark:text-[#c8bfa8]'
                  }`}
                >
                  {projectionShowChords ? 'Cifras: ON' : 'Cifras: OFF'}
                </button>
              )}
              <button
                type="button"
                disabled={!prevSong}
                onClick={() => prevSong && openSong(prevSong, false)}
                aria-label="Louvor anterior"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] disabled:opacity-35 dark:border-[#3a2d10]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!nextSong}
                onClick={() => nextSong && openSong(nextSong, false)}
                aria-label="Próximo louvor"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] disabled:opacity-35 dark:border-[#3a2d10]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleAdjustFontSize(-2)}
                aria-label="Diminuir fonte"
                className="flex h-9 items-center rounded-lg border border-[#dfd2b5] px-2.5 text-xs font-semibold dark:border-[#3a2d10]"
              >
                A−
              </button>
              <button
                type="button"
                onClick={() => handleAdjustFontSize(2)}
                aria-label="Aumentar fonte"
                className="flex h-9 items-center rounded-lg border border-[#dfd2b5] px-2.5 text-xs font-semibold dark:border-[#3a2d10]"
              >
                A+
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme(theme === 'dark' ? 'light' : 'dark')}
                aria-label="Alternar tema claro/escuro"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] dark:border-[#3a2d10]"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-[#d9b24c]" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 text-[#9a6f18]" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                data-testid="songbook-projection-close"
                onClick={() => setProjectionMode(false)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 text-xs font-semibold text-white dark:bg-[#d9b24c] dark:text-black"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-10 sm:px-12">
            <div
              className="mx-auto max-w-[44ch] space-y-8 text-center"
              style={{
                fontSize: `${Math.min(36, userData.preferences.fontSize + 7)}px`,
                lineHeight: projectionShowChords ? 1.5 : 1.6,
              }}
            >
              {parsedProjectionStanzas.length > 0 ? (
                parsedProjectionStanzas.map((stanza, idx) => (
                  <div
                    key={idx}
                    className={
                      stanza.type === 'chorus' || stanza.type === 'bridge'
                        ? 'rounded-2xl border border-[#e0cfa9] bg-[#faf6ec] px-6 py-5 italic text-[#231d14] dark:border-[#3d3012] dark:bg-[#0d0a04] dark:text-[#f5dc8e]'
                        : 'space-y-2'
                    }
                  >
                    {(stanza.type === 'chorus' || stanza.type === 'bridge') && (
                      <p className="mb-2 text-xs font-semibold not-italic tracking-[0.2em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                        {stanza.type === 'chorus' ? 'Coro' : 'Ponte'}
                      </p>
                    )}
                    {stanza.lines.map((line, lIdx) =>
                      projectionShowChords && currentSongHasChords ? (
                        <ChordedLyricLine key={lIdx} line={line} centered />
                      ) : (
                        <p key={lIdx}>{line}</p>
                      )
                    )}
                  </div>
                ))
              ) : (
                <p className="text-base text-[#6f6452] dark:text-[#a69d88]">
                  Adicione a letra do GP nesta música para projetá-la aqui.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

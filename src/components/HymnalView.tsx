import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Hash,
  Heart,
  ListMusic,
  LogIn,
  LogOut,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  Moon,
  Plus,
  Search,
  Share2,
  StickyNote,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { HymnalUserData } from '../types/hymnal';
import { ensureUserProfileDoc } from '../utils/bibleCloudSync';
import {
  deleteCloudHymnalFavorite,
  deleteCloudHymnalNote,
  saveCloudHymnalFavorite,
  saveCloudHymnalNote,
  subscribeToCloudHymnalData,
} from '../utils/hymnalCloudSync';
import {
  buildHymnWhatsAppUrl,
  CANTOR_CRISTAO_BY_ID,
  CANTOR_CRISTAO_FOUNDING_YEAR,
  CANTOR_CRISTAO_HYMNS,
  clampHymnalFontSize,
  clampHymnNumber,
  formatHymnNumberPadded,
  formatHymnSetlistForWhatsApp,
  HYMNAL_FONT_MAX,
  HYMNAL_FONT_MIN,
  HYMNAL_NOTE_MAX_LENGTH,
  HYMNAL_RANGE_GROUPS,
  makeHymnKey,
  parseHymnNumberQuery,
  sanitizeHymnNoteContent,
  searchHymns,
  TOTAL_CANTOR_CRISTAO_HYMNS,
} from '../utils/hymnalMath';
import { loadLocalHymnalUserData, saveLocalHymnalUserData } from '../utils/hymnalStorage';
import { AppThemeMode } from '../utils/theme';
import { HymnalCoverHero } from './HymnalCoverHero';
import { HymnalShareModal } from './HymnalShareModal';
import { TabDashboardSummary } from './TabDashboardSummary';

type HymnalSubTab = 'cover' | 'index' | 'reader' | 'organization';
type OrgSection = 'favorites' | 'notes';

interface HymnalViewProps {
  theme: AppThemeMode;
  onChangeTheme: (theme: AppThemeMode) => void;
  groupName?: string;
}

const INDEX_PAGE_SIZE = 60;

export function HymnalView({
  theme,
  onChangeTheme,
  groupName = 'GP Aliança com Deus',
}: HymnalViewProps) {
  const [userData, setUserData] = useState<HymnalUserData>(() => loadLocalHymnalUserData());
  const [activeTab, setActiveTab] = useState<HymnalSubTab>('cover');
  const [currentHymnId, setCurrentHymnId] = useState<number>(
    () => loadLocalHymnalUserData().preferences.lastHymnNumber || 1
  );

  // Index & search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRangeId, setSelectedRangeId] = useState<string>('all');
  const [visibleLimit, setVisibleLimit] = useState<number>(INDEX_PAGE_SIZE);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Reader toolbar jump + presentation mode
  const [readerJumpValue, setReaderJumpValue] = useState('');
  const [projectionMode, setProjectionMode] = useState(false);

  // Modals & transient feedback
  const [shareOpen, setShareOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [orgSection, setOrgSection] = useState<OrgSection>('favorites');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [setlistCopied, setSetlistCopied] = useState(false);

  // Firebase Auth sync state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const currentHymn = CANTOR_CRISTAO_BY_ID[currentHymnId] ?? CANTOR_CRISTAO_BY_ID[1];
  const currentKey = makeHymnKey(currentHymn.id);
  const isCurrentFavorite = Boolean(userData.favorites[currentKey]);
  const currentNote = userData.notes[currentKey];

  // Auto-save localStorage whenever userData changes
  useEffect(() => {
    saveLocalHymnalUserData(userData);
  }, [userData]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  // Subscribe to cloud Firestore hymnal data when signed in
  useEffect(() => {
    if (!firebaseUser?.uid) return;
    let unsubCloud: (() => void) | null = null;
    let cancelled = false;

    const initCloud = async () => {
      try {
        await ensureUserProfileDoc(firebaseUser);
        if (cancelled) return;
        unsubCloud = subscribeToCloudHymnalData(firebaseUser.uid, {
          onFavorites: (cloudFavs) => {
            setUserData((prev) => ({
              ...prev,
              favorites: { ...prev.favorites, ...cloudFavs },
            }));
          },
          onNotes: (cloudNotes) => {
            setUserData((prev) => ({
              ...prev,
              notes: { ...prev.notes, ...cloudNotes },
            }));
          },
          onError: () => {
            setSyncError('Não foi possível sincronizar os hinos na nuvem agora.');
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

  // Close projection mode on Escape
  useEffect(() => {
    if (!projectionMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProjectionMode(false);
      if (event.key === 'ArrowRight') openHymn(currentHymn.id + 1, false);
      if (event.key === 'ArrowLeft') openHymn(currentHymn.id - 1, false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [projectionMode, currentHymn.id]);

  // Reset pagination when search or range changes
  useEffect(() => {
    setVisibleLimit(INDEX_PAGE_SIZE);
  }, [searchQuery, selectedRangeId]);

  const flashSaved = (message: string) => {
    setSaveNotice(message);
    window.setTimeout(() => {
      setSaveNotice((curr) => (curr === message ? null : curr));
    }, 2400);
  };

  const openHymn = (hymnNumber: number, switchToReader: boolean = true) => {
    const safeId = clampHymnNumber(hymnNumber);
    setCurrentHymnId(safeId);
    setUserData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        lastHymnNumber: safeId,
        updatedAt: new Date().toISOString(),
      },
    }));
    if (switchToReader) {
      setActiveTab('reader');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAdjustFontSize = (delta: number) => {
    setUserData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        fontSize: clampHymnalFontSize(prev.preferences.fontSize + delta),
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleToggleFavorite = async (hymnId: number) => {
    const target = CANTOR_CRISTAO_BY_ID[hymnId];
    if (!target) return;
    const key = makeHymnKey(target.id);
    const exists = Boolean(userData.favorites[key]);
    const nowIso = new Date().toISOString();

    setUserData((prev) => {
      const nextFavs = { ...prev.favorites };
      if (exists) {
        delete nextFavs[key];
      } else {
        nextFavs[key] = {
          hymnKey: key,
          hymnNumber: target.id,
          title: target.title,
          firstLine: target.firstLine,
          createdAt: nowIso,
        };
      }
      return { ...prev, favorites: nextFavs };
    });

    if (firebaseUser?.uid) {
      try {
        if (exists) {
          await deleteCloudHymnalFavorite(firebaseUser.uid, key);
        } else {
          await saveCloudHymnalFavorite(firebaseUser.uid, {
            hymnKey: key,
            hymnNumber: target.id,
            title: target.title,
            firstLine: target.firstLine,
          });
        }
      } catch {
        setSyncError('Erro ao sincronizar favorito do hinário na nuvem.');
      }
    }

    flashSaved(exists ? 'Removido dos favoritos' : `Hino ${target.id} favoritado`);
  };

  const openNoteEditor = () => {
    setNoteDraft(currentNote?.content ?? '');
    setNoteModalOpen(true);
  };

  const handleSaveNote = async (event: FormEvent) => {
    event.preventDefault();
    const cleaned = sanitizeHymnNoteContent(noteDraft);
    const key = currentKey;

    if (!cleaned) {
      await handleDeleteNote(key);
      setNoteModalOpen(false);
      return;
    }

    const nowIso = new Date().toISOString();
    setUserData((prev) => ({
      ...prev,
      notes: {
        ...prev.notes,
        [key]: {
          hymnKey: key,
          hymnNumber: currentHymn.id,
          title: currentHymn.title,
          content: cleaned,
          updatedAt: nowIso,
        },
      },
    }));
    setNoteModalOpen(false);

    if (firebaseUser?.uid) {
      try {
        await saveCloudHymnalNote(firebaseUser.uid, {
          hymnKey: key,
          hymnNumber: currentHymn.id,
          title: currentHymn.title,
          content: cleaned,
        });
      } catch {
        setSyncError('Erro ao sincronizar anotação do hinário na nuvem.');
      }
    }

    flashSaved('Anotação salva');
  };

  const handleDeleteNote = async (hymnKey: string) => {
    setUserData((prev) => {
      const next = { ...prev.notes };
      delete next[hymnKey];
      return { ...prev, notes: next };
    });
    if (firebaseUser?.uid) {
      try {
        await deleteCloudHymnalNote(firebaseUser.uid, hymnKey);
      } catch {
        setSyncError('Erro ao remover anotação do hinário na nuvem.');
      }
    }
    flashSaved('Anotação removida');
  };

  const handleReaderJumpSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseHymnNumberQuery(readerJumpValue);
    if (parsed !== null) {
      setReaderJumpValue('');
      openHymn(parsed, false);
    }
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

  const searchResults = useMemo(
    () => searchHymns(CANTOR_CRISTAO_HYMNS, searchQuery, selectedRangeId),
    [searchQuery, selectedRangeId]
  );

  const visibleResults = useMemo(
    () => searchResults.slice(0, visibleLimit),
    [searchResults, visibleLimit]
  );

  const favoriteList = useMemo(
    () =>
      Object.values(userData.favorites).sort((a, b) => a.hymnNumber - b.hymnNumber),
    [userData.favorites]
  );

  const noteList = useMemo(
    () =>
      Object.values(userData.notes).sort((a, b) => a.hymnNumber - b.hymnNumber),
    [userData.notes]
  );

  const favoritesAsHymns = useMemo(
    () =>
      favoriteList
        .map((fav) => CANTOR_CRISTAO_BY_ID[fav.hymnNumber])
        .filter((h): h is NonNullable<typeof h> => Boolean(h)),
    [favoriteList]
  );

  const setlistText = useMemo(
    () => formatHymnSetlistForWhatsApp(favoritesAsHymns, groupName),
    [favoritesAsHymns, groupName]
  );

  const handleCopySetlist = async () => {
    if (!setlistText) return;
    try {
      await navigator.clipboard.writeText(setlistText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = setlistText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setSetlistCopied(true);
    window.setTimeout(() => setSetlistCopied(false), 2400);
  };

  const totalPersonalCount = favoriteList.length + noteList.length;

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 px-4 pb-16 pt-2 sm:px-6">
      {/* Top KPI Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo do Cantor Cristão"
        testId="hymnal-kpi-summary"
        items={[
          {
            id: 'total-hymns',
            label: 'Cantor Cristão',
            value: TOTAL_CANTOR_CRISTAO_HYMNS,
            subtext: 'Hinos completos · 1 a 581',
            tone: 'gold',
          },
          {
            id: 'founding-year',
            label: 'Primeira edição',
            value: CANTOR_CRISTAO_FOUNDING_YEAR,
            subtext: 'Salomão Luiz Ginsburg',
            tone: 'amber',
          },
          {
            id: 'favorites-count',
            label: 'Hinos favoritos',
            value: favoriteList.length,
            subtext: favoriteList.length === 1 ? 'Louvor salvo' : 'Louvores salvos',
            tone: 'emerald',
          },
          {
            id: 'notes-count',
            label: 'Anotações e tons',
            value: noteList.length,
            subtext: firebaseUser ? 'Sincronizado na nuvem' : 'Salvo no dispositivo',
            tone: 'neutral',
          },
        ]}
      />

      {/* Top Navigation Tabs + Theme & Sync Bar */}
      <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-2.5 sm:px-3.5">
        <nav
          aria-label="Seções do Cantor Cristão"
          className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
        >
          {(
            [
              { id: 'cover', label: 'Capa', icon: BookOpen },
              { id: 'index', label: 'Hinário (1–581)', icon: ListMusic },
              { id: 'reader', label: 'Leitura', icon: Hash },
              {
                id: 'organization',
                label: `Meus Salvos (${totalPersonalCount})`,
                icon: Heart,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`hymnal-tab-${tab.id}`}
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
          {saveNotice && (
            <span
              role="status"
              className="text-xs font-medium text-[#166534] dark:text-[#72e0a1]"
            >
              {saveNotice}
            </span>
          )}

          <button
            type="button"
            data-testid="hymnal-theme-toggle"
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
                <span className="max-w-[130px] truncate">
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
              <span>Sincronizar com Google</span>
            </button>
          )}
        </div>
      </div>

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
        <HymnalCoverHero
          theme={theme}
          onChangeTheme={onChangeTheme}
          lastHymnNumber={currentHymn.id}
          onContinueReading={() => setActiveTab('reader')}
          onOpenIndex={() => setActiveTab('index')}
          onOpenHymn={(id) => openHymn(id, true)}
          onOpenSearch={() => {
            setActiveTab('index');
            window.setTimeout(() => searchInputRef.current?.focus(), 60);
          }}
        />
      )}

      {/* ==================== TAB 2: COMPLETE 581 INDEX & SEARCH ==================== */}
      {activeTab === 'index' && (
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
                  data-testid="hymnal-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por número (ex: 323), título ou trecho da letra..."
                  aria-label="Pesquisar nos 581 hinos do Cantor Cristão"
                  className="min-h-[44px] w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] pl-10 pr-10 text-sm text-[#1c1812] placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#8f856e] dark:focus:border-[#d9b24c]"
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
                {searchResults.length}{' '}
                {searchResults.length === 1 ? 'hino encontrado' : 'hinos encontrados'}
              </p>
            </div>

            {/* Range Filter Controls */}
            <div
              role="group"
              aria-label="Filtrar hinos por faixa numérica"
              className="flex flex-wrap items-center gap-1.5"
            >
              {HYMNAL_RANGE_GROUPS.map((group) => {
                const active = selectedRangeId === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    data-testid={`hymnal-range-${group.id}`}
                    onClick={() => setSelectedRangeId(group.id)}
                    className={`min-h-[34px] whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                        : 'border-[#e3d7be] bg-[#faf7f0] text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#2a210d] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]'
                    }`}
                  >
                    {group.label}
                  </button>
                );
              })}
            </div>
          </div>

          {searchResults.length === 0 ? (
            <div className="gp-card rounded-2xl border p-10 text-center">
              <p className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                Nenhum hino encontrado para “{searchQuery}”
              </p>
              <p className="mt-2 text-sm text-[#5a5143] dark:text-[#a69d88]">
                Experimente buscar pelo número (1 a 581), uma palavra do título ou um verso conhecido.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedRangeId('all');
                }}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-[#cbb78c] px-4 py-2 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#f5dc8e]"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="gp-card overflow-hidden rounded-2xl border">
              <div className="divide-y divide-[#ebe2cf] dark:divide-[#20190a]">
                {visibleResults.map(({ hymn, matchKind, snippet }) => {
                  const key = makeHymnKey(hymn.id);
                  const isFav = Boolean(userData.favorites[key]);
                  const hasNote = Boolean(userData.notes[key]);

                  return (
                    <div
                      key={hymn.id}
                      data-testid={`hymnal-index-row-${hymn.id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#faf7f0] sm:px-5 dark:hover:bg-[#0c0a06]"
                    >
                      <button
                        type="button"
                        onClick={() => openHymn(hymn.id, true)}
                        className="flex min-w-0 flex-1 items-start gap-3.5 text-left"
                      >
                        <span className="mt-0.5 w-11 shrink-0 font-mono text-sm font-semibold text-[#8c6416] tabular-nums dark:text-[#d9b24c]">
                          {formatHymnNumberPadded(hymn.id)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <p className="font-serif-display text-base font-semibold text-[#1c1812] dark:text-[#f5efe0]">
                              {hymn.title}
                            </p>
                            {hymn.hasChorus && (
                              <span className="text-[11px] text-[#7c715e] dark:text-[#8f856e]">
                                · Com coro
                              </span>
                            )}
                            {hasNote && (
                              <span className="text-[11px] font-medium text-[#166534] dark:text-[#72e0a1]">
                                · Com nota
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#5a5143] dark:text-[#a69d88]">
                            {matchKind === 'lyrics' ? `“… ${snippet} …”` : snippet}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(hymn.id)}
                        aria-label={
                          isFav
                            ? `Remover Hino ${hymn.id} dos favoritos`
                            : `Adicionar Hino ${hymn.id} aos favoritos`
                        }
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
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
                  );
                })}
              </div>

              {visibleLimit < searchResults.length && (
                <div className="border-t border-[#ebe2cf] p-4 text-center dark:border-[#20190a]">
                  <button
                    type="button"
                    data-testid="hymnal-load-more-btn"
                    onClick={() => setVisibleLimit((prev) => prev + INDEX_PAGE_SIZE)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-[#faf7f0] px-5 py-2 text-xs font-semibold text-[#7a540e] transition-colors hover:border-[#9a6f18] hover:bg-white dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                  >
                    <span>
                      Mostrar mais hinos ({visibleResults.length} de {searchResults.length})
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ==================== TAB 3: HYMN READER ==================== */}
      {activeTab === 'reader' && (
        <section className="space-y-4">
          {/* Flush Sticky Reader Toolbar */}
          <div className="gp-card sticky top-14 z-20 rounded-xl border bg-white/97 p-3.5 shadow-sm backdrop-blur-md lg:top-0 dark:bg-black/97 dark:shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Left: Prev/Next + Direct Hymn Number Jump */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] dark:border-[#3a2d10] dark:bg-black">
                  <button
                    type="button"
                    data-testid="hymnal-prev-btn"
                    disabled={currentHymn.id <= 1}
                    onClick={() => openHymn(currentHymn.id - 1, false)}
                    aria-label="Hino anterior"
                    className="flex h-10 w-10 items-center justify-center rounded-l-lg text-[#4b4234] transition-colors hover:text-[#7a540e] disabled:opacity-35 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="border-x border-[#dfd2b5] px-3 font-mono text-xs font-semibold text-[#7a540e] tabular-nums dark:border-[#3a2d10] dark:text-[#f5dc8e]">
                    #{formatHymnNumberPadded(currentHymn.id)} / {TOTAL_CANTOR_CRISTAO_HYMNS}
                  </span>
                  <button
                    type="button"
                    data-testid="hymnal-next-btn"
                    disabled={currentHymn.id >= TOTAL_CANTOR_CRISTAO_HYMNS}
                    onClick={() => openHymn(currentHymn.id + 1, false)}
                    aria-label="Próximo hino"
                    className="flex h-10 w-10 items-center justify-center rounded-r-lg text-[#4b4234] transition-colors hover:text-[#7a540e] disabled:opacity-35 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <form onSubmit={handleReaderJumpSubmit} className="flex items-center gap-1.5">
                  <label htmlFor="hymnal-reader-jump" className="sr-only">
                    Ir para número do hino
                  </label>
                  <input
                    id="hymnal-reader-jump"
                    data-testid="hymnal-reader-jump"
                    type="text"
                    inputMode="numeric"
                    value={readerJumpValue}
                    onChange={(e) => setReaderJumpValue(e.target.value)}
                    placeholder="Nº 1–581"
                    className="h-10 w-24 rounded-lg border border-[#dfd2b5] bg-[#faf7f0] px-2.5 text-xs text-[#1c1812] tabular-nums placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#8f856e] dark:focus:border-[#d9b24c]"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center rounded-lg border border-[#dfd2b5] bg-white px-3 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                  >
                    Ir
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => setActiveTab('index')}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 text-xs font-medium text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <ListMusic className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Índice</span>
                </button>
              </div>

              {/* Right: Font Size + Favorite + Note + Projection + Share */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Font Size Stepper */}
                <div
                  role="group"
                  aria-label="Ajustar tamanho da fonte da letra"
                  className="inline-flex items-center rounded-lg border border-[#dfd2b5] bg-[#faf7f0] dark:border-[#3a2d10] dark:bg-black"
                >
                  <button
                    type="button"
                    data-testid="hymnal-font-decrease"
                    disabled={userData.preferences.fontSize <= HYMNAL_FONT_MIN}
                    onClick={() => handleAdjustFontSize(-2)}
                    aria-label="Diminuir tamanho da fonte"
                    className="flex h-10 items-center gap-0.5 rounded-l-lg px-2.5 text-xs font-semibold text-[#4b4234] hover:text-[#7a540e] disabled:opacity-35 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                    <span>A</span>
                  </button>
                  <span className="border-x border-[#dfd2b5] px-2 text-xs font-semibold text-[#7a540e] tabular-nums dark:border-[#3a2d10] dark:text-[#f5dc8e]">
                    {userData.preferences.fontSize}px
                  </span>
                  <button
                    type="button"
                    data-testid="hymnal-font-increase"
                    disabled={userData.preferences.fontSize >= HYMNAL_FONT_MAX}
                    onClick={() => handleAdjustFontSize(2)}
                    aria-label="Aumentar tamanho da fonte"
                    className="flex h-10 items-center gap-0.5 rounded-r-lg px-2.5 text-xs font-semibold text-[#4b4234] hover:text-[#7a540e] disabled:opacity-35 dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>A</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="hymnal-reader-favorite-btn"
                  onClick={() => handleToggleFavorite(currentHymn.id)}
                  aria-pressed={isCurrentFavorite}
                  className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    isCurrentFavorite
                      ? 'border-[#d9b24c] bg-amber-50 text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1f1809] dark:text-[#f5dc8e]'
                      : 'border-[#dfd2b5] bg-white text-[#4b4234] hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]'
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${isCurrentFavorite ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isCurrentFavorite ? 'Favorito' : 'Favoritar'}</span>
                </button>

                <button
                  type="button"
                  data-testid="hymnal-reader-note-btn"
                  onClick={openNoteEditor}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 text-xs font-medium text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <StickyNote className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>{currentNote ? 'Editar nota' : 'Anotar'}</span>
                </button>

                <button
                  type="button"
                  data-testid="hymnal-reader-projection-btn"
                  onClick={() => setProjectionMode(true)}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfd2b5] bg-white px-3 text-xs font-medium text-[#4b4234] hover:border-[#9a6f18] hover:text-[#1c1812] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                  <span>Projeção</span>
                </button>

                <button
                  type="button"
                  data-testid="hymnal-reader-share-btn"
                  onClick={() => setShareOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6f18] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Compartilhar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Sacred Editorial Lyric Sheet */}
          <article
            data-testid="hymnal-reader-sheet"
            className="gp-card rounded-2xl border px-5 py-8 sm:px-10 sm:py-10"
          >
            <div className="mx-auto max-w-[66ch]">
              {/* Hymn Header */}
              <header className="border-b border-[#e5dac2] pb-6 text-center dark:border-[#2a210d]">
                <p className="text-xs font-semibold tracking-[0.18em] text-[#8c6416] uppercase tabular-nums dark:text-[#d9b24c]">
                  Cantor Cristão · Hino {currentHymn.id}
                </p>
                <h2
                  data-testid="hymnal-reader-title"
                  className="font-serif-display mt-2 text-balance text-3xl font-bold text-[#1c1812] sm:text-4xl dark:text-[#f5dc8e]"
                >
                  {currentHymn.title}
                </h2>
                <p className="mt-2 text-xs text-[#6f6452] tabular-nums dark:text-[#a69d88]">
                  {currentHymn.stanzas.filter((s) => s.type === 'verse').length}{' '}
                  {currentHymn.stanzas.filter((s) => s.type === 'verse').length === 1
                    ? 'estrofe'
                    : 'estrofes'}
                  {currentHymn.hasChorus ? ' · Com coro' : ''} · Hinário Batista ({CANTOR_CRISTAO_FOUNDING_YEAR})
                </p>
              </header>

              {/* Personal Note Preview Banner (if saved) */}
              {currentNote && (
                <div className="mt-6 rounded-xl border border-[#dfd2b5] bg-[#faf7f0] px-4 py-3.5 dark:border-[#3a2d10] dark:bg-[#0c0a05]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold tracking-wider text-[#8c6416] uppercase dark:text-[#d9b24c]">
                      Sua anotação neste hino
                    </p>
                    <button
                      type="button"
                      onClick={openNoteEditor}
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

              {/* Stanzas & Chorus */}
              <div
                className="mt-8 space-y-7"
                style={{ fontSize: `${userData.preferences.fontSize}px`, lineHeight: 1.75 }}
              >
                {currentHymn.stanzas.map((stanza, idx) =>
                  stanza.type === 'chorus' ? (
                    <div
                      key={`chorus-${idx}`}
                      data-testid="hymnal-stanza-chorus"
                      className="rounded-xl border border-[#e0cfa9] bg-[#faf6ec] px-5 py-4 sm:px-6 sm:py-5 dark:border-[#3d3012] dark:bg-[#0d0a04]"
                    >
                      <p className="mb-2 text-[11px] font-semibold tracking-[0.18em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                        Coro
                      </p>
                      <div className="space-y-1 font-medium italic text-[#231d14] dark:text-[#f5e7be]">
                        {stanza.lines.map((line, lineIdx) => (
                          <p key={lineIdx}>{line}</p>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div
                      key={`verse-${idx}`}
                      data-testid={`hymnal-stanza-${stanza.number ?? idx + 1}`}
                      className="flex items-start gap-4"
                    >
                      <span className="mt-1 w-6 shrink-0 font-mono text-xs font-semibold text-[#8c6416] tabular-nums dark:text-[#d9b24c]">
                        {stanza.number}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1 text-[#1c1812] dark:text-[#f3ede0]">
                        {stanza.lines.map((line, lineIdx) => (
                          <p key={lineIdx}>{line}</p>
                        ))}
                      </div>
                    </div>
                  )
                )}
              </div>

              {/* Bottom Chapter/Hymn Footer Navigation */}
              <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5dac2] pt-6 dark:border-[#2a210d]">
                <button
                  type="button"
                  disabled={currentHymn.id <= 1}
                  onClick={() => openHymn(currentHymn.id - 1, true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-[#faf7f0] px-4 py-2 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] disabled:opacity-40 dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {currentHymn.id > 1
                      ? `Hino ${currentHymn.id - 1}`
                      : 'Início do Hinário'}
                  </span>
                </button>

                <span className="text-xs text-[#6f6452] dark:text-[#a69d88]">
                  Cantor Cristão · 1891
                </span>

                <button
                  type="button"
                  disabled={currentHymn.id >= TOTAL_CANTOR_CRISTAO_HYMNS}
                  onClick={() => openHymn(currentHymn.id + 1, true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#cbb78c] bg-[#faf7f0] px-4 py-2 text-xs font-semibold text-[#4b4234] transition-colors hover:border-[#9a6f18] hover:text-[#1c1812] disabled:opacity-40 dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                >
                  <span>
                    {currentHymn.id < TOTAL_CANTOR_CRISTAO_HYMNS
                      ? `Hino ${currentHymn.id + 1}`
                      : 'Fim do Hinário'}
                  </span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </footer>
            </div>
          </article>
        </section>
      )}

      {/* ==================== TAB 4: PERSONAL FAVORITES & NOTES ==================== */}
      {activeTab === 'organization' && (
        <section className="space-y-4">
          <div className="gp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
            <div className="inline-flex items-center gap-1 rounded-lg bg-[#f3ede0] p-1 dark:bg-[#100e09]">
              <button
                type="button"
                data-testid="hymnal-org-favorites-tab"
                onClick={() => setOrgSection('favorites')}
                className={`min-h-[36px] whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  orgSection === 'favorites'
                    ? 'bg-white text-[#7a540e] shadow-xs dark:bg-[#d9b24c] dark:text-black'
                    : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                }`}
              >
                Favoritos ({favoriteList.length})
              </button>
              <button
                type="button"
                data-testid="hymnal-org-notes-tab"
                onClick={() => setOrgSection('notes')}
                className={`min-h-[36px] whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  orgSection === 'notes'
                    ? 'bg-white text-[#7a540e] shadow-xs dark:bg-[#d9b24c] dark:text-black'
                    : 'text-[#5a5143] hover:text-[#1c1812] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]'
                }`}
              >
                Anotações ({noteList.length})
              </button>
            </div>

            {orgSection === 'favorites' && favoriteList.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySetlist}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cbb78c] bg-white px-3 py-1.5 text-xs font-medium text-[#4b4234] hover:border-[#9a6f18] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c]"
                >
                  {setlistCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#166534] dark:text-[#72e0a1]" aria-hidden="true" />
                      <span>Lista copiada</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                      <span>Copiar lista de louvor</span>
                    </>
                  )}
                </button>
                <a
                  href={buildHymnWhatsAppUrl(setlistText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#166534] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#14532d] dark:bg-[#22c55e] dark:text-black dark:hover:bg-[#4ade80]"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enviar lista no WhatsApp</span>
                </a>
              </div>
            )}
          </div>

          {orgSection === 'favorites' &&
            (favoriteList.length === 0 ? (
              <div className="gp-card rounded-2xl border p-10 text-center">
                <p className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Nenhum hino favoritado ainda
                </p>
                <p className="mt-2 text-sm text-[#5a5143] dark:text-[#a69d88]">
                  Toque no coração em qualquer hino do Cantor Cristão para montar sua lista de louvores do GP.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('index')}
                  className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black"
                >
                  Explorar os 581 hinos
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {favoriteList.map((fav) => (
                  <div
                    key={fav.hymnKey}
                    data-testid={`hymnal-fav-card-${fav.hymnNumber}`}
                    className="gp-card flex items-start justify-between gap-3 rounded-xl border p-4"
                  >
                    <button
                      type="button"
                      onClick={() => openHymn(fav.hymnNumber, true)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="font-mono text-xs font-semibold text-[#8c6416] tabular-nums dark:text-[#d9b24c]">
                        Hino {formatHymnNumberPadded(fav.hymnNumber)}
                      </span>
                      <p className="font-serif-display mt-1 text-lg font-semibold text-[#1c1812] hover:text-[#7a540e] dark:text-[#f5efe0] dark:hover:text-[#f5dc8e]">
                        {fav.title}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-[#5a5143] dark:text-[#a69d88]">
                        {fav.firstLine}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(fav.hymnNumber)}
                      aria-label={`Remover Hino ${fav.hymnNumber} dos favoritos`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#8a7d68] hover:border-[#dfd2b5] hover:text-[#b91c1c] dark:hover:border-[#3a2d10] dark:hover:text-[#fca5a5]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ))}

          {orgSection === 'notes' &&
            (noteList.length === 0 ? (
              <div className="gp-card rounded-2xl border p-10 text-center">
                <p className="font-serif-display text-xl font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
                  Nenhuma anotação salva
                </p>
                <p className="mt-2 text-sm text-[#5a5143] dark:text-[#a69d88]">
                  Salve o tom musical, observações de condução ou reflexões devocionais em qualquer hino.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {noteList.map((note) => (
                  <div
                    key={note.hymnKey}
                    data-testid={`hymnal-note-card-${note.hymnNumber}`}
                    className="gp-card rounded-xl border p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => openHymn(note.hymnNumber, true)}
                        className="text-left"
                      >
                        <span className="font-mono text-xs font-semibold text-[#8c6416] tabular-nums dark:text-[#d9b24c]">
                          Hino {formatHymnNumberPadded(note.hymnNumber)}
                        </span>
                        <h3 className="font-serif-display text-lg font-semibold text-[#1c1812] hover:text-[#7a540e] dark:text-[#f5dc8e]">
                          {note.title}
                        </h3>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.hymnKey)}
                        aria-label={`Excluir anotação do Hino ${note.hymnNumber}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#8a7d68] hover:border-[#dfd2b5] hover:text-[#b91c1c] dark:hover:border-[#3a2d10] dark:hover:text-[#fca5a5]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#372f23] dark:text-[#e5decb]">
                      {note.content}
                    </p>
                  </div>
                ))}
              </div>
            ))}
        </section>
      )}

      {/* ==================== FULLSCREEN PROJECTION MODE (GP SINGING) ==================== */}
      {projectionMode && (
        <div
          data-testid="hymnal-projection-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Modo projeção — Hino ${currentHymn.id} ${currentHymn.title}`}
          className="fixed inset-0 z-50 flex flex-col bg-[#fbf9f5] text-[#1c1812] dark:bg-black dark:text-[#f5efe0]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#dfd2b5] px-5 py-3.5 dark:border-[#2a210d]">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-widest text-[#8c6416] uppercase tabular-nums dark:text-[#d9b24c]">
                Cantor Cristão · Hino {currentHymn.id}
              </p>
              <h2 className="font-serif-display truncate text-xl font-bold text-[#1c1812] sm:text-2xl dark:text-[#f5dc8e]">
                {currentHymn.title}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentHymn.id <= 1}
                onClick={() => openHymn(currentHymn.id - 1, false)}
                aria-label="Hino anterior na projeção"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2b5] bg-white text-[#4b4234] disabled:opacity-35 dark:border-[#3a2d10] dark:bg-[#0a0a0a] dark:text-[#f5dc8e]"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={currentHymn.id >= TOTAL_CANTOR_CRISTAO_HYMNS}
                onClick={() => openHymn(currentHymn.id + 1, false)}
                aria-label="Próximo hino na projeção"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfd2b5] bg-white text-[#4b4234] disabled:opacity-35 dark:border-[#3a2d10] dark:bg-[#0a0a0a] dark:text-[#f5dc8e]"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="hymnal-projection-close"
                onClick={() => setProjectionMode(false)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 text-xs font-semibold text-white dark:bg-[#d9b24c] dark:text-black"
              >
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-10">
            <div className="mx-auto max-w-3xl space-y-9 text-center text-2xl leading-relaxed sm:text-3xl sm:leading-relaxed">
              {currentHymn.stanzas.map((stanza, idx) =>
                stanza.type === 'chorus' ? (
                  <div
                    key={`proj-chorus-${idx}`}
                    className="rounded-2xl border border-[#e0cfa9] bg-[#f5efe1] px-6 py-6 dark:border-[#3d3012] dark:bg-[#0e0b05]"
                  >
                    <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-[#8c6416] uppercase dark:text-[#d9b24c]">
                      Coro
                    </p>
                    <div className="space-y-1.5 font-medium italic text-[#1c1812] dark:text-[#f5dc8e]">
                      {stanza.lines.map((line, lineIdx) => (
                        <p key={lineIdx}>{line}</p>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div key={`proj-verse-${idx}`} className="space-y-1.5">
                    <p className="font-mono text-xs font-semibold text-[#8c6416] tabular-nums dark:text-[#d9b24c]">
                      Estrofe {stanza.number}
                    </p>
                    {stanza.lines.map((line, lineIdx) => (
                      <p key={lineIdx}>{line}</p>
                    ))}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== PERSONAL NOTE MODAL ==================== */}
      {noteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs dark:bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-label={`Anotação do Hino ${currentHymn.id}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setNoteModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveNote}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#dfd2b5] bg-white shadow-2xl dark:border-[#4a3a14] dark:bg-[#080808]"
          >
            <div className="flex items-center justify-between border-b border-[#e5dac2] px-5 py-4 dark:border-[#2a210d]">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#8c6416] uppercase dark:text-[#d9b24c]">
                  Anotação · Hino {currentHymn.id}
                </p>
                <h3 className="font-serif-display text-lg font-semibold text-[#1c1812] dark:text-[#f5dc8e]">
                  {currentHymn.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                aria-label="Fechar anotação"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfd2b5] text-[#5a5143] dark:border-[#3a2d10] dark:text-[#c8bfa8]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 p-5">
              <label
                htmlFor="hymnal-note-textarea"
                className="block text-xs font-medium text-[#5a5143] dark:text-[#c8bfa8]"
              >
                Registre o tom musical, momento do culto ou reflexão para o GP
              </label>
              <textarea
                id="hymnal-note-textarea"
                data-testid="hymnal-note-textarea"
                rows={5}
                maxLength={HYMNAL_NOTE_MAX_LENGTH}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Ex.: Tom em Sol Maior (G) · Excelente para abertura da reunião de casais..."
                className="w-full rounded-xl border border-[#cbb78c] bg-[#faf7f0] p-3 text-sm text-[#1c1812] placeholder:text-[#7c715e] focus:border-[#9a6f18] focus:bg-white focus:outline-none dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#8f856e] dark:focus:border-[#d9b24c]"
              />
              <div className="flex items-center justify-between text-xs text-[#6f6452] tabular-nums dark:text-[#8f856e]">
                <span>Deixe em branco para remover a anotação</span>
                <span>
                  {noteDraft.length}/{HYMNAL_NOTE_MAX_LENGTH}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNoteModalOpen(false)}
                  className="min-h-[40px] rounded-lg border border-[#dfd2b5] px-4 py-2 text-xs font-medium text-[#5a5143] dark:border-[#3a2d10] dark:text-[#c8bfa8]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="hymnal-note-save-btn"
                  className="min-h-[40px] rounded-lg bg-[#9a6f18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                >
                  Salvar anotação
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== SHARE MODAL ==================== */}
      <HymnalShareModal hymn={shareOpen ? currentHymn : null} onClose={() => setShareOpen(false)} />
    </div>
  );
}

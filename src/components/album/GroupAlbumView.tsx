import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  Film,
  FolderHeart,
  FolderOpen,
  Images,
  Loader2,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  DriveRemoteFileSummary,
  GroupAlbumPhoto,
  GroupAlbumState,
  RetrospectiveConfig,
} from '../../types/album';
import {
  AnnualPlanningState,
  CalendarEvent,
  MeetingStudyPlan,
  MonthlyThemePlan,
} from '../../types/calendar';
import {
  buildAlbumShareUrl,
  buildMeetingTimelineGroups,
  buildWhatsAppAlbumMessage,
  computeAlbumSummary,
  createDefaultRetrospectiveConfig,
  DEFAULT_DRIVE_ROOT_FOLDER,
  formatIsoDateBr,
  FREE_WORSHIP_INSTRUMENTALS,
  getMeetingCoverPhoto,
  getRetrospectivePhotos,
  GOSPEL_SONG_SUGGESTIONS,
  hasDuplicatePhotoInMeeting,
  reorderMeetingPhotos,
  TimelineMeetingGroup,
} from '../../utils/albumMath';
import {
  computeBlobContentHash,
  createCompressedPreviewDataUrl,
  deleteAlbumPhotoBlob,
  deleteCustomAudioBlob,
  loadAlbumPhotoBlob,
  loadCustomAudioBlob,
  saveAlbumPhotoBlob,
  saveCustomAudioBlob,
} from '../../utils/albumBlobStore';
import { loadGroupAlbumState, saveGroupAlbumState } from '../../utils/albumStorage';
import { subscribeCloudChanges } from '../../utils/cloudStore';
import { sanitizeExternalHttpUrl } from '../../utils/safeUrl';
import {
  connectGoogleDriveAccount,
  disconnectGoogleDriveAccount,
  getGoogleDriveAccessToken,
  initGoogleDriveAuth,
} from '../../utils/googleDriveAuth';
import {
  deleteDrivePhotoFile,
  downloadDrivePhotoBlob,
  ensureGroupDriveRootFolder,
  GoogleDriveAuthExpiredError,
  listDriveAlbumPhotos,
  uploadPhotoToGoogleDrive,
} from '../../utils/googleDriveService';
import { RetrospectiveSlideAsset } from '../../utils/retrospectiveVideoExporter';
import { AlbumConfirmModal } from './AlbumConfirmModal';
import { AlbumGalleryTimeline } from './AlbumGalleryTimeline';
import { AlbumUploadPanel } from './AlbumUploadPanel';
import { CinemaRetrospectiveModal } from './CinemaRetrospectiveModal';
import { RetrospectiveStudio } from './RetrospectiveStudio';

type AlbumSection = 'overview' | 'upload' | 'albums' | 'retrospective';

export interface GroupAlbumViewProps {
  calendarYear: number;
  groupName: string;
  events: CalendarEvent[];
  monthlyThemes?: Record<string, MonthlyThemePlan>;
  studies?: MeetingStudyPlan[];
  annualPlanning?: AnnualPlanningState;
  isAdmin: boolean;
  initialEventId?: string | null;
  onRequestAdminLogin?: () => void;
  onNotify?: (message: string) => void;
}

function GoogleMarkSvg() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function GroupAlbumView({
  calendarYear,
  groupName,
  events,
  monthlyThemes = {},
  studies = [],
  annualPlanning,
  isAdmin,
  initialEventId,
  onRequestAdminLogin,
  onNotify,
}: GroupAlbumViewProps) {
  const [albumState, setAlbumState] = useState<GroupAlbumState>(() => loadGroupAlbumState());
  const skipNextCloudWriteRef = useRef(false);

  const [section, setSection] = useState<AlbumSection>(() =>
    initialEventId ? 'albums' : 'overview'
  );
  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => initialEventId || events[0]?.id || ''
  );
  const [openedGalleryEventId, setOpenedGalleryEventId] = useState<string | null>(
    initialEventId ?? null
  );

  // Full-resolution object URLs resolved from IndexedDB / Google Drive
  const [photoSrcMap, setPhotoSrcMap] = useState<Record<string, string>>({});
  const objectUrlsRef = useRef<string[]>([]);

  // Google Drive Auth & Operations state
  const [driveToken, setDriveToken] = useState<string | null>(() => getGoogleDriveAccessToken());
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(null);
  const [isConnectingDrive, setIsConnectingDrive] = useState(false);
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [driveNotice, setDriveNotice] = useState<string | null>(null);
  const [driveBrowserOpen, setDriveBrowserOpen] = useState(false);
  const [driveRemoteFiles, setDriveRemoteFiles] = useState<DriveRemoteFileSummary[]>([]);
  const [loadingDriveFiles, setLoadingDriveFiles] = useState(false);
  const [folderNameDraft, setFolderNameDraft] = useState(
    () => albumState.driveConfig.rootFolderName || DEFAULT_DRIVE_ROOT_FOLDER
  );

  // Lightbox state
  const [lightboxState, setLightboxState] = useState<{
    photos: GroupAlbumPhoto[];
    index: number;
  } | null>(null);

  // Cinema fullscreen presentation state
  const [cinemaState, setCinemaState] = useState<{
    config: RetrospectiveConfig;
    slides: RetrospectiveSlideAsset[];
    customAudioBlob: Blob | null;
    musicLabel: string;
  } | null>(null);

  // Explicit Confirmation Modal state (mandatory for all destructive/Drive actions)
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    details: string[];
    confirmLabel: string;
    tone: 'danger' | 'gold';
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Persist album state to Supabase cloudStore
  useEffect(() => {
    if (skipNextCloudWriteRef.current) {
      skipNextCloudWriteRef.current = false;
      return;
    }
    saveGroupAlbumState(albumState);
  }, [albumState]);

  // Listen to real-time Supabase changes from other devices
  useEffect(() => {
    return subscribeCloudChanges((changedKeys) => {
      if (changedKeys.includes('group_album')) {
        skipNextCloudWriteRef.current = true;
        setAlbumState(loadGroupAlbumState());
      }
    });
  }, []);

  // Initialize Google Drive Firebase OAuth listener
  useEffect(() => {
    return initGoogleDriveAuth(
      (session) => {
        setDriveToken(session.accessToken);
        setDriveUserEmail(session.user.email ?? null);
      },
      () => {
        setDriveToken(null);
        setDriveUserEmail(null);
      }
    );
  }, []);

  // Ensure selectedEventId stays valid when events load
  useEffect(() => {
    if (!selectedEventId && events.length > 0) {
      setSelectedEventId(events[0].id);
    }
  }, [events, selectedEventId]);

  // Hydrate full-res local IndexedDB blobs into object URLs for crisp display
  useEffect(() => {
    let active = true;
    const hydrateBlobs = async () => {
      const nextEntries: Record<string, string> = {};
      for (const photo of albumState.photos) {
        if (photoSrcMap[photo.id]) continue;
        const blob = await loadAlbumPhotoBlob(photo.id);
        if (!active) return;
        if (blob) {
          const url = URL.createObjectURL(blob);
          objectUrlsRef.current.push(url);
          nextEntries[photo.id] = url;
        }
      }
      if (active && Object.keys(nextEntries).length > 0) {
        setPhotoSrcMap((prev) => ({ ...prev, ...nextEntries }));
      }
    };
    void hydrateBlobs();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumState.photos]);

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Keyboard navigation for high-resolution Lightbox (Left/Right/Escape)
  useEffect(() => {
    if (!lightboxState) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxState(null);
      } else if (e.key === 'ArrowLeft' && lightboxState.photos.length > 1) {
        setLightboxState((prev) =>
          prev
            ? {
                ...prev,
                index: (prev.index - 1 + prev.photos.length) % prev.photos.length,
              }
            : null
        );
      } else if (e.key === 'ArrowRight' && lightboxState.photos.length > 1) {
        setLightboxState((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.photos.length } : null
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxState]);

  const visiblePhotos = useMemo(
    () =>
      isAdmin
        ? albumState.photos
        : albumState.photos.filter((p) => Boolean(albumState.meetingSettings[p.eventId]?.published)),
    [albumState.photos, albumState.meetingSettings, isAdmin]
  );

  const summary = useMemo(
    () => computeAlbumSummary(visiblePhotos, events),
    [visiblePhotos, events]
  );

  const recentMeetingGroups = useMemo(
    () =>
      buildMeetingTimelineGroups(
        albumState.photos,
        events,
        albumState.meetingSettings,
        { mode: 'all' },
        monthlyThemes,
        studies,
        annualPlanning,
        { onlyPublished: !isAdmin, sortDirection: 'desc' }
      ).slice(0, 6),
    [
      albumState.photos,
      events,
      albumState.meetingSettings,
      monthlyThemes,
      studies,
      annualPlanning,
      isAdmin,
    ]
  );

  const driveConnected = Boolean(driveToken);

  const handleConnectGoogleDrive = async () => {
    if (!isAdmin) {
      onRequestAdminLogin?.();
      return;
    }
    setIsConnectingDrive(true);
    setDriveNotice(null);
    try {
      const session = await connectGoogleDriveAccount();
      setDriveToken(session.accessToken);
      setDriveUserEmail(session.user.email ?? null);

      const folderName = folderNameDraft.trim() || DEFAULT_DRIVE_ROOT_FOLDER;
      const rootFolder = await ensureGroupDriveRootFolder(session.accessToken, folderName);

      setAlbumState((prev) => ({
        ...prev,
        driveConfig: {
          ...prev.driveConfig,
          rootFolderId: rootFolder.id,
          rootFolderName: rootFolder.name,
          connectedEmail: session.user.email ?? undefined,
          lastSyncAt: new Date().toISOString(),
        },
      }));
      onNotify?.(`Google Drive conectado com sucesso! Pasta "${rootFolder.name}" pronta.`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível conectar ao Google Drive. Verifique se pop-ups estão liberados.';
      setDriveNotice(msg);
    } finally {
      setIsConnectingDrive(false);
    }
  };

  const handleDisconnectGoogleDrive = () => {
    setConfirmState({
      title: 'Desconectar conta Google Drive?',
      description:
        'As fotografias já enviadas continuarão preservadas no seu Google Drive, mas o envio automático ficará pausado até conectar novamente.',
      details: [`Pasta vinculada: ${albumState.driveConfig.rootFolderName}`],
      confirmLabel: 'Desconectar Drive',
      tone: 'gold',
      action: async () => {
        await disconnectGoogleDriveAccount();
        setDriveToken(null);
        setDriveUserEmail(null);
        setDriveBrowserOpen(false);
        onNotify?.('Conta Google Drive desconectada.');
      },
    });
  };

  const syncSinglePhotoToDrive = useCallback(
    async (photo: GroupAlbumPhoto, token: string): Promise<boolean> => {
      const event = events.find((e) => e.id === photo.eventId);
      if (!event) return false;
      const blob = await loadAlbumPhotoBlob(photo.id);
      if (!blob) {
        setAlbumState((prev) => ({
          ...prev,
          photos: prev.photos.map((p) =>
            p.id === photo.id
              ? {
                  ...p,
                  syncStatus: 'error',
                  syncError: 'Arquivo original não encontrado neste dispositivo.',
                }
              : p
          ),
        }));
        return false;
      }

      setAlbumState((prev) => ({
        ...prev,
        photos: prev.photos.map((p) =>
          p.id === photo.id ? { ...p, syncStatus: 'uploading', syncError: undefined } : p
        ),
      }));

      try {
        const confirmation = await uploadPhotoToGoogleDrive(token, {
          rootFolderName: albumState.driveConfig.rootFolderName || DEFAULT_DRIVE_ROOT_FOLDER,
          knownRootFolderId: albumState.driveConfig.rootFolderId,
          event,
          blob,
          fileName: photo.fileName,
          mimeType: photo.mimeType,
          contentHash: photo.contentHash,
          caption: photo.caption,
        });

        setAlbumState((prev) => ({
          ...prev,
          driveConfig: {
            ...prev.driveConfig,
            rootFolderId: confirmation.rootFolderId,
            lastSyncAt: new Date().toISOString(),
          },
          photos: prev.photos.map((p) =>
            p.id === photo.id
              ? {
                  ...p,
                  storageSource: 'drive',
                  syncStatus: 'synced',
                  syncError: undefined,
                  driveFileId: confirmation.driveFileId,
                  driveFolderId: confirmation.driveFolderId,
                  driveWebViewLink: confirmation.webViewLink,
                  driveThumbnailUrl: confirmation.thumbnailLink,
                }
              : p
          ),
        }));
        return true;
      } catch (err) {
        if (err instanceof GoogleDriveAuthExpiredError) {
          setDriveToken(null);
          setDriveNotice(err.message);
        }
        const message = err instanceof Error ? err.message : 'Falha ao enviar para o Google Drive.';
        setAlbumState((prev) => ({
          ...prev,
          photos: prev.photos.map((p) =>
            p.id === photo.id
              ? { ...p, syncStatus: 'error', syncError: message }
              : p
          ),
        }));
        return false;
      }
    },
    [events, albumState.driveConfig.rootFolderId, albumState.driveConfig.rootFolderName]
  );

  const handleSyncAllPendingToDrive = async () => {
    if (!driveToken) {
      await handleConnectGoogleDrive();
      return;
    }
    const pending = albumState.photos.filter((p) => p.syncStatus !== 'synced');
    if (pending.length === 0) {
      onNotify?.('Todas as fotografias já estão sincronizadas com o Google Drive.');
      return;
    }
    setIsSyncingDrive(true);
    let okCount = 0;
    for (const photo of pending) {
      const ok = await syncSinglePhotoToDrive(photo, driveToken);
      if (ok) okCount += 1;
    }
    setIsSyncingDrive(false);
    onNotify?.(
      `${okCount} de ${pending.length} ${pending.length === 1 ? 'fotografia sincronizada' : 'fotografias sincronizadas'} no Google Drive.`
    );
  };

  const handleBrowseDriveFiles = async () => {
    if (!driveToken) return;
    setDriveBrowserOpen(true);
    setLoadingDriveFiles(true);
    try {
      const files = await listDriveAlbumPhotos(driveToken);
      setDriveRemoteFiles(files);
    } catch (err) {
      if (err instanceof GoogleDriveAuthExpiredError) {
        setDriveToken(null);
      }
      setDriveNotice(
        err instanceof Error ? err.message : 'Não foi possível consultar os arquivos no Drive.'
      );
    } finally {
      setLoadingDriveFiles(false);
    }
  };

  const handleAddPhotos = async (
    event: CalendarEvent,
    files: File[],
    caption: string,
    consentConfirmed: boolean
  ) => {
    if (!isAdmin) {
      onRequestAdminLogin?.();
      return;
    }
    setIsUploadingPhotos(true);
    let addedCount = 0;
    let skippedDuplicates = 0;
    const newlyCreated: GroupAlbumPhoto[] = [];
    const existingCount = albumState.photos.filter((p) => p.eventId === event.id).length;

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const contentHash = await computeBlobContentHash(file);
        if (
          hasDuplicatePhotoInMeeting(
            [...albumState.photos, ...newlyCreated],
            event.id,
            contentHash,
            file.name,
            file.size
          )
        ) {
          skippedDuplicates += 1;
          continue;
        }

        const photoId = `photo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        await saveAlbumPhotoBlob(photoId, file);
        const previewDataUrl = await createCompressedPreviewDataUrl(file);
        const objectUrl = URL.createObjectURL(file);
        objectUrlsRef.current.push(objectUrl);

        setPhotoSrcMap((prev) => ({ ...prev, [photoId]: objectUrl }));

        newlyCreated.push({
          id: photoId,
          eventId: event.id,
          eventDate: event.date,
          fileName: file.name,
          mimeType: file.type || 'image/jpeg',
          sizeBytes: file.size,
          contentHash,
          caption,
          order: existingCount + addedCount,
          addedAt: new Date().toISOString(),
          consentConfirmed,
          storageSource: 'local-pending',
          syncStatus: driveToken ? 'uploading' : 'pending',
          previewDataUrl,
        });
        addedCount += 1;
      }

      if (newlyCreated.length > 0) {
        setAlbumState((prev) => ({
          ...prev,
          photos: [...prev.photos, ...newlyCreated],
        }));

        // If Google Drive is connected, confirm upload for every new photo immediately
        if (driveToken) {
          let syncedNow = 0;
          for (const photo of newlyCreated) {
            const ok = await syncSinglePhotoToDrive(photo, driveToken);
            if (ok) syncedNow += 1;
          }
          onNotify?.(
            `${addedCount} ${addedCount === 1 ? 'foto adicionada' : 'fotos adicionadas'} (${syncedNow} confirmadas no Google Drive).${
              skippedDuplicates > 0 ? ` ${skippedDuplicates} duplicada(s) ignorada(s).` : ''
            }`
          );
        } else {
          onNotify?.(
            `${addedCount} ${addedCount === 1 ? 'foto salva' : 'fotos salvas'} no encontro (pendentes de envio ao Google Drive).${
              skippedDuplicates > 0 ? ` ${skippedDuplicates} duplicada(s) ignorada(s).` : ''
            }`
          );
        }
      } else if (skippedDuplicates > 0) {
        onNotify?.('As fotografias selecionadas já estavam registradas neste encontro.');
      }
    } finally {
      setIsUploadingPhotos(false);
    }
  };

  const handleRequestDeletePhoto = (photo: GroupAlbumPhoto) => {
    if (!isAdmin) {
      onRequestAdminLogin?.();
      return;
    }
    const willDeleteDrive = Boolean(photo.driveFileId && driveToken);
    setConfirmState({
      title: 'Excluir fotografia do álbum?',
      description: willDeleteDrive
        ? 'Esta fotografia será removida do Álbum do Grupo e também excluída permanentemente do Google Drive.'
        : 'Esta fotografia será removida permanentemente do Álbum do Grupo.',
      details: [
        `Arquivo: ${photo.fileName}`,
        `Data do encontro: ${formatIsoDateBr(photo.eventDate)}`,
        ...(photo.driveFileId
          ? [
              willDeleteDrive
                ? 'Ação no Google Drive: excluir arquivo vinculado.'
                : 'Aviso: o Google Drive está desconectado; o arquivo no Drive permanecerá intacto.',
            ]
          : []),
      ],
      confirmLabel: 'Excluir fotografia',
      tone: 'danger',
      action: async () => {
        if (photo.driveFileId && driveToken) {
          await deleteDrivePhotoFile(driveToken, photo.driveFileId);
        }
        await deleteAlbumPhotoBlob(photo.id);
        setAlbumState((prev) => ({
          ...prev,
          photos: prev.photos.filter((p) => p.id !== photo.id),
        }));
        onNotify?.('Fotografia excluída com sucesso.');
      },
    });
  };

  const handleDownloadPhoto = async (photo: GroupAlbumPhoto) => {
    try {
      let blob = await loadAlbumPhotoBlob(photo.id);
      if (!blob && photo.driveFileId && driveToken) {
        blob = await downloadDrivePhotoBlob(driveToken, photo.driveFileId);
      }
      const href = blob ? URL.createObjectURL(blob) : photo.previewDataUrl;
      if (!href) {
        onNotify?.('Conecte o Google Drive para baixar a versão original desta foto.');
        return;
      }
      const a = document.createElement('a');
      a.href = href;
      a.download = photo.fileName || 'foto-gp-alianca.jpg';
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (blob) {
        window.setTimeout(() => URL.revokeObjectURL(href), 1000);
      }
    } catch {
      onNotify?.('Não foi possível baixar esta fotografia agora.');
    }
  };

  const handleTogglePublishMeeting = (eventId: string) => {
    if (!isAdmin) {
      onRequestAdminLogin?.();
      return;
    }
    setAlbumState((prev) => {
      const current = prev.meetingSettings[eventId];
      const nextPublished = !current?.published;
      return {
        ...prev,
        meetingSettings: {
          ...prev.meetingSettings,
          [eventId]: {
            ...current,
            eventId,
            published: nextPublished,
            publishedAt: nextPublished ? new Date().toISOString() : undefined,
          },
        },
      };
    });
  };

  const handleSetCoverPhoto = (eventId: string, photoId: string) => {
    if (!isAdmin) {
      onRequestAdminLogin?.();
      return;
    }
    setAlbumState((prev) => {
      const current = prev.meetingSettings[eventId];
      return {
        ...prev,
        meetingSettings: {
          ...prev.meetingSettings,
          [eventId]: {
            eventId,
            published: current?.published ?? false,
            publishedAt: current?.publishedAt,
            coverPhotoId: photoId,
          },
        },
      };
    });
    onNotify?.('Foto de capa do encontro atualizada!');
  };

  const handleAttachSongAudio = async (songId: string, file: File) => {
    const audioId = `song_audio_${songId}_${Date.now()}`;
    await saveCustomAudioBlob(audioId, file);
    const prevAttachment = albumState.songAudioAttachments?.[songId];
    if (prevAttachment) {
      await deleteCustomAudioBlob(prevAttachment.audioId).catch(() => undefined);
    }
    setAlbumState((prev) => ({
      ...prev,
      songAudioAttachments: {
        ...(prev.songAudioAttachments ?? {}),
        [songId]: {
          songId,
          audioId,
          fileName: file.name,
          attachedAt: new Date().toISOString(),
        },
      },
    }));
    const songTitle = GOSPEL_SONG_SUGGESTIONS.find((s) => s.id === songId)?.title ?? 'Louvor';
    onNotify?.(`Áudio autorizado anexado a "${songTitle}": ${file.name}`);
  };

  const handleRemoveSongAudio = async (songId: string) => {
    const prevAttachment = albumState.songAudioAttachments?.[songId];
    if (prevAttachment) {
      await deleteCustomAudioBlob(prevAttachment.audioId).catch(() => undefined);
    }
    setAlbumState((prev) => {
      const next = { ...(prev.songAudioAttachments ?? {}) };
      delete next[songId];
      return { ...prev, songAudioAttachments: next };
    });
    onNotify?.('Áudio anexado removido. O arranjo instrumental devocional segue disponível.');
  };

  const handleCopyAlbumLink = async (eventId: string, published: boolean) => {
    if (!published) {
      onNotify?.(
        'Por privacidade, publique este álbum para participantes antes de compartilhar o link.'
      );
      return;
    }
    const url = buildAlbumShareUrl(window.location.href, { eventId });
    try {
      await navigator.clipboard.writeText(url);
      onNotify?.('Link do álbum copiado para a área de transferência!');
    } catch {
      onNotify?.(`Link pronto: ${url}`);
    }
  };

  const handleShareMeetingWhatsApp = (group: TimelineMeetingGroup) => {
    if (!group.published) {
      onNotify?.(
        'Por privacidade, publique este álbum para participantes antes de compartilhar no WhatsApp.'
      );
      return;
    }
    const url = buildAlbumShareUrl(window.location.href, { eventId: group.eventId });
    const text = buildWhatsAppAlbumMessage({
      groupName,
      title: group.context.title,
      periodLabel: formatIsoDateBr(group.context.date),
      photoCount: group.photos.length,
      shareUrl: url,
    });
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    const link = document.createElement('a');
    link.href = waUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  };

  const handleLaunchMeetingSlideshow = async (
    group: TimelineMeetingGroup,
    trackId?: string
  ) => {
    const chosenTrackId = trackId || GOSPEL_SONG_SUGGESTIONS[0].id;
    const isSilent = chosenTrackId === 'none';
    const config = createDefaultRetrospectiveConfig(
      group.context.year,
      [group.eventId],
      'custom'
    );
    config.title = group.context.title;
    config.periodLabel = formatIsoDateBr(group.context.date);
    config.noMusicMode = isSilent;
    if (!isSilent) {
      config.musicTrackId = chosenTrackId;
    }

    let attachedBlob: Blob | null = null;
    if (!isSilent && albumState.songAudioAttachments?.[chosenTrackId]) {
      attachedBlob = await loadCustomAudioBlob(
        albumState.songAudioAttachments[chosenTrackId].audioId
      );
    }

    const gospel = GOSPEL_SONG_SUGGESTIONS.find((s) => s.id === chosenTrackId);
    const inst = FREE_WORSHIP_INSTRUMENTALS.find((t) => t.id === chosenTrackId);
    const musicLabel = isSilent
      ? 'Modo álbum navegável'
      : gospel
        ? `${gospel.title} — ${gospel.artist}${attachedBlob ? '' : ' (instrumental)'}`
        : inst?.title || 'Graça Suave (Trilha Instrumental Livre)';

    const slides: RetrospectiveSlideAsset[] = group.photos.map((p) => ({
      id: p.id,
      imageUrl: photoSrcMap[p.id] || p.previewDataUrl || '',
      meetingTitle: group.context.title,
      meetingDateLabel: formatIsoDateBr(p.eventDate),
      caption: p.caption,
    }));
    setCinemaState({
      config,
      slides,
      customAudioBlob: attachedBlob,
      musicLabel,
    });
  };

  const handleLaunchSavedRetrospective = async (savedConfig: RetrospectiveConfig) => {
    const selectedPhotos = getRetrospectivePhotos(visiblePhotos, savedConfig.selectedEventIds);
    if (selectedPhotos.length === 0) {
      onNotify?.('Os encontros desta retrospectiva não possuem fotografias disponíveis.');
      return;
    }
    const eventMap = new Map(events.map((e) => [e.id, e]));
    const slides: RetrospectiveSlideAsset[] = selectedPhotos.map((p) => {
      const evt = eventMap.get(p.eventId);
      return {
        id: p.id,
        imageUrl: photoSrcMap[p.id] || p.previewDataUrl || '',
        meetingTitle: evt?.title || evt?.label || 'Encontro do Grupo',
        meetingDateLabel: formatIsoDateBr(p.eventDate),
        caption: p.caption,
      };
    });
    let blob: Blob | null = null;
    if (!savedConfig.noMusicMode) {
      const perSong = savedConfig.musicTrackId
        ? albumState.songAudioAttachments?.[savedConfig.musicTrackId]
        : undefined;
      if (perSong) {
        blob = await loadCustomAudioBlob(perSong.audioId);
      } else if (savedConfig.customAudioId) {
        blob = await loadCustomAudioBlob(savedConfig.customAudioId);
      }
    }
    const gospel = GOSPEL_SONG_SUGGESTIONS.find((s) => s.id === savedConfig.musicTrackId);
    const musicLabel = savedConfig.noMusicMode
      ? 'Modo álbum navegável'
      : gospel
        ? `${gospel.title} — ${gospel.artist}`
        : 'Trilha Instrumental Devocional';
    setCinemaState({
      config: savedConfig,
      slides,
      customAudioBlob: blob,
      musicLabel,
    });
  };

  const handleExecuteConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Não foi possível concluir a operação.'
      );
    } finally {
      setConfirmBusy(false);
    }
  };

  const driveStatusSummary = driveConnected
    ? summary.pendingCount + summary.errorCount > 0
      ? `Conectado · ${summary.pendingCount + summary.errorCount} pendente(s)`
      : 'Conectado e sincronizado'
    : summary.totalPhotos > 0
      ? 'Drive desconectado (salvo no app)'
      : 'Pronto para conectar';

  return (
    <div className="space-y-6" data-testid="group-album-view">
      {/* OVERVIEW SECTION */}
      {section === 'overview' && (
        <>
          {/* Clean 5-Metric Summary Panel */}
          <section
            aria-label="Resumo do Álbum do Grupo"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="rounded-2xl border border-[#e3d7be] bg-white p-4 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
              <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">Fotografias registradas</p>
              <p
                className="mt-1.5 font-serif text-2xl font-semibold tabular-nums text-[#1e1b14] dark:text-[#f5dc8e]"
                data-testid="album-stat-total-photos"
              >
                {summary.totalPhotos}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e3d7be] bg-white p-4 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
              <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">Encontros com fotos</p>
              <p
                className="mt-1.5 font-serif text-2xl font-semibold tabular-nums text-[#1e1b14] dark:text-[#f5efe0]"
                data-testid="album-stat-meetings"
              >
                {summary.meetingsWithPhotos}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e3d7be] bg-white p-4 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
              <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">Último encontro</p>
              <p className="mt-1.5 truncate text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                {summary.latestMeetingTitle ?? 'Nenhum registro'}
              </p>
              {summary.latestMeetingDate && (
                <p className="mt-0.5 text-[11px] tabular-nums text-[#7a6f5b] dark:text-[#a69d88]">
                  {formatIsoDateBr(summary.latestMeetingDate)}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#e3d7be] bg-white p-4 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
              <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">Período mais recente</p>
              <p className="mt-1.5 text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                {summary.latestPeriodLabel ?? `Ano ${calendarYear}`}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e3d7be] bg-white p-4 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
              <p className="text-xs text-[#6f6452] dark:text-[#a69d88]">Google Drive</p>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                {driveConnected ? (
                  <Cloud className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <CloudOff className="h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                )}
                <span className="truncate">{driveStatusSummary}</span>
              </p>
            </div>
          </section>

          {/* 3 Primary Action Buttons */}
          <section
            aria-label="Ações principais do Álbum do Grupo"
            className="grid gap-3.5 md:grid-cols-3"
          >
            <button
              type="button"
              data-testid="album-btn-add-photos"
              onClick={() => {
                if (!isAdmin) {
                  onRequestAdminLogin?.();
                  return;
                }
                setSection('upload');
              }}
              className="flex min-h-[76px] items-center gap-4 rounded-2xl border border-[#c8ab66] bg-[#9a6f18] px-5 py-4 text-left text-white shadow-xs transition-colors hover:bg-[#825c12] dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 dark:bg-black/15">
                <Camera className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-wide">ADICIONAR FOTOS</p>
                <p className="mt-0.5 text-xs opacity-90">
                  {isAdmin
                    ? 'Vincular fotos aos encontros do calendário'
                    : 'Acesso restrito à liderança'}
                </p>
              </div>
            </button>

            <button
              type="button"
              data-testid="album-btn-view-albums"
              onClick={() => setSection('albums')}
              className="flex min-h-[76px] items-center gap-4 rounded-2xl border border-[#e3d7be] bg-white px-5 py-4 text-left shadow-xs transition-colors hover:border-[#c8ab66] hover:bg-[#faf7f0] dark:border-[#3e3115] dark:bg-[#0b0a07] dark:hover:border-[#8f6f22] dark:hover:bg-[#14110a]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f5ebd1] text-[#8f6714] dark:bg-[#231b0b] dark:text-[#f5dc8e]">
                <Images className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-wide text-[#1e1b14] dark:text-[#f5efe0]">
                  VISUALIZAR ÁLBUNS
                </p>
                <p className="mt-0.5 text-xs text-[#6f6452] dark:text-[#a69d88]">
                  Linha do tempo por encontro, mês, trimestre ou ano
                </p>
              </div>
            </button>

            <button
              type="button"
              data-testid="album-btn-retrospective"
              onClick={() => setSection('retrospective')}
              className="flex min-h-[76px] items-center gap-4 rounded-2xl border border-[#e3d7be] bg-white px-5 py-4 text-left shadow-xs transition-colors hover:border-[#c8ab66] hover:bg-[#faf7f0] dark:border-[#3e3115] dark:bg-[#0b0a07] dark:hover:border-[#8f6f22] dark:hover:bg-[#14110a]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f5ebd1] text-[#8f6714] dark:bg-[#231b0b] dark:text-[#f5dc8e]">
                <Film className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-wide text-[#1e1b14] dark:text-[#f5efe0]">
                  CRIAR RETROSPECTIVA
                </p>
                <p className="mt-0.5 text-xs text-[#6f6452] dark:text-[#a69d88]">
                  Cinema em tela cheia com música gospel e vídeo
                </p>
              </div>
            </button>
          </section>

          {/* Google Drive Connection & Backup Bar */}
          <section className="rounded-2xl border border-[#e3d7be] bg-white p-4 shadow-xs sm:p-5 dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f5ebd1] text-[#8f6714] dark:bg-[#231b0b] dark:text-[#f5dc8e]">
                  <Cloud className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                    Armazenamento no Google Drive
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#6f6452] dark:text-[#a69d88]">
                    {driveConnected
                      ? `Conectado${driveUserEmail ? ` como ${driveUserEmail}` : ''} · Pasta "${albumState.driveConfig.rootFolderName}" organizada por Ano / Mês / Encontro.`
                      : 'Conecte sua conta Google para preservar automaticamente as fotografias na pasta "GP ALIANÇA COM DEUS" organizada por ano, mês e encontro.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 lg:flex-nowrap shrink-0">
                {!driveConnected ? (
                  <>
                    {isAdmin && (
                      <input
                        type="text"
                        aria-label="Nome da pasta no Google Drive"
                        value={folderNameDraft}
                        onChange={(e) => setFolderNameDraft(e.target.value)}
                        placeholder={DEFAULT_DRIVE_ROOT_FOLDER}
                        className="min-h-[42px] w-48 rounded-lg border border-[#dfd2b6] bg-[#faf7f0] px-3 text-xs font-medium text-[#1e1b14] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5efe0]"
                      />
                    )}
                    <button
                      type="button"
                      disabled={isConnectingDrive}
                      onClick={() => void handleConnectGoogleDrive()}
                      data-testid="connect-google-drive-btn"
                      className="inline-flex min-h-[42px] items-center gap-2.5 rounded-lg border border-[#dadce0] bg-white px-4 py-2 text-xs font-semibold text-[#3c4043] shadow-xs hover:bg-[#f8f9fa] disabled:opacity-60"
                    >
                      {isConnectingDrive ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" aria-hidden="true" />
                      ) : (
                        <GoogleMarkSvg />
                      )}
                      <span>
                        {isConnectingDrive ? 'Conectando...' : 'Conectar Google Drive'}
                      </span>
                    </button>
                  </>
                ) : (
                  <>
                    {(summary.pendingCount > 0 || summary.errorCount > 0) && isAdmin && (
                      <button
                        type="button"
                        disabled={isSyncingDrive}
                        onClick={() => void handleSyncAllPendingToDrive()}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#825c12] disabled:opacity-60 dark:bg-[#d9b24c] dark:text-black"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isSyncingDrive ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>
                          Sincronizar pendentes ({summary.pendingCount + summary.errorCount})
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleBrowseDriveFiles()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#dfd2b6] bg-[#faf7f0] px-3 py-2 text-xs font-medium text-[#4b4235] hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#e5dcc6]"
                    >
                      <FolderOpen className="h-4 w-4" aria-hidden="true" />
                      <span>Consultar Drive</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDisconnectGoogleDrive}
                      aria-label="Desconectar Google Drive"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#dfd2b6] bg-white px-3 py-2 text-xs font-medium text-[#6f6452] hover:text-rose-600 dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#a69d88]"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sair</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {driveNotice && (
              <p className="mt-3 text-xs text-rose-700 dark:text-rose-300">{driveNotice}</p>
            )}

            {/* Live Drive files browser */}
            {driveBrowserOpen && (
              <div className="mt-4 border-t border-[#eee6d5] pt-4 dark:border-[#241d0f]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                    Fotografias armazenadas no Google Drive ({driveRemoteFiles.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => setDriveBrowserOpen(false)}
                    className="text-xs text-[#6f6452] hover:underline dark:text-[#a69d88]"
                  >
                    Fechar lista
                  </button>
                </div>

                {loadingDriveFiles ? (
                  <p className="mt-3 flex items-center gap-2 text-xs text-[#6f6452] dark:text-[#a69d88]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Consultando arquivos no Google Drive...
                  </p>
                ) : driveRemoteFiles.length === 0 ? (
                  <p className="mt-3 text-xs text-[#6f6452] dark:text-[#a69d88]">
                    Nenhuma fotografia sincronizada na pasta do grupo no Google Drive ainda.
                  </p>
                ) : (
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {driveRemoteFiles.map((file) => (
                      <li
                        key={file.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#ece3cf] bg-[#faf7f0] px-3 py-2 text-xs dark:border-[#241d0f] dark:bg-[#14110a]"
                      >
                        <span className="truncate text-[#1e1b14] dark:text-[#f5efe0]">
                          {file.name}
                        </span>
                        {sanitizeExternalHttpUrl(file.webViewLink) && (
                          <a
                            href={sanitizeExternalHttpUrl(file.webViewLink) ?? '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-medium text-[#8f6714] hover:underline dark:text-[#f5dc8e]"
                          >
                            <span>Abrir</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* Latest Meetings With Photos */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                Últimos encontros registrados
              </h3>
              {recentMeetingGroups.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSection('albums')}
                  className="text-xs font-semibold text-[#8f6714] hover:underline dark:text-[#f5dc8e]"
                >
                  Ver linha do tempo completa
                </button>
              )}
            </div>

            {recentMeetingGroups.length === 0 ? (
              <div className="rounded-2xl border border-[#e3d7be] bg-white px-6 py-12 text-center shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5ebd1] text-[#8f6714] dark:bg-[#231b0b] dark:text-[#f5dc8e]">
                  <FolderHeart className="h-7 w-7" aria-hidden="true" />
                </div>
                <h4 className="mt-4 font-serif text-lg font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                  Comece a construir a memória visual do {groupName}
                </h4>
                <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-[#6f6452] dark:text-[#a69d88]">
                  Registre as fotografias dos encontros, comunhões, estudos e celebrações do grupo. Depois, transforme cada trimestre ou ano em uma retrospectiva emocionante em tela cheia.
                </p>
                <div className="mt-5 flex justify-center">
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => setSection('upload')}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#9a6f18] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>Adicionar primeiras fotos</span>
                    </button>
                  ) : onRequestAdminLogin ? (
                    <button
                      type="button"
                      onClick={onRequestAdminLogin}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#c8ab66] bg-[#faf4e4] px-5 py-2.5 text-sm font-semibold text-[#7b5810] dark:border-[#6e551a] dark:bg-[#1f1809] dark:text-[#f5dc8e]"
                    >
                      <Lock className="h-4 w-4" aria-hidden="true" />
                      <span>Entrar como liderança para adicionar fotos</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {recentMeetingGroups.map((group) => {
                  const cover = getMeetingCoverPhoto(group.photos, group.coverPhotoId);
                  const coverSrc = cover ? photoSrcMap[cover.id] || cover.previewDataUrl || '' : '';
                  return (
                    <article
                      key={group.eventId}
                      className="group overflow-hidden rounded-2xl border border-[#e3d7be] bg-white shadow-xs transition-colors hover:border-[#c8ab66] dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none dark:hover:border-[#8f6f22]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setOpenedGalleryEventId(group.eventId);
                          setSection('albums');
                        }}
                        className="block w-full text-left"
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#14110a]">
                          {coverSrc ? (
                            <img
                              src={coverSrc}
                              alt={group.context.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs text-[#a69d88]">
                              {group.context.title}
                            </div>
                          )}
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-4 pb-3 pt-10">
                            <p className="text-xs font-medium tabular-nums text-[#f5dc8e]">
                              {formatIsoDateBr(group.context.date)} · {group.photos.length}{' '}
                              {group.photos.length === 1 ? 'foto' : 'fotos'}
                            </p>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center justify-between gap-2 p-4">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenedGalleryEventId(group.eventId);
                            setSection('albums');
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <h4 className="truncate font-serif text-base font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                            {group.context.title}
                          </h4>
                          <p className="mt-0.5 truncate text-xs text-[#6f6452] dark:text-[#a69d88]">
                            {group.context.monthThemeTitle || group.context.label}
                            {isAdmin ? ` · ${group.published ? 'Publicado' : 'Privado'}` : ''}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleLaunchMeetingSlideshow(group)}
                          title="Apresentar encontro em tela cheia"
                          aria-label={`Apresentar ${group.context.title} em tela cheia`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dfd2b6] bg-[#faf7f0] text-[#8f6714] hover:border-[#9a6f18] hover:bg-[#f5ebd1] dark:border-[#3e3115] dark:bg-[#14110a] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]"
                        >
                          <Play className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Saved Retrospectives Shelf */}
          {albumState.retrospectives.length > 0 && (
            <section className="space-y-3" data-testid="saved-retrospectives-shelf">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
                  Retrospectivas salvas
                </h3>
                <button
                  type="button"
                  onClick={() => setSection('retrospective')}
                  className="text-xs font-semibold text-[#8f6714] hover:underline dark:text-[#f5dc8e]"
                >
                  Criar nova retrospectiva
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {albumState.retrospectives.slice(0, 6).map((retro) => {
                  const song = GOSPEL_SONG_SUGGESTIONS.find((s) => s.id === retro.musicTrackId);
                  return (
                    <div
                      key={retro.id}
                      className="flex items-center justify-between gap-2.5 overflow-hidden rounded-2xl border border-[#e3d7be] bg-white px-3.5 py-3 shadow-xs dark:border-[#3e3115] dark:bg-[#0b0a07] dark:shadow-none"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-sm font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                          {retro.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#6f6452] dark:text-[#a69d88]">
                          {retro.periodLabel}
                          {song ? ` · ${song.title}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleLaunchSavedRetrospective(retro)}
                          aria-label={`Apresentar ${retro.title}`}
                          className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#9a6f18] px-3 text-xs font-semibold text-white hover:bg-[#825c12] dark:bg-[#d9b24c] dark:text-black"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tocar</span>
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() =>
                              setAlbumState((prev) => ({
                                ...prev,
                                retrospectives: prev.retrospectives.filter((r) => r.id !== retro.id),
                              }))
                            }
                            aria-label={`Remover retrospectiva ${retro.title}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#e3d7be] text-[#6f6452] hover:border-rose-300 hover:text-rose-600 dark:border-[#2c2310] dark:text-[#a69d88]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      {/* UPLOAD & MANAGE SECTION */}
      {section === 'upload' && (
        <AlbumUploadPanel
          events={events}
          photos={albumState.photos}
          meetingSettings={albumState.meetingSettings}
          monthlyThemes={monthlyThemes}
          studies={studies}
          annualPlanning={annualPlanning}
          selectedEventId={selectedEventId}
          onSelectEventId={setSelectedEventId}
          driveConnected={driveConnected}
          driveRootFolderName={albumState.driveConfig.rootFolderName}
          isUploading={isUploadingPhotos}
          onAddPhotos={handleAddPhotos}
          onUpdateCaption={(photoId, caption) =>
            setAlbumState((prev) => ({
              ...prev,
              photos: prev.photos.map((p) => (p.id === photoId ? { ...p, caption } : p)),
            }))
          }
          onReorderPhoto={(eventId, photoId, direction) =>
            setAlbumState((prev) => ({
              ...prev,
              photos: reorderMeetingPhotos(prev.photos, eventId, photoId, direction),
            }))
          }
          onRequestDeletePhoto={handleRequestDeletePhoto}
          onRetryPhotoSync={async (photo) => {
            if (!driveToken) {
              await handleConnectGoogleDrive();
              return;
            }
            const ok = await syncSinglePhotoToDrive(photo, driveToken);
            if (ok) onNotify?.('Fotografia sincronizada com o Google Drive!');
          }}
          onDownloadPhoto={handleDownloadPhoto}
          onTogglePublishMeeting={handleTogglePublishMeeting}
          onSetCoverPhoto={handleSetCoverPhoto}
          onOpenGalleryForMeeting={(eventId) => {
            setOpenedGalleryEventId(eventId);
            setSection('albums');
          }}
          onOpenLightbox={(list, idx) => setLightboxState({ photos: list, index: idx })}
          onBackToOverview={() => setSection('overview')}
          photoSrcMap={photoSrcMap}
        />
      )}

      {/* TIMELINE & GALLERY SECTION */}
      {section === 'albums' && (
        <AlbumGalleryTimeline
          calendarYear={calendarYear}
          events={events}
          photos={albumState.photos}
          meetingSettings={albumState.meetingSettings}
          monthlyThemes={monthlyThemes}
          studies={studies}
          annualPlanning={annualPlanning}
          isAdmin={isAdmin}
          photoSrcMap={photoSrcMap}
          initialOpenEventId={openedGalleryEventId}
          onClearInitialOpenEventId={() => setOpenedGalleryEventId(null)}
          onBackToOverview={() => {
            setOpenedGalleryEventId(null);
            setSection('overview');
          }}
          onOpenManageMeeting={(eventId) => {
            if (!isAdmin) {
              onRequestAdminLogin?.();
              return;
            }
            setSelectedEventId(eventId);
            setSection('upload');
          }}
          onOpenLightbox={(list, idx) => setLightboxState({ photos: list, index: idx })}
          onDownloadPhoto={handleDownloadPhoto}
          onCopyAlbumLink={(eventId, published) => void handleCopyAlbumLink(eventId, published)}
          onShareMeetingWhatsApp={handleShareMeetingWhatsApp}
          onLaunchMeetingSlideshow={(group, trackId) =>
            void handleLaunchMeetingSlideshow(group, trackId)
          }
          onTogglePublishMeeting={handleTogglePublishMeeting}
        />
      )}

      {/* RETROSPECTIVE STUDIO SECTION */}
      {section === 'retrospective' && (
        <RetrospectiveStudio
          calendarYear={calendarYear}
          groupName={groupName}
          events={events}
          photos={albumState.photos}
          meetingSettings={albumState.meetingSettings}
          isAdmin={isAdmin}
          photoSrcMap={photoSrcMap}
          songAudioAttachments={albumState.songAudioAttachments ?? {}}
          onAttachSongAudio={handleAttachSongAudio}
          onRemoveSongAudio={handleRemoveSongAudio}
          onBackToOverview={() => setSection('overview')}
          onPresentCinema={(params) => setCinemaState(params)}
          onSaveRetrospectiveConfig={(nextConfig) =>
            setAlbumState((prev) => ({
              ...prev,
              retrospectives: [
                nextConfig,
                ...prev.retrospectives.filter((r) => r.id !== nextConfig.id),
              ].slice(0, 20),
            }))
          }
          onShareRetrospectiveWhatsApp={(cfg, photoCount, hasPublished) => {
            if (!hasPublished) {
              onNotify?.(
                'Publique ao menos um encontro desta retrospectiva para liberar o compartilhamento.'
              );
              return;
            }
            const shareUrl = buildAlbumShareUrl(window.location.href, {
              retrospectiveTitle: cfg.title,
            });
            const msg = buildWhatsAppAlbumMessage({
              groupName,
              title: cfg.title,
              periodLabel: cfg.periodLabel,
              photoCount,
              shareUrl,
              closingQuote: cfg.closingQuote,
              closingVerse: cfg.closingVerse,
            });
            const link = document.createElement('a');
            link.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.click();
          }}
          onCopyRetrospectiveLink={async (cfg, hasPublished) => {
            if (!hasPublished) {
              onNotify?.(
                'Publique ao menos um encontro desta retrospectiva antes de gerar um link público.'
              );
              return;
            }
            const shareUrl = buildAlbumShareUrl(window.location.href, {
              retrospectiveTitle: cfg.title,
            });
            try {
              await navigator.clipboard.writeText(shareUrl);
              onNotify?.('Link da retrospectiva copiado!');
            } catch {
              onNotify?.(`Link pronto: ${shareUrl}`);
            }
          }}
          onNotify={onNotify}
        />
      )}

      {/* High-Resolution Fullscreen Lightbox */}
      {lightboxState && lightboxState.photos[lightboxState.index] && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-between bg-black/95 p-4 text-white"
          role="dialog"
          aria-modal="true"
          aria-label="Visualização ampliada da fotografia"
          data-testid="album-lightbox"
        >
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs tabular-nums text-[#cfc6b0]">
              {lightboxState.index + 1} / {lightboxState.photos.length} ·{' '}
              {formatIsoDateBr(lightboxState.photos[lightboxState.index].eventDate)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void handleDownloadPhoto(lightboxState.photos[lightboxState.index])
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium hover:border-[#d9b24c]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Baixar</span>
              </button>
              <button
                type="button"
                onClick={() => setLightboxState(null)}
                aria-label="Fechar ampliação"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 hover:border-[#d9b24c]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden py-4">
            {lightboxState.photos.length > 1 && (
              <button
                type="button"
                aria-label="Foto anterior"
                onClick={() =>
                  setLightboxState((prev) =>
                    prev
                      ? {
                          ...prev,
                          index: (prev.index - 1 + prev.photos.length) % prev.photos.length,
                        }
                      : null
                  )
                }
                className="absolute left-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black hover:text-[#f5dc8e]"
              >
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
            )}

            <img
              src={
                photoSrcMap[lightboxState.photos[lightboxState.index].id] ||
                lightboxState.photos[lightboxState.index].previewDataUrl ||
                ''
              }
              alt={
                lightboxState.photos[lightboxState.index].caption ||
                lightboxState.photos[lightboxState.index].fileName
              }
              referrerPolicy="no-referrer"
              className="max-h-[78vh] max-w-[92vw] rounded-xl object-contain"
            />

            {lightboxState.photos.length > 1 && (
              <button
                type="button"
                aria-label="Próxima foto"
                onClick={() =>
                  setLightboxState((prev) =>
                    prev ? { ...prev, index: (prev.index + 1) % prev.photos.length } : null
                  )
                }
                className="absolute right-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black hover:text-[#f5dc8e]"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="text-center">
            <p className="font-serif text-sm text-[#f5efe0]">
              {lightboxState.photos[lightboxState.index].caption ||
                lightboxState.photos[lightboxState.index].fileName}
            </p>
            <p className="mt-0.5 text-[11px] text-[#b8ae99]">
              {events.find((e) => e.id === lightboxState.photos[lightboxState.index].eventId)
                ?.title ?? 'Encontro do Grupo'}{' '}
              · Use as setas ← → do teclado para navegar
            </p>
          </div>
        </div>
      )}

      {/* Fullscreen Cinema Retrospective Modal */}
      {cinemaState && (
        <CinemaRetrospectiveModal
          open
          config={cinemaState.config}
          slides={cinemaState.slides}
          customAudioBlob={cinemaState.customAudioBlob}
          songAudioAttachments={albumState.songAudioAttachments ?? {}}
          musicLabel={cinemaState.musicLabel}
          onClose={() => setCinemaState(null)}
        />
      )}

      {/* Explicit Confirmation Modal for Destructive / Drive Operations */}
      <AlbumConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        details={confirmState?.details ?? []}
        confirmLabel={confirmState?.confirmLabel}
        tone={confirmState?.tone}
        busy={confirmBusy}
        onConfirm={() => void handleExecuteConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

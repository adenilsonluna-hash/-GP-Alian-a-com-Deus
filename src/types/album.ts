export type AlbumSyncStatus = 'synced' | 'pending' | 'uploading' | 'error';

export type AlbumStorageSource = 'drive' | 'local-pending' | 'cloud-inline';

export interface GroupAlbumPhoto {
  id: string;
  /** References an existing CalendarEvent.id (single source of truth) */
  eventId: string;
  /** ISO date YYYY-MM-DD copied from the linked CalendarEvent for fast chronological sorting */
  eventDate: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** Deterministic fingerprint used to prevent duplicate uploads */
  contentHash: string;
  caption: string;
  order: number;
  addedAt: string;
  addedBy?: string;
  /** Privacy / participant image consent confirmation */
  consentConfirmed: boolean;
  storageSource: AlbumStorageSource;
  syncStatus: AlbumSyncStatus;
  syncError?: string;
  driveFileId?: string;
  driveFolderId?: string;
  driveWebViewLink?: string;
  driveThumbnailUrl?: string;
  /** Lightweight compressed preview Data URL so thumbnails render across devices */
  previewDataUrl?: string;
}

export interface MeetingAlbumSettings {
  eventId: string;
  /** Admin-controlled publication flag; false by default for group privacy */
  published: boolean;
  publishedAt?: string;
  shareToken?: string;
  coverPhotoId?: string;
}

export interface GroupDriveConfig {
  rootFolderId?: string;
  rootFolderName: string;
  lastSyncAt?: string;
  connectedEmail?: string;
}

export type AlbumFilterMode = 'meeting' | 'month' | 'quarter' | 'year' | 'all';

export type RetrospectivePeriodKind =
  | 'monthly'
  | 'quarterly'
  | 'semiannual'
  | 'annual'
  | 'custom';

export type RetrospectiveTransitionStyle = 'fade' | 'zoom' | 'slide';

export interface GospelSongSuggestion {
  id: string;
  title: string;
  artist: string;
  /** 'gospel-catalog' plays bespoke devotional instrumental or user-attached authorized MP3/WAV; 'instrumental-free' is pure instrumental */
  kind: 'gospel-catalog' | 'instrumental-free';
  mood: string;
  tempoBpm?: number;
  musicalKey?: string;
}

export interface SongAudioAttachment {
  songId: string;
  audioId: string;
  fileName: string;
  attachedAt: string;
}

export interface RetrospectiveConfig {
  id: string;
  title: string;
  periodKind: RetrospectivePeriodKind;
  periodLabel: string;
  /** Optional filter params for monthly/quarterly/semiannual/custom */
  year: number;
  month?: number;
  quarter?: 1 | 2 | 3 | 4;
  semester?: 1 | 2;
  startDate?: string;
  endDate?: string;
  selectedEventIds: string[];
  musicTrackId: string;
  /** Built-in royalty-free fallback instrumental track when a catalog song has no attached file */
  fallbackInstrumentalId: string;
  customAudioId?: string;
  customAudioName?: string;
  slideDurationSec: number;
  transitionStyle: RetrospectiveTransitionStyle;
  kenBurnsMotion: boolean;
  openingTitle: string;
  openingSubtitle: string;
  closingQuote: string;
  closingVerse: string;
  noMusicMode: boolean;
  createdAt: string;
}

export interface GroupAlbumState {
  photos: GroupAlbumPhoto[];
  meetingSettings: Record<string, MeetingAlbumSettings>;
  driveConfig: GroupDriveConfig;
  retrospectives: RetrospectiveConfig[];
  songAudioAttachments?: Record<string, SongAudioAttachment>;
}

export interface ResolvedMeetingContext {
  eventId: string;
  date: string;
  year: number;
  month: number;
  quarter: 1 | 2 | 3 | 4;
  title: string;
  label: string;
  category: string;
  time: string;
  location: string;
  monthThemeTitle: string;
  description: string;
  bibleRef: string;
}

export interface AlbumSummaryStats {
  totalPhotos: number;
  meetingsWithPhotos: number;
  latestMeetingTitle: string | null;
  latestMeetingDate: string | null;
  latestPeriodLabel: string | null;
  syncedCount: number;
  pendingCount: number;
  errorCount: number;
}

export interface DriveRemoteFileSummary {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  parents?: string[];
  appProperties?: Record<string, string>;
}

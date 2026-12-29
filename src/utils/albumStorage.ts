import { GroupAlbumState } from '../types/album';
import { createEmptyGroupAlbumState, DEFAULT_DRIVE_ROOT_FOLDER } from './albumMath';
import { readCloudValue, writeCloudValue } from './cloudStore';

export function sanitizeGroupAlbumState(raw: unknown): GroupAlbumState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyGroupAlbumState();
  }
  const obj = raw as Partial<GroupAlbumState>;
  const photos = Array.isArray(obj.photos)
    ? obj.photos.filter(
        (p): p is GroupAlbumState['photos'][number] =>
          Boolean(p && typeof p === 'object' && typeof p.id === 'string' && typeof p.eventId === 'string')
      )
    : [];

  const meetingSettings =
    obj.meetingSettings && typeof obj.meetingSettings === 'object' ? obj.meetingSettings : {};

  const driveConfig = {
    rootFolderName:
      typeof obj.driveConfig?.rootFolderName === 'string' && obj.driveConfig.rootFolderName.trim()
        ? obj.driveConfig.rootFolderName.trim()
        : DEFAULT_DRIVE_ROOT_FOLDER,
    rootFolderId:
      typeof obj.driveConfig?.rootFolderId === 'string' ? obj.driveConfig.rootFolderId : undefined,
    lastSyncAt:
      typeof obj.driveConfig?.lastSyncAt === 'string' ? obj.driveConfig.lastSyncAt : undefined,
    connectedEmail:
      typeof obj.driveConfig?.connectedEmail === 'string' ? obj.driveConfig.connectedEmail : undefined,
  };

  const retrospectives = Array.isArray(obj.retrospectives)
    ? obj.retrospectives.filter(
        (r): r is GroupAlbumState['retrospectives'][number] =>
          Boolean(r && typeof r === 'object' && typeof r.id === 'string')
      )
    : [];

  const songAudioAttachments =
    obj.songAudioAttachments && typeof obj.songAudioAttachments === 'object'
      ? obj.songAudioAttachments
      : {};

  return {
    photos,
    meetingSettings,
    driveConfig,
    retrospectives,
    songAudioAttachments,
  };
}

export function loadGroupAlbumState(): GroupAlbumState {
  const stored = readCloudValue<GroupAlbumState>('group_album');
  return sanitizeGroupAlbumState(stored);
}

export function saveGroupAlbumState(state: GroupAlbumState): void {
  writeCloudValue('group_album', state);
}

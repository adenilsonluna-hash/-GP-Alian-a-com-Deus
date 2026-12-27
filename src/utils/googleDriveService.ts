import { DriveRemoteFileSummary } from '../types/album';
import { CalendarEvent } from '../types/calendar';
import { buildDriveFolderSegments, DEFAULT_DRIVE_ROOT_FOLDER } from './albumMath';
import { clearGoogleDriveAccessToken } from './googleDriveAuth';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const APP_TAG = 'gp-alianca-album';

export class GoogleDriveAuthExpiredError extends Error {
  constructor(message = 'Sessão do Google Drive expirada. Conecte novamente para continuar.') {
    super(message);
    this.name = 'GoogleDriveAuthExpiredError';
  }
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    clearGoogleDriveAccessToken();
    throw new GoogleDriveAuthExpiredError();
  }
  return res;
}

export async function findOrCreateDriveFolder(
  accessToken: string,
  folderName: string,
  parentFolderId?: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const escapedName = escapeDriveQueryValue(folderName);
  const parentClause = parentFolderId
    ? ` and '${escapeDriveQueryValue(parentFolderId)}' in parents`
    : " and 'root' in parents";
  const q = `mimeType='${FOLDER_MIME}' and name='${escapedName}' and trashed=false${parentClause}`;
  const searchUrl = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(
    q
  )}&fields=files(id,name,webViewLink)&pageSize=5`;

  const searchRes = await driveFetch(searchUrl, accessToken);
  if (!searchRes.ok) {
    const detail = await searchRes.text().catch(() => '');
    throw new Error(`Erro ao consultar pasta "${folderName}" no Google Drive (${searchRes.status}). ${detail.slice(0, 120)}`);
  }

  const searchJson = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string; webViewLink?: string }>;
  };

  if (searchJson.files && searchJson.files.length > 0) {
    return searchJson.files[0];
  }

  const createRes = await driveFetch(
    `${DRIVE_API_BASE}/files?fields=id,name,webViewLink`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: FOLDER_MIME,
        ...(parentFolderId ? { parents: [parentFolderId] } : {}),
        appProperties: {
          gpApp: APP_TAG,
        },
      }),
    }
  );

  if (!createRes.ok) {
    const detail = await createRes.text().catch(() => '');
    throw new Error(`Erro ao criar pasta "${folderName}" no Google Drive (${createRes.status}). ${detail.slice(0, 120)}`);
  }

  const created = (await createRes.json()) as { id?: string; name?: string; webViewLink?: string };
  if (!created.id) {
    throw new Error(`O Google Drive não confirmou a criação da pasta "${folderName}".`);
  }

  return {
    id: created.id,
    name: created.name || folderName,
    webViewLink: created.webViewLink,
  };
}

export async function ensureGroupDriveRootFolder(
  accessToken: string,
  rootFolderName = DEFAULT_DRIVE_ROOT_FOLDER
): Promise<{ id: string; name: string; webViewLink?: string }> {
  return findOrCreateDriveFolder(accessToken, rootFolderName);
}

export async function ensureMeetingDriveFolderPath(
  accessToken: string,
  rootFolderName: string,
  event: Pick<CalendarEvent, 'date' | 'title' | 'label'>,
  knownRootFolderId?: string
): Promise<{
  rootFolderId: string;
  yearFolderId: string;
  monthFolderId: string;
  meetingFolderId: string;
  pathLabel: string;
}> {
  const segments = buildDriveFolderSegments(rootFolderName, event);

  const rootFolder = knownRootFolderId
    ? { id: knownRootFolderId, name: segments.root }
    : await findOrCreateDriveFolder(accessToken, segments.root);

  const yearFolder = await findOrCreateDriveFolder(accessToken, segments.year, rootFolder.id);
  const monthFolder = await findOrCreateDriveFolder(accessToken, segments.month, yearFolder.id);
  const meetingFolder = await findOrCreateDriveFolder(accessToken, segments.meeting, monthFolder.id);

  return {
    rootFolderId: rootFolder.id,
    yearFolderId: yearFolder.id,
    monthFolderId: monthFolder.id,
    meetingFolderId: meetingFolder.id,
    pathLabel: `${segments.root} / ${segments.year} / ${segments.month} / ${segments.meeting}`,
  };
}

async function findExistingPhotoInFolder(
  accessToken: string,
  folderId: string,
  contentHash: string,
  fileName: string
): Promise<DriveRemoteFileSummary | null> {
  const byHashQuery = `'${escapeDriveQueryValue(folderId)}' in parents and trashed=false and appProperties has { key='gpContentHash' and value='${escapeDriveQueryValue(contentHash)}' }`;
  const hashUrl = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(
    byHashQuery
  )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,parents,appProperties)&pageSize=3`;

  const hashRes = await driveFetch(hashUrl, accessToken);
  if (hashRes.ok) {
    const data = (await hashRes.json()) as { files?: DriveRemoteFileSummary[] };
    if (data.files && data.files.length > 0) {
      return data.files[0];
    }
  }

  const byNameQuery = `'${escapeDriveQueryValue(folderId)}' in parents and trashed=false and name='${escapeDriveQueryValue(fileName)}'`;
  const nameUrl = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(
    byNameQuery
  )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,parents,appProperties)&pageSize=3`;

  const nameRes = await driveFetch(nameUrl, accessToken);
  if (nameRes.ok) {
    const data = (await nameRes.json()) as { files?: DriveRemoteFileSummary[] };
    if (data.files && data.files.length > 0) {
      return data.files[0];
    }
  }

  return null;
}

export interface UploadedDrivePhotoConfirmation {
  driveFileId: string;
  driveFolderId: string;
  rootFolderId: string;
  webViewLink?: string;
  thumbnailLink?: string;
  deduplicated: boolean;
}

/**
 * Uploads a photo binary to Google Drive inside "GP ALIANÇA COM DEUS / Year / Month / Meeting".
 * Deduplicates by contentHash or filename before uploading, and ONLY resolves after Drive
 * confirms a valid file ID.
 */
export async function uploadPhotoToGoogleDrive(
  accessToken: string,
  params: {
    rootFolderName: string;
    knownRootFolderId?: string;
    event: Pick<CalendarEvent, 'id' | 'date' | 'title' | 'label'>;
    blob: Blob;
    fileName: string;
    mimeType: string;
    contentHash: string;
    caption?: string;
  }
): Promise<UploadedDrivePhotoConfirmation> {
  const folderPath = await ensureMeetingDriveFolderPath(
    accessToken,
    params.rootFolderName,
    params.event,
    params.knownRootFolderId
  );

  // Prevent duplicate file upload
  const existing = await findExistingPhotoInFolder(
    accessToken,
    folderPath.meetingFolderId,
    params.contentHash,
    params.fileName
  );
  if (existing?.id) {
    return {
      driveFileId: existing.id,
      driveFolderId: folderPath.meetingFolderId,
      rootFolderId: folderPath.rootFolderId,
      webViewLink: existing.webViewLink,
      thumbnailLink: existing.thumbnailLink,
      deduplicated: true,
    };
  }

  const metadata = {
    name: params.fileName,
    mimeType: params.mimeType || 'image/jpeg',
    parents: [folderPath.meetingFolderId],
    description: params.caption || `Encontro: ${params.event.title} (${params.event.date})`,
    appProperties: {
      gpApp: APP_TAG,
      gpEventId: params.event.id,
      gpEventDate: params.event.date,
      gpContentHash: params.contentHash,
    },
  };

  const boundary = `gp_alianca_boundary_${Date.now().toString(36)}`;
  const delimiter = `--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const metadataPart = `${delimiter}Content-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
    metadata
  )}\r\n${delimiter}Content-Type: ${params.mimeType || 'image/jpeg'}\r\n\r\n`;

  const bodyBlob = new Blob([metadataPart, params.blob, closeDelimiter], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const uploadRes = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,webViewLink,thumbnailLink`,
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: bodyBlob,
    }
  );

  if (!uploadRes.ok) {
    const detail = await uploadRes.text().catch(() => '');
    throw new Error(`Falha ao enviar "${params.fileName}" ao Google Drive (${uploadRes.status}). ${detail.slice(0, 120)}`);
  }

  const confirmed = (await uploadRes.json()) as {
    id?: string;
    webViewLink?: string;
    thumbnailLink?: string;
  };

  if (!confirmed.id) {
    throw new Error(`O Google Drive não confirmou o salvamento de "${params.fileName}".`);
  }

  return {
    driveFileId: confirmed.id,
    driveFolderId: folderPath.meetingFolderId,
    rootFolderId: folderPath.rootFolderId,
    webViewLink: confirmed.webViewLink,
    thumbnailLink: confirmed.thumbnailLink,
    deduplicated: false,
  };
}

/**
 * Lists photographs stored by GP Aliança com Deus in the connected Google Drive account.
 */
export async function listDriveAlbumPhotos(
  accessToken: string
): Promise<DriveRemoteFileSummary[]> {
  const q = `trashed=false and mimeType contains 'image/' and appProperties has { key='gpApp' and value='${APP_TAG}' }`;
  const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(
    q
  )}&orderBy=modifiedTime desc&pageSize=100&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,parents,appProperties)`;

  const res = await driveFetch(url, accessToken);
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Não foi possível consultar as fotografias no Google Drive (${res.status}). ${detail.slice(0, 120)}`);
  }

  const data = (await res.json()) as { files?: DriveRemoteFileSummary[] };
  return Array.isArray(data.files) ? data.files : [];
}

/**
 * Downloads an image file's binary content from Google Drive using the authenticated Bearer token.
 */
export async function downloadDrivePhotoBlob(
  accessToken: string,
  fileId: string
): Promise<Blob> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  if (!res.ok) {
    throw new Error(`Não foi possível carregar a fotografia do Google Drive (${res.status}).`);
  }
  return res.blob();
}

/**
 * Deletes a file from Google Drive. Must ONLY be invoked after explicit user confirmation.
 */
export async function deleteDrivePhotoFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Não foi possível excluir o arquivo no Google Drive (${res.status}).`);
  }
}

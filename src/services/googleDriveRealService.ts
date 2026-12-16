import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { AudioRecording, DriveRemoteFile } from '../types';

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
] as const;

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of GOOGLE_DRIVE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

// In-memory OAuth access token cache only (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initGoogleDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthUnavailable?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthUnavailable?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthUnavailable?.();
    }
  });
}

export async function signInWithGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Drive access token from sign-in.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearDriveAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Google Drive OAuth session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

async function parseDriveError(res: Response): Promise<never> {
  if (res.status === 401) {
    clearDriveAccessToken();
    throw new DriveAuthExpiredError();
  }
  let message = `Google Drive API HTTP ${res.status}`;
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body?.error?.message) {
      message = body.error.message;
    }
  } catch {
    // ignore JSON parse failure
  }
  throw new Error(message);
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function findOrCreateDriveFolder(
  accessToken: string,
  folderName: string
): Promise<{ id: string; name: string }> {
  const cleanName = folderName.trim() || 'Z-CORE Captures';
  const query = `name = '${escapeDriveQueryValue(
    cleanName
  )}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      query
    )}&fields=files(id,name)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!searchRes.ok) await parseDriveError(searchRes);

  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string }>;
  };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0];
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: cleanName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) await parseDriveError(createRes);
  return (await createRes.json()) as { id: string; name: string };
}

export async function listDriveFilesInFolderReal(
  accessToken: string,
  folderName: string
): Promise<DriveRemoteFile[]> {
  const cleanName = folderName.trim() || 'Z-CORE Captures';
  const folderQuery = `name = '${escapeDriveQueryValue(
    cleanName
  )}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;

  const folderRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      folderQuery
    )}&fields=files(id,name)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!folderRes.ok) await parseDriveError(folderRes);

  const folderData = (await folderRes.json()) as {
    files?: Array<{ id: string; name: string }>;
  };
  const folder = folderData.files?.[0];
  if (!folder) {
    return [];
  }

  const filesQuery = `'${escapeDriveQueryValue(
    folder.id
  )}' in parents and trashed = false and mimeType != 'application/vnd.google-apps.folder'`;

  const filesRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      filesQuery
    )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&orderBy=modifiedTime desc&pageSize=50`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!filesRes.ok) await parseDriveError(filesRes);

  const data = (await filesRes.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType?: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
    }>;
  };

  return (data.files || []).map((f) => {
    const sizeBytes = Number(f.size || 0);
    return {
      id: f.id,
      name: f.name,
      mimeType: f.mimeType || 'audio/wav',
      sizeBytes,
      sizeMb: Number((sizeBytes / (1024 * 1024)).toFixed(2)),
      modifiedTime: f.modifiedTime || new Date().toISOString(),
      webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
      folderName: cleanName,
    };
  });
}

export function createFallbackAudioBlobForRecording(
  recording: AudioRecording
): { blob: Blob; mimeType: string; fileName: string } {
  // Generates a valid 1-second 8kHz mono PCM WAV header+tone payload for seeded metadata-only entries
  const sampleRate = 8000;
  const numSamples = sampleRate;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    view.setInt16(44 + i * 2, 0, true);
  }

  return {
    blob: new Blob([buffer], { type: 'audio/wav' }),
    mimeType: 'audio/wav',
    fileName: recording.fileName,
  };
}

export async function uploadRecordingToDriveReal(
  accessToken: string,
  folderName: string,
  fileName: string,
  blob: Blob,
  mimeType: string
): Promise<DriveRemoteFile> {
  const folder = await findOrCreateDriveFolder(accessToken, folderName);

  const boundary = `ash_drive_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadata = JSON.stringify({
    name: fileName,
    parents: [folder.id],
    description: 'Uploaded from Audio Sync Hub (Z-CORE Real Drive Mode)',
  });

  const encoder = new TextEncoder();
  const headerPart = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${
      mimeType || 'audio/webm'
    }\r\n\r\n`
  );
  const footerPart = encoder.encode(`\r\n--${boundary}--`);
  const fileBytes = new Uint8Array(await blob.arrayBuffer());

  const bodyBytes = new Uint8Array(
    headerPart.length + fileBytes.length + footerPart.length
  );
  bodyBytes.set(headerPart, 0);
  bodyBytes.set(fileBytes, headerPart.length);
  bodyBytes.set(footerPart, headerPart.length + fileBytes.length);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: bodyBytes,
    }
  );
  if (!uploadRes.ok) await parseDriveError(uploadRes);

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name: string;
    mimeType?: string;
    size?: string;
    modifiedTime?: string;
    webViewLink?: string;
  };

  const sizeBytes = Number(uploaded.size || blob.size);
  return {
    id: uploaded.id,
    name: uploaded.name || fileName,
    mimeType: uploaded.mimeType || mimeType,
    sizeBytes,
    sizeMb: Number((sizeBytes / (1024 * 1024)).toFixed(2)) || 0.02,
    modifiedTime: uploaded.modifiedTime || new Date().toISOString(),
    webViewLink:
      uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    folderName: folder.name,
  };
}

export async function deleteDriveFileReal(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) await parseDriveError(res);
}

export async function downloadDriveFileReal(
  accessToken: string,
  fileId: string,
  fileName: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) await parseDriveError(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

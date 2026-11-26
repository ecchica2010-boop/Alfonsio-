import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { DriveFileItem, GoogleDriveUser } from '../types/studio';

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Token maintained strictly in memory (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export class DriveTokenExpiredError extends Error {
  constructor(message = 'Sessão do Google Drive expirada. Conecte novamente.') {
    super(message);
    this.name = 'DriveTokenExpiredError';
  }
}

export function mapFirebaseUser(user: User): GoogleDriveUser {
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

export function initDriveAuthListener(
  onAuthenticated: (user: GoogleDriveUser, token: string) => void,
  onSignedOut: () => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (user && cachedAccessToken) {
      onAuthenticated(mapFirebaseUser(user), cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onSignedOut();
    }
  });
}

export async function connectGoogleDrive(): Promise<{
  token: string;
  user: GoogleDriveUser;
}> {
  const provider = new GoogleAuthProvider();
  for (const scope of DRIVE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: 'consent select_account',
  });

  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('O Google não retornou um token de acesso ao Google Drive.');
    }
    cachedAccessToken = credential.accessToken;
    return {
      token: credential.accessToken,
      user: mapFirebaseUser(result.user),
    };
  } finally {
    isSigningIn = false;
  }
}

export async function disconnectGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function clearDriveTokenMemory(): void {
  cachedAccessToken = null;
}

export function getCachedDriveToken(): string | null {
  return cachedAccessToken;
}

function escapeDriveQueryLiteral(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function driveFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new DriveTokenExpiredError();
  }
  return res;
}

export async function listDriveMediaFiles(
  token: string,
  options?: {
    query?: string;
    mediaKind?: 'all' | 'video' | 'image' | 'audio';
  }
): Promise<DriveFileItem[]> {
  const clauses: string[] = ['trashed = false'];
  const kind = options?.mediaKind || 'all';
  if (kind === 'video') {
    clauses.push("mimeType contains 'video/'");
  } else if (kind === 'image') {
    clauses.push("mimeType contains 'image/'");
  } else if (kind === 'audio') {
    clauses.push("mimeType contains 'audio/'");
  } else {
    clauses.push(
      "(mimeType contains 'video/' or mimeType contains 'image/' or mimeType contains 'audio/')"
    );
  }

  if (options?.query && options.query.trim()) {
    clauses.push(`name contains '${escapeDriveQueryLiteral(options.query.trim())}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields:
      'files(id,name,mimeType,size,modifiedTime,thumbnailLink,webViewLink,iconLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '36',
  });

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
  const data = (await res.json().catch(() => ({}))) as {
    files?: DriveFileItem[];
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error?.message || `Falha ao listar arquivos do Google Drive (HTTP ${res.status}).`);
  }
  return Array.isArray(data.files) ? data.files : [];
}

export async function downloadDriveFileAsDataUrl(
  token: string,
  fileId: string,
  fallbackMimeType?: string
): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number }> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    token
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Falha ao baixar arquivo do Google Drive (HTTP ${res.status}): ${errText.slice(0, 120)}`);
  }

  const rawBlob = await res.blob();
  const mimeType = rawBlob.type || fallbackMimeType || 'application/octet-stream';
  if (rawBlob.size > 30 * 1024 * 1024) {
    throw new Error('Arquivo excede o limite de 30 MB para importação direta no estúdio.');
  }

  const typedBlob = rawBlob.type ? rawBlob : new Blob([rawBlob], { type: mimeType });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Falha ao converter mídia do Google Drive.'));
    };
    reader.onerror = () => reject(new Error('Erro ao ler conteúdo do arquivo do Drive.'));
    reader.readAsDataURL(typedBlob);
  });

  return { dataUrl, mimeType, sizeBytes: typedBlob.size };
}

export async function findDriveFilesByName(
  token: string,
  name: string
): Promise<DriveFileItem[]> {
  const params = new URLSearchParams({
    q: `name = '${escapeDriveQueryLiteral(name.trim())}' and trashed = false`,
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink)',
    pageSize: '5',
  });
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
  const data = (await res.json().catch(() => ({}))) as { files?: DriveFileItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function resolveStudioUrlToBlob(
  urlOrDataUrl: string,
  fallbackMime = 'application/octet-stream'
): Promise<{ blob: Blob; mimeType: string }> {
  const res = await fetch(urlOrDataUrl);
  if (!res.ok) {
    throw new Error(`Não foi possível carregar o arquivo do estúdio para envio (HTTP ${res.status}).`);
  }
  const blob = await res.blob();
  const mimeType = blob.type || fallbackMime;
  return {
    blob: blob.type ? blob : new Blob([blob], { type: mimeType }),
    mimeType,
  };
}

export async function uploadBlobToDrive(
  token: string,
  params: {
    name: string;
    mimeType: string;
    blob: Blob;
    existingFileId?: string;
  }
): Promise<DriveFileItem> {
  const boundary = `alfonsio_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadata = params.existingFileId
    ? { name: params.name, mimeType: params.mimeType }
    : { name: params.name, mimeType: params.mimeType };

  const metaPart =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${params.mimeType}\r\n\r\n`;
  const closingPart = `\r\n--${boundary}--`;

  const multipartBody = new Blob([metaPart, params.blob, closingPart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const targetUrl = params.existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        params.existingFileId
      )}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink';

  const res = await driveFetch(targetUrl, token, {
    method: params.existingFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  const data = (await res.json().catch(() => ({}))) as DriveFileItem & {
    error?: { message?: string };
  };
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || `Erro ao salvar arquivo no Google Drive (HTTP ${res.status}).`);
  }
  return data;
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    token,
    { method: 'DELETE' }
  );
  if (!res.ok && res.status !== 204) {
    const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(data.error?.message || `Falha ao excluir arquivo no Google Drive (HTTP ${res.status}).`);
  }
}

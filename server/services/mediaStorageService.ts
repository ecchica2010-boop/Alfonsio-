import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeExportPath, resolveSafeUploadPath, saveBufferToUploads, saveDataUrlToUploads } from '../store.ts';

const SRC_IMAGES_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');
const MAX_UPLOAD_BYTES = 32 * 1024 * 1024; // 32 MB

const ALLOWED_MIME_PREFIXES = ['image/', 'audio/', 'video/'] as const;

export interface ParsedDataUrl {
  mimeType: string;
  base64: string;
  buffer: Buffer;
}

export function parseAndValidateDataUrl(
  dataUrl: string,
  expectedPrefix?: 'image/' | 'audio/' | 'video/'
): ParsedDataUrl {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    throw new Error('Formato de arquivo inválido (Data URL esperada).');
  }
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Codificação base64 do arquivo inválida.');
  }
  const mimeType = match[1].trim().toLowerCase();
  const base64 = match[2];

  const prefixAllowed = expectedPrefix
    ? mimeType.startsWith(expectedPrefix)
    : ALLOWED_MIME_PREFIXES.some((p) => mimeType.startsWith(p));

  if (!prefixAllowed) {
    throw new Error(`Tipo MIME não permitido: ${mimeType}.`);
  }

  const buffer = Buffer.from(base64, 'base64');
  if (buffer.byteLength === 0) {
    throw new Error('O arquivo enviado está vazio.');
  }
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error(`Arquivo excede o limite máximo de ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))}MB.`);
  }

  return { mimeType, base64, buffer };
}

export function persistValidatedDataUrl(
  userId: string,
  dataUrl: string,
  prefix: string,
  expectedPrefix?: 'image/' | 'audio/' | 'video/'
): { url: string; mimeType: string; byteLength: number } {
  const parsed = parseAndValidateDataUrl(dataUrl, expectedPrefix);
  const saved = saveDataUrlToUploads(userId, dataUrl, prefix);
  if (!saved) {
    throw new Error('Falha ao gravar arquivo validado no armazenamento local.');
  }
  return {
    url: saved,
    mimeType: parsed.mimeType,
    byteLength: parsed.buffer.byteLength,
  };
}

export function persistMediaBuffer(
  userId: string,
  buffer: Buffer,
  ext: string,
  prefix: string
): string {
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('Arquivo excede o tamanho máximo suportado.');
  }
  const saved = saveBufferToUploads(userId, buffer, ext, prefix);
  if (!saved) {
    throw new Error('Falha ao salvar mídia gerada em disco.');
  }
  return saved;
}

export function readMediaFromStudioUrl(url: string): { buffer: Buffer; mimeType: string; fileName: string } | null {
  if (!url) return null;

  if (url.startsWith('data:')) {
    const parsed = parseAndValidateDataUrl(url);
    const ext = parsed.mimeType.split('/')[1]?.split('+')[0] || 'bin';
    return { buffer: parsed.buffer, mimeType: parsed.mimeType, fileName: `inline.${ext}` };
  }

  if (url.startsWith('/api/media/file/')) {
    const fileName = path.basename(url);
    const resolved = resolveSafeUploadPath(fileName);
    if (!resolved || !fs.existsSync(resolved)) return null;
    const buffer = fs.readFileSync(resolved);
    return {
      buffer,
      mimeType: inferMimeFromExt(path.extname(fileName)),
      fileName,
    };
  }

  if (url.startsWith('/src/assets/images/')) {
    const fileName = path.basename(url);
    const resolved = path.resolve(SRC_IMAGES_DIR, fileName);
    if (!resolved.startsWith(SRC_IMAGES_DIR + path.sep) || !fs.existsSync(resolved)) return null;
    const buffer = fs.readFileSync(resolved);
    return {
      buffer,
      mimeType: inferMimeFromExt(path.extname(fileName)),
      fileName,
    };
  }

  if (url.startsWith('/api/render/download/')) {
    const fileName = path.basename(url);
    const resolved = resolveSafeExportPath(fileName);
    if (!resolved || !fs.existsSync(resolved)) return null;
    const buffer = fs.readFileSync(resolved);
    return {
      buffer,
      mimeType: inferMimeFromExt(path.extname(fileName)),
      fileName,
    };
  }

  return null;
}

function inferMimeFromExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.mp4':
      return 'video/mp4';
    case '.webm':
      return 'video/webm';
    case '.wav':
      return 'audio/wav';
    case '.mp3':
      return 'audio/mpeg';
    default:
      return 'application/octet-stream';
  }
}

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AvatarGenerationJob,
  AvatarItem,
  CreditTransaction,
  CustomVoiceRecording,
  GenerationHistoryEntry,
  MediaAsset,
  RenderJob,
  UserProfile,
  VideoGenerationJob,
  VideoProject,
} from '../src/types/studio.ts';

export const DATA_DIR = path.resolve(process.cwd(), '.data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
export const EXPORTS_DIR = path.resolve(DATA_DIR, 'exports');
const DB_FILE = path.resolve(DATA_DIR, 'store.json');

for (const dir of [DATA_DIR, UPLOADS_DIR, EXPORTS_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
  resetToken?: string;
  resetExpiresAt?: number;
}

interface DatabaseSchema {
  users: StoredUser[];
  projects: VideoProject[];
  assets: MediaAsset[];
  customVoices: CustomVoiceRecording[];
  customAvatars: AvatarItem[];
  creditTransactions: CreditTransaction[];
  renderJobs: RenderJob[];
  videoJobs: VideoGenerationJob[];
  avatarJobs: AvatarGenerationJob[];
  history: GenerationHistoryEntry[];
}

const DEFAULT_DB: DatabaseSchema = {
  users: [],
  projects: [],
  assets: [],
  customVoices: [],
  customAvatars: [],
  creditTransactions: [],
  renderJobs: [],
  videoJobs: [],
  avatarJobs: [],
  history: [],
};

// Ephemeral fallback secret if SESSION_SECRET env var is not configured
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

function loadDB(): DatabaseSchema {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
      return structuredClone(DEFAULT_DB);
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      assets: Array.isArray(parsed.assets) ? parsed.assets : [],
      customVoices: Array.isArray(parsed.customVoices) ? parsed.customVoices : [],
      customAvatars: Array.isArray(parsed.customAvatars) ? parsed.customAvatars : [],
      creditTransactions: Array.isArray(parsed.creditTransactions) ? parsed.creditTransactions : [],
      renderJobs: Array.isArray(parsed.renderJobs) ? parsed.renderJobs : [],
      videoJobs: Array.isArray(parsed.videoJobs) ? parsed.videoJobs : [],
      avatarJobs: Array.isArray(parsed.avatarJobs) ? parsed.avatarJobs : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

let dbCache: DatabaseSchema = loadDB();

function persistDB(): void {
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(dbCache, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash: derived, salt: usedSalt };
}

export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid?: string;
      exp?: number;
    };
    if (!decoded.uid || !decoded.exp || decoded.exp < Date.now()) return null;
    return decoded.uid;
  } catch {
    return null;
  }
}

export function sanitizeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isGuest: user.isGuest,
    preferredLanguage: user.preferredLanguage,
    role: user.role,
    credits: user.credits,
    onboardingCompleted: user.onboardingCompleted,
    createdAt: user.createdAt,
  };
}

export function findUserById(userId: string): StoredUser | undefined {
  return dbCache.users.find((u) => u.id === userId);
}

export function findUserByEmail(email: string): StoredUser | undefined {
  const norm = email.trim().toLowerCase();
  return dbCache.users.find((u) => u.email.toLowerCase() === norm);
}

export function createUser(input: {
  name: string;
  email: string;
  password: string;
  isGuest?: boolean;
  preferredLanguage?: UserProfile['preferredLanguage'];
}): StoredUser {
  const { hash, salt } = hashPassword(input.password);
  const now = new Date().toISOString();
  const user: StoredUser = {
    id: `usr_${crypto.randomUUID()}`,
    name: input.name.trim() || 'Criador Studio',
    email: input.email.trim().toLowerCase(),
    isGuest: Boolean(input.isGuest),
    preferredLanguage: input.preferredLanguage || 'pt-BR',
    role: 'Director & Editor',
    credits: 250,
    onboardingCompleted: Boolean(input.isGuest),
    createdAt: now,
    passwordHash: hash,
    passwordSalt: salt,
  };
  dbCache.users.push(user);

  const initialGrant: CreditTransaction = {
    id: `crd_${crypto.randomUUID()}`,
    userId: user.id,
    action: 'Créditos iniciais de boas-vindas',
    category: 'grant',
    amount: 250,
    balanceAfter: 250,
    status: 'completed',
    createdAt: now,
  };
  dbCache.creditTransactions.unshift(initialGrant);

  // Seed one starter editable project for the new user
  const starterProject = buildStarterProject(user.id);
  dbCache.projects.unshift(starterProject);

  persistDB();
  return user;
}

export function updateUserProfile(
  userId: string,
  patch: Partial<Pick<StoredUser, 'name' | 'preferredLanguage' | 'role' | 'onboardingCompleted'>>
): StoredUser | null {
  const user = findUserById(userId);
  if (!user) return null;
  if (typeof patch.name === 'string' && patch.name.trim()) user.name = patch.name.trim();
  if (patch.preferredLanguage) user.preferredLanguage = patch.preferredLanguage;
  if (typeof patch.role === 'string' && patch.role.trim()) user.role = patch.role.trim();
  if (typeof patch.onboardingCompleted === 'boolean') {
    user.onboardingCompleted = patch.onboardingCompleted;
  }
  persistDB();
  return user;
}

export function setPasswordResetToken(email: string): { token: string; user: StoredUser } | null {
  const user = findUserByEmail(email);
  if (!user) return null;
  const token = crypto.randomBytes(16).toString('hex');
  user.resetToken = token;
  user.resetExpiresAt = Date.now() + 1000 * 60 * 30;
  persistDB();
  return { token, user };
}

export function resetPasswordWithToken(email: string, token: string, newPassword: string): boolean {
  const user = findUserByEmail(email);
  if (!user || !user.resetToken || !user.resetExpiresAt) return false;
  if (user.resetExpiresAt < Date.now() || user.resetToken !== token) return false;
  const { hash, salt } = hashPassword(newPassword);
  user.passwordHash = hash;
  user.passwordSalt = salt;
  delete user.resetToken;
  delete user.resetExpiresAt;
  persistDB();
  return true;
}

export function adjustCredits(
  userId: string,
  delta: number,
  action: string,
  category: CreditTransaction['category']
): { ok: boolean; balance: number; transaction?: CreditTransaction } {
  const user = findUserById(userId);
  if (!user) return { ok: false, balance: 0 };
  if (delta < 0 && user.credits + delta < 0) {
    return { ok: false, balance: user.credits };
  }
  user.credits += delta;
  const tx: CreditTransaction = {
    id: `crd_${crypto.randomUUID()}`,
    userId,
    action,
    category,
    amount: delta,
    balanceAfter: user.credits,
    status: delta > 0 && category === 'refund' ? 'refunded' : 'completed',
    createdAt: new Date().toISOString(),
  };
  dbCache.creditTransactions.unshift(tx);
  persistDB();
  return { ok: true, balance: user.credits, transaction: tx };
}

export function getUserCreditTransactions(userId: string): CreditTransaction[] {
  return dbCache.creditTransactions.filter((c) => c.userId === userId);
}

// Projects (strictly user-isolated)
export function getUserProjects(userId: string): VideoProject[] {
  return dbCache.projects.filter((p) => p.userId === userId);
}

export function getProjectForUser(projectId: string, userId: string): VideoProject | undefined {
  return dbCache.projects.find((p) => p.id === projectId && p.userId === userId);
}

export function saveProjectForUser(userId: string, project: VideoProject): VideoProject {
  const idx = dbCache.projects.findIndex((p) => p.id === project.id && p.userId === userId);
  const now = new Date().toISOString();
  const normalized: VideoProject = {
    ...project,
    userId,
    updatedAt: now,
  };
  if (idx >= 0) {
    dbCache.projects[idx] = normalized;
  } else {
    dbCache.projects.unshift({
      ...normalized,
      id: normalized.id || `prj_${crypto.randomUUID()}`,
      createdAt: normalized.createdAt || now,
    });
  }
  persistDB();
  return normalized;
}

export function deleteProjectForUser(projectId: string, userId: string): boolean {
  const before = dbCache.projects.length;
  dbCache.projects = dbCache.projects.filter((p) => !(p.id === projectId && p.userId === userId));
  if (dbCache.projects.length !== before) {
    persistDB();
    return true;
  }
  return false;
}

// Custom media assets (user-isolated)
export function getUserAssets(userId: string): MediaAsset[] {
  return dbCache.assets.filter((a) => a.userId === userId);
}

export function addUserAsset(asset: MediaAsset): MediaAsset {
  dbCache.assets.unshift(asset);
  persistDB();
  return asset;
}

export function toggleAssetFavorite(assetId: string, userId: string): MediaAsset | null {
  const asset = dbCache.assets.find((a) => a.id === assetId && a.userId === userId);
  if (!asset) return null;
  asset.favorite = !asset.favorite;
  persistDB();
  return asset;
}

export function deleteUserAsset(assetId: string, userId: string): boolean {
  const before = dbCache.assets.length;
  dbCache.assets = dbCache.assets.filter((a) => !(a.id === assetId && a.userId === userId));
  if (dbCache.assets.length !== before) {
    persistDB();
    return true;
  }
  return false;
}

// Custom Voices (user-isolated)
export function getUserVoices(userId: string): CustomVoiceRecording[] {
  return dbCache.customVoices.filter((v) => v.userId === userId);
}

export function addUserVoice(voice: CustomVoiceRecording): CustomVoiceRecording {
  dbCache.customVoices.unshift(voice);
  persistDB();
  return voice;
}

export function deleteUserVoice(voiceId: string, userId: string): boolean {
  const before = dbCache.customVoices.length;
  dbCache.customVoices = dbCache.customVoices.filter(
    (v) => !(v.id === voiceId && v.userId === userId)
  );
  if (dbCache.customVoices.length !== before) {
    persistDB();
    return true;
  }
  return false;
}

// Custom Avatars (user-isolated)
export function getUserAvatars(userId: string): AvatarItem[] {
  return dbCache.customAvatars.filter((a) => a.userId === userId);
}

export function addUserAvatar(avatar: AvatarItem): AvatarItem {
  dbCache.customAvatars.unshift(avatar);
  persistDB();
  return avatar;
}

export function deleteUserAvatar(avatarId: string, userId: string): boolean {
  const before = dbCache.customAvatars.length;
  dbCache.customAvatars = dbCache.customAvatars.filter(
    (a) => !(a.id === avatarId && a.userId === userId)
  );
  if (dbCache.customAvatars.length !== before) {
    persistDB();
    return true;
  }
  return false;
}

// Render Jobs
export function createRenderJob(job: RenderJob): RenderJob {
  dbCache.renderJobs.unshift(job);
  persistDB();
  return job;
}

export function getRenderJobForUser(jobId: string, userId: string): RenderJob | undefined {
  return dbCache.renderJobs.find((j) => j.id === jobId && j.userId === userId);
}

export function getUserRenderJobs(userId: string): RenderJob[] {
  return dbCache.renderJobs.filter((j) => j.userId === userId);
}

export function updateRenderJob(
  jobId: string,
  patch: Partial<RenderJob>
): RenderJob | undefined {
  const job = dbCache.renderJobs.find((j) => j.id === jobId);
  if (!job) return undefined;
  Object.assign(job, patch);
  persistDB();
  return job;
}

// Video Generation Jobs
export function createVideoJobRecord(job: VideoGenerationJob): VideoGenerationJob {
  dbCache.videoJobs.unshift(job);
  if (dbCache.videoJobs.length > 200) dbCache.videoJobs.length = 200;
  persistDB();
  return job;
}

export function getVideoJobForUser(jobId: string, userId: string): VideoGenerationJob | undefined {
  return dbCache.videoJobs.find((j) => j.id === jobId && j.userId === userId);
}

export function getUserVideoJobs(userId: string): VideoGenerationJob[] {
  return dbCache.videoJobs.filter((j) => j.userId === userId);
}

export function updateVideoJobRecord(
  jobId: string,
  patch: Partial<VideoGenerationJob>
): VideoGenerationJob | undefined {
  const job = dbCache.videoJobs.find((j) => j.id === jobId);
  if (!job) return undefined;
  Object.assign(job, patch, { updatedAt: new Date().toISOString() });
  persistDB();
  return job;
}

// Avatar Talking-Head Jobs
export function createAvatarJobRecord(job: AvatarGenerationJob): AvatarGenerationJob {
  dbCache.avatarJobs.unshift(job);
  if (dbCache.avatarJobs.length > 150) dbCache.avatarJobs.length = 150;
  persistDB();
  return job;
}

export function getAvatarJobForUser(jobId: string, userId: string): AvatarGenerationJob | undefined {
  return dbCache.avatarJobs.find((j) => j.id === jobId && j.userId === userId);
}

export function updateAvatarJobRecord(
  jobId: string,
  patch: Partial<AvatarGenerationJob>
): AvatarGenerationJob | undefined {
  const job = dbCache.avatarJobs.find((j) => j.id === jobId);
  if (!job) return undefined;
  Object.assign(job, patch, { updatedAt: new Date().toISOString() });
  persistDB();
  return job;
}

// Generation history
export function addHistoryEntry(entry: GenerationHistoryEntry): GenerationHistoryEntry {
  dbCache.history.unshift(entry);
  persistDB();
  return entry;
}

export function getUserHistory(userId: string): GenerationHistoryEntry[] {
  return dbCache.history.filter((h) => h.userId === userId);
}

// Safe file storage for uploaded/generated binary media inside UPLOADS_DIR
export function saveBufferToUploads(
  userId: string,
  buffer: Buffer,
  ext: string,
  prefix: string
): string | null {
  try {
    const safeExt = ext.replace(/[^a-zA-Z0-9]/g, '') || 'bin';
    const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${userId}_${safePrefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${safeExt}`;
    const resolved = path.resolve(UPLOADS_DIR, fileName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
    fs.writeFileSync(resolved, buffer);
    return `/api/media/file/${fileName}`;
  } catch {
    return null;
  }
}

export function saveDataUrlToUploads(userId: string, dataUrl: string, prefix: string): string | null {
  try {
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) return null;
    const mime = match[1];
    const b64 = match[2];
    const ext =
      mime.includes('mp4')
        ? 'mp4'
        : mime.includes('png')
          ? 'png'
          : mime.includes('jpeg') || mime.includes('jpg')
            ? 'jpg'
            : mime.includes('wav')
              ? 'wav'
              : mime.includes('webm')
                ? 'webm'
                : mime.includes('mp3') || mime.includes('mpeg')
                  ? 'mp3'
                  : 'bin';
    return saveBufferToUploads(userId, Buffer.from(b64, 'base64'), ext, prefix);
  } catch {
    return null;
  }
}

export function resolveSafeUploadPath(fileName: string): string | null {
  if (!fileName || fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_DIR, fileName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

export function resolveSafeExportPath(fileName: string): string | null {
  if (!fileName || fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
    return null;
  }
  const resolved = path.resolve(EXPORTS_DIR, fileName);
  if (!resolved.startsWith(EXPORTS_DIR + path.sep)) return null;
  return resolved;
}

function buildStarterProject(userId: string): VideoProject {
  const now = new Date().toISOString();
  const defaultColorGrade = {
    brightness: 0,
    contrast: 8,
    saturation: 5,
    exposure: 0,
    temperature: 0,
    tint: 0,
    blur: 0,
    sharpen: 10,
    vignette: 18,
  };
  return {
    id: `prj_${crypto.randomUUID()}`,
    userId,
    name: 'Lançamento SaaS — Alfonsio Demo',
    description:
      'Projeto demonstrativo com múltiplas trilhas, motion graphics e legendas animadas pronto para editar e exportar.',
    status: 'completed',
    aspectRatio: '16:9',
    resolution: '1080p',
    fps: 30,
    durationSec: 15,
    style: 'Motion Graphics',
    modelId: 'alfonsio-motion-engine',
    thumbnailUrl: '/src/assets/images/template_startup_launch_1795720815894.jpg',
    scenes: [
      {
        id: 'scn_1',
        order: 1,
        title: 'Abertura de Impacto',
        durationSec: 5,
        visualPrompt: 'Interface tecnológica em movimento com foco em produtividade e automação criativa.',
        narrationText: 'Transforme ideias complexas em vídeos profissionais em poucos minutos.',
        subtitleText: 'Transforme ideias em vídeos profissionais',
        cameraMovement: 'dolly-in',
        transition: 'fade',
        accentColor: '#8B5CF6',
        bgColor: '#0E121D',
        imageUrl: '/src/assets/images/template_startup_launch_1795720815894.jpg',
        motionPreset: 'kinetic-typography',
      },
      {
        id: 'scn_2',
        order: 2,
        title: 'Controle Criativo Total',
        durationSec: 5,
        visualPrompt: 'Composição geométrica 3D isométrica simbolizando módulos integrados de produção.',
        narrationText: 'Combine roteiro inteligente, narração realista e timeline multi-trilhas.',
        subtitleText: 'Roteiro, narração e timeline multi-trilhas',
        cameraMovement: 'orbit',
        transition: 'dissolve',
        accentColor: '#4389FF',
        bgColor: '#111624',
        imageUrl: '/src/assets/images/style_isometric_3d_1795720819866.jpg',
        motionPreset: 'slide-in',
      },
      {
        id: 'scn_3',
        order: 3,
        title: 'Chamada para Ação',
        durationSec: 5,
        visualPrompt: 'Plano cinematográfico moderno encerrando com marca Alfonsio AI.',
        narrationText: 'Comece sua próxima produção agora mesmo no Alfonsio AI.',
        subtitleText: 'Comece agora no Alfonsio AI',
        cameraMovement: 'cinematic-push',
        transition: 'zoom',
        accentColor: '#38D9F5',
        bgColor: '#0B0D12',
        imageUrl: '/src/assets/images/template_cinematic_ad_1795720817752.jpg',
        motionPreset: 'scale',
      },
    ],
    tracks: [
      { id: 'trk_v1', name: 'Vídeo Principal', type: 'video', locked: false, hidden: false, muted: false, volume: 1 },
      { id: 'trk_o1', name: 'Motion & Formas', type: 'overlay', locked: false, hidden: false, muted: false, volume: 1 },
      { id: 'trk_t1', name: 'Textos & Legendas', type: 'text', locked: false, hidden: false, muted: false, volume: 1 },
      { id: 'trk_a1', name: 'Narração & Áudio', type: 'audio', locked: false, hidden: false, muted: false, volume: 0.9 },
    ],
    clips: [
      {
        id: 'clp_v1',
        trackId: 'trk_v1',
        type: 'image',
        name: 'Cena 1 · Abertura SaaS',
        startSec: 0,
        durationSec: 5,
        mediaUrl: '/src/assets/images/template_startup_launch_1795720815894.jpg',
        animationPreset: 'scale',
        transitionIn: 'fade',
        transitionOut: 'dissolve',
        cameraMovement: 'dolly-in',
        speed: 1,
        volume: 1,
        fadeInSec: 0.4,
        fadeOutSec: 0.3,
        transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...defaultColorGrade },
        keyframes: [],
      },
      {
        id: 'clp_v2',
        trackId: 'trk_v1',
        type: 'image',
        name: 'Cena 2 · Módulos 3D',
        startSec: 5,
        durationSec: 5,
        mediaUrl: '/src/assets/images/style_isometric_3d_1795720819866.jpg',
        animationPreset: 'slide-in',
        transitionIn: 'dissolve',
        transitionOut: 'wipe',
        cameraMovement: 'orbit',
        speed: 1,
        volume: 1,
        fadeInSec: 0.3,
        fadeOutSec: 0.3,
        transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...defaultColorGrade },
        keyframes: [],
      },
      {
        id: 'clp_v3',
        trackId: 'trk_v1',
        type: 'image',
        name: 'Cena 3 · Encerramento',
        startSec: 10,
        durationSec: 5,
        mediaUrl: '/src/assets/images/template_cinematic_ad_1795720817752.jpg',
        animationPreset: 'fade-in',
        transitionIn: 'zoom',
        transitionOut: 'fade',
        cameraMovement: 'cinematic-push',
        speed: 1,
        volume: 1,
        fadeInSec: 0.3,
        fadeOutSec: 0.5,
        transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...defaultColorGrade },
        keyframes: [],
      },
      {
        id: 'clp_o1',
        trackId: 'trk_o1',
        type: 'shape',
        name: 'Barra de Progresso Superior',
        startSec: 0,
        durationSec: 15,
        shapeKind: 'progress-bar',
        bgColor: '#8B5CF6',
        animationPreset: 'reveal',
        transitionIn: 'none',
        transitionOut: 'none',
        speed: 1,
        volume: 1,
        fadeInSec: 0,
        fadeOutSec: 0,
        transform: { x: 0, y: -44, scale: 1, rotation: 0, opacity: 0.9 },
        colorGrade: { ...defaultColorGrade },
        keyframes: [],
      },
      {
        id: 'clp_t1',
        trackId: 'trk_t1',
        type: 'subtitle',
        name: 'Legenda Cena 1',
        startSec: 0.4,
        durationSec: 4.2,
        textContent: 'Transforme ideias em vídeos profissionais',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 38,
        textColor: '#F5F7FA',
        bgColor: 'rgba(11, 13, 18, 0.72)',
        strokeColor: '#8B5CF6',
        shadowEnabled: true,
        animationPreset: 'kinetic-typography',
        transitionIn: 'fade',
        transitionOut: 'fade',
        speed: 1,
        volume: 1,
        fadeInSec: 0.2,
        fadeOutSec: 0.2,
        transform: { x: 0, y: 32, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...defaultColorGrade },
        keyframes: [],
      },
      {
        id: 'clp_t2',
        trackId: 'trk_t1',
        type: 'subtitle',
        name: 'Legenda Cena 2',
        startSec: 5.3,
        durationSec: 4.4,
        textContent: 'Roteiro, narração e timeline multi-trilhas',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 38,
        textColor: '#F5F7FA',
        bgColor: 'rgba(11, 13, 18, 0.72)',
        strokeColor: '#4389FF',
        shadowEnabled: true,
        animationPreset: 'pop',
        transitionIn: 'fade',
        transitionOut: 'fade',
        speed: 1,
        volume: 1,
        fadeInSec: 0.2,
        fadeOutSec: 0.2,
        transform: { x: 0, y: 32, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...defaultColorGrade },
        keyframes: [],
      },
      {
        id: 'clp_t3',
        trackId: 'trk_t1',
        type: 'text',
        name: 'Título Final · Alfonsio AI',
        startSec: 10.4,
        durationSec: 4.2,
        textContent: 'Crie agora com Alfonsio AI',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 44,
        textColor: '#FFFFFF',
        bgColor: 'rgba(139, 92, 246, 0.85)',
        strokeColor: '#38D9F5',
        shadowEnabled: true,
        animationPreset: 'scale',
        transitionIn: 'zoom',
        transitionOut: 'fade',
        speed: 1,
        volume: 1,
        fadeInSec: 0.2,
        fadeOutSec: 0.3,
        transform: { x: 0, y: 28, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...defaultColorGrade },
        keyframes: [],
      },
    ],
    history: [{ id: 'rev_1', timestamp: now, label: 'Projeto inicial criado' }],
    createdAt: now,
    updatedAt: now,
  };
}

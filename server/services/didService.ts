import crypto from 'node:crypto';
import type { AvatarGenerationJob } from '../../src/types/studio.ts';
import { generateTTSWithGemini } from '../ai.ts';
import {
  addHistoryEntry,
  createAvatarJobRecord,
  getAvatarJobForUser,
  saveBufferToUploads,
  updateAvatarJobRecord,
} from '../store.ts';
import { CREDIT_PRICING, debitCredits, refundCredits } from './creditService.ts';
import { isElevenLabsConfigured, synthesizeWithElevenLabs } from './elevenLabsService.ts';
import { readMediaFromStudioUrl } from './mediaStorageService.ts';

const DID_BASE_URL = 'https://api.d-id.com';

const ALLOWED_DOWNLOAD_HOSTS = [
  'd-id-talks-prod.s3.us-west-2.amazonaws.com',
  'd-id.com',
  'amazonaws.com',
];

function getDidAuthHeader(): string | null {
  const raw = process.env.DID_API_KEY?.trim();
  if (!raw || raw.length < 8) return null;
  if (raw.startsWith('Basic ') || raw.startsWith('Bearer ')) return raw;
  if (raw.includes(':')) {
    return `Basic ${Buffer.from(raw, 'utf-8').toString('base64')}`;
  }
  return `Basic ${raw}`;
}

export function isDidConfigured(): boolean {
  return Boolean(getDidAuthHeader());
}

export function isHeygenConfigured(): boolean {
  const raw = process.env.HEYGEN_API_KEY?.trim();
  return Boolean(raw && raw.length >= 8);
}

export function isAnyAvatarLipSyncConfigured(): boolean {
  return isDidConfigured() || isHeygenConfigured();
}

function isAllowedExternalVideoUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_DOWNLOAD_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

export async function uploadPortraitToDID(
  imageBuffer: Buffer,
  mimeType: string,
  fileName = 'portrait.png'
): Promise<{ id?: string; url: string }> {
  const auth = getDidAuthHeader();
  if (!auth) {
    throw new Error('DID_API_KEY não configurada no servidor.');
  }

  const form = new FormData();
  const blob = new Blob([new Uint8Array(imageBuffer)], { type: mimeType || 'image/png' });
  form.append('image', blob, fileName);

  const res = await fetch(`${DID_BASE_URL}/images`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      authorization: auth,
    },
    body: form,
  });

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    description?: string;
    message?: string;
    kind?: string;
  };
  if (!res.ok || !data.url) {
    throw new Error(data.description || data.message || `Falha ao enviar retrato para D-ID (HTTP ${res.status}).`);
  }
  return { id: data.id, url: data.url };
}

export async function uploadAudioToDID(
  audioBuffer: Buffer,
  mimeType: string,
  fileName = 'speech.wav'
): Promise<{ id?: string; url: string }> {
  const auth = getDidAuthHeader();
  if (!auth) {
    throw new Error('DID_API_KEY não configurada no servidor.');
  }

  const form = new FormData();
  const blob = new Blob([new Uint8Array(audioBuffer)], { type: mimeType || 'audio/wav' });
  form.append('audio', blob, fileName);

  const res = await fetch(`${DID_BASE_URL}/audios`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      authorization: auth,
    },
    body: form,
  });

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    description?: string;
    message?: string;
  };
  if (!res.ok || !data.url) {
    throw new Error(data.description || data.message || `Falha ao enviar áudio para D-ID (HTTP ${res.status}).`);
  }
  return { id: data.id, url: data.url };
}

export async function createDidTalk(params: {
  sourceUrl: string;
  audioUrl?: string;
  scriptText?: string;
  fluent?: boolean;
  stitch?: boolean;
}): Promise<{ id: string; status: string }> {
  const auth = getDidAuthHeader();
  if (!auth) {
    throw new Error('DID_API_KEY não configurada no servidor.');
  }

  const script = params.audioUrl
    ? { type: 'audio', audio_url: params.audioUrl }
    : {
        type: 'text',
        input: params.scriptText || '',
      };

  const body = {
    source_url: params.sourceUrl,
    script,
    config: {
      fluent: params.fluent ?? true,
      stitch: params.stitch ?? true,
      result_format: 'mp4',
    },
  };

  const res = await fetch(`${DID_BASE_URL}/talks`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      authorization: auth,
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    description?: string;
    message?: string;
  };

  if (!res.ok || !data.id) {
    throw new Error(data.description || data.message || `D-ID recusou a geração (HTTP ${res.status}).`);
  }

  return { id: data.id, status: data.status || 'created' };
}

export async function pollAndDownloadDidTalk(params: {
  talkId: string;
  userId: string;
  onProgress?: (stage: string) => void;
}): Promise<{ videoUrl: string; durationSec?: number }> {
  const auth = getDidAuthHeader();
  if (!auth) {
    throw new Error('DID_API_KEY não configurada no servidor.');
  }

  const maxAttempts = 60;
  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(`${DID_BASE_URL}/talks/${encodeURIComponent(params.talkId)}`, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        authorization: auth,
      },
    });
    const data = (await res.json().catch(() => ({}))) as {
      status?: string;
      result_url?: string;
      duration?: number;
      error?: { description?: string; kind?: string };
      description?: string;
    };

    if (!res.ok) {
      throw new Error(data.description || `Erro ao consultar status D-ID (HTTP ${res.status}).`);
    }

    if (data.status === 'done' && data.result_url) {
      params.onProgress?.('Baixando vídeo sincronizado para armazenamento persistente...');
      if (!isAllowedExternalVideoUrl(data.result_url)) {
        throw new Error('URL de retorno D-ID fora dos domínios confiáveis.');
      }
      const videoRes = await fetch(data.result_url);
      if (!videoRes.ok) {
        throw new Error(`Falha ao baixar vídeo final D-ID (HTTP ${videoRes.status}).`);
      }
      const videoBuf = Buffer.from(await videoRes.arrayBuffer());
      const localUrl = saveBufferToUploads(
        params.userId,
        videoBuf,
        'mp4',
        `did_avatar_${crypto.randomBytes(3).toString('hex')}`
      );
      if (!localUrl) {
        throw new Error('Falha ao persistir vídeo do avatar no servidor.');
      }
      return { videoUrl: localUrl, durationSec: data.duration };
    }

    if (data.status === 'error' || data.status === 'rejected') {
      throw new Error(data.error?.description || data.description || `D-ID falhou (${data.status}).`);
    }

    params.onProgress?.(`Renderizando sincronização labial D-ID (${data.status || 'processing'})...`);
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }

  throw new Error('Tempo limite excedido aguardando renderização D-ID.');
}

export interface TalkingAvatarJobInput {
  userId: string;
  avatarId: string;
  avatarName: string;
  avatarImageUrl: string;
  scriptText: string;
  voiceProvider: 'gemini-tts' | 'elevenlabs';
  geminiVoiceName?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  elevenLabsVoiceId?: string;
  languageLabel?: string;
  styleInstruction?: string;
}

export function enqueueTalkingAvatarJob(
  input: TalkingAvatarJobInput
):
  | { ok: true; job: AvatarGenerationJob; creditsRemaining: number }
  | { ok: false; status: number; error: string; requiresConfig?: boolean } {
  if (!isDidConfigured()) {
    if (isHeygenConfigured()) {
      return {
        ok: false,
        status: 503,
        requiresConfig: true,
        error:
          'HEYGEN_API_KEY detectada, porém a síntese foto-realista por foto única neste fluxo utiliza D-ID Talking Avatar (configure DID_API_KEY no servidor).',
      };
    }
    return {
      ok: false,
      status: 503,
      requiresConfig: true,
      error:
        'Avatar falante com sincronização labial indisponível: configure DID_API_KEY no servidor. O sistema não simula vídeos com imagens estáticas.',
    };
  }

  if (!input.scriptText.trim()) {
    return { ok: false, status: 400, error: 'Informe o texto que o apresentador deve falar.' };
  }

  const portrait = readMediaFromStudioUrl(input.avatarImageUrl);
  if (!portrait) {
    return { ok: false, status: 400, error: 'Imagem do avatar não encontrada ou inacessível no servidor.' };
  }

  const creditCost = CREDIT_PRICING.avatarDid;
  const debit = debitCredits({
    userId: input.userId,
    amount: creditCost,
    action: `Avatar Falante D-ID (${input.avatarName})`,
    category: 'avatar',
  });
  if (!debit.ok) {
    return { ok: false, status: 402, error: 'Créditos insuficientes para gerar avatar falante.' };
  }

  const now = new Date().toISOString();
  const jobId = `avjob_${crypto.randomUUID()}`;
  const job = createAvatarJobRecord({
    id: jobId,
    userId: input.userId,
    avatarId: input.avatarId,
    avatarName: input.avatarName,
    providerId: 'did-avatar-adapter',
    status: 'queued',
    progress: 5,
    stage: 'Preparando retrato e síntese vocal...',
    creditCost,
    createdAt: now,
    updatedAt: now,
  });

  void runDidTalkingAvatarJob(job, input, portrait);
  return { ok: true, job, creditsRemaining: debit.balance };
}

async function runDidTalkingAvatarJob(
  job: AvatarGenerationJob,
  input: TalkingAvatarJobInput,
  portrait: { buffer: Buffer; mimeType: string; fileName: string }
): Promise<void> {
  const { id: jobId, userId, creditCost } = job;
  try {
    updateAvatarJobRecord(jobId, {
      status: 'processing',
      progress: 18,
      stage: 'Sintetizando faixa de voz neural...',
    });

    let audioBuf: Buffer;
    let audioMime: string;
    let audioExt: string;

    if (input.voiceProvider === 'elevenlabs' && input.elevenLabsVoiceId && isElevenLabsConfigured()) {
      const elAudio = await synthesizeWithElevenLabs({
        text: input.scriptText.trim(),
        voiceId: input.elevenLabsVoiceId,
      });
      audioBuf = elAudio.buffer;
      audioMime = elAudio.mimeType;
      audioExt = 'mp3';
    } else {
      const gemAudio = await generateTTSWithGemini({
        text: input.scriptText.trim().slice(0, 1500),
        voiceName: input.geminiVoiceName || 'Kore',
        styleInstruction:
          input.styleInstruction ||
          `Clear broadcast presenter delivery in ${input.languageLabel || 'Portuguese (Brazil)'}`,
      });
      audioBuf = Buffer.from(gemAudio.base64Wav, 'base64');
      audioMime = gemAudio.mimeType || 'audio/wav';
      audioExt = audioMime.includes('mpeg') ? 'mp3' : 'wav';
    }

    const savedAudioUrl = saveBufferToUploads(userId, audioBuf, audioExt, `avt_voice_${jobId.slice(-5)}`);
    updateAvatarJobRecord(jobId, {
      progress: 38,
      stage: 'Enviando retrato e áudio para D-ID...',
      audioUrl: savedAudioUrl || undefined,
    });

    const [uploadedPortrait, uploadedAudio] = await Promise.all([
      uploadPortraitToDID(portrait.buffer, portrait.mimeType, portrait.fileName),
      uploadAudioToDID(audioBuf, audioMime, `speech.${audioExt}`),
    ]);

    updateAvatarJobRecord(jobId, {
      progress: 55,
      stage: 'Iniciando sincronização labial na API D-ID...',
    });

    const talk = await createDidTalk({
      sourceUrl: uploadedPortrait.url,
      audioUrl: uploadedAudio.url,
      fluent: true,
      stitch: true,
    });

    const finalVideo = await pollAndDownloadDidTalk({
      talkId: talk.id,
      userId,
      onProgress: (stage) => {
        updateAvatarJobRecord(jobId, { progress: 78, stage });
      },
    });

    updateAvatarJobRecord(jobId, {
      status: 'completed',
      progress: 100,
      stage: 'Vídeo com avatar falante concluído',
      videoUrl: finalVideo.videoUrl,
      durationSec: finalVideo.durationSec,
    });

    addHistoryEntry({
      id: `hst_${crypto.randomUUID()}`,
      userId,
      mode: 'did-talking-avatar',
      prompt: input.scriptText.trim().slice(0, 120),
      modelId: 'did-avatar-adapter',
      status: 'completed',
      creditsUsed: creditCost,
      outputSummary: `Avatar Falante D-ID: ${input.avatarName}`,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Falha na geração de avatar falante.';
    updateAvatarJobRecord(jobId, {
      status: 'failed',
      stage: 'Erro no avatar falante',
      error: message,
    });
    refundCredits(userId, creditCost, `Estorno de Avatar Falante (${input.avatarName})`);
  }
}

export function getTalkingAvatarJob(jobId: string, userId: string): AvatarGenerationJob | undefined {
  return getAvatarJobForUser(jobId, userId);
}

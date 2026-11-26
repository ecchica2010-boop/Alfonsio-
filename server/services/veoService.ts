import crypto from 'node:crypto';
import type { AspectRatio, SceneItem, VideoGenerationJob, VideoResolution } from '../../src/types/studio.ts';
import { generateVideoWithGeminiOmni } from '../ai.ts';
import { renderProceduralSceneVideo } from '../sceneRenderer.ts';
import {
  addHistoryEntry,
  createVideoJobRecord,
  getUserVideoJobs,
  getVideoJobForUser,
  saveBufferToUploads,
  updateVideoJobRecord,
} from '../store.ts';
import { debitCredits, getSceneCreditCost, refundCredits } from './creditService.ts';
import { parseAndValidateDataUrl } from './mediaStorageService.ts';

const cancelledJobs = new Set<string>();

export interface EnqueueVideoJobInput {
  userId: string;
  sceneId?: string;
  title?: string;
  prompt: string;
  providerId: string;
  aspectRatio: AspectRatio;
  resolution: VideoResolution;
  durationSec: number;
  sceneSnapshot?: SceneItem;
  startImageDataUrl?: string;
  lastImageDataUrl?: string;
  inputVideoDataUrl?: string;
  previousInteractionId?: string;
  continuityNotes?: string;
  idempotencyKey?: string;
}

export function enqueueVideoGenerationJob(
  input: EnqueueVideoJobInput
): { ok: true; job: VideoGenerationJob; creditsRemaining: number } | { ok: false; status: number; error: string } {
  const cleanPrompt = input.prompt.trim();
  if (!cleanPrompt) {
    return { ok: false, status: 400, error: 'Informe um prompt visual para gerar o vídeo.' };
  }

  const creditCost = getSceneCreditCost(input.providerId);
  const debit = debitCredits({
    userId: input.userId,
    amount: creditCost,
    action: `Geração Assíncrona de Vídeo (${input.providerId})`,
    category: 'video',
    idempotencyKey: input.idempotencyKey,
  });

  if (!debit.ok) {
    if (debit.duplicate) {
      return { ok: false, status: 409, error: 'Requisição duplicada detectada; aguarde a conclusão.' };
    }
    return { ok: false, status: 402, error: 'Créditos insuficientes para iniciar esta geração.' };
  }

  const now = new Date().toISOString();
  const jobId = `vjob_${crypto.randomUUID()}`;
  const job = createVideoJobRecord({
    id: jobId,
    userId: input.userId,
    sceneId: input.sceneId,
    providerId: input.providerId,
    prompt: cleanPrompt,
    aspectRatio: input.aspectRatio,
    resolution: input.resolution,
    durationSec: input.durationSec,
    status: 'queued',
    progress: 5,
    stage: `Na fila do motor ${input.providerId}`,
    creditCost,
    createdAt: now,
    updatedAt: now,
  });

  void runVideoJobAsync(job, input);
  return { ok: true, job, creditsRemaining: debit.balance };
}

async function runVideoJobAsync(job: VideoGenerationJob, input: EnqueueVideoJobInput): Promise<void> {
  const { id: jobId, userId, providerId, creditCost } = job;
  try {
    if (cancelledJobs.has(jobId)) {
      refundCredits(userId, creditCost, `Estorno de geração cancelada (${providerId})`);
      return;
    }

    updateVideoJobRecord(jobId, {
      status: 'processing',
      progress: 25,
      stage:
        providerId === 'gemini-omni-1.2-flash'
          ? 'Enviando cena para Google Veo / Omni Flash via Interactions API...'
          : 'Renderizando quadros animados FFmpeg a partir da análise semântica...',
    });

    if (providerId === 'alfonsio-motion-engine') {
      const scene: SceneItem = input.sceneSnapshot || {
        id: input.sceneId || jobId,
        order: 1,
        title: input.title || input.prompt.slice(0, 48),
        durationSec: Math.max(3, Math.min(30, input.durationSec || 5)),
        visualPrompt: input.prompt,
        narrationText: '',
        subtitleText: input.title || '',
        cameraMovement: 'dolly-in',
        transition: 'dissolve',
        accentColor: '#8B5CF6',
        bgColor: '#0B0D12',
        motionPreset: 'kinetic-typography',
      };
      const rendered = await renderProceduralSceneVideo({
        userId,
        scene,
        aspectRatio: input.aspectRatio,
      });

      if (cancelledJobs.has(jobId)) {
        refundCredits(userId, creditCost, `Estorno de geração cancelada (${providerId})`);
        return;
      }

      updateVideoJobRecord(jobId, {
        status: 'completed',
        progress: 100,
        stage: `MP4 programático concluído (${rendered.durationSec}s)`,
        mediaType: 'video',
        mediaUrl: rendered.mediaUrl,
      });

      addHistoryEntry({
        id: `hst_${crypto.randomUUID()}`,
        userId,
        mode: 'video-job-motion-engine',
        prompt: input.prompt.slice(0, 120),
        modelId: providerId,
        status: 'completed',
        creditsUsed: creditCost,
        outputSummary: `Vídeo FFmpeg (${rendered.durationSec}s)`,
        createdAt: new Date().toISOString(),
      });
      return;
    }

    if (providerId === 'gemini-omni-1.2-flash') {
      const startImg = input.startImageDataUrl
        ? parseAndValidateDataUrl(input.startImageDataUrl, 'image/')
        : undefined;
      const lastImg = input.lastImageDataUrl
        ? parseAndValidateDataUrl(input.lastImageDataUrl, 'image/')
        : undefined;
      const inVid = input.inputVideoDataUrl
        ? parseAndValidateDataUrl(input.inputVideoDataUrl, 'video/')
        : undefined;

      const fullPrompt = [input.prompt, input.continuityNotes ? `Visual continuity: ${input.continuityNotes}` : '']
        .filter(Boolean)
        .join(' ');

      const videoRes = await generateVideoWithGeminiOmni({
        prompt: fullPrompt,
        aspectRatio: input.aspectRatio,
        durationSec: Math.max(3, Math.min(15, input.durationSec || 5)),
        resolution: (input.resolution === '1440p' ? '1080p' : input.resolution) as '720p' | '1080p' | '4k',
        startImageBase64: startImg?.base64,
        startImageMime: startImg?.mimeType,
        lastImageBase64: lastImg?.base64,
        lastImageMime: lastImg?.mimeType,
        inputVideoBase64: inVid?.base64,
        inputVideoMime: inVid?.mimeType,
        previousInteractionId: input.previousInteractionId,
      });

      if (cancelledJobs.has(jobId)) {
        refundCredits(userId, creditCost, `Estorno de geração cancelada (${providerId})`);
        return;
      }

      const savedUrl = saveBufferToUploads(userId, videoRes.buffer, 'mp4', `veo_job_${jobId.slice(-6)}`);
      if (!savedUrl) {
        throw new Error('Falha ao salvar o vídeo gerado em disco.');
      }

      updateVideoJobRecord(jobId, {
        status: 'completed',
        progress: 100,
        stage: 'Vídeo neural Google Veo / Omni concluído',
        mediaType: 'video',
        mediaUrl: savedUrl,
        interactionId: videoRes.interactionId,
      });

      addHistoryEntry({
        id: `hst_${crypto.randomUUID()}`,
        userId,
        mode: 'video-job-veo',
        prompt: input.prompt.slice(0, 120),
        modelId: providerId,
        status: 'completed',
        creditsUsed: creditCost,
        outputSummary: `Vídeo Veo / Omni (${input.durationSec}s)`,
        createdAt: new Date().toISOString(),
      });
      return;
    }

    if (providerId === 'runway-gen-adapter' || providerId === 'kling-motion-adapter') {
      const envName = providerId === 'runway-gen-adapter' ? 'RUNWAY_API_KEY' : 'KLING_API_KEY';
      throw new Error(
        process.env[envName]
          ? `Chave ${envName} detectada, porém o endpoint externo deste adaptador requer conta comercial habilitada.`
          : `Provedor ${providerId} indisponível: configure ${envName} no servidor.`
      );
    }

    throw new Error(`Motor de vídeo não suportado neste endpoint: ${providerId}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro desconhecido na geração de vídeo.';
    const requiresPaidKey =
      message.toLowerCase().includes('billing') ||
      message.toLowerCase().includes('paid') ||
      message.toLowerCase().includes('permission') ||
      message.includes('403');

    if (!cancelledJobs.has(jobId)) {
      updateVideoJobRecord(jobId, {
        status: 'failed',
        stage: 'Falha na geração',
        error: message,
        requiresPaidKey,
      });
    }
    refundCredits(userId, creditCost, `Estorno automático por falha em ${providerId}`);
  } finally {
    cancelledJobs.delete(jobId);
  }
}

export function getVideoJobStatusForUser(jobId: string, userId: string): VideoGenerationJob | undefined {
  return getVideoJobForUser(jobId, userId);
}

export function listVideoJobsForUser(userId: string): VideoGenerationJob[] {
  return getUserVideoJobs(userId);
}

export function cancelVideoJobForUser(jobId: string, userId: string): VideoGenerationJob | undefined {
  const existing = getVideoJobForUser(jobId, userId);
  if (!existing) return undefined;
  if (existing.status === 'completed' || existing.status === 'failed' || existing.status === 'cancelled') {
    return existing;
  }
  cancelledJobs.add(jobId);
  return updateVideoJobRecord(jobId, {
    status: 'cancelled',
    stage: 'Cancelado pelo usuário (créditos serão estornados)',
  });
}

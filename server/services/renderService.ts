import crypto from 'node:crypto';
import type { AspectRatio, RenderJob, VideoProject, VideoResolution } from '../../src/types/studio.ts';
import { cancelRenderJob, executeRenderJob } from '../ffmpeg.ts';
import { createRenderJob, getRenderJobForUser, updateRenderJob } from '../store.ts';
import { CREDIT_PRICING, debitCredits } from './creditService.ts';

export function getExportCreditCost(resolution: VideoResolution): number {
  if (resolution === '1440p' || resolution === '4k') return CREDIT_PRICING.export1440p;
  if (resolution === '1080p') return CREDIT_PRICING.export1080p;
  return CREDIT_PRICING.export720p;
}

export function startExportRenderJob(params: {
  userId: string;
  project: VideoProject;
  format: 'mp4' | 'webm';
  resolution: VideoResolution;
  fps: number;
  aspectRatio: AspectRatio;
  includeAudio: boolean;
  filename: string;
}): { ok: true; job: RenderJob; creditsRemaining: number } | { ok: false; status: number; error: string } {
  const normRes: VideoResolution = ['720p', '1080p', '1440p'].includes(params.resolution)
    ? params.resolution
    : '1080p';
  const creditCost = getExportCreditCost(normRes);
  const debit = debitCredits({
    userId: params.userId,
    amount: creditCost,
    action: `Exportação ${params.format.toUpperCase()} (${normRes})`,
    category: 'export',
  });

  if (!debit.ok) {
    return { ok: false, status: 402, error: 'Créditos insuficientes para exportação.' };
  }

  const jobId = `job_${crypto.randomUUID()}`;
  const job = createRenderJob({
    id: jobId,
    userId: params.userId,
    projectId: params.project.id,
    projectName: params.project.name,
    format: params.format === 'webm' ? 'webm' : 'mp4',
    resolution: normRes,
    fps: Number(params.fps) || 30,
    aspectRatio: (['16:9', '9:16', '1:1', '4:5', '21:9'].includes(params.aspectRatio)
      ? params.aspectRatio
      : params.project.aspectRatio) as AspectRatio,
    includeAudio: Boolean(params.includeAudio),
    filename: String(params.filename || 'alfonsio_video'),
    status: 'queued',
    progress: 5,
    stage: 'Na fila de renderização FFmpeg',
    estimatedSec: Math.max(4, Math.round((params.project.durationSec || 10) * 0.6)),
    createdAt: new Date().toISOString(),
  });

  void executeRenderJob({
    jobId,
    userId: params.userId,
    project: params.project,
    format: job.format,
    resolution: job.resolution,
    fps: job.fps,
    aspectRatio: job.aspectRatio,
    includeAudio: job.includeAudio,
    filename: job.filename,
    creditCost,
  });

  return { ok: true, job, creditsRemaining: debit.balance };
}

export function getExportJobStatus(jobId: string, userId: string): RenderJob | undefined {
  return getRenderJobForUser(jobId, userId);
}

export function cancelExportJob(jobId: string, userId: string): RenderJob | undefined {
  const job = getRenderJobForUser(jobId, userId);
  if (!job) return undefined;
  cancelRenderJob(job.id);
  return updateRenderJob(job.id, {
    status: 'cancelled',
    stage: 'Cancelado pelo usuário',
  });
}

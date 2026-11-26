import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { AspectRatio, TimelineClip, VideoProject, VideoResolution } from '../src/types/studio.ts';
import {
  EXPORTS_DIR,
  adjustCredits,
  resolveSafeExportPath,
  resolveSafeUploadPath,
  updateRenderJob,
} from './store.ts';

const SRC_IMAGES_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');
const FONT_PATH = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf';

const activeProcesses = new Map<string, ChildProcess>();

function getDimensions(aspectRatio: AspectRatio, resolution: VideoResolution): { w: number; h: number } {
  const baseH =
    resolution === '4k'
      ? 2160
      : resolution === '1440p'
        ? 1440
        : resolution === '1080p'
          ? 1080
          : 720;

  let w = Math.round((baseH * 16) / 9);
  let h = baseH;

  if (aspectRatio === '9:16') {
    w = Math.round((baseH * 9) / 16);
    h = baseH;
  } else if (aspectRatio === '1:1') {
    w = baseH;
    h = baseH;
  } else if (aspectRatio === '4:5') {
    w = Math.round((baseH * 4) / 5);
    h = baseH;
  } else if (aspectRatio === '21:9') {
    w = Math.round((baseH * 21) / 9);
    h = baseH;
  }

  return {
    w: w % 2 === 0 ? w : w + 1,
    h: h % 2 === 0 ? h : h + 1,
  };
}

function resolveClipMediaPath(url?: string): string | null {
  if (!url) return null;
  if (url.startsWith('/src/assets/images/')) {
    const fileName = path.basename(url);
    const resolved = path.resolve(SRC_IMAGES_DIR, fileName);
    if (resolved.startsWith(SRC_IMAGES_DIR + path.sep) && fs.existsSync(resolved)) {
      return resolved;
    }
  }
  if (url.startsWith('/api/media/file/')) {
    const fileName = path.basename(url);
    const resolved = resolveSafeUploadPath(fileName);
    if (resolved && fs.existsSync(resolved)) {
      return resolved;
    }
  }
  return null;
}

function escapeDrawtext(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/%/g, '\\%')
    .replace(/\n/g, ' ');
}

function normalizeFfmpegColor(color?: string, fallback = 'white'): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed;
  const rgba = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (rgba) {
    const r = Number(rgba[1]).toString(16).padStart(2, '0');
    const g = Number(rgba[2]).toString(16).padStart(2, '0');
    const b = Number(rgba[3]).toString(16).padStart(2, '0');
    const a = rgba[4] !== undefined ? Number(rgba[4]) : 1;
    return `#${r}${g}${b}@${Math.max(0, Math.min(1, a)).toFixed(2)}`;
  }
  return fallback;
}

function runFfmpeg(jobId: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn('/usr/bin/ffmpeg', args, { shell: false });
    activeProcesses.set(jobId, proc);
    let stderr = '';
    proc.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    proc.on('error', (err) => {
      activeProcesses.delete(jobId);
      reject(err);
    });
    proc.on('close', (code, signal) => {
      activeProcesses.delete(jobId);
      if (signal === 'SIGTERM' || signal === 'SIGKILL') {
        reject(new Error('CANCELLED'));
        return;
      }
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr.slice(-600) || `FFmpeg encerrou com código ${code}`));
      }
    });
  });
}

export function cancelRenderJob(jobId: string): boolean {
  const proc = activeProcesses.get(jobId);
  if (proc) {
    proc.kill('SIGTERM');
    activeProcesses.delete(jobId);
  }
  return true;
}

function buildVisualFilters(clip: TimelineClip, w: number, h: number): string {
  const filters: string[] = [];

  // Crop percentage support matching Preview Canvas
  const cTop = Math.max(0, Math.min(40, clip.transform?.cropTop ?? 0)) / 100;
  const cBot = Math.max(0, Math.min(40, clip.transform?.cropBottom ?? 0)) / 100;
  const cLeft = Math.max(0, Math.min(40, clip.transform?.cropLeft ?? 0)) / 100;
  const cRight = Math.max(0, Math.min(40, clip.transform?.cropRight ?? 0)) / 100;
  if (cTop > 0 || cBot > 0 || cLeft > 0 || cRight > 0) {
    const cw = Math.max(0.1, 1 - cLeft - cRight).toFixed(3);
    const ch = Math.max(0.1, 1 - cTop - cBot).toFixed(3);
    filters.push(`crop=iw*${cw}:ih*${ch}:iw*${cLeft.toFixed(3)}:ih*${cTop.toFixed(3)}`);
  }

  filters.push(`scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1`);

  if (clip.reversed) {
    filters.push('reverse');
  }
  if (clip.speed && clip.speed !== 1) {
    const ptsFactor = (1 / Math.max(0.25, Math.min(2.5, clip.speed))).toFixed(3);
    filters.push(`setpts=${ptsFactor}*PTS`);
  }

  const cg = clip.colorGrade;
  const brightness = (((cg?.brightness ?? 0) + (cg?.exposure ?? 0) * 0.5) / 100) * 0.4;
  const contrast = 1 + (cg?.contrast ?? 0) / 100;
  const saturation = Math.max(0, 1 + (cg?.saturation ?? 0) / 100);
  filters.push(
    `eq=brightness=${brightness.toFixed(2)}:contrast=${contrast.toFixed(2)}:saturation=${saturation.toFixed(2)}`
  );

  if ((cg?.vignette ?? 0) > 5) {
    filters.push('vignette=PI/5');
  }
  if ((cg?.blur ?? 0) > 0.5) {
    filters.push(`boxblur=${Math.min(8, Math.round((cg?.blur ?? 0) / 2))}:1`);
  }
  if ((clip.fadeInSec ?? 0) > 0.05) {
    filters.push(`fade=t=in:st=0:d=${Math.min(2, clip.fadeInSec).toFixed(2)}`);
  }
  if ((clip.fadeOutSec ?? 0) > 0.05 && clip.durationSec > clip.fadeOutSec + 0.3) {
    const fadeStart = Math.max(0.2, clip.durationSec - clip.fadeOutSec).toFixed(2);
    filters.push(`fade=t=out:st=${fadeStart}:d=${Math.min(2, clip.fadeOutSec).toFixed(2)}`);
  }

  return filters.join(',');
}

export async function executeRenderJob(params: {
  jobId: string;
  userId: string;
  project: VideoProject;
  format: 'mp4' | 'webm';
  resolution: VideoResolution;
  fps: number;
  aspectRatio: AspectRatio;
  includeAudio: boolean;
  filename: string;
  creditCost: number;
}): Promise<void> {
  const { jobId, userId, project, format, resolution, fps, aspectRatio, includeAudio, filename, creditCost } =
    params;

  const tempDir = path.resolve(EXPORTS_DIR, `tmp_${jobId}`);
  if (!tempDir.startsWith(EXPORTS_DIR + path.sep)) {
    updateRenderJob(jobId, { status: 'failed', error: 'Diretório inválido.' });
    return;
  }

  fs.mkdirSync(tempDir, { recursive: true });

  const safeBase = filename.replace(/[^a-zA-Z0-9_-]/g, '_') || 'alfonsio_export';
  const outName = `${jobId}_${safeBase}.${format}`;
  const outPath = resolveSafeExportPath(outName);
  if (!outPath) {
    updateRenderJob(jobId, { status: 'failed', error: 'Caminho de saída inválido.' });
    return;
  }

  try {
    updateRenderJob(jobId, {
      status: 'processing',
      progress: 10,
      stage: 'Sincronizando trilhas da timeline para renderização',
    });

    const { w, h } = getDimensions(aspectRatio, resolution);

    const hiddenTracks = new Set(project.tracks.filter((t) => t.hidden).map((t) => t.id));
    const mutedTracks = new Set(project.tracks.filter((t) => t.muted).map((t) => t.id));
    const trackMap = new Map(project.tracks.map((t) => [t.id, t]));

    const visualClips = project.clips
      .filter((c) => !hiddenTracks.has(c.trackId) && (c.type === 'image' || c.type === 'video'))
      .sort((a, b) => a.startSec - b.startSec);

    const shapeClips = project.clips
      .filter((c) => !hiddenTracks.has(c.trackId) && c.type === 'shape')
      .sort((a, b) => a.startSec - b.startSec);

    const textClips = project.clips
      .filter((c) => !hiddenTracks.has(c.trackId) && (c.type === 'text' || c.type === 'subtitle') && Boolean(c.textContent))
      .sort((a, b) => a.startSec - b.startSec);

    const audioClips = includeAudio
      ? project.clips.filter(
          (c) =>
            c.type === 'audio' &&
            !mutedTracks.has(c.trackId) &&
            Boolean(resolveClipMediaPath(c.mediaUrl))
        )
      : [];

    const totalDuration = Math.max(
      4,
      Math.min(
        180,
        project.durationSec ||
          project.clips.reduce((acc, c) => Math.max(acc, c.startSec + c.durationSec), 0) ||
          10
      )
    );

    // Build chronological visual base honoring gaps so startSec matches Preview Canvas 1:1
    const segmentFiles: string[] = [];
    let cursor = 0;

    if (visualClips.length === 0) {
      const segPath = path.resolve(tempDir, 'seg_empty.mp4');
      await runFfmpeg(jobId, [
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=c=#0B0D12:s=${w}x${h}:d=${totalDuration}:r=${fps}`,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'ultrafast',
        segPath,
      ]);
      segmentFiles.push(segPath);
    } else {
      for (let i = 0; i < visualClips.length; i++) {
        const clip = visualClips[i];
        if (clip.startSec > cursor + 0.08) {
          const gapDur = clip.startSec - cursor;
          const gapPath = path.resolve(tempDir, `gap_${i}.mp4`);
          await runFfmpeg(jobId, [
            '-y',
            '-f',
            'lavfi',
            '-i',
            `color=c=#0B0D12:s=${w}x${h}:d=${gapDur.toFixed(2)}:r=${fps}`,
            '-c:v',
            'libx264',
            '-pix_fmt',
            'yuv420p',
            '-preset',
            'ultrafast',
            gapPath,
          ]);
          segmentFiles.push(gapPath);
          cursor += gapDur;
        }

        const segDur = Math.max(0.5, clip.durationSec);
        const segPath = path.resolve(tempDir, `seg_${i}.mp4`);
        const mediaPath = resolveClipMediaPath(clip.mediaUrl);
        const vf = buildVisualFilters(clip, w, h);

        if (mediaPath && (mediaPath.endsWith('.mp4') || mediaPath.endsWith('.webm') || clip.type === 'video')) {
          const trimStart = Math.max(0, clip.trimStartSec ?? 0);
          await runFfmpeg(jobId, [
            '-y',
            '-stream_loop',
            '-1',
            '-ss',
            trimStart.toFixed(2),
            '-i',
            mediaPath,
            '-t',
            segDur.toFixed(2),
            '-vf',
            vf,
            '-r',
            String(fps),
            '-an',
            '-c:v',
            'libx264',
            '-pix_fmt',
            'yuv420p',
            '-preset',
            'ultrafast',
            segPath,
          ]);
        } else if (mediaPath) {
          await runFfmpeg(jobId, [
            '-y',
            '-loop',
            '1',
            '-t',
            segDur.toFixed(2),
            '-i',
            mediaPath,
            '-vf',
            vf,
            '-r',
            String(fps),
            '-c:v',
            'libx264',
            '-pix_fmt',
            'yuv420p',
            '-preset',
            'ultrafast',
            segPath,
          ]);
        } else {
          const hexColor = clip.bgColor && /^#[0-9A-Fa-f]{6}$/.test(clip.bgColor) ? clip.bgColor : '#11141B';
          await runFfmpeg(jobId, [
            '-y',
            '-f',
            'lavfi',
            '-i',
            `color=c=${hexColor}:s=${w}x${h}:d=${segDur.toFixed(2)}:r=${fps}`,
            '-vf',
            vf,
            '-c:v',
            'libx264',
            '-pix_fmt',
            'yuv420p',
            '-preset',
            'ultrafast',
            segPath,
          ]);
        }

        segmentFiles.push(segPath);
        cursor = Math.max(cursor, clip.startSec + segDur);

        updateRenderJob(jobId, {
          progress: 14 + Math.round(((i + 1) / visualClips.length) * 38),
          stage: `Renderizando clipe visual ${i + 1} de ${visualClips.length}`,
        });
      }

      if (totalDuration > cursor + 0.1) {
        const tailDur = totalDuration - cursor;
        const tailPath = path.resolve(tempDir, 'seg_tail.mp4');
        await runFfmpeg(jobId, [
          '-y',
          '-f',
          'lavfi',
          '-i',
          `color=c=#0B0D12:s=${w}x${h}:d=${tailDur.toFixed(2)}:r=${fps}`,
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-preset',
          'ultrafast',
          tailPath,
        ]);
        segmentFiles.push(tailPath);
      }
    }

    updateRenderJob(jobId, {
      progress: 58,
      stage: 'Consolidando trilhas de vídeo, formas e camadas de texto',
    });

    const concatListPath = path.resolve(tempDir, 'concat.txt');
    fs.writeFileSync(
      concatListPath,
      segmentFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'),
      'utf-8'
    );

    const stitchedPath = path.resolve(tempDir, 'stitched.mp4');
    await runFfmpeg(jobId, [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'ultrafast',
      stitchedPath,
    ]);

    updateRenderJob(jobId, {
      progress: 75,
      stage: 'Aplicando textos, formas, mixagem de áudio e codificação final',
    });

    // Build exact overlay filter chain matching Preview Canvas: shapes + texts + subtitles
    const overlayFilters: string[] = [];

    for (const sc of shapeClips) {
      const start = Math.max(0, sc.startSec).toFixed(2);
      const end = Math.max(sc.startSec + 0.3, sc.startSec + sc.durationSec).toFixed(2);
      const col = normalizeFfmpegColor(sc.bgColor, '#8B5CF6');
      if (sc.shapeKind === 'progress-bar') {
        const barW = Math.round(w * 0.88);
        const barX = Math.round(w * 0.06);
        const barY = Math.round(h * 0.06 + ((sc.transform?.y ?? -44) + 44) * (h / 100));
        overlayFilters.push(
          `drawbox=x=${barX}:y=${Math.max(8, Math.min(h - 14, barY))}:w=${barW}:h=6:color=white@0.2:t=fill:enable='between(t,${start},${end})'`,
          `drawbox=x=${barX}:y=${Math.max(8, Math.min(h - 14, barY))}:w='max(4,${barW}*t/${totalDuration.toFixed(2)})':h=6:color=${col}:t=fill:enable='between(t,${start},${end})'`
        );
      } else {
        const boxW = Math.round(w * 0.22 * (sc.transform?.scale ?? 1));
        const boxH = Math.round(h * 0.14 * (sc.transform?.scale ?? 1));
        const bx = Math.round(w / 2 + ((sc.transform?.x ?? 0) / 100) * w - boxW / 2);
        const by = Math.round(h / 2 + ((sc.transform?.y ?? 0) / 100) * h - boxH / 2);
        overlayFilters.push(
          `drawbox=x=${bx}:y=${by}:w=${boxW}:h=${boxH}:color=${col}:t=fill:enable='between(t,${start},${end})'`
        );
      }
    }

    if (fs.existsSync(FONT_PATH)) {
      for (const tc of textClips.slice(0, 24)) {
        const txt = escapeDrawtext(tc.textContent || '');
        if (!txt) continue;
        const start = Math.max(0, tc.startSec).toFixed(2);
        const end = Math.max(tc.startSec + 0.4, tc.startSec + tc.durationSec).toFixed(2);
        const fontSize = Math.max(18, Math.round((((tc.fontSize || 38) * (tc.transform?.scale ?? 1)) * w) / 960));
        const fontColor = normalizeFfmpegColor(tc.textColor, 'white');
        const boxColor = normalizeFfmpegColor(tc.bgColor, '#0B0D12@0.74');

        const xOff = ((tc.transform?.x ?? 0) / 100) * w;
        const xExpr =
          tc.textAlign === 'left'
            ? `${Math.round(w * 0.08 + xOff)}`
            : tc.textAlign === 'right'
              ? `w-text_w-${Math.round(w * 0.08 - xOff)}`
              : `(w-text_w)/2+${Math.round(xOff)}`;
        const yCenter = Math.round(h / 2 + ((tc.transform?.y ?? 0) / 100) * h);
        const yExpr = `${Math.max(24, Math.min(h - fontSize - 24, yCenter - Math.round(fontSize / 2)))}`;

        overlayFilters.push(
          `drawtext=fontfile=${FONT_PATH}:text='${txt}':fontcolor=${fontColor}:fontsize=${fontSize}:box=1:boxcolor=${boxColor}:boxborderw=14:x=${xExpr}:y=${yExpr}:enable='between(t,${start},${end})'`
        );
      }
    }

    const finalArgs: string[] = ['-y', '-i', stitchedPath];

    // Multi-track Audio Mixer aligned to exact clip startSec, volume, track volume, fadeIn/fadeOut
    const resolvedAudios = audioClips
      .map((clip) => ({ clip, filePath: resolveClipMediaPath(clip.mediaUrl) }))
      .filter((item): item is { clip: TimelineClip; filePath: string } => Boolean(item.filePath));

    let filterComplexParts: string[] = [];
    let mapVideoLabel = '[0:v]';
    let mapAudioLabel: string | null = null;

    if (overlayFilters.length > 0) {
      filterComplexParts.push(`[0:v]${overlayFilters.join(',')}[vout]`);
      mapVideoLabel = '[vout]';
    }

    if (includeAudio && resolvedAudios.length > 0) {
      resolvedAudios.forEach((item, idx) => {
        finalArgs.push('-i', item.filePath);
        const inputIdx = idx + 1;
        const trk = trackMap.get(item.clip.trackId);
        const vol = Math.max(0, Math.min(2, (item.clip.volume ?? 1) * (trk?.volume ?? 1)));
        const delayMs = Math.max(0, Math.round(item.clip.startSec * 1000));
        const clipDur = Math.max(0.5, item.clip.durationSec);
        const fadeIn = Math.max(0, Math.min(2, item.clip.fadeInSec || 0));
        const fadeOut = Math.max(0, Math.min(2, item.clip.fadeOutSec || 0));

        const aChain: string[] = [`atrim=0:${clipDur.toFixed(2)}`, 'asetpts=PTS-STARTPTS'];
        if (fadeIn > 0.05) aChain.push(`afade=t=in:st=0:d=${fadeIn.toFixed(2)}`);
        if (fadeOut > 0.05 && clipDur > fadeOut + 0.2) {
          aChain.push(`afade=t=out:st=${(clipDur - fadeOut).toFixed(2)}:d=${fadeOut.toFixed(2)}`);
        }
        aChain.push(`volume=${vol.toFixed(2)}`);
        aChain.push(`adelay=${delayMs}|${delayMs}`);
        filterComplexParts.push(`[${inputIdx}:a]${aChain.join(',')}[a${idx}]`);
      });

      const mixInputs = resolvedAudios.map((_, idx) => `[a${idx}]`).join('');
      filterComplexParts.push(
        `${mixInputs}amix=inputs=${resolvedAudios.length}:duration=longest:normalize=0[aout]`
      );
      mapAudioLabel = '[aout]';
    } else if (includeAudio) {
      finalArgs.push('-f', 'lavfi', '-t', totalDuration.toFixed(2), '-i', 'anullsrc=r=44100:cl=stereo');
      mapAudioLabel = '1:a';
    }

    if (filterComplexParts.length > 0) {
      finalArgs.push('-filter_complex', filterComplexParts.join(';'));
      finalArgs.push('-map', mapVideoLabel);
      if (mapAudioLabel) finalArgs.push('-map', mapAudioLabel);
    }

    if (format === 'mp4') {
      finalArgs.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '22');
      if (includeAudio) {
        finalArgs.push('-c:a', 'aac', '-b:a', '128k', '-t', totalDuration.toFixed(2));
      } else {
        finalArgs.push('-an');
      }
    } else {
      finalArgs.push('-c:v', 'libvpx-vp9', '-b:v', '1500k', '-deadline', 'realtime', '-cpu-used', '4');
      if (includeAudio) {
        finalArgs.push('-c:a', 'libopus', '-b:a', '96k', '-t', totalDuration.toFixed(2));
      } else {
        finalArgs.push('-an');
      }
    }

    finalArgs.push(outPath);
    await runFfmpeg(jobId, finalArgs);

    updateRenderJob(jobId, {
      status: 'completed',
      progress: 100,
      stage: 'Exportação concluída e pronta para download',
      downloadUrl: `/api/render/download/${outName}`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido durante renderização';
    if (msg === 'CANCELLED') {
      updateRenderJob(jobId, {
        status: 'cancelled',
        stage: 'Exportação cancelada pelo usuário',
      });
    } else {
      updateRenderJob(jobId, {
        status: 'failed',
        stage: 'Falha na exportação',
        error: msg,
      });
    }
    if (creditCost > 0) {
      adjustCredits(userId, creditCost, `Estorno de exportação (${project.name})`, 'refund');
    }
  } finally {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup failure
    }
  }
}

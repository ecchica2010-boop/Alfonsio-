import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cloud, Download, Film, Loader2, X, XCircle } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import type { AspectRatio, RenderJob, VideoResolution } from '../types/studio';

export function ExportModal() {
  const {
    exportModalOpen,
    setExportModalOpen,
    activeProject,
    apiFetch,
    notify,
    refreshCredits,
    refreshHistory,
    openDriveSaveModal,
    t,
  } = useStudio();

  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [resolution, setResolution] = useState<VideoResolution>('1080p');
  const [fps, setFps] = useState<24 | 25 | 30 | 50 | 60>(30);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [includeAudio, setIncludeAudio] = useState(true);
  const [filename, setFilename] = useState('alfonsio_producao');
  const [job, setJob] = useState<RenderJob | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (activeProject) {
      setAspectRatio(activeProject.aspectRatio);
      setResolution(activeProject.resolution === '4k' ? '1440p' : activeProject.resolution);
      setFps(activeProject.fps || 30);
      setFilename(
        activeProject.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '') || 'alfonsio_video'
      );
    }
  }, [activeProject, exportModalOpen]);

  useEffect(() => {
    if (!job || job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
      return;
    }
    const timer = window.setInterval(async () => {
      try {
        const res = await apiFetch<{ job: RenderJob }>(`/api/render/jobs/${job.id}`);
        setJob(res.job);
        if (res.job.status === 'completed') {
          notify('Exportação concluída', `${res.job.filename}.${res.job.format} pronto para download.`, 'success');
          void refreshCredits();
          void refreshHistory();
        } else if (res.job.status === 'failed') {
          void refreshCredits();
        }
      } catch {
        // ignore transient polling error
      }
    }, 900);
    return () => window.clearInterval(timer);
  }, [job, apiFetch, notify, refreshCredits, refreshHistory]);

  if (!exportModalOpen || !activeProject) return null;

  const estimatedCredits = resolution === '1440p' ? 15 : resolution === '1080p' ? 10 : 6;

  const handleStartExport = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ job: RenderJob }>('/api/render/export', {
        method: 'POST',
        body: JSON.stringify({
          projectId: activeProject.id,
          projectSnapshot: activeProject,
          format,
          resolution,
          fps,
          aspectRatio,
          includeAudio,
          filename,
        }),
      });
      setJob(res.job);
      void refreshCredits();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao iniciar exportação');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelJob = async () => {
    if (!job) return;
    try {
      const res = await apiFetch<{ job: RenderJob }>(`/api/render/jobs/${job.id}/cancel`, {
        method: 'POST',
      });
      setJob(res.job);
    } catch {
      // ignore
    }
  };

  const handleClose = () => {
    setJob(null);
    setError(null);
    setExportModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-xl rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#292F3B] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-[#8B5CF6]" />
            <h2 className="font-display text-base font-semibold text-[#F5F7FA]">{t('export.title')}</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-[#A1A8B5] hover:text-[#F5F7FA] hover:bg-[#171B24]"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!job ? (
            <>
              <div className="p-3 rounded-lg bg-[#171B24] border border-[#292F3B] flex items-center justify-between text-xs">
                <div>
                  <p className="font-medium text-[#F5F7FA]">{activeProject.name}</p>
                  <p className="text-[#A1A8B5] mt-0.5">
                    {activeProject.clips.length} elementos na timeline · {activeProject.durationSec.toFixed(1)}s · Motor FFmpeg ativo
                  </p>
                </div>
                <span className="font-mono-tabular text-[#38D9F5] font-medium">
                  {estimatedCredits} créditos
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#A1A8B5] mb-1.5">Nome do arquivo</label>
                  <input
                    type="text"
                    value={filename}
                    onChange={(e) => setFilename(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA] focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A1A8B5] mb-1.5">Formato / Codec</label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as 'mp4' | 'webm')}
                    className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA]"
                  >
                    <option value="mp4">MP4 (H.264 + AAC)</option>
                    <option value="webm">WebM (VP9 + Opus)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#A1A8B5] mb-1.5">Resolução suportada</label>
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as VideoResolution)}
                    className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA]"
                  >
                    <option value="720p">720p HD</option>
                    <option value="1080p">1080p Full HD</option>
                    <option value="1440p">1440p QHD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#A1A8B5] mb-1.5">Taxa de quadros (FPS)</label>
                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value) as 24 | 25 | 30 | 50 | 60)}
                    className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA]"
                  >
                    <option value={24}>24 FPS (Cinema)</option>
                    <option value={25}>25 FPS (PAL)</option>
                    <option value={30}>30 FPS (Padrão Web)</option>
                    <option value={50}>50 FPS</option>
                    <option value={60}>60 FPS (Fluido)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#A1A8B5] mb-1.5">Proporção</label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                    className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA]"
                  >
                    <option value="16:9">16:9 · YouTube</option>
                    <option value="9:16">9:16 · Reels / TikTok</option>
                    <option value="1:1">1:1 · Quadrado</option>
                    <option value="4:5">4:5 · Instagram</option>
                    <option value="21:9">21:9 · Cinematográfico</option>
                  </select>
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="flex items-center gap-2.5 text-sm text-[#F5F7FA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAudio}
                      onChange={(e) => setIncludeAudio(e.target.checked)}
                      className="rounded border-[#292F3B] bg-[#171B24] accent-[#8B5CF6]"
                    />
                    <span>Incluir trilhas de áudio</span>
                  </label>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 rounded-lg border border-[#292F3B] text-sm text-[#A1A8B5] hover:text-[#F5F7FA]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleStartExport}
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-sm font-medium text-white hover:opacity-95 disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{t('export.start')}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-[#F5F7FA]">{job.stage}</span>
                <span className="font-mono-tabular text-[#38D9F5]">{job.progress}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#171B24] overflow-hidden border border-[#292F3B]">
                <div
                  className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38D9F5] transition-all duration-300"
                  style={{ width: `${job.progress}%` }}
                />
              </div>

              {job.status === 'processing' || job.status === 'queued' ? (
                <div className="flex items-center justify-between text-xs text-[#A1A8B5]">
                  <span>Tempo estimado: ~{job.estimatedSec}s</span>
                  <button
                    type="button"
                    onClick={handleCancelJob}
                    className="px-3 py-1.5 rounded-lg border border-[#292F3B] text-[#F5F7FA] hover:bg-[#171B24]"
                  >
                    {t('export.cancel')}
                  </button>
                </div>
              ) : job.status === 'completed' && job.downloadUrl ? (
                <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex flex-col gap-3">
                  <div className="flex items-center gap-2.5 text-emerald-300 text-sm">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>Arquivo renderizado com sucesso ({job.format.toUpperCase()} · {job.resolution}).</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={job.downloadUrl}
                      download={`${job.filename}.${job.format}`}
                      className="flex-1 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      <span>{t('export.download')}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        openDriveSaveModal({
                          name: `${job.filename}.${job.format}`,
                          mimeType: job.format === 'webm' ? 'video/webm' : 'video/mp4',
                          urlOrDataUrl: job.downloadUrl!,
                        })
                      }
                      className="px-4 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#4389FF] text-[#F5F7FA] text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <Cloud className="w-4 h-4 text-[#4389FF]" />
                      <span>Salvar no Google Drive</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center gap-2.5 text-red-300 text-xs">
                  <XCircle className="w-5 h-5 shrink-0" />
                  <span>{job.error || job.stage}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setJob(null)}
                  className="px-4 py-2 rounded-lg border border-[#292F3B] text-xs text-[#A1A8B5] hover:text-[#F5F7FA]"
                >
                  Nova configuração
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

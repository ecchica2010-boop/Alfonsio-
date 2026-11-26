import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Download,
  Loader2,
  Plus,
  Scissors,
  ShieldCheck,
  Trash2,
  Upload,
  UserSquare2,
  Video,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { DEMO_AVATARS, VOICE_LANGUAGES, VOICE_LIBRARY } from '../data/catalog';
import type {
  AvatarGenerationJob,
  AvatarItem,
  LanguageCode,
  VoiceOption,
} from '../types/studio';
import { buildProjectFromScenes } from '../utils/projectBuilder';

export function AvatarStudioPage() {
  const {
    user,
    providers,
    customAvatars,
    refreshCustomAvatars,
    apiFetch,
    saveProject,
    openProjectInEditor,
    openDriveImportModal,
    openDriveSaveModal,
    refreshCredits,
    refreshHistory,
    notify,
  } = useStudio();

  const allAvatars = useMemo(() => [...customAvatars, ...DEMO_AVATARS], [customAvatars]);
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarItem>(allAvatars[0]);
  const [scriptText, setScriptText] = useState(
    'Olá! Hoje vamos apresentar como a produção audiovisual com IA acelera a comunicação da sua empresa.'
  );
  const [languageCode, setLanguageCode] = useState<LanguageCode>('pt-BR');
  const [elevenVoices, setElevenVoices] = useState<VoiceOption[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState('gem-kore-pt');
  const [includeCaptions, setIncludeCaptions] = useState(true);

  const [avatarJob, setAvatarJob] = useState<AvatarGenerationJob | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [jobError, setJobError] = useState<string | null>(null);

  // Create custom avatar modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Apresentador');
  const [newStyle, setNewStyle] = useState('Corporativo');
  const [newImage, setNewImage] = useState<string | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);

  const didProvider = providers.find((p) => p.id === 'did-avatar-adapter');
  const didAvailable = Boolean(didProvider?.available);

  useEffect(() => {
    apiFetch<{ elevenLabsVoices: VoiceOption[] }>('/api/voices/catalog')
      .then((res) => {
        if (Array.isArray(res.elevenLabsVoices)) {
          setElevenVoices(res.elevenLabsVoices);
        }
      })
      .catch(() => undefined);
  }, [apiFetch]);

  const availableVoices = useMemo(
    () => [...VOICE_LIBRARY, ...elevenVoices],
    [elevenVoices]
  );

  // Poll real Talking Avatar MP4 job status
  useEffect(() => {
    if (!avatarJob || avatarJob.status === 'completed' || avatarJob.status === 'failed') {
      return;
    }
    const timer = window.setInterval(async () => {
      try {
        const res = await apiFetch<{ job: AvatarGenerationJob }>(
          `/api/avatars/jobs/${avatarJob.id}`
        );
        setAvatarJob(res.job);
        if (res.job.status === 'completed') {
          notify(
            'Avatar falante pronto',
            `Vídeo MP4 com sincronização labial concluído para ${res.job.avatarName}.`,
            'success'
          );
          void refreshCredits();
          void refreshHistory();
        } else if (res.job.status === 'failed') {
          setJobError(res.job.error || 'Falha na geração do avatar falante.');
          void refreshCredits();
        }
      } catch {
        // ignore transient poll error
      }
    }, 2200);
    return () => window.clearInterval(timer);
  }, [avatarJob, apiFetch, notify, refreshCredits, refreshHistory]);

  const handleAvatarImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setNewImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCustomAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!consentChecked) {
      setCreateError('Você precisa confirmar a autorização e consentimento explícito.');
      return;
    }
    if (!newName.trim() || !newImage) {
      setCreateError('Informe um nome e envie uma fotografia frontal bem iluminada.');
      return;
    }

    setSavingAvatar(true);
    try {
      const res = await apiFetch<{ avatar: AvatarItem }>('/api/avatars/custom', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          role: newRole,
          style: newStyle,
          imageDataUrl: newImage,
          languages: ['pt-BR', 'en'],
          recommendedVoiceId: selectedVoiceId,
          consentVerified: true,
        }),
      });
      await refreshCustomAvatars();
      setSelectedAvatar(res.avatar);
      setCreateOpen(false);
      setNewName('');
      setNewImage(null);
      setConsentChecked(false);
      notify('Avatar salvo', `${res.avatar.name} adicionado à sua biblioteca.`, 'success');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Erro ao salvar avatar.');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleDeleteAvatar = async (id: string) => {
    await apiFetch(`/api/avatars/custom/${id}`, { method: 'DELETE' });
    await refreshCustomAvatars();
    if (selectedAvatar.id === id) setSelectedAvatar(DEMO_AVATARS[0]);
  };

  const handleGenerateTalkingAvatarMp4 = async () => {
    if (!scriptText.trim()) return;
    setSubmitting(true);
    setJobError(null);
    setAvatarJob(null);

    const voiceObj =
      availableVoices.find((v) => v.id === selectedVoiceId) || VOICE_LIBRARY[0];
    const langMeta =
      VOICE_LANGUAGES.find((l) => l.code === languageCode) || VOICE_LANGUAGES[0];

    try {
      const res = await apiFetch<{ job: AvatarGenerationJob }>('/api/avatars/generate', {
        method: 'POST',
        body: JSON.stringify({
          avatarId: selectedAvatar.id,
          avatarName: selectedAvatar.name,
          avatarImageUrl: selectedAvatar.imageUrl,
          scriptText: scriptText.trim(),
          voiceProvider: voiceObj.provider === 'elevenlabs' ? 'elevenlabs' : 'gemini-tts',
          geminiVoiceName: voiceObj.prebuiltVoiceName || 'Kore',
          elevenLabsVoiceId: voiceObj.elevenLabsVoiceId,
          languageLabel: langMeta.label,
          styleInstruction: `Clear presenter delivery in ${langMeta.label}`,
        }),
      });
      setAvatarJob(res.job);
      void refreshCredits();
    } catch (err) {
      setJobError(err instanceof Error ? err.message : 'Erro ao iniciar geração do avatar falante.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendRealVideoToTimeline = async () => {
    if (!user || !avatarJob?.videoUrl) return;
    const dur =
      avatarJob.durationSec && avatarJob.durationSec > 1
        ? Number(avatarJob.durationSec.toFixed(1))
        : Math.max(5, Math.ceil(scriptText.split(/\s+/).length / 2.2));

    const project = buildProjectFromScenes({
      userId: user.id,
      name: `Avatar Falante · ${selectedAvatar.name}`,
      description: scriptText.slice(0, 140),
      aspectRatio: '16:9',
      resolution: '1080p',
      fps: 30,
      style: 'Talking Avatar MP4',
      modelId: 'did-avatar-adapter',
      includeSubtitles: includeCaptions,
      scenes: [
        {
          id: `scn_did_${Date.now()}`,
          order: 1,
          title: selectedAvatar.name,
          durationSec: dur,
          visualPrompt: `Apresentador falando com sincronização labial D-ID: ${selectedAvatar.name}`,
          narrationText: scriptText,
          subtitleText: scriptText.slice(0, 72),
          cameraMovement: 'static',
          transition: 'fade',
          accentColor: '#4389FF',
          bgColor: '#0B0D12',
          mediaType: 'video',
          videoUrl: avatarJob.videoUrl,
          audioUrl: avatarJob.audioUrl,
          motionPreset: 'none',
          generationStatus: 'ready',
          generationProvider: 'did-avatar-adapter',
        },
      ],
    });
    const saved = await saveProject(project);
    openProjectInEditor(saved || project);
  };

  const runningJob =
    avatarJob && (avatarJob.status === 'queued' || avatarJob.status === 'processing');

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Avatar Studio</h1>
          <p className="text-sm text-[#A1A8B5] mt-0.5">
            Geração real de vídeo MP4 com sincronização labial (Talking Avatar via D-ID) e consentimento verificado.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-4 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4DFF] text-xs font-medium text-white flex items-center gap-2 whitespace-nowrap shrink-0 self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Criar meu avatar</span>
        </button>
      </div>

      {/* Honest Provider Availability Banner */}
      <div
        className={`p-4 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          didAvailable
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
            : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
        }`}
      >
        <div className="space-y-0.5">
          <p className="font-semibold">
            {didAvailable
              ? 'Motor Talking Avatar D-ID ativo no servidor'
              : 'Sincronização labial Talking Avatar requer DID_API_KEY configurada no servidor'}
          </p>
          <p className="text-[11px] opacity-90">
            {didAvailable
              ? 'Cada geração sintetiza o áudio neural, anima os lábios e expressões faciais da fotografia escolhida e entrega um arquivo MP4 real.'
              : 'Por transparência, este módulo nunca substitui um avatar falante por imagem estática fingindo ser vídeo. Configure DID_API_KEY no servidor para habilitar a geração MP4 real.'}
          </p>
        </div>
        <span className="font-mono-tabular px-2.5 py-1 rounded bg-black/30 shrink-0 self-start sm:self-center">
          {didAvailable ? 'D-ID Talks Ativo' : 'Requer DID_API_KEY'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Avatars Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Apresentadores disponíveis</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {allAvatars.map((av) => {
              const active = selectedAvatar.id === av.id;
              return (
                <div
                  key={av.id}
                  onClick={() => {
                    setSelectedAvatar(av);
                    if (av.recommendedVoiceId) setSelectedVoiceId(av.recommendedVoiceId);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setSelectedAvatar(av)}
                  className={`rounded-xl border overflow-hidden cursor-pointer transition-colors relative ${
                    active
                      ? 'bg-[#202531] border-[#8B5CF6]'
                      : 'bg-[#11141B] border-[#292F3B] hover:border-[#3B4254]'
                  }`}
                >
                  <div className="aspect-square bg-[#171B24] overflow-hidden">
                    <img
                      src={av.imageUrl}
                      alt={av.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#F5F7FA] truncate">{av.name}</p>
                      {av.isCustom && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteAvatar(av.id);
                          }}
                          className="text-[#A1A8B5] hover:text-red-400"
                          aria-label="Excluir avatar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[#A1A8B5] truncate">{av.role}</p>
                    <p className="text-[11px] text-[#38D9F5] mt-1">{av.style}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Real Talking Avatar MP4 Generator */}
        <div className="lg:col-span-5 rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4 self-start">
          <div className="flex items-center gap-3 pb-3 border-b border-[#292F3B]">
            <img
              src={selectedAvatar.imageUrl}
              alt={selectedAvatar.name}
              className="w-12 h-12 rounded-lg object-cover border border-[#292F3B]"
            />
            <div>
              <p className="text-sm font-semibold text-[#F5F7FA]">{selectedAvatar.name}</p>
              <p className="text-xs text-[#A1A8B5]">{selectedAvatar.role}</p>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#A1A8B5] mb-1.5">Roteiro da fala</label>
            <textarea
              rows={4}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              className="w-full p-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA] focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[#A1A8B5] mb-1">Idioma</label>
              <select
                value={languageCode}
                onChange={(e) => setLanguageCode(e.target.value as LanguageCode)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
              >
                {VOICE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[#A1A8B5] mb-1">Voz compatível</label>
              <select
                value={selectedVoiceId}
                onChange={(e) => setSelectedVoiceId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
              >
                {availableVoices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.provider === 'elevenlabs' ? 'ElevenLabs' : 'Gemini'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between text-xs text-[#F5F7FA] cursor-pointer">
            <span>Incluir legendas sincronizadas ao enviar para Timeline</span>
            <input
              type="checkbox"
              checked={includeCaptions}
              onChange={(e) => setIncludeCaptions(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
          </label>

          <button
            type="button"
            disabled={submitting || Boolean(runningJob) || !scriptText.trim()}
            onClick={() => void handleGenerateTalkingAvatarMp4()}
            className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting || runningJob ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{avatarJob?.stage || 'Enviando para D-ID...'}</span>
              </>
            ) : (
              <>
                <Video className="w-4 h-4" />
                <span>Gerar Avatar Falante MP4 Real (25 cr)</span>
              </>
            )}
          </button>

          {runningJob && avatarJob && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] text-[#A1A8B5]">
                <span>{avatarJob.stage}</span>
                <span className="font-mono-tabular text-[#38D9F5]">{avatarJob.progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#171B24] overflow-hidden border border-[#292F3B]">
                <div
                  className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38D9F5] transition-all duration-300"
                  style={{ width: `${avatarJob.progress}%` }}
                />
              </div>
            </div>
          )}

          {jobError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{jobError}</span>
            </div>
          )}

          {avatarJob?.status === 'completed' && avatarJob.videoUrl && (
            <div className="pt-3 border-t border-[#292F3B] space-y-3">
              <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>Vídeo Talking Avatar MP4 concluído!</span>
              </div>
              <video
                controls
                src={avatarJob.videoUrl}
                className="w-full rounded-lg bg-black border border-[#292F3B]"
              />
              <div className="flex flex-wrap gap-2">
                <a
                  href={avatarJob.videoUrl}
                  download={`avatar_${selectedAvatar.name.replace(/\s+/g, '_')}.mp4`}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-xs text-[#F5F7FA] flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#38D9F5]" />
                  <span>Baixar MP4</span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    openDriveSaveModal({
                      name: `avatar_${selectedAvatar.name.replace(/\s+/g, '_')}.mp4`,
                      mimeType: 'video/mp4',
                      urlOrDataUrl: avatarJob.videoUrl!,
                    })
                  }
                  className="py-2 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#4389FF] text-xs text-[#F5F7FA] flex items-center gap-1.5"
                >
                  <Cloud className="w-3.5 h-3.5 text-[#4389FF]" />
                  <span>Google Drive</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSendRealVideoToTimeline()}
                  className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Enviar MP4 Real para Timeline</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Custom Avatar Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-lg rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#292F3B] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserSquare2 className="w-4 h-4 text-[#8B5CF6]" />
                <h2 className="font-display text-sm font-semibold text-[#F5F7FA]">
                  Criar Avatar Personalizado
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 text-[#A1A8B5] hover:text-[#F5F7FA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomAvatar} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] space-y-1">
                <p className="font-semibold text-[#F5F7FA]">Requisitos para sincronização labial D-ID:</p>
                <p>• Rosto frontal nítido e bem iluminado, boca visível, sem óculos escuros.</p>
                <p>• Resolução mínima recomendada de 1024×1024px em fundo neutro.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Nome do avatar</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ex: Carlos Mendes"
                    className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Perfil profissional</label>
                  <input
                    type="text"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#171B24] border border-dashed border-[#292F3B] space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {newImage ? (
                      <img src={newImage} alt="Preview" className="w-12 h-12 rounded object-cover" />
                    ) : (
                      <Upload className="w-5 h-5 text-[#8B5CF6]" />
                    )}
                    <span>{newImage ? 'Fotografia carregada' : 'Enviar fotografia frontal'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="px-3 py-1.5 rounded bg-[#202531] border border-[#292F3B] cursor-pointer hover:border-[#8B5CF6]">
                      Arquivo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarImageUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        openDriveImportModal((asset) => {
                          if (asset.type === 'image') setNewImage(asset.url);
                        })
                      }
                      className="px-2.5 py-1.5 rounded bg-[#202531] border border-[#292F3B] hover:border-[#4389FF] flex items-center gap-1"
                    >
                      <Cloud className="w-3.5 h-3.5 text-[#4389FF]" />
                      <span>Drive</span>
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#171B24] border border-[#292F3B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 accent-[#8B5CF6]"
                />
                <span className="text-[11px] text-[#A1A8B5] leading-relaxed">
                  <strong className="text-[#F5F7FA] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Declaração de autorização:
                  </strong>{' '}
                  Confirmo que possuo direitos e consentimento explícito da pessoa retratada e que este avatar não será utilizado para personificação enganosa.
                </span>
              </label>

              {createError && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#292F3B] text-[#A1A8B5]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAvatar}
                  className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-white font-medium"
                >
                  {savingAvatar ? 'Salvando...' : 'Salvar na biblioteca'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

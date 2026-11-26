import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Download,
  Loader2,
  Mic,
  Pause,
  Play,
  Scissors,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { VOICE_LANGUAGES, VOICE_LIBRARY } from '../data/catalog';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import type { CustomVoiceRecording, LanguageCode, VoiceOption } from '../types/studio';
import { buildProjectFromScenes } from '../utils/projectBuilder';

interface CatalogApiResponse {
  providers: {
    geminiTts: { configured: boolean };
    elevenLabs: { configured: boolean; error?: string };
  };
  elevenLabsVoices: VoiceOption[];
}

export function VoiceStudioPage() {
  const {
    user,
    activeProject,
    setActiveProject,
    saveProject,
    openProjectInEditor,
    openDriveSaveModal,
    customVoices,
    refreshCustomVoices,
    apiFetch,
    notify,
    refreshCredits,
  } = useStudio();

  const [tab, setTab] = useState<'library' | 'my-voice'>('library');
  const [providerFilter, setProviderFilter] = useState<'all' | 'gemini-tts' | 'elevenlabs'>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [narrationLang, setNarrationLang] = useState<LanguageCode>('pt-BR');

  const [geminiTtsConfigured, setGeminiTtsConfigured] = useState(true);
  const [elevenLabsConfigured, setElevenLabsConfigured] = useState(false);
  const [elevenLabsError, setElevenLabsError] = useState<string | undefined>(undefined);
  const [elevenLabsVoices, setElevenLabsVoices] = useState<VoiceOption[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [narrationText, setNarrationText] = useState(
    'Transforme ideias em vídeos profissionais com narração natural e sincronizada às suas cenas.'
  );
  const [speed, setSpeed] = useState(1.0);
  const [emotion, setEmotion] = useState('Confiante e clara');
  const [stability, setStability] = useState(0.5);
  const [similarityBoost, setSimilarityBoost] = useState(0.75);
  const [styleBoost, setStyleBoost] = useState(0.15);

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);
  const [generatedMimeType, setGeneratedMimeType] = useState('audio/wav');
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>(VOICE_LIBRARY[0]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // My Voice recorder & clone state
  const [recording, setRecording] = useState(false);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);
  const [recordedDataUrl, setRecordedDataUrl] = useState<string | null>(null);
  const [voiceName, setVoiceName] = useState('');
  const [voiceLang, setVoiceLang] = useState<LanguageCode>('pt-BR');
  const [consentVerified, setConsentVerified] = useState(false);
  const [savingVoice, setSavingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingCatalog(true);
      try {
        const res = await apiFetch<CatalogApiResponse>('/api/voices/catalog');
        if (cancelled) return;
        setGeminiTtsConfigured(res.providers.geminiTts.configured);
        setElevenLabsConfigured(res.providers.elevenLabs.configured);
        setElevenLabsError(res.providers.elevenLabs.error);
        setElevenLabsVoices(res.elevenLabsVoices || []);
      } catch {
        // ignore transient fetch errors
      } finally {
        if (!cancelled) setLoadingCatalog(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiFetch]);

  const clonedCustomVoiceOptions = useMemo<VoiceOption[]>(() => {
    return customVoices
      .filter((cv) => Boolean(cv.elevenLabsVoiceId))
      .map((cv) => ({
        id: cv.id,
        name: `${cv.name} (Clonada)`,
        language: cv.language,
        languageLabel:
          VOICE_LANGUAGES.find((l) => l.code === cv.language)?.label || cv.language,
        accent: 'Personalizada',
        gender: 'neutral' as const,
        ageGroup: 'young-adult' as const,
        category: 'Clonada ElevenLabs',
        characteristics: 'Voz clonada com autorização explícita',
        provider: 'elevenlabs' as const,
        elevenLabsVoiceId: cv.elevenLabsVoiceId,
        isLive: true,
        sampleText: narrationText,
      }));
  }, [customVoices, narrationText]);

  const allVoices = useMemo(() => {
    return [...clonedCustomVoiceOptions, ...VOICE_LIBRARY, ...elevenLabsVoices];
  }, [clonedCustomVoiceOptions, elevenLabsVoices]);

  const filteredVoices = useMemo(() => {
    return allVoices.filter((v) => {
      if (providerFilter !== 'all' && v.provider !== providerFilter) return false;
      if (genderFilter !== 'all' && v.gender !== genderFilter) return false;
      return true;
    });
  }, [allVoices, providerFilter, genderFilter]);

  const activeLangMeta = useMemo(
    () => VOICE_LANGUAGES.find((l) => l.code === narrationLang) || VOICE_LANGUAGES[0],
    [narrationLang]
  );

  const handleSynthesize = async (voice: VoiceOption, customText?: string) => {
    setSelectedVoice(voice);
    const text = (customText || activeLangMeta.sample).trim();
    if (!text) return;

    setLoadingId(voice.id);
    setVoiceError(null);
    try {
      const res = await apiFetch<{
        audioUrl: string;
        dataUrl: string;
        mimeType: string;
        provider: string;
      }>('/api/voices/tts', {
        method: 'POST',
        body: JSON.stringify({
          text,
          provider: voice.provider === 'elevenlabs' ? 'elevenlabs' : 'gemini-tts',
          voiceName: voice.prebuiltVoiceName || 'Kore',
          elevenLabsVoiceId: voice.elevenLabsVoiceId,
          styleInstruction: `${emotion}, speed ${speed}x, spoken language ${activeLangMeta.label} (${activeLangMeta.code})`,
          stability,
          similarityBoost,
          style: styleBoost,
          speed,
        }),
      });

      const playUrl = res.dataUrl || res.audioUrl;
      setGeneratedAudioUrl(res.audioUrl || res.dataUrl);
      setGeneratedMimeType(res.mimeType || (res.provider === 'elevenlabs' ? 'audio/mpeg' : 'audio/wav'));

      if (audioRef.current) {
        audioRef.current.src = playUrl;
        audioRef.current.playbackRate = voice.provider === 'elevenlabs' ? 1 : speed;
        await audioRef.current.play();
      }
      setPlayingId(voice.id);
      notify('Áudio sintetizado', `Gerado com ${voice.name} em ${activeLangMeta.label}.`, 'success');
      void refreshCredits();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao sintetizar voz.';
      notify('Falha na síntese neural', msg, 'error');
    } finally {
      setLoadingId(null);
    }
  };

  const handleSendAudioToTimeline = async () => {
    if (!generatedAudioUrl || !user) return;
    if (activeProject) {
      const audioTrack =
        activeProject.tracks.find((tr) => tr.type === 'audio') || activeProject.tracks[0];
      const nextStart = activeProject.clips
        .filter((c) => c.trackId === audioTrack.id)
        .reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);
      const updated = {
        ...activeProject,
        clips: [
          ...activeProject.clips,
          {
            id: `clp_aud_${Date.now()}`,
            trackId: audioTrack.id,
            type: 'audio' as const,
            name: `Narração · ${selectedVoice.name}`,
            startSec: nextStart,
            durationSec: Math.max(4, Math.ceil(narrationText.split(/\s+/).length / 2.2)),
            trimStartSec: 0,
            mediaUrl: generatedAudioUrl,
            animationPreset: 'none' as const,
            transitionIn: 'none' as const,
            transitionOut: 'none' as const,
            speed: 1,
            volume: 1,
            fadeInSec: 0.15,
            fadeOutSec: 0.25,
            transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
            colorGrade: {
              brightness: 0,
              contrast: 0,
              saturation: 0,
              exposure: 0,
              temperature: 0,
              tint: 0,
              blur: 0,
              sharpen: 0,
              vignette: 0,
            },
            keyframes: [],
          },
        ],
      };
      setActiveProject(updated, true);
      openProjectInEditor(updated);
      notify('Áudio inserido', 'Narração adicionada na faixa de áudio da timeline.', 'success');
      return;
    }

    const proj = buildProjectFromScenes({
      userId: user.id,
      name: `Narração · ${selectedVoice.name}`,
      description: narrationText.slice(0, 140),
      aspectRatio: '16:9',
      resolution: '1080p',
      fps: 30,
      style: 'Motion Graphics',
      modelId: selectedVoice.provider,
      includeSubtitles: true,
      scenes: [
        {
          id: `scn_voc_${Date.now()}`,
          order: 1,
          title: selectedVoice.name,
          durationSec: Math.max(5, Math.ceil(narrationText.split(/\s+/).length / 2.2)),
          visualPrompt: `Fundo minimalista estúdio audiovisual para narração em ${activeLangMeta.label}`,
          narrationText,
          subtitleText: narrationText.slice(0, 72),
          cameraMovement: 'static',
          transition: 'fade',
          accentColor: '#8B5CF6',
          bgColor: '#0B0D12',
          mediaType: 'none',
          audioUrl: generatedAudioUrl,
          motionPreset: 'fade-in',
        },
      ],
    });
    const saved = await saveProject(proj);
    openProjectInEditor(saved || proj);
  };

  const startRecording = async () => {
    setVoiceError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedBlobUrl(url);
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') setRecordedDataUrl(reader.result);
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((tr) => tr.stop());
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch {
      setVoiceError('Não foi possível acessar o microfone. Verifique as permissões do navegador.');
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const handleUploadAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRecordedDataUrl(reader.result);
        setRecordedBlobUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveOrCloneVoice = async (mode: 'local' | 'clone') => {
    setVoiceError(null);
    if (!consentVerified) {
      setVoiceError('Confirme o consentimento explícito para cadastrar ou clonar a voz.');
      return;
    }
    if (!voiceName.trim() || !recordedDataUrl) {
      setVoiceError('Informe um nome e grave ou envie um arquivo de áudio.');
      return;
    }
    setSavingVoice(true);
    try {
      const endpoint = mode === 'clone' ? '/api/voices/clone' : '/api/voices/custom';
      const res = await apiFetch<{ voice: CustomVoiceRecording }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          name: voiceName.trim(),
          language: voiceLang,
          audioDataUrl: recordedDataUrl,
          durationSec: 8,
          consentVerified: true,
        }),
      });
      await refreshCustomVoices();
      if (mode === 'clone') void refreshCredits();
      setVoiceName('');
      setRecordedBlobUrl(null);
      setRecordedDataUrl(null);
      setConsentVerified(false);
      notify(
        mode === 'clone' ? 'Voz clonada no ElevenLabs' : 'Gravação salva',
        mode === 'clone'
          ? `"${res.voice.name}" pronta para sintetizar novos textos.`
          : 'Sua gravação foi salva em Minha Voz.',
        'success'
      );
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Erro ao processar voz.');
    } finally {
      setSavingVoice(false);
    }
  };

  const handleDeleteCustomVoice = async (id: string) => {
    await apiFetch(`/api/voices/custom/${id}`, { method: 'DELETE' });
    await refreshCustomVoices();
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <audio ref={audioRef} onEnded={() => setPlayingId(null)} className="hidden" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Estúdio de Vozes & Narração</h1>
          <p className="text-sm text-[#A1A8B5] mt-0.5">
            5 motores reais Gemini 3.8 TTS em 10 idiomas{elevenLabsConfigured ? ` + ${elevenLabsVoices.length} vozes ElevenLabs ativas` : ''}, gravação e clonagem consentida.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#11141B] border border-[#292F3B] self-start">
          <button
            type="button"
            onClick={() => setTab('library')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              tab === 'library' ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A8B5] hover:text-[#F5F7FA]'
            }`}
          >
            Motores & Vozes ({allVoices.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('my-voice')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              tab === 'my-voice' ? 'bg-[#8B5CF6] text-white' : 'text-[#A1A8B5] hover:text-[#F5F7FA]'
            }`}
          >
            Minha Voz / Clonagem ({customVoices.length})
          </button>
        </div>
      </div>

      {/* Honest Provider Status Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-[#11141B] border border-[#292F3B] flex items-center justify-between">
          <div>
            <p className="font-semibold text-[#F5F7FA]">Gemini 3.8 Flash Lite TTS</p>
            <p className="text-[11px] text-[#A1A8B5]">
              5 timbres base (Kore, Puck, Charon, Fenrir, Zephyr) com síntese multilíngue em 10 idiomas.
            </p>
          </div>
          <span
            className={`font-mono-tabular px-2.5 py-1 rounded ${
              geminiTtsConfigured
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {geminiTtsConfigured ? 'Ativo' : 'Requer GEMINI_API_KEY'}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-[#11141B] border border-[#292F3B] flex items-center justify-between">
          <div>
            <p className="font-semibold text-[#F5F7FA]">ElevenLabs Neural & Clonagem</p>
            <p className="text-[11px] text-[#A1A8B5]">
              {elevenLabsError ||
                'Vozes multilíngues v2 e clonagem instantânea de voz com consentimento.'}
            </p>
          </div>
          <span
            className={`font-mono-tabular px-2.5 py-1 rounded ${
              elevenLabsConfigured
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-[#171B24] text-[#A1A8B5] border border-[#292F3B]'
            }`}
          >
            {loadingCatalog
              ? 'Verificando...'
              : elevenLabsConfigured
                ? `Ativo (${elevenLabsVoices.length})`
                : 'Requer ELEVENLABS_API_KEY'}
          </span>
        </div>
      </div>

      {tab === 'library' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Authentic Voices + Language & Provider Filters */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-[#A1A8B5]">Idioma da fala:</span>
                <select
                  value={narrationLang}
                  onChange={(e) => setNarrationLang(e.target.value as LanguageCode)}
                  className="h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
                >
                  {VOICE_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value as typeof providerFilter)}
                className="h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
              >
                <option value="all">Todos os motores</option>
                <option value="gemini-tts">Gemini 3.8 TTS</option>
                <option value="elevenlabs">ElevenLabs</option>
              </select>

              <select
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value as typeof genderFilter)}
                className="h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
              >
                <option value="all">Todos os gêneros</option>
                <option value="male">Masculinas</option>
                <option value="female">Femininas</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[560px] overflow-y-auto pe-1">
              {filteredVoices.map((v) => {
                const isSelected = selectedVoice.id === v.id;
                return (
                  <div
                    key={v.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'bg-[#202531] border-[#8B5CF6]'
                        : 'bg-[#11141B] border-[#292F3B]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#F5F7FA] truncate">{v.name}</p>
                        <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-[#171B24] border border-[#292F3B] text-[#38D9F5] shrink-0">
                          {v.provider === 'elevenlabs' ? 'ElevenLabs' : 'Gemini 3.8'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#A1A8B5] mt-1">
                        {v.category} · {activeLangMeta.label}
                      </p>
                      <p className="text-xs text-[#A1A8B5] mt-1.5">{v.characteristics}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#292F3B]/60">
                      <button
                        type="button"
                        disabled={loadingId === v.id}
                        onClick={() => void handleSynthesize(v)}
                        className="px-3 py-1.5 rounded-lg bg-[#171B24] hover:bg-[#202531] border border-[#292F3B] text-xs text-[#F5F7FA] flex items-center gap-1.5"
                      >
                        {loadingId === v.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8B5CF6]" />
                        ) : playingId === v.id ? (
                          <Pause className="w-3.5 h-3.5 text-[#38D9F5]" />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-[#8B5CF6]" />
                        )}
                        <span>Ouvir amostra</span>
                      </button>
                      <button
                        type="button"
                        disabled={loadingId === v.id}
                        onClick={() => void handleSynthesize(v, narrationText)}
                        className="px-3 py-1.5 rounded-lg bg-[#8B5CF6]/20 hover:bg-[#8B5CF6]/35 border border-[#8B5CF6]/40 text-xs text-[#F5F7FA]"
                      >
                        Gerar narração
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Narration Controls & Audio Export */}
          <div className="lg:col-span-4 rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4 self-start">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F5F7FA]">Controles de Narração</h2>
              <span className="text-[11px] text-[#38D9F5] truncate max-w-[140px]">
                {selectedVoice.name}
              </span>
            </div>

            <div>
              <label className="block text-xs text-[#A1A8B5] mb-1.5">Texto para sintetizar</label>
              <textarea
                rows={4}
                value={narrationText}
                onChange={(e) => setNarrationText(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
              />
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#A1A8B5]">Velocidade</span>
                  <span className="font-mono-tabular text-[#F5F7FA]">{speed.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.3}
                  step={0.05}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full accent-[#8B5CF6]"
                />
              </div>

              {selectedVoice.provider === 'elevenlabs' ? (
                <>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#A1A8B5]">Estabilidade (Stability)</span>
                      <span className="font-mono-tabular text-[#F5F7FA]">{stability.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={stability}
                      onChange={(e) => setStability(Number(e.target.value))}
                      className="w-full accent-[#4389FF]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#A1A8B5]">Similaridade (Similarity)</span>
                      <span className="font-mono-tabular text-[#F5F7FA]">
                        {similarityBoost.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={similarityBoost}
                      onChange={(e) => setSimilarityBoost(Number(e.target.value))}
                      className="w-full accent-[#38D9F5]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#A1A8B5]">Expressão / Estilo</span>
                      <span className="font-mono-tabular text-[#F5F7FA]">
                        {styleBoost.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={styleBoost}
                      onChange={(e) => setStyleBoost(Number(e.target.value))}
                      className="w-full accent-[#8B5CF6]"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Direção de Emoção & Ênfase</label>
                  <select
                    value={emotion}
                    onChange={(e) => setEmotion(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  >
                    <option>Confiante e clara</option>
                    <option>Entusiasmada comercial</option>
                    <option>Calma e documental</option>
                    <option>Épica cinematográfica</option>
                    <option>Didática acolhedora</option>
                  </select>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={loadingId === selectedVoice.id || !narrationText.trim()}
              onClick={() => void handleSynthesize(selectedVoice, narrationText)}
              className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loadingId === selectedVoice.id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>Sintetizar Narração com {selectedVoice.name.split(' ')[0]}</span>
            </button>

            {generatedAudioUrl && (
              <div className="pt-3 border-t border-[#292F3B] space-y-2.5">
                <p className="text-xs font-medium text-[#38D9F5]">Última narração gerada:</p>
                <audio controls src={generatedAudioUrl} className="w-full h-9" />
                <div className="flex flex-wrap gap-2">
                  <a
                    href={generatedAudioUrl}
                    download={`narracao_${Date.now()}.${generatedMimeType.includes('mpeg') ? 'mp3' : 'wav'}`}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-xs text-[#F5F7FA] flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#38D9F5]" />
                    <span>Baixar</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      openDriveSaveModal({
                        name: `narracao_${Date.now()}.${generatedMimeType.includes('mpeg') ? 'mp3' : 'wav'}`,
                        mimeType: generatedMimeType,
                        urlOrDataUrl: generatedAudioUrl,
                      })
                    }
                    className="py-2 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#4389FF] text-xs text-[#F5F7FA] flex items-center gap-1.5"
                  >
                    <Cloud className="w-3.5 h-3.5 text-[#4389FF]" />
                    <span>Drive</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSendAudioToTimeline()}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Enviar para Timeline</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#F5F7FA]">
              Gravar, Armazenar ou Clonar Minha Voz
            </h2>
            <p className="text-xs text-[#A1A8B5]">
              Grave uma amostra limpa pelo microfone ou envie WAV/MP3. Você pode guardar localmente ou clonar uma voz neural via ElevenLabs (quando `ELEVENLABS_API_KEY` estiver configurada).
            </p>

            <div className="flex gap-2">
              {!recording ? (
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#8B5CF6] text-xs font-medium text-white flex items-center justify-center gap-2"
                >
                  <Mic className="w-4 h-4" />
                  <span>Gravar no navegador</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-red-600 text-xs font-medium text-white flex items-center justify-center gap-2"
                >
                  <Square className="w-4 h-4" />
                  <span>Parar gravação</span>
                </button>
              )}
              <label className="py-2.5 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA] flex items-center gap-1.5 cursor-pointer hover:border-[#8B5CF6]">
                <Upload className="w-4 h-4" />
                <span>Enviar arquivo</span>
                <input type="file" accept="audio/*" onChange={handleUploadAudioFile} className="hidden" />
              </label>
            </div>

            {recordedBlobUrl && (
              <div className="p-3 rounded-lg bg-[#171B24] border border-[#292F3B] space-y-2">
                <p className="text-[11px] text-[#38D9F5]">Amostra capturada:</p>
                <audio controls src={recordedBlobUrl} className="w-full h-9" />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#A1A8B5] mb-1">Nome da voz</label>
                <input
                  type="text"
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  placeholder="Minha Voz Estúdio"
                  className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                />
              </div>
              <div>
                <label className="block text-[#A1A8B5] mb-1">Idioma principal</label>
                <select
                  value={voiceLang}
                  onChange={(e) => setVoiceLang(e.target.value as LanguageCode)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#171B24] border border-[#292F3B] cursor-pointer">
              <input
                type="checkbox"
                checked={consentVerified}
                onChange={(e) => setConsentVerified(e.target.checked)}
                className="mt-0.5 accent-[#8B5CF6]"
              />
              <span className="text-[11px] text-[#A1A8B5]">
                <strong className="text-[#F5F7FA] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Autorização explícita:
                </strong>{' '}
                Confirmo que esta voz é minha ou possui autorização legal documentada para síntese neural.
              </span>
            </label>

            {voiceError && (
              <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{voiceError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                disabled={savingVoice}
                onClick={() => void handleSaveOrCloneVoice('local')}
                className="flex-1 py-2.5 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-xs font-medium text-[#F5F7FA] disabled:opacity-50"
              >
                Salvar Gravação Local
              </button>
              <button
                type="button"
                disabled={savingVoice || !elevenLabsConfigured}
                onClick={() => void handleSaveOrCloneVoice('clone')}
                title={
                  elevenLabsConfigured
                    ? 'Criar clone neural no ElevenLabs (15 cr)'
                    : 'Requer ELEVENLABS_API_KEY no servidor'
                }
                className="flex-1 py-2.5 px-3 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white disabled:opacity-45"
              >
                {savingVoice
                  ? 'Processando...'
                  : elevenLabsConfigured
                    ? 'Clonar Voz Neural (15 cr)'
                    : 'Clonar (Requer ElevenLabs)'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#F5F7FA]">Minhas gravações e vozes clonadas</h2>
            {customVoices.length === 0 ? (
              <p className="text-xs text-[#A1A8B5] py-8 text-center">
                Nenhuma gravação ou voz clonada salva ainda.
              </p>
            ) : (
              <div className="space-y-3">
                {customVoices.map((cv) => (
                  <div
                    key={cv.id}
                    className="p-3.5 rounded-lg bg-[#171B24] border border-[#292F3B] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-[#F5F7FA]">{cv.name}</p>
                        {cv.elevenLabsVoiceId && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Clone Neural Ativo
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#A1A8B5]">
                        {cv.language} · Consentimento verificado
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <audio controls src={cv.audioDataUrl} className="h-8 max-w-[200px]" />
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustomVoice(cv.id)}
                        className="p-2 rounded text-red-400 hover:bg-[#202531]"
                        aria-label="Excluir gravação"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

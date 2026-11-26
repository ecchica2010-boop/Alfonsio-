import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Film,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mic,
  Music,
  Palette,
  Play,
  Plus,
  RefreshCw,
  Scissors,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  Video,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { ANIMATION_STYLES, CAMERA_MOVEMENTS, VOICE_LIBRARY } from '../data/catalog';
import type {
  AspectRatio,
  CameraMovementId,
  ContinuityBible,
  DiagnosticLogEntry,
  GeneratorInputMode,
  SceneItem,
  SemanticAnalysis,
  VideoGenerationJob,
  VideoProject,
  VideoResolution,
} from '../types/studio';
import { buildProjectFromScenes } from '../utils/projectBuilder';

type WizardStage = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const WIZARD_STAGES: Array<{ id: WizardStage; short: string; label: string }> = [
  { id: 1, short: 'Etapa 1', label: 'Ideia e roteiro' },
  { id: 2, short: 'Etapa 2', label: 'Estilo visual' },
  { id: 3, short: 'Etapa 3', label: 'Configurações' },
  { id: 4, short: 'Etapa 4', label: 'Cenas e storyboard' },
  { id: 5, short: 'Etapa 5', label: 'Geração' },
  { id: 6, short: 'Etapa 6', label: 'Edição' },
  { id: 7, short: 'Etapa 7', label: 'Exportação' },
];

const INPUT_MODES: Array<{ id: GeneratorInputMode; label: string; desc: string }> = [
  { id: 'text-to-video', label: 'Texto para Vídeo', desc: 'Descreva a ideia; a IA analisa, cria o roteiro e gera cenas únicas.' },
  { id: 'image-to-video', label: 'Imagem para Vídeo', desc: 'Envie uma imagem base para animar com câmera e movimento.' },
  { id: 'first-last-frame', label: '1º e Último Frame', desc: 'Defina quadro inicial e final para transição/interpolação (Veo/Omni).' },
  { id: 'video-to-video', label: 'Vídeo para Vídeo', desc: 'Envie um clipe existente para transformação estilística.' },
  { id: 'script-to-video', label: 'Roteiro para Vídeo', desc: 'Cole seu roteiro pronto e divida em cenas sincronizadas.' },
  { id: 'visual-reference', label: 'Referência Visual', desc: 'Envie imagens de personagem/paleta para manter continuidade.' },
  { id: 'assisted-creation', label: 'Criação Assistida', desc: 'Explique o objetivo de negócio ou história; o diretor planeja tudo.' },
];

function createLog(
  stage: string,
  status: DiagnosticLogEntry['status'],
  message: string,
  extra?: { sceneId?: string; provider?: string }
): DiagnosticLogEntry {
  return {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString(),
    stage,
    status,
    message,
    ...extra,
  };
}

export function VideoGeneratorPage() {
  const {
    user,
    language,
    providers,
    apiFetch,
    notify,
    saveProject,
    openProjectInEditor,
    setActiveProject,
    setExportModalOpen,
    refreshCredits,
    refreshHistory,
    generatorPresetPrompt,
    setGeneratorPresetPrompt,
    generatorPresetMode,
    navigate,
    openDriveImportModal,
  } = useStudio();

  const [stage, setStage] = useState<WizardStage>(1);

  // Etapa 1: Idea, Semantic Analysis, Continuity
  const [inputMode, setInputMode] = useState<GeneratorInputMode>('text-to-video');
  const [prompt, setPrompt] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [allowDemoFallback, setAllowDemoFallback] = useState(false);
  const [semanticAnalysis, setSemanticAnalysis] = useState<SemanticAnalysis | null>(null);
  const [continuityBible, setContinuityBible] = useState<ContinuityBible>({
    characterNotes: '',
    visualIdentityNotes: '',
    palette: ['#8B5CF6', '#4389FF', '#38D9F5', '#0B0D12'],
    referenceImages: [],
  });

  // Uploaded inputs according to inputMode
  const [startImageDataUrl, setStartImageDataUrl] = useState<string | null>(null);
  const [lastImageDataUrl, setLastImageDataUrl] = useState<string | null>(null);
  const [inputVideoDataUrl, setInputVideoDataUrl] = useState<string | null>(null);

  // Etapa 2: Estilo visual
  const [visualStyle, setVisualStyle] = useState('Cinematográfico / Motion');
  const [lighting, setLighting] = useState('Iluminação cinematográfica coerente com o roteiro');

  // Etapa 3: Configurações & Motor de Geração
  const [selectedMediaProviderId, setSelectedMediaProviderId] = useState('alfonsio-motion-engine');
  const [durationSec, setDurationSec] = useState(16);
  const [sceneCount, setSceneCount] = useState(4);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [resolution, setResolution] = useState<VideoResolution>('1080p');
  const [fps, setFps] = useState<24 | 25 | 30 | 50 | 60>(30);
  const [cameraMovement, setCameraMovement] = useState<CameraMovementId>('dolly-in');
  const [motionSubjectHint, setMotionSubjectHint] = useState('');
  const [motionEnvironmentHint, setMotionEnvironmentHint] = useState('');
  const [motionDepthHint, setMotionDepthHint] = useState('Paralaxe com primeiro plano e fundo dinâmico');

  const [includeNarration, setIncludeNarration] = useState(true);
  const [selectedVoiceId, setSelectedVoiceId] = useState('gem-puck-pt');
  const [includeSubtitles, setIncludeSubtitles] = useState(true);
  const [includeMusic, setIncludeMusic] = useState(false);
  const [musicPrompt, setMusicPrompt] = useState('Trilha sonora instrumental envolvente e moderna adaptada ao clima das cenas');
  const [musicAudioUrl, setMusicAudioUrl] = useState<string | undefined>(undefined);
  const [generatingMusic, setGeneratingMusic] = useState(false);

  // Etapa 4 & 5: Cenas independentes + Geração por cena + Logs
  const [scenes, setScenes] = useState<SceneItem[]>([]);
  const [builtProject, setBuiltProject] = useState<VideoProject | null>(null);
  const [generatingScript, setGeneratingScript] = useState(false);
  const [batchGenerating, setBatchGenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [scriptWarning, setScriptWarning] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paidKeyNotice, setPaidKeyNotice] = useState<string | null>(null);
  const [activeSceneJobs, setActiveSceneJobs] = useState<
    Record<string, { jobId: string; status: string; progress: number; stage: string }>
  >({});
  const [logs, setLogs] = useState<DiagnosticLogEntry[]>([]);
  const [showLogs, setShowLogs] = useState(true);

  useEffect(() => {
    if (generatorPresetPrompt) {
      setPrompt(generatorPresetPrompt);
      setGeneratorPresetPrompt('');
    }
    if (generatorPresetMode && INPUT_MODES.some((m) => m.id === generatorPresetMode)) {
      setInputMode(generatorPresetMode as GeneratorInputMode);
    }
  }, [generatorPresetPrompt, generatorPresetMode, setGeneratorPresetPrompt]);

  const mediaProviders = useMemo(
    () => providers.filter((p) => p.category === 'render' || p.category === 'video' || p.category === 'image'),
    [providers]
  );

  const selectedProviderObj = useMemo(
    () => mediaProviders.find((p) => p.id === selectedMediaProviderId) || mediaProviders[0],
    [mediaProviders, selectedMediaProviderId]
  );

  const pushLog = (
    stg: string,
    status: DiagnosticLogEntry['status'],
    message: string,
    extra?: { sceneId?: string; provider?: string }
  ) => {
    setLogs((prev) => [createLog(stg, status, message, extra), ...prev.slice(0, 60)]);
  };

  const readFileAsDataUrl = (file: File, onReady: (dataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onReady(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // ETAPA 1 -> ETAPA 4: Interpretação semântica real + roteiro + divisão em cenas independentes
  const handleRunSemanticStoryboard = async (targetStage: WizardStage = 4) => {
    if (!prompt.trim()) {
      setErrorMsg('Escreva sua ideia, descrição ou roteiro na Etapa 1 para continuar.');
      return;
    }
    setErrorMsg(null);
    setScriptWarning(null);
    setGeneratingScript(true);
    pushLog('Análise Semântica', 'info', `Interpretando prompt (${inputMode}): "${prompt.trim().slice(0, 80)}..."`);

    try {
      const continuityNotesCombined = [
        continuityBible.characterNotes,
        continuityBible.visualIdentityNotes,
      ]
        .filter(Boolean)
        .join(' | ');

      const res = await apiFetch<{
        title: string;
        semanticAnalysis: SemanticAnalysis;
        scenes: SceneItem[];
        source: 'gemini' | 'demo';
        warning?: string;
      }>('/api/ai/storyboard', {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim(),
          style: visualStyle,
          durationSec,
          sceneCount,
          language,
          aspectRatio,
          cameraMovement,
          inputMode,
          modelId: selectedMediaProviderId,
          lighting,
          continuityNotes: continuityNotesCombined || undefined,
          allowDemoFallback,
        }),
      });

      const preparedScenes = res.scenes.map((sc, idx) => ({
        ...sc,
        mediaType: idx === 0 && startImageDataUrl && inputMode === 'image-to-video' ? ('image' as const) : ('none' as const),
        imageUrl: idx === 0 && startImageDataUrl ? startImageDataUrl : sc.imageUrl,
        lastFrameImageUrl: idx === 0 && lastImageDataUrl ? lastImageDataUrl : sc.lastFrameImageUrl,
        generationStatus: 'idle' as const,
        motionDetails: {
          ...sc.motionDetails,
          subjectMotion: motionSubjectHint || sc.motionDetails?.subjectMotion,
          environmentMotion: motionEnvironmentHint || sc.motionDetails?.environmentMotion,
          depth: motionDepthHint || sc.motionDetails?.depth,
        },
      }));

      setProjectTitle(res.title);
      setSemanticAnalysis(res.semanticAnalysis);
      setContinuityBible((prev) => ({
        characterNotes:
          prev.characterNotes ||
          res.semanticAnalysis.mainCharacters.map((c) => `${c.name}: ${c.appearance}`).join('; '),
        visualIdentityNotes: prev.visualIdentityNotes || res.semanticAnalysis.consistencyRules,
        palette: res.semanticAnalysis.palette?.length ? res.semanticAnalysis.palette : prev.palette,
        referenceImages: prev.referenceImages,
      }));
      setScenes(preparedScenes);
      if (res.warning) setScriptWarning(res.warning);

      pushLog(
        'Divisão em Cenas',
        'success',
        `${preparedScenes.length} cenas independentes geradas via ${res.source === 'gemini' ? 'Gemini Diretor Semântico' : 'Modo Demonstração'} (${res.semanticAnalysis.detectedStyle}).`
      );
      setStage(targetStage);
      void refreshCredits();
      void refreshHistory();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha na análise semântica do prompt.';
      setErrorMsg(msg);
      pushLog('Análise Semântica', 'error', msg);
    } finally {
      setGeneratingScript(false);
    }
  };

  // Independent scene operations
  const updateScene = (sceneId: string, patch: Partial<SceneItem>) => {
    setScenes((prev) => prev.map((s) => (s.id === sceneId ? { ...s, ...patch } : s)));
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    setScenes((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next.map((s, i) => ({ ...s, order: i + 1 }));
    });
  };

  const duplicateScene = (scene: SceneItem) => {
    const clone: SceneItem = {
      ...structuredClone(scene),
      id: `scn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `${scene.title} (Cópia)`,
      generationStatus: 'idle',
      videoUrl: undefined,
      imageUrl: undefined,
    };
    setScenes((prev) => [...prev, clone].map((s, i) => ({ ...s, order: i + 1 })));
  };

  const deleteScene = (sceneId: string) => {
    if (scenes.length <= 1) {
      notify('Mínimo exigido', 'O projeto precisa manter pelo menos 1 cena.', 'info');
      return;
    }
    setScenes((prev) => prev.filter((s) => s.id !== sceneId).map((s, i) => ({ ...s, order: i + 1 })));
  };

  const addBlankScene = () => {
    const nextOrder = scenes.length + 1;
    const baseSpec = scenes[scenes.length - 1]?.proceduralSpec;
    const newScene: SceneItem = {
      id: `scn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      order: nextOrder,
      title: `Nova Cena ${nextOrder}`,
      description: 'Descreva a ação exclusiva desta cena.',
      durationSec: 4,
      visualPrompt: `${prompt.trim() || 'Cena audiovisual'} — sequência ${nextOrder}, enquadramento distinto`,
      style: visualStyle,
      characters: semanticAnalysis?.mainCharacters.map((c) => c.name) || [],
      environment: semanticAnalysis?.setting || 'Cenário dinâmico',
      framing: 'Plano Médio Dinâmico',
      motionDetails: {
        subjectMotion: 'Movimento contínuo do elemento principal',
        cameraMotion: cameraMovement,
        environmentMotion: 'Atmosfera em movimento',
      },
      narrationText: '',
      subtitleText: `Cena ${nextOrder}`,
      cameraMovement,
      transition: 'dissolve',
      accentColor: continuityBible.palette[0] || '#8B5CF6',
      bgColor: continuityBible.palette[3] || '#0B0D12',
      mediaType: 'none',
      motionPreset: 'slide-in',
      generationStatus: 'idle',
      proceduralSpec: baseSpec ? { ...baseSpec, visualSeed: baseSpec.visualSeed + nextOrder * 53 } : undefined,
    };
    setScenes((prev) => [...prev, newScene]);
  };

  // ETAPA 5: Isolated Single-Scene Media Generation (with Async Video Job Queue for video engines)
  const handleCancelSceneJob = async (sceneId: string) => {
    const activeJob = activeSceneJobs[sceneId];
    if (!activeJob) return;
    try {
      await apiFetch(`/api/video/jobs/${activeJob.jobId}/cancel`, { method: 'POST' });
      setActiveSceneJobs((prev) => {
        const next = { ...prev };
        delete next[sceneId];
        return next;
      });
      updateScene(sceneId, {
        generationStatus: 'idle',
        generationError: 'Geração cancelada pelo usuário (créditos estornados).',
      });
      pushLog('Fila de Vídeo', 'warning', `Job ${activeJob.jobId.slice(-6)} cancelado; créditos estornados.`, {
        sceneId,
      });
      void refreshCredits();
    } catch (err) {
      notify('Erro ao cancelar', err instanceof Error ? err.message : 'Falha ao cancelar job.', 'error');
    }
  };

  const generateSingleSceneMedia = async (scene: SceneItem, providerOverride?: string): Promise<SceneItem> => {
    const providerId = providerOverride || selectedMediaProviderId;
    updateScene(scene.id, { generationStatus: 'generating', generationError: undefined });
    setPaidKeyNotice(null);
    pushLog(
      'Geração de Mídia',
      'info',
      `Cena ${scene.order} ("${scene.title}") iniciada no provedor ${providerId}.`,
      { sceneId: scene.id, provider: providerId }
    );

    const continuityNotes = [
      continuityBible.characterNotes,
      continuityBible.visualIdentityNotes,
      continuityBible.palette.length ? `Paleta: ${continuityBible.palette.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const useAsyncVideoQueue =
      providerId === 'alfonsio-motion-engine' || providerId === 'gemini-omni-1.2-flash';

    try {
      if (useAsyncVideoQueue) {
        const fullPrompt = [
          scene.visualPrompt,
          scene.environment ? `Cenário: ${scene.environment}` : '',
          scene.framing ? `Enquadramento: ${scene.framing}` : '',
          scene.characters?.length ? `Personagens: ${scene.characters.join(', ')}` : '',
          scene.cameraMovement ? `Câmera: ${scene.cameraMovement}` : '',
        ]
          .filter(Boolean)
          .join('. ');

        const enqueueRes = await apiFetch<{ job: VideoGenerationJob; creditsRemaining: number }>(
          '/api/video/jobs',
          {
            method: 'POST',
            body: JSON.stringify({
              sceneId: scene.id,
              title: scene.title,
              prompt: fullPrompt,
              providerId,
              aspectRatio,
              resolution,
              durationSec: Math.max(3, Math.min(15, scene.durationSec || 5)),
              sceneSnapshot: scene,
              continuityNotes,
              startImageDataUrl: scene.imageUrl?.startsWith('data:')
                ? scene.imageUrl
                : startImageDataUrl || undefined,
              lastImageDataUrl: scene.lastFrameImageUrl?.startsWith('data:')
                ? scene.lastFrameImageUrl
                : lastImageDataUrl || undefined,
              inputVideoDataUrl: inputVideoDataUrl || undefined,
              previousInteractionId: scene.interactionId,
            }),
          }
        );

        const jobId = enqueueRes.job.id;
        setActiveSceneJobs((prev) => ({
          ...prev,
          [scene.id]: {
            jobId,
            status: enqueueRes.job.status,
            progress: enqueueRes.job.progress,
            stage: enqueueRes.job.stage,
          },
        }));
        void refreshCredits();

        let currentJob = enqueueRes.job;
        const maxPolls = 180;
        for (let attempt = 0; attempt < maxPolls; attempt++) {
          if (
            currentJob.status === 'completed' ||
            currentJob.status === 'failed' ||
            currentJob.status === 'cancelled'
          ) {
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 1200));
          const poll = await apiFetch<{ job: VideoGenerationJob }>(`/api/video/jobs/${jobId}`);
          currentJob = poll.job;
          setActiveSceneJobs((prev) => ({
            ...prev,
            [scene.id]: {
              jobId,
              status: currentJob.status,
              progress: currentJob.progress,
              stage: currentJob.stage,
            },
          }));
        }

        setActiveSceneJobs((prev) => {
          const next = { ...prev };
          delete next[scene.id];
          return next;
        });

        if (currentJob.status === 'cancelled') {
          const cancelled: SceneItem = {
            ...scene,
            generationStatus: 'idle',
            generationError: 'Geração cancelada pelo usuário (créditos estornados).',
          };
          updateScene(scene.id, cancelled);
          void refreshCredits();
          return cancelled;
        }

        if (currentJob.status === 'failed') {
          if (currentJob.requiresPaidKey) {
            setPaidKeyNotice(
              'O motor Google Veo / Omni Flash requer GEMINI_API_KEY vinculada a uma conta com faturamento (Billing) habilitado no Google Cloud / AI Studio. Você pode usar o Estúdio de Imagens ou Alfonsio Motion Engine normalmente enquanto configura o faturamento.'
            );
          }
          throw new Error(currentJob.error || 'Falha na geração assíncrona da cena.');
        }

        const updated: SceneItem = {
          ...scene,
          mediaType: currentJob.mediaType || 'video',
          videoUrl: currentJob.mediaType !== 'image' ? currentJob.mediaUrl : undefined,
          imageUrl: currentJob.mediaType === 'image' ? currentJob.mediaUrl : scene.imageUrl,
          interactionId: currentJob.interactionId || scene.interactionId,
          generationStatus: 'ready',
          generationProvider: providerId,
          generationError: undefined,
        };
        updateScene(scene.id, updated);
        pushLog('Fila de Vídeo', 'success', currentJob.stage || `Cena ${scene.order} concluída.`, {
          sceneId: scene.id,
          provider: providerId,
        });
        void refreshCredits();
        return updated;
      }

      const res = await apiFetch<{
        sceneId: string;
        mediaType: 'video' | 'image';
        mediaUrl: string;
        interactionId?: string;
        providerId: string;
        diagnostic: string;
      }>('/api/ai/generate-scene-media', {
        method: 'POST',
        body: JSON.stringify({
          scene,
          providerId,
          aspectRatio,
          resolution,
          continuityNotes,
          startImageDataUrl: scene.imageUrl?.startsWith('data:')
            ? scene.imageUrl
            : startImageDataUrl || undefined,
          lastImageDataUrl: scene.lastFrameImageUrl?.startsWith('data:')
            ? scene.lastFrameImageUrl
            : lastImageDataUrl || undefined,
          inputVideoDataUrl: inputVideoDataUrl || undefined,
        }),
      });

      const updated: SceneItem = {
        ...scene,
        mediaType: res.mediaType,
        videoUrl: res.mediaType === 'video' ? res.mediaUrl : undefined,
        imageUrl: res.mediaType === 'image' ? res.mediaUrl : scene.imageUrl,
        interactionId: res.interactionId || scene.interactionId,
        generationStatus: 'ready',
        generationProvider: res.providerId,
        generationError: undefined,
      };
      updateScene(scene.id, updated);
      pushLog('Geração de Mídia', 'success', res.diagnostic, { sceneId: scene.id, provider: res.providerId });
      void refreshCredits();
      return updated;
    } catch (err) {
      setActiveSceneJobs((prev) => {
        const next = { ...prev };
        delete next[scene.id];
        return next;
      });
      const message = err instanceof Error ? err.message : 'Falha na geração da cena.';
      if (/billing|paid|permission|403/i.test(message)) {
        setPaidKeyNotice(
          'Este modelo neural exige chave API com faturamento (Billing) habilitado no projeto Cloud. Alterne para Alfonsio Motion Engine ou configure Billing na sua chave Gemini.'
        );
      }
      const failed: SceneItem = {
        ...scene,
        generationStatus: 'error',
        generationProvider: providerId,
        generationError: message,
      };
      updateScene(scene.id, failed);
      pushLog('Geração de Mídia', 'error', `Cena ${scene.order}: ${message}`, { sceneId: scene.id, provider: providerId });
      void refreshCredits();
      return failed;
    }
  };

  const generateSingleSceneNarration = async (scene: SceneItem): Promise<SceneItem> => {
    if (!scene.narrationText.trim()) return scene;
    const voiceObj = VOICE_LIBRARY.find((v) => v.id === selectedVoiceId) || VOICE_LIBRARY[0];
    try {
      const ttsRes = await apiFetch<{ audioUrl: string }>('/api/ai/tts', {
        method: 'POST',
        body: JSON.stringify({
          text: scene.narrationText,
          voiceName: voiceObj.prebuiltVoiceName || 'Puck',
          styleInstruction: `${voiceObj.category} narration in ${voiceObj.languageLabel}`,
        }),
      });
      const updated = { ...scene, audioUrl: ttsRes.audioUrl };
      updateScene(scene.id, { audioUrl: ttsRes.audioUrl });
      pushLog('Narração TTS', 'success', `Áudio da Cena ${scene.order} sintetizado (${voiceObj.name}).`, {
        sceneId: scene.id,
        provider: 'gemini-3.8-flash-lite-tts',
      });
      return updated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS indisponível';
      pushLog('Narração TTS', 'warning', `Cena ${scene.order}: ${msg}`, { sceneId: scene.id });
      return scene;
    }
  };

  const handleGenerateMusic = async () => {
    if (!musicPrompt.trim()) return;
    setGeneratingMusic(true);
    pushLog('Trilha Musical', 'info', 'Solicitando trilha musical original via Lyria 3...', {
      provider: 'lyria-3-clip-preview',
    });
    try {
      const res = await apiFetch<{ audioUrl: string; lyrics?: string }>('/api/ai/generate-music', {
        method: 'POST',
        body: JSON.stringify({ prompt: musicPrompt.trim(), fullTrack: false }),
      });
      setMusicAudioUrl(res.audioUrl);
      setIncludeMusic(true);
      pushLog('Trilha Musical', 'success', 'Trilha sonora musical gerada com sucesso.', {
        provider: 'lyria-3-clip-preview',
      });
      notify('Música gerada', 'Trilha sonora anexada ao projeto.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lyria indisponível nesta chave API';
      pushLog('Trilha Musical', 'error', msg, { provider: 'lyria-3-clip-preview' });
      notify('Aviso sobre Lyria', msg, 'error');
    } finally {
      setGeneratingMusic(false);
      void refreshCredits();
    }
  };

  const handleGenerateAllScenes = async (onlyPending = false) => {
    if (scenes.length === 0) return;
    setBatchGenerating(true);
    setBatchProgress(5);
    setErrorMsg(null);

    const targets = onlyPending
      ? scenes.filter((s) => s.generationStatus !== 'ready' || (!s.videoUrl && !s.imageUrl))
      : scenes;

    let completed = 0;
    for (const sc of targets) {
      let updated = await generateSingleSceneMedia(sc);
      if (includeNarration && updated.narrationText.trim() && !updated.audioUrl) {
        updated = await generateSingleSceneNarration(updated);
      }
      completed++;
      setBatchProgress(Math.round((completed / Math.max(1, targets.length)) * 100));
    }

    setBatchGenerating(false);
    void refreshHistory();
    notify('Processamento concluído', `${completed} cena(s) processada(s) no motor ${selectedMediaProviderId}.`, 'info');
  };

  const handleManualSceneMediaUpload = (sceneId: string, file: File) => {
    readFileAsDataUrl(file, async (dataUrl) => {
      const isVid = file.type.startsWith('video/');
      try {
        const res = await apiFetch<{ asset: { url: string } }>('/api/assets', {
          method: 'POST',
          body: JSON.stringify({
            name: file.name,
            category: isVid ? 'Vídeos' : 'Imagens',
            type: isVid ? 'video' : 'image',
            dataUrl,
          }),
        });
        updateScene(sceneId, {
          mediaType: isVid ? 'video' : 'image',
          videoUrl: isVid ? res.asset.url : undefined,
          imageUrl: !isVid ? res.asset.url : undefined,
          generationStatus: 'ready',
          generationProvider: 'manual-upload',
          generationError: undefined,
        });
        pushLog('Upload Manual', 'success', `Arquivo "${file.name}" vinculado à cena.`, { sceneId });
      } catch (err) {
        notify('Erro ao enviar arquivo', err instanceof Error ? err.message : 'Falha no upload', 'error');
      }
    });
  };

  const assembleAndSaveProject = async (): Promise<VideoProject | null> => {
    if (!user || scenes.length === 0) return null;
    const missingMedia = scenes.some((s) => !s.videoUrl && !s.imageUrl);
    if (missingMedia) {
      notify(
        'Gere a mídia das cenas',
        'Há cenas sem vídeo/imagem gerada. Gere todas ou envie uma mídia manual antes de abrir na timeline.',
        'error'
      );
      return null;
    }

    const project = buildProjectFromScenes({
      id: builtProject?.id,
      userId: user.id,
      name: projectTitle || semanticAnalysis?.ideaSummary.slice(0, 48) || 'Produção Alfonsio AI',
      description: semanticAnalysis?.ideaSummary || prompt.slice(0, 180),
      originalPrompt: prompt,
      aspectRatio,
      resolution,
      fps,
      style: visualStyle,
      modelId: selectedMediaProviderId,
      scenes,
      semanticAnalysis: semanticAnalysis || undefined,
      continuityBible,
      diagnosticLogs: logs,
      musicAudioUrl: includeMusic ? musicAudioUrl : undefined,
      includeSubtitles,
    });

    const saved = (await saveProject(project)) || project;
    setBuiltProject(saved);
    setActiveProject(saved, false);
    pushLog('Composição Timeline', 'success', `Projeto "${saved.name}" montado com ${saved.clips.length} clipes.`);
    return saved;
  };

  const handleGoToEditor = async () => {
    const saved = await assembleAndSaveProject();
    if (saved) openProjectInEditor(saved);
  };

  const handleGoToExport = async () => {
    const saved = builtProject || (await assembleAndSaveProject());
    if (saved) {
      setActiveProject(saved, false);
      setExportModalOpen(true);
    }
  };

  const activeCamera = CAMERA_MOVEMENTS.find((c) => c.id === cameraMovement) || CAMERA_MOVEMENTS[0];
  const readyCount = scenes.filter((s) => s.generationStatus === 'ready' && (s.videoUrl || s.imageUrl)).length;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">
            Estúdio de Produção Audiovisual IA
          </h1>
          <p className="text-sm text-[#A1A8B5] mt-0.5">
            Pipeline completo em 7 etapas: análise semântica real, bíblia visual, cenas independentes, geração de vídeo/voz e edição profissional.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-mono-tabular px-3 py-1.5 rounded-lg bg-[#11141B] border border-[#292F3B] text-[#38D9F5]">
            {scenes.length > 0 ? `${readyCount}/${scenes.length} cenas prontas` : 'Aguardando roteiro'}
          </span>
          <button
            type="button"
            onClick={() => setShowLogs(!showLogs)}
            className="px-3 py-1.5 rounded-lg bg-[#11141B] border border-[#292F3B] text-xs text-[#A1A8B5] hover:text-[#F5F7FA] flex items-center gap-1.5"
          >
            <Terminal className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span>Logs ({logs.length})</span>
          </button>
        </div>
      </div>

      {/* 7-Stage Pipeline Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {WIZARD_STAGES.map((st) => {
          const disabled = (st.id >= 4 && st.id <= 7 && scenes.length === 0) || (st.id === 7 && readyCount === 0);
          const active = stage === st.id;
          return (
            <button
              key={st.id}
              type="button"
              disabled={disabled}
              onClick={() => setStage(st.id)}
              className={`px-3 py-2.5 rounded-lg border text-start transition-colors ${
                active
                  ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                  : 'bg-[#11141B] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA] disabled:opacity-40'
              }`}
            >
              <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#8B5CF6]">{st.short}</p>
              <p className="text-xs font-medium truncate mt-0.5">{st.label}</p>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          <div className="flex-1">{errorMsg}</div>
        </div>
      )}

      {scriptWarning && (
        <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <div>{scriptWarning}</div>
        </div>
      )}

      {paidKeyNotice && (
        <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <div>{paidKeyNotice}</div>
          </div>
          <button
            type="button"
            onClick={() => navigate('images')}
            className="px-2.5 py-1 rounded bg-[#171B24] border border-amber-400/40 text-[11px] text-amber-100 shrink-0 hover:bg-[#202531]"
          >
            Abrir Estúdio de Imagens
          </button>
        </div>
      )}

      {/* ==================== ETAPA 1 — IDEIA E ROTEIRO ==================== */}
      {stage === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            {/* Modo de Entrada */}
            <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#F5F7FA]">1. Modo de Entrada Criativa</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {INPUT_MODES.map((im) => (
                  <button
                    key={im.id}
                    type="button"
                    onClick={() => setInputMode(im.id)}
                    className={`p-3 rounded-lg border text-start transition-colors ${
                      inputMode === im.id
                        ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                        : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]'
                    }`}
                  >
                    <p className="text-xs font-semibold">{im.label}</p>
                    <p className="text-[11px] opacity-80 mt-1 line-clamp-2">{im.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Prompt Input */}
            <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="video-prompt" className="text-sm font-semibold text-[#F5F7FA]">
                  {inputMode === 'script-to-video'
                    ? '2. Cole seu roteiro completo'
                    : '2. Descreva a ideia do vídeo'}
                </label>
                <span className="text-xs font-mono-tabular text-[#38D9F5]">
                  Cada prompt gera cenas 100% únicas
                </span>
              </div>

              <textarea
                id="video-prompt"
                rows={5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ex: Um carro esportivo vermelho atravessando uma estrada no deserto ao pôr do sol... OU Uma menina explorando um planeta alienígena com vegetação azul e criaturas luminosas..."
                className="w-full p-3.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA] placeholder-[#A1A8B5]/60 focus:outline-none focus:border-[#8B5CF6]"
              />

              {/* Conditional file uploaders for Image-to-Video / First-Last-Frame / Video-to-Video / Visual Ref */}
              {(inputMode === 'image-to-video' ||
                inputMode === 'first-last-frame' ||
                inputMode === 'visual-reference') && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#A1A8B5]">Envie frames locais, importe do Google Drive ou crie no Estúdio de Imagens:</span>
                    <button
                      type="button"
                      onClick={() => navigate('images')}
                      className="text-[#38D9F5] hover:underline flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Estúdio de Imagens IA</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-lg bg-[#171B24] border border-dashed border-[#292F3B] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {startImageDataUrl ? (
                          <img
                            src={startImageDataUrl}
                            alt="Frame inicial"
                            className="w-12 h-9 object-cover rounded border border-[#292F3B]"
                          />
                        ) : (
                          <ImageIcon className="w-5 h-5 text-[#8B5CF6] shrink-0" />
                        )}
                        <div className="text-xs truncate">
                          <p className="font-medium text-[#F5F7FA]">
                            {inputMode === 'first-last-frame' ? '1º Frame (Inicial)' : 'Imagem de Referência'}
                          </p>
                          <p className="text-[11px] text-[#A1A8B5]">PNG, JPG ou WebP</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            openDriveImportModal((asset) => {
                              if (asset.type === 'image') {
                                setStartImageDataUrl(asset.url);
                              } else {
                                notify('Tipo incompatível', 'Selecione uma imagem para o frame inicial.', 'info');
                              }
                            })
                          }
                          className="px-2 py-1.5 rounded bg-[#202531] border border-[#292F3B] text-[11px] text-[#38D9F5] hover:border-[#38D9F5]"
                          title="Importar do Google Drive"
                        >
                          Drive
                        </button>
                        <label className="px-2.5 py-1.5 rounded bg-[#202531] border border-[#292F3B] text-[11px] text-[#F5F7FA] cursor-pointer shrink-0">
                          Enviar
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) readFileAsDataUrl(f, setStartImageDataUrl);
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {inputMode === 'first-last-frame' && (
                      <div className="p-3.5 rounded-lg bg-[#171B24] border border-dashed border-[#292F3B] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {lastImageDataUrl ? (
                            <img
                              src={lastImageDataUrl}
                              alt="Frame final"
                              className="w-12 h-9 object-cover rounded border border-[#292F3B]"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-[#38D9F5] shrink-0" />
                          )}
                          <div className="text-xs truncate">
                            <p className="font-medium text-[#F5F7FA]">Último Frame (Final)</p>
                            <p className="text-[11px] text-[#A1A8B5]">Para interpolação</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              openDriveImportModal((asset) => {
                                if (asset.type === 'image') {
                                  setLastImageDataUrl(asset.url);
                                } else {
                                  notify('Tipo incompatível', 'Selecione uma imagem para o frame final.', 'info');
                                }
                              })
                            }
                            className="px-2 py-1.5 rounded bg-[#202531] border border-[#292F3B] text-[11px] text-[#38D9F5] hover:border-[#38D9F5]"
                            title="Importar do Google Drive"
                          >
                            Drive
                          </button>
                          <label className="px-2.5 py-1.5 rounded bg-[#202531] border border-[#292F3B] text-[11px] text-[#F5F7FA] cursor-pointer shrink-0">
                            Enviar
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) readFileAsDataUrl(f, setLastImageDataUrl);
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {inputMode === 'video-to-video' && (
                <div className="p-3.5 rounded-lg bg-[#171B24] border border-dashed border-[#292F3B] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Video className="w-5 h-5 text-[#4389FF]" />
                    <div className="text-xs">
                      <p className="font-medium text-[#F5F7FA]">
                        {inputVideoDataUrl ? 'Vídeo de entrada carregado' : 'Enviar vídeo base (MP4 / WebM)'}
                      </p>
                      <p className="text-[11px] text-[#A1A8B5]">Usado para transformação visual</p>
                    </div>
                  </div>
                  <label className="px-3 py-1.5 rounded bg-[#202531] border border-[#292F3B] text-xs text-[#F5F7FA] cursor-pointer">
                    Selecionar vídeo
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) readFileAsDataUrl(f, setInputVideoDataUrl);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {/* Continuity Bible Notes */}
              <div className="pt-3 border-t border-[#292F3B] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[#A1A8B5] mb-1">
                    Consistência de Personagem (opcional)
                  </label>
                  <input
                    type="text"
                    value={continuityBible.characterNotes}
                    onChange={(e) =>
                      setContinuityBible((p) => ({ ...p, characterNotes: e.target.value }))
                    }
                    placeholder="Ex: Jaqueta vermelha, capacete branco, cabelo curto"
                    className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A8B5] mb-1">
                    Identidade Visual da Campanha (opcional)
                  </label>
                  <input
                    type="text"
                    value={continuityBible.visualIdentityNotes}
                    onChange={(e) =>
                      setContinuityBible((p) => ({ ...p, visualIdentityNotes: e.target.value }))
                    }
                    placeholder="Ex: Neon roxo, atmosfera noturna, sem repetir cenários"
                    className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Quick Setup & Semantic Launch */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#F5F7FA]">Resumo Técnico Inicial</h2>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Estilo Visual</label>
                  <select
                    value={visualStyle}
                    onChange={(e) => setVisualStyle(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  >
                    <option value="Cinematográfico / Motion">Detectar / Cinematográfico</option>
                    {ANIMATION_STYLES.map((st) => (
                      <option key={st.id} value={st.name}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Quantidade de Cenas</label>
                  <input
                    type="number"
                    min={2}
                    max={8}
                    value={sceneCount}
                    onChange={(e) => setSceneCount(Math.max(2, Math.min(8, Number(e.target.value) || 4)))}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] font-mono-tabular text-[#F5F7FA]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Duração Total (s)</label>
                  <input
                    type="number"
                    min={6}
                    max={120}
                    value={durationSec}
                    onChange={(e) => setDurationSec(Math.max(6, Math.min(120, Number(e.target.value) || 16)))}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] font-mono-tabular text-[#F5F7FA]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Proporção</label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  >
                    <option value="16:9">16:9 (Widescreen)</option>
                    <option value="9:16">9:16 (Vertical Reels)</option>
                    <option value="1:1">1:1 (Quadrado)</option>
                    <option value="4:5">4:5 (Feed)</option>
                    <option value="21:9">21:9 (Cinema)</option>
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#171B24] border border-[#292F3B] cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={allowDemoFallback}
                  onChange={(e) => setAllowDemoFallback(e.target.checked)}
                  className="mt-0.5 accent-[#8B5CF6]"
                />
                <span className="text-[#A1A8B5] leading-snug">
                  <strong className="text-[#F5F7FA]">Permitir Modo Demonstração explícito</strong> caso a API Gemini esteja indisponível (sem imagens fixas repetidas).
                </span>
              </label>

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={generatingScript}
                  onClick={() => void handleRunSemanticStoryboard(4)}
                  className="w-full py-3 px-4 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-sm font-medium text-white hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {generatingScript ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Executando Análise Semântica & Roteiro...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>Interpretar Ideia e Criar Cenas</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setStage(2)}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-xs font-medium text-[#F5F7FA] flex items-center justify-center gap-2"
                >
                  <span>Ajustar Estilo Visual & Configurações antes (Etapa 2)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Semantic Analysis Card (shown once analyzed) */}
            {semanticAnalysis && (
              <div className="rounded-xl bg-[#11141B] border border-[#8B5CF6]/40 p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F5F7FA] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
                    Análise Semântica Extraída
                  </span>
                  <span className="text-[#38D9F5] font-mono-tabular">{semanticAnalysis.detectedStyle}</span>
                </div>
                <p className="text-[#A1A8B5]">{semanticAnalysis.ideaSummary}</p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="p-2 rounded bg-[#171B24]">
                    <span className="text-[10px] text-[#A1A8B5] block">Cenário Base</span>
                    <span className="text-[#F5F7FA] font-medium">{semanticAnalysis.setting}</span>
                  </div>
                  <div className="p-2 rounded bg-[#171B24]">
                    <span className="text-[10px] text-[#A1A8B5] block">Iluminação & Tom</span>
                    <span className="text-[#F5F7FA] font-medium">{semanticAnalysis.lighting} · {semanticAnalysis.tone}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[11px] text-[#A1A8B5]">Paleta:</span>
                  {semanticAnalysis.palette.map((hex, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#171B24] font-mono-tabular text-[10px]"
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: hex }} />
                      {hex}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== ETAPA 2 — ESTILO VISUAL ==================== */}
      {stage === 2 && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#F5F7FA] flex items-center gap-2">
                  <Palette className="w-4 h-4 text-[#8B5CF6]" />
                  Etapa 2 — Estilo Visual & Identidade de Continuidade
                </h2>
                <p className="text-xs text-[#A1A8B5] mt-0.5">
                  Escolha o estilo predominante da produção. Cada cena receberá prompts exclusivos mantendo esta estética.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStage(1)}
                  className="px-3.5 py-2 rounded-lg border border-[#292F3B] text-xs text-[#A1A8B5] hover:text-[#F5F7FA]"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={() => setStage(3)}
                  className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-xs font-medium text-white flex items-center gap-1.5"
                >
                  <span>Avançar para Configurações</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
              {ANIMATION_STYLES.map((st) => {
                const active = visualStyle === st.name;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setVisualStyle(st.name)}
                    className={`p-3 rounded-xl border text-start transition-colors ${
                      active
                        ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                        : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]'
                    }`}
                  >
                    <p className="text-xs font-semibold truncate text-[#F5F7FA]">{st.name}</p>
                    <p className="text-[11px] opacity-80 mt-1 line-clamp-2">{st.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#292F3B] text-xs">
              <div>
                <label className="block text-[#A1A8B5] mb-1">Iluminação & Direção de Arte</label>
                <input
                  type="text"
                  value={lighting}
                  onChange={(e) => setLighting(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                />
              </div>
              <div>
                <label className="block text-[#A1A8B5] mb-1">Regras de Continuidade Visual</label>
                <input
                  type="text"
                  value={continuityBible.visualIdentityNotes}
                  onChange={(e) =>
                    setContinuityBible((p) => ({ ...p, visualIdentityNotes: e.target.value }))
                  }
                  placeholder="Preservar paleta, vestuário e design entre cenas distintas"
                  className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ETAPA 3 — CONFIGURAÇÕES ==================== */}
      {stage === 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            {/* Provedor de Vídeo / Geração */}
            <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F5F7FA] flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#8B5CF6]" />
                  Motor de Geração Audiovisual
                </h2>
                <span className="text-[11px] text-[#38D9F5]">Capacidades reais por provedor</span>
              </div>

              <div className="space-y-2.5">
                {mediaProviders.map((prov) => {
                  const isSelected = selectedMediaProviderId === prov.id;
                  return (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => setSelectedMediaProviderId(prov.id)}
                      className={`w-full p-3.5 rounded-xl border text-start transition-colors ${
                        isSelected
                          ? 'bg-[#202531] border-[#8B5CF6]'
                          : 'bg-[#171B24] border-[#292F3B] hover:border-[#3B4254]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F5F7FA]">{prov.name}</span>
                        <span
                          className={`font-mono-tabular text-[11px] ${
                            !prov.available
                              ? 'text-red-400'
                              : prov.requiresPaidKey
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                          }`}
                        >
                          {!prov.available
                            ? prov.envVarHint || 'Não configurado'
                            : prov.requiresPaidKey
                              ? 'Chave Paid Tier necessária'
                              : 'Operacional'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#A1A8B5] mt-1">{prov.description}</p>
                      <p className="text-[10px] text-[#38D9F5] mt-1.5">
                        Recursos: {prov.supportedFeatures.join(' · ')} | {prov.estimatedCredits} cr/cena
                      </p>
                      <p className="text-[10px] text-[#A1A8B5]/80 mt-0.5">
                        Limite: {prov.limitations}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Controle de Câmera & Movimento Detalhado */}
            <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F5F7FA] flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#8B5CF6]" />
                  Câmera & Movimento Avançado
                </h2>
                <span className="text-xs text-[#38D9F5]">{activeCamera.name}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto pe-1">
                {CAMERA_MOVEMENTS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => setCameraMovement(cam.id)}
                    className={`px-2.5 py-2 rounded-lg border text-xs text-start ${
                      cameraMovement === cam.id
                        ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                        : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5]'
                    }`}
                  >
                    {cam.name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-[#292F3B]">
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Ação do Sujeito / Personagem</label>
                  <input
                    type="text"
                    value={motionSubjectHint}
                    onChange={(e) => setMotionSubjectHint(e.target.value)}
                    placeholder="Ex: Caminhando, construindo, acelerando"
                    className="w-full h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Movimento do Ambiente</label>
                  <input
                    type="text"
                    value={motionEnvironmentHint}
                    onChange={(e) => setMotionEnvironmentHint(e.target.value)}
                    placeholder="Ex: Poeira, neblina luminosa, vento"
                    className="w-full h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Profundidade & Paralaxe</label>
                  <input
                    type="text"
                    value={motionDepthHint}
                    onChange={(e) => setMotionDepthHint(e.target.value)}
                    className="w-full h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4 text-xs">
              <h2 className="text-sm font-semibold text-[#F5F7FA]">Parâmetros Técnicos & Áudio</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Resolução</label>
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as VideoResolution)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  >
                    {(selectedProviderObj?.resolutions || ['720p', '1080p', '1440p']).map((r) => (
                      <option key={r} value={r}>
                        {r.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#A1A8B5] mb-1">Taxa de Quadros</label>
                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value) as 24 | 25 | 30 | 50 | 60)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  >
                    <option value={24}>24 FPS (Cinema)</option>
                    <option value={30}>30 FPS (Padrão)</option>
                    <option value={60}>60 FPS (Fluido)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-[#292F3B] space-y-3">
                <label className="flex items-center justify-between cursor-pointer text-[#F5F7FA]">
                  <span className="flex items-center gap-2">
                    <Mic className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    Narração por IA (Gemini 3.8 TTS)
                  </span>
                  <input
                    type="checkbox"
                    checked={includeNarration}
                    onChange={(e) => setIncludeNarration(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                </label>

                {includeNarration && (
                  <select
                    value={selectedVoiceId}
                    onChange={(e) => setSelectedVoiceId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  >
                    {VOICE_LIBRARY.slice(0, 14).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.languageLabel})
                      </option>
                    ))}
                  </select>
                )}

                <label className="flex items-center justify-between cursor-pointer text-[#F5F7FA]">
                  <span className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[#38D9F5]" />
                    Gerar legendas sincronizadas na timeline
                  </span>
                  <input
                    type="checkbox"
                    checked={includeSubtitles}
                    onChange={(e) => setIncludeSubtitles(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer text-[#F5F7FA]">
                  <span className="flex items-center gap-2">
                    <Music className="w-3.5 h-3.5 text-emerald-400" />
                    Incluir Trilha Sonora IA (Lyria)
                  </span>
                  <input
                    type="checkbox"
                    checked={includeMusic}
                    onChange={(e) => setIncludeMusic(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                </label>
                {includeMusic && (
                  <input
                    type="text"
                    value={musicPrompt}
                    onChange={(e) => setMusicPrompt(e.target.value)}
                    placeholder="Estilo musical da trilha..."
                    className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  />
                )}
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={generatingScript}
                  onClick={() => void handleRunSemanticStoryboard(4)}
                  className="w-full py-3 px-4 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-sm font-medium text-white flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {generatingScript ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Estruturando Cenas...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>{scenes.length ? 'Recriar Roteiro e Ver Cenas' : 'Gerar Roteiro e Storyboard'}</span>
                    </>
                  )}
                </button>
                {scenes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setStage(4)}
                    className="w-full py-2 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
                  >
                    Manter Cenas Atuais e Ir para Etapa 4
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ETAPA 4 — CENAS E STORYBOARD ==================== */}
      {stage === 4 && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 space-y-1">
              <label className="block text-xs text-[#A1A8B5]">Título da Produção</label>
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm font-semibold text-[#F5F7FA]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={addBlankScene}
                className="px-3.5 py-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-xs text-[#F5F7FA] flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-[#38D9F5]" />
                <span>Nova Cena</span>
              </button>
              <button
                type="button"
                onClick={() => setStage(1)}
                className="px-3.5 py-2.5 rounded-lg border border-[#292F3B] text-xs text-[#A1A8B5] hover:text-[#F5F7FA] flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Ajustar Ideia</span>
              </button>
              <button
                type="button"
                onClick={() => setStage(5)}
                className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white flex items-center gap-2"
              >
                <span>Aprovar Cenas e Ir para Geração</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {scenes.map((scene, idx) => (
              <div
                key={scene.id}
                className="rounded-xl bg-[#11141B] border border-[#292F3B] p-4 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#292F3B]">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular font-semibold text-[#8B5CF6]">
                      Cena {idx + 1}
                    </span>
                    {scene.proceduralSpec?.theme && (
                      <span className="text-[10px] font-mono-tabular text-[#38D9F5]">
                        [{scene.proceduralSpec.theme}]
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={2}
                      max={20}
                      value={scene.durationSec}
                      onChange={(e) =>
                        updateScene(scene.id, { durationSec: Math.max(2, Number(e.target.value) || 4) })
                      }
                      className="w-14 h-7 px-1.5 rounded bg-[#171B24] border border-[#292F3B] font-mono-tabular text-[#F5F7FA]"
                      title="Duração em segundos"
                    />
                    <span className="text-[#A1A8B5] me-1">s</span>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveScene(idx, -1)}
                      className="p-1.5 rounded bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA] disabled:opacity-30"
                      title="Mover para cima"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === scenes.length - 1}
                      onClick={() => moveScene(idx, 1)}
                      className="p-1.5 rounded bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA] disabled:opacity-30"
                      title="Mover para baixo"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateScene(scene)}
                      className="p-1.5 rounded bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]"
                      title="Duplicar cena"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteScene(scene.id)}
                      className="p-1.5 rounded bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-red-400"
                      title="Excluir cena"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[#A1A8B5] mb-1">Título</label>
                    <input
                      type="text"
                      value={scene.title}
                      onChange={(e) => updateScene(scene.id, { title: e.target.value })}
                      className="w-full h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] font-semibold text-[#F5F7FA]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#A1A8B5] mb-1">Enquadramento</label>
                    <input
                      type="text"
                      value={scene.framing || ''}
                      onChange={(e) => updateScene(scene.id, { framing: e.target.value })}
                      className="w-full h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#A1A8B5] mb-1">Cenário</label>
                    <input
                      type="text"
                      value={scene.environment || ''}
                      onChange={(e) => updateScene(scene.id, { environment: e.target.value })}
                      className="w-full h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#A1A8B5] mb-1">Personagens / Sujeitos</label>
                    <input
                      type="text"
                      value={(scene.characters || []).join(', ')}
                      onChange={(e) =>
                        updateScene(scene.id, {
                          characters: e.target.value.split(',').map((x) => x.trim()).filter(Boolean),
                        })
                      }
                      className="w-full h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[#A1A8B5] mb-1">Prompt Visual Individual</label>
                  <textarea
                    rows={2}
                    value={scene.visualPrompt}
                    onChange={(e) => updateScene(scene.id, { visualPrompt: e.target.value })}
                    className="w-full p-2 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#A1A8B5] mb-1">Câmera</label>
                    <select
                      value={scene.cameraMovement}
                      onChange={(e) =>
                        updateScene(scene.id, { cameraMovement: e.target.value as CameraMovementId })
                      }
                      className="w-full h-8 px-2 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                    >
                      {CAMERA_MOVEMENTS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#A1A8B5] mb-1">Transição</label>
                    <select
                      value={scene.transition}
                      onChange={(e) =>
                        updateScene(scene.id, { transition: e.target.value as SceneItem['transition'] })
                      }
                      className="w-full h-8 px-2 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                    >
                      <option value="fade">Fade</option>
                      <option value="dissolve">Dissolve</option>
                      <option value="wipe">Wipe</option>
                      <option value="zoom">Zoom</option>
                      <option value="slide">Slide</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#A1A8B5] mb-1">Narração</label>
                    <textarea
                      rows={2}
                      value={scene.narrationText}
                      onChange={(e) => updateScene(scene.id, { narrationText: e.target.value })}
                      className="w-full p-2 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#A1A8B5] mb-1">Legenda na tela</label>
                    <textarea
                      rows={2}
                      value={scene.subtitleText}
                      onChange={(e) => updateScene(scene.id, { subtitleText: e.target.value })}
                      className="w-full p-2 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== ETAPA 5 — GERAÇÃO ==================== */}
      {stage === 5 && (
        <div className="space-y-5">
          {/* Generation Control Bar */}
          <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F7FA] flex items-center gap-2">
                  <Film className="w-4 h-4 text-[#8B5CF6]" />
                  Etapa 5 — Geração Audiovisual Independente por Cena
                </h2>
                <p className="text-xs text-[#A1A8B5] mt-0.5">
                  Motor ativo: <strong className="text-[#38D9F5]">{selectedProviderObj?.name}</strong>. Você pode gerar todas as cenas ou regenerar apenas uma cena sem afetar as demais.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedMediaProviderId}
                  onChange={(e) => setSelectedMediaProviderId(e.target.value)}
                  className="h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
                >
                  {mediaProviders.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={batchGenerating}
                  onClick={() => void handleGenerateAllScenes(false)}
                  className="h-9 px-4 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white flex items-center gap-2 disabled:opacity-50"
                >
                  {batchGenerating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Gerando ({batchProgress}%)...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Gerar Todas as Cenas</span>
                    </>
                  )}
                </button>

                {includeMusic && (
                  <button
                    type="button"
                    disabled={generatingMusic}
                    onClick={() => void handleGenerateMusic()}
                    className="h-9 px-3.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-emerald-400 text-xs text-[#F5F7FA] flex items-center gap-1.5"
                  >
                    {generatingMusic ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Music className="w-3.5 h-3.5 text-emerald-400" />}
                    <span>{musicAudioUrl ? 'Regerar Trilha' : 'Gerar Música Lyria'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={readyCount === 0}
                  onClick={() => void handleGoToEditor()}
                  className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Ir para Edição (Etapa 6)</span>
                </button>
              </div>
            </div>

            {batchGenerating && (
              <div className="w-full h-2 rounded-full bg-[#171B24] overflow-hidden border border-[#292F3B]">
                <div
                  className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38D9F5] transition-all duration-300"
                  style={{ width: `${batchProgress}%` }}
                />
              </div>
            )}
          </div>

          {/* Per-Scene Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scenes.map((scene, idx) => {
              const isGenerating = scene.generationStatus === 'generating';
              const isReady = scene.generationStatus === 'ready' && (scene.videoUrl || scene.imageUrl);
              const isError = scene.generationStatus === 'error';

              const activeJob = activeSceneJobs[scene.id];

              return (
                <div
                  key={scene.id}
                  className="rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden flex flex-col"
                >
                  {/* Visual Preview Area */}
                  <div className="aspect-video bg-[#0B0D12] relative flex items-center justify-center border-b border-[#292F3B]">
                    {scene.videoUrl ? (
                      <video
                        key={scene.videoUrl}
                        src={scene.videoUrl}
                        controls
                        loop
                        playsInline
                        className="w-full h-full object-contain bg-black"
                      />
                    ) : scene.imageUrl ? (
                      <img
                        src={scene.imageUrl}
                        alt={scene.title}
                        className="w-full h-full object-contain bg-black"
                      />
                    ) : (
                      <div className="text-center p-6 space-y-2 w-full max-w-xs">
                        {isGenerating ? (
                          <>
                            <Loader2 className="w-7 h-7 text-[#8B5CF6] animate-spin mx-auto" />
                            <p className="text-xs text-[#F5F7FA]">
                              {activeJob?.stage || `Gerando mídia exclusiva para Cena ${idx + 1}...`}
                            </p>
                            {activeJob && (
                              <div className="space-y-1">
                                <div className="w-full h-1.5 rounded-full bg-[#171B24] overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38D9F5] transition-all duration-300"
                                    style={{ width: `${activeJob.progress}%` }}
                                  />
                                </div>
                                <p className="text-[10px] font-mono-tabular text-[#38D9F5]">
                                  {activeJob.progress}%
                                </p>
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <Film className="w-7 h-7 text-[#A1A8B5]/60 mx-auto" />
                            <p className="text-xs text-[#A1A8B5]">
                              Aguardando geração ({selectedProviderObj?.name})
                            </p>
                          </>
                        )}
                      </div>
                    )}

                    <div className="absolute top-2.5 start-2.5 px-2 py-1 rounded bg-black/75 border border-[#292F3B] text-[10px] font-mono-tabular text-[#F5F7FA]">
                      Cena {idx + 1} · {scene.durationSec}s · {scene.cameraMovement}
                    </div>

                    {scene.generationProvider && (
                      <div className="absolute top-2.5 end-2.5 px-2 py-1 rounded bg-black/75 border border-[#292F3B] text-[10px] font-mono-tabular text-[#38D9F5]">
                        {scene.generationProvider}
                      </div>
                    )}
                  </div>

                  {/* Scene Info & Isolated Controls */}
                  <div className="p-4 space-y-3 text-xs flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-[#F5F7FA] truncate">{scene.title}</h3>
                        <span
                          className={`text-[11px] font-mono-tabular ${
                            isReady
                              ? 'text-emerald-400'
                              : isError
                                ? 'text-red-400'
                                : isGenerating
                                  ? 'text-[#38D9F5]'
                                  : 'text-[#A1A8B5]'
                          }`}
                        >
                          {isReady ? 'Pronta' : isError ? 'Falha' : isGenerating ? 'Gerando' : 'Pendente'}
                        </span>
                      </div>

                      <textarea
                        rows={2}
                        value={scene.visualPrompt}
                        onChange={(e) => updateScene(scene.id, { visualPrompt: e.target.value })}
                        className="w-full p-2 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-[#F5F7FA]"
                        title="Edite o prompt desta cena e clique em Regenerar Esta Cena"
                      />

                      {scene.generationError && (
                        <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-[11px] text-red-200">
                          {scene.generationError}
                        </div>
                      )}

                      {scene.audioUrl && (
                        <audio controls src={scene.audioUrl} className="w-full h-8" />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#292F3B]">
                      {isGenerating && activeJob ? (
                        <button
                          type="button"
                          onClick={() => void handleCancelSceneJob(scene.id)}
                          className="flex-1 py-2 px-3 rounded-lg bg-red-500/15 border border-red-500/40 hover:bg-red-500/25 text-[11px] font-medium text-red-200 flex items-center justify-center gap-1.5"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancelar Job</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() => void generateSingleSceneMedia(scene)}
                          className="flex-1 py-2 px-3 rounded-lg bg-[#202531] border border-[#8B5CF6]/60 hover:bg-[#8B5CF6] text-[11px] font-medium text-[#F5F7FA] flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                          <span>{isReady ? 'Regenerar Esta Cena' : 'Gerar Esta Cena'}</span>
                        </button>
                      )}

                      {includeNarration && scene.narrationText.trim() && (
                        <button
                          type="button"
                          onClick={() => void generateSingleSceneNarration(scene)}
                          className="py-2 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#38D9F5] text-[11px] text-[#F5F7FA] flex items-center gap-1"
                          title="Gerar narração apenas desta cena"
                        >
                          <Mic className="w-3.5 h-3.5 text-[#38D9F5]" />
                          <span>Voz</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          openDriveImportModal((asset) => {
                            if (asset.type !== 'video' && asset.type !== 'image') {
                              notify('Tipo incompatível', 'Selecione vídeo ou imagem para a cena.', 'info');
                              return;
                            }
                            updateScene(scene.id, {
                              mediaType: asset.type,
                              videoUrl: asset.type === 'video' ? asset.url : undefined,
                              imageUrl: asset.type === 'image' ? asset.url : undefined,
                              generationStatus: 'ready',
                              generationProvider: 'google-drive',
                              generationError: undefined,
                            });
                            pushLog('Google Drive', 'success', `Mídia "${asset.name}" vinculada à cena.`, {
                              sceneId: scene.id,
                            });
                          })
                        }
                        className="py-2 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#38D9F5] text-[11px] text-[#A1A8B5] hover:text-[#F5F7FA] flex items-center gap-1"
                        title="Importar mídia desta cena do Google Drive"
                      >
                        <HardDrive className="w-3.5 h-3.5 text-[#38D9F5]" />
                        <span>Drive</span>
                      </button>

                      <label className="py-2 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-[11px] text-[#A1A8B5] hover:text-[#F5F7FA] flex items-center gap-1 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Mídia</span>
                        <input
                          type="file"
                          accept="video/*,image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleManualSceneMediaUpload(scene.id, f);
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== ETAPA 6 — EDIÇÃO ==================== */}
      {stage === 6 && (
        <div className="max-w-2xl mx-auto rounded-xl bg-[#11141B] border border-[#292F3B] p-8 text-center space-y-5">
          <Scissors className="w-10 h-10 text-[#8B5CF6] mx-auto" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F7FA]">
              Etapa 6 — Montar Projeto no Editor Profissional
            </h2>
            <p className="text-xs text-[#A1A8B5] mt-1">
              Todas as {readyCount} cena(s) geradas, legendas, narrações e trilha sonora serão carregadas na timeline multi-trilhas para cortes, trims, efeitos, textos e keyframes.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setStage(5)}
              className="px-4 py-2.5 rounded-lg border border-[#292F3B] text-xs text-[#A1A8B5]"
            >
              Voltar às Cenas
            </button>
            <button
              type="button"
              onClick={() => void handleGoToEditor()}
              className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white flex items-center gap-2"
            >
              <Scissors className="w-4 h-4" />
              <span>Abrir no Editor Profissional</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== ETAPA 7 — EXPORTAÇÃO ==================== */}
      {stage === 7 && (
        <div className="max-w-2xl mx-auto rounded-xl bg-[#11141B] border border-[#292F3B] p-8 text-center space-y-5">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F7FA]">
              Etapa 7 — Exportação Final (FFmpeg MP4 / WebM)
            </h2>
            <p className="text-xs text-[#A1A8B5] mt-1">
              Projeto pronto com {scenes.length} cena(s), proporção {aspectRatio}, {resolution} @ {fps} FPS.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleGoToEditor()}
              className="px-4 py-2.5 rounded-lg border border-[#292F3B] text-xs text-[#F5F7FA]"
            >
              Revisar na Timeline
            </button>
            <button
              type="button"
              onClick={() => void handleGoToExport()}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Renderizar e Baixar Vídeo Final</span>
            </button>
          </div>
        </div>
      )}

      {/* Diagnostic Logs Panel */}
      {showLogs && logs.length > 0 && (
        <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#F5F7FA] flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-[#38D9F5]" />
              Logs de Diagnóstico do Pipeline
            </span>
            <button
              type="button"
              onClick={() => setLogs([])}
              className="text-[11px] text-[#A1A8B5] hover:text-[#F5F7FA]"
            >
              Limpar
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto space-y-1 font-mono-tabular text-[11px]">
            {logs.map((l) => (
              <div
                key={l.id}
                className={`px-2.5 py-1 rounded bg-[#171B24] flex items-center gap-2 ${
                  l.status === 'error'
                    ? 'text-red-300'
                    : l.status === 'success'
                      ? 'text-emerald-300'
                      : l.status === 'warning'
                        ? 'text-amber-200'
                        : 'text-[#A1A8B5]'
                }`}
              >
                <span className="text-[#A1A8B5]/70 shrink-0">[{l.timestamp}]</span>
                <span className="text-[#8B5CF6] shrink-0">{l.stage}:</span>
                <span className="truncate">{l.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

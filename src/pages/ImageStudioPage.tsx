import React, { useState } from 'react';
import {
  AlertCircle,
  Cloud,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Scissors,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import type { AspectRatio, MediaAsset } from '../types/studio';
import { buildProjectFromScenes } from '../utils/projectBuilder';

type ImageRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';

const IMAGE_STYLES = [
  { id: 'cinematic', label: 'Cinematográfico' },
  { id: 'photorealistic', label: 'Fotorrealista' },
  { id: 'anime', label: 'Anime Teatral' },
  { id: 'isometric-3d', label: '3D Isométrico' },
  { id: 'motion-graphics', label: 'Motion Graphics' },
  { id: 'roblox-voxel', label: 'Roblox / Voxel' },
  { id: 'minimalist', label: 'Editorial Minimalista' },
];

export function ImageStudioPage() {
  const {
    user,
    providers,
    userAssets,
    activeProject,
    setActiveProject,
    saveProject,
    openProjectInEditor,
    openDriveImportModal,
    openDriveSaveModal,
    setGeneratorPresetPrompt,
    setGeneratorPresetMode,
    navigate,
    apiFetch,
    refreshAssets,
    refreshCredits,
    refreshHistory,
    notify,
  } = useStudio();

  const [mode, setMode] = useState<'text-to-image' | 'edit-image'>('text-to-image');
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [style, setStyle] = useState('Cinematográfico');
  const [modelId, setModelId] = useState<'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1'>(
    'gemini-3.1-flash-lite-image'
  );
  const [aspectRatio, setAspectRatio] = useState<ImageRatio>('16:9');
  const [saveToLibrary, setSaveToLibrary] = useState(true);

  const [referenceImageUrl, setReferenceImageUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [resultImageUrl, setResultImageUrl] = useState<string | null>(null);
  const [resultMimeType, setResultMimeType] = useState('image/png');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requiresPaidKey, setRequiresPaidKey] = useState(false);
  const [recentGenerated, setRecentGenerated] = useState<
    Array<{ url: string; prompt: string; ratio: ImageRatio; modelId: string }>
  >([]);

  const imageProviders = providers.filter((p) => p.category === 'image');

  const handleUploadReference = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReferenceImageUrl(reader.result);
        setMode('edit-image');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setErrorMsg('Descreva a cena, objeto ou alteração visual desejada.');
      return;
    }
    if (mode === 'edit-image' && !referenceImageUrl) {
      setErrorMsg('Envie ou importe uma imagem de referência para edição.');
      return;
    }

    setGenerating(true);
    setErrorMsg(null);
    setRequiresPaidKey(false);

    try {
      const res = await apiFetch<{
        imageUrl: string;
        dataUrl: string;
        mimeType: string;
        modelId: string;
        asset?: MediaAsset;
      }>('/api/ai/generate-image', {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim(),
          negativePrompt: negativePrompt.trim() || undefined,
          style,
          aspectRatio,
          modelId,
          referenceImageDataUrl:
            mode === 'edit-image' ? referenceImageUrl || undefined : undefined,
          saveToLibrary,
          title: prompt.trim().slice(0, 48),
        }),
      });

      const displayUrl = res.imageUrl || res.dataUrl;
      setResultImageUrl(displayUrl);
      setResultMimeType(res.mimeType || 'image/png');
      setRecentGenerated((prev) => [
        { url: displayUrl, prompt: prompt.trim(), ratio: aspectRatio, modelId: res.modelId },
        ...prev.slice(0, 7),
      ]);
      notify('Imagem gerada', `Renderizada com ${res.modelId} (${aspectRatio}).`, 'success');
      if (saveToLibrary) void refreshAssets();
      void refreshCredits();
      void refreshHistory();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao gerar imagem com IA.';
      setErrorMsg(message);
      if (
        message.toLowerCase().includes('billing') ||
        message.toLowerCase().includes('paid') ||
        message.includes('403')
      ) {
        setRequiresPaidKey(true);
      }
      void refreshCredits();
    } finally {
      setGenerating(false);
    }
  };

  const handleSendToTimeline = async () => {
    if (!resultImageUrl || !user) return;
    if (activeProject) {
      const videoTrack =
        activeProject.tracks.find((tr) => tr.type === 'video') || activeProject.tracks[0];
      const nextStart = activeProject.clips.reduce(
        (m, c) => Math.max(m, c.startSec + c.durationSec),
        0
      );
      const updated = {
        ...activeProject,
        clips: [
          ...activeProject.clips,
          {
            id: `clp_img_${Date.now()}`,
            trackId: videoTrack.id,
            type: 'image' as const,
            name: prompt.trim().slice(0, 32) || 'Imagem IA',
            startSec: nextStart,
            durationSec: 5,
            trimStartSec: 0,
            mediaUrl: resultImageUrl,
            animationPreset: 'scale' as const,
            transitionIn: 'fade' as const,
            transitionOut: 'fade' as const,
            cameraMovement: 'dolly-in' as const,
            speed: 1,
            volume: 1,
            fadeInSec: 0.25,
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
      notify('Enviada para timeline', 'Imagem adicionada ao projeto ativo.', 'success');
      return;
    }

    const mappedRatio: AspectRatio =
      aspectRatio === '16:9' || aspectRatio === '9:16' || aspectRatio === '1:1'
        ? aspectRatio
        : aspectRatio === '3:4'
          ? '4:5'
          : '16:9';

    const proj = buildProjectFromScenes({
      userId: user.id,
      name: prompt.trim().slice(0, 42) || 'Projeto Imagem IA',
      description: prompt.trim(),
      aspectRatio: mappedRatio,
      resolution: '1080p',
      fps: 30,
      style,
      modelId,
      scenes: [
        {
          id: `scn_img_${Date.now()}`,
          order: 1,
          title: 'Quadro IA',
          durationSec: 6,
          visualPrompt: prompt.trim(),
          narrationText: '',
          subtitleText: prompt.trim().slice(0, 64),
          cameraMovement: 'dolly-in',
          transition: 'fade',
          accentColor: '#8B5CF6',
          bgColor: '#0B0D12',
          mediaType: 'image',
          imageUrl: resultImageUrl,
          motionPreset: 'scale',
          generationStatus: 'ready',
          generationProvider: modelId,
        },
      ],
    });
    const saved = await saveProject(proj);
    openProjectInEditor(saved || proj);
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Estúdio de Imagens IA</h1>
          <p className="text-sm text-[#A1A8B5] mt-0.5">
            Geração Texto-para-Imagem e Edição com Referência Visual via modelos Gemini Image.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#11141B] border border-[#292F3B] self-start">
          <button
            type="button"
            onClick={() => setMode('text-to-image')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              mode === 'text-to-image'
                ? 'bg-[#8B5CF6] text-white'
                : 'text-[#A1A8B5] hover:text-[#F5F7FA]'
            }`}
          >
            Texto para Imagem
          </button>
          <button
            type="button"
            onClick={() => setMode('edit-image')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              mode === 'edit-image'
                ? 'bg-[#8B5CF6] text-white'
                : 'text-[#A1A8B5] hover:text-[#F5F7FA]'
            }`}
          >
            Editar com Referência
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls Column */}
        <form
          onSubmit={handleGenerateImage}
          className="lg:col-span-5 rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4 self-start"
        >
          {mode === 'edit-image' && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#F5F7FA]">
                Imagem Base para Edição
              </label>
              <div className="p-3 rounded-lg bg-[#171B24] border border-dashed border-[#292F3B] space-y-2.5">
                {referenceImageUrl ? (
                  <div className="relative rounded-lg overflow-hidden bg-black aspect-video">
                    <img
                      src={referenceImageUrl}
                      alt="Referência"
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setReferenceImageUrl(null)}
                      className="absolute top-2 end-2 p-1 rounded bg-black/70 text-white hover:bg-red-600"
                      aria-label="Remover referência"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#A1A8B5] text-center py-3">
                    Selecione uma imagem local ou importe do seu Google Drive.
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <label className="flex-1 py-2 px-3 rounded-lg bg-[#202531] border border-[#292F3B] hover:border-[#8B5CF6] text-xs text-[#F5F7FA] flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    <span>Enviar do dispositivo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadReference}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      openDriveImportModal((asset) => {
                        if (asset.type === 'image') {
                          setReferenceImageUrl(asset.url);
                        }
                      })
                    }
                    className="py-2 px-3 rounded-lg bg-[#202531] border border-[#292F3B] hover:border-[#4389FF] text-xs text-[#F5F7FA] flex items-center gap-1.5"
                  >
                    <Cloud className="w-3.5 h-3.5 text-[#4389FF]" />
                    <span>Google Drive</span>
                  </button>
                </div>

                {userAssets.some((a) => a.type === 'image') && (
                  <div className="flex gap-1.5 overflow-x-auto pt-1">
                    {userAssets
                      .filter((a) => a.type === 'image')
                      .slice(0, 5)
                      .map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setReferenceImageUrl(a.url)}
                          className="w-12 h-9 rounded overflow-hidden border border-[#292F3B] hover:border-[#8B5CF6] shrink-0"
                          title={a.name}
                        >
                          <img src={a.url} alt={a.name} className="w-full h-full object-cover" />
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#F5F7FA] mb-1.5">
              {mode === 'edit-image' ? 'Instrução de edição visual' : 'Descrição detalhada da imagem'}
            </label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === 'edit-image'
                  ? 'Ex: Troque o fundo para uma cidade cyberpunk noturna com chuva e reflexos roxos mantendo o sujeito intacto...'
                  : 'Ex: Um astronauta explorando uma floresta alienígena com plantas bioluminescentes azuis e neblina volumétrica...'
              }
              className="w-full p-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA] focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#A1A8B5] mb-1.5">
              Prompt negativo (o que evitar, opcional)
            </label>
            <input
              type="text"
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              placeholder="Ex: texto borrado, marcas d'água, baixa resolução"
              className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[#A1A8B5] mb-1">Estilo Visual</label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
              >
                {IMAGE_STYLES.map((st) => (
                  <option key={st.id} value={st.label}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#A1A8B5] mb-1">Proporção</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as ImageRatio)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
              >
                <option value="16:9">16:9 · Paisagem</option>
                <option value="9:16">9:16 · Vertical</option>
                <option value="1:1">1:1 · Quadrado</option>
                <option value="4:3">4:3 · Clássico</option>
                <option value="3:4">3:4 · Retrato</option>
              </select>
            </div>
          </div>

          <div className="text-xs">
            <label className="block text-[#A1A8B5] mb-1">Motor de Geração Gemini</label>
            <select
              value={modelId}
              onChange={(e) =>
                setModelId(
                  e.target.value as 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1'
                )
              }
              className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
            >
              <option value="gemini-3.1-flash-lite-image">
                Gemini 3.1 Flash Lite Image (4 cr)
              </option>
              <option value="gemini-nano-banana-2.1">
                Gemini Nano Banana 2.1 Alta Fidelidade (4 cr)
              </option>
            </select>
            {imageProviders.length > 0 && (
              <p className="text-[11px] text-[#38D9F5] mt-1">
                {imageProviders.find((p) => p.id === modelId)?.limitations ||
                  'Requer GEMINI_API_KEY ativa no servidor.'}
              </p>
            )}
          </div>

          <label className="flex items-center justify-between text-xs text-[#F5F7FA] cursor-pointer">
            <span>Salvar automaticamente na Biblioteca de Mídia</span>
            <input
              type="checkbox"
              checked={saveToLibrary}
              onChange={(e) => setSaveToLibrary(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
          </label>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200 space-y-1">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{errorMsg}</span>
              </div>
              {requiresPaidKey && (
                <p className="text-[11px] text-amber-300 ps-6">
                  Este modelo exige GEMINI_API_KEY com faturamento (Paid Tier) habilitado no projeto Cloud.
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="w-full py-3 px-4 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-sm font-medium text-white flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Renderizando imagem com IA...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>{mode === 'edit-image' ? 'Aplicar Edição com IA' : 'Gerar Imagem com IA'}</span>
              </>
            )}
          </button>
        </form>

        {/* Preview & Actions Column */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden">
            <div className="aspect-video bg-[#0B0D12] flex items-center justify-center relative">
              {resultImageUrl ? (
                <img
                  src={resultImageUrl}
                  alt={prompt}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-8 space-y-2">
                  <ImageIcon className="w-10 h-10 text-[#A1A8B5]/50 mx-auto" />
                  <p className="text-xs text-[#A1A8B5]">
                    {generating
                      ? 'Gerando arte exclusiva em alta definição...'
                      : 'Sua imagem gerada ou editada aparecerá aqui em alta resolução.'}
                  </p>
                </div>
              )}
            </div>

            {resultImageUrl && (
              <div className="p-4 border-t border-[#292F3B] flex flex-wrap items-center gap-2">
                <a
                  href={resultImageUrl}
                  download={`alfonsio_img_${Date.now()}.png`}
                  className="px-3.5 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-xs font-medium text-[#F5F7FA] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#38D9F5]" />
                  <span>Baixar PNG</span>
                </a>

                <button
                  type="button"
                  onClick={() =>
                    openDriveSaveModal({
                      name: `${prompt.trim().slice(0, 32).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'alfonsio_img'}.png`,
                      mimeType: resultMimeType,
                      urlOrDataUrl: resultImageUrl,
                    })
                  }
                  className="px-3.5 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#4389FF] text-xs font-medium text-[#F5F7FA] flex items-center gap-1.5"
                >
                  <Cloud className="w-3.5 h-3.5 text-[#4389FF]" />
                  <span>Salvar no Google Drive</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReferenceImageUrl(resultImageUrl);
                    setMode('edit-image');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-xs font-medium text-[#F5F7FA] flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
                  <span>Usar como Referência</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGeneratorPresetPrompt(prompt.trim());
                    setGeneratorPresetMode('image-to-video');
                    navigate('generator');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#38D9F5] text-xs font-medium text-[#F5F7FA] flex items-center gap-1.5"
                >
                  <Film className="w-3.5 h-3.5 text-[#38D9F5]" />
                  <span>Animar no Gerador</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleSendToTimeline()}
                  className="ms-auto px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4DFF] text-xs font-medium text-white flex items-center gap-1.5"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Enviar para Timeline</span>
                </button>
              </div>
            )}
          </div>

          {recentGenerated.length > 0 && (
            <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F5F7FA] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#8B5CF6]" />
                  Gerações desta sessão
                </span>
                <span className="text-[#A1A8B5]">{recentGenerated.length} item(ns)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {recentGenerated.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setResultImageUrl(item.url)}
                    className="rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] overflow-hidden text-start"
                  >
                    <div className="aspect-video bg-black">
                      <img src={item.url} alt={item.prompt} className="w-full h-full object-cover" />
                    </div>
                    <p className="p-1.5 text-[10px] text-[#A1A8B5] truncate">{item.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Layers, Palette, Plus, Scissors, Sparkles, Upload } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { ANIMATION_PRESETS, ANIMATION_STYLES } from '../data/catalog';
import type { AnimationPreset } from '../types/studio';
import { buildProjectFromScenes } from '../utils/projectBuilder';

interface StyleRefItem {
  id: string;
  name: string;
  palette: string;
  notes: string;
  imageUrl?: string;
}

export function AnimationStudioPage() {
  const { user, saveProject, openProjectInEditor, notify } = useStudio();
  const [selectedStyleIds, setSelectedStyleIds] = useState<string[]>(['motion-graphics']);
  const [selectedPreset, setSelectedPreset] = useState<AnimationPreset>('kinetic-typography');
  const [titleText, setTitleText] = useState('Crescimento Exponencial em 2026');
  const [motionElement, setMotionElement] = useState<'progress-bar' | 'chart-bar' | 'circle' | 'rectangle'>('chart-bar');
  const [easingCurve, setEasingCurve] = useState<'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'>('ease-in-out');
  const [styleRefs, setStyleRefs] = useState<StyleRefItem[]>([
    {
      id: 'ref_1',
      name: 'Identidade Tecnológica Escura',
      palette: '#8B5CF6 / #4389FF / #0B0D12',
      notes: 'Tipografia Plus Jakarta Sans, formas geométricas nítidas e alto contraste.',
      imageUrl: '/src/assets/images/style_isometric_3d_1795720819866.jpg',
    },
  ]);
  const [newRefName, setNewRefName] = useState('');
  const [newRefNotes, setNewRefNotes] = useState('');
  const [newRefImage, setNewRefImage] = useState<string | undefined>(undefined);

  const toggleStyle = (id: string) => {
    setSelectedStyleIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev.slice(-1), id]
    );
  };

  const handleUploadRef = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setNewRefImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveRef = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRefName.trim()) return;
    setStyleRefs((prev) => [
      {
        id: `ref_${Date.now()}`,
        name: newRefName.trim(),
        palette: '#8B5CF6 / #38D9F5',
        notes: newRefNotes.trim() || 'Referência de consistência entre cenas.',
        imageUrl: newRefImage,
      },
      ...prev,
    ]);
    setNewRefName('');
    setNewRefNotes('');
    setNewRefImage(undefined);
    notify('Referência salva', 'Adicionada ao Character & Style Reference.', 'success');
  };

  const handleCreateAnimationProject = async () => {
    if (!user) return;
    const primaryStyle =
      ANIMATION_STYLES.find((s) => s.id === selectedStyleIds[0]) || ANIMATION_STYLES[0];
    const combinedLabel = selectedStyleIds
      .map((id) => ANIMATION_STYLES.find((s) => s.id === id)?.name)
      .filter(Boolean)
      .join(' + ');

    const project = buildProjectFromScenes({
      userId: user.id,
      name: `${combinedLabel} · ${titleText.slice(0, 28)}`,
      description: `Animação configurada com preset ${selectedPreset} e curva ${easingCurve}.`,
      aspectRatio: '16:9',
      resolution: '1080p',
      fps: 30,
      style: combinedLabel,
      modelId: 'alfonsio-motion-engine',
      scenes: [
        {
          id: `scn_anim_1_${Date.now()}`,
          order: 1,
          title: 'Introdução Motion',
          durationSec: 5,
          visualPrompt: primaryStyle.examplePrompt,
          narrationText: titleText,
          subtitleText: titleText,
          cameraMovement: 'dolly-in',
          transition: 'fade',
          accentColor: '#8B5CF6',
          bgColor: '#0B0D12',
          imageUrl: primaryStyle.thumbnail,
          motionPreset: selectedPreset,
        },
        {
          id: `scn_anim_2_${Date.now()}`,
          order: 2,
          title: 'Infográfico & Dados',
          durationSec: 5,
          visualPrompt: 'Gráfico animado em camadas com transição suave',
          narrationText: 'Visualização clara de dados e indicadores em movimento.',
          subtitleText: 'Indicadores em tempo real',
          cameraMovement: 'orbit',
          transition: 'slide',
          accentColor: '#4389FF',
          bgColor: '#11141B',
          imageUrl: styleRefs[0]?.imageUrl || primaryStyle.thumbnail,
          motionPreset: selectedPreset,
        },
      ],
    });

    // Add chosen motion element clip
    const overlayTrack = project.tracks.find((tr) => tr.type === 'overlay');
    if (overlayTrack) {
      project.clips.push({
        id: `clp_motion_${Date.now()}`,
        trackId: overlayTrack.id,
        type: 'shape',
        name: `Motion · ${motionElement}`,
        startSec: 2,
        durationSec: 6,
        shapeKind: motionElement,
        bgColor: '#8B5CF6',
        animationPreset: selectedPreset,
        transitionIn: 'zoom',
        transitionOut: 'fade',
        speed: 1,
        volume: 1,
        fadeInSec: 0.3,
        fadeOutSec: 0.3,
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
        keyframes: [
          { id: 'kf_1', timeSec: 0, property: 'scale', value: 0.7, easing: easingCurve },
          { id: 'kf_2', timeSec: 1.5, property: 'scale', value: 1.05, easing: easingCurve },
        ],
      });
    }

    const saved = await saveProject(project);
    notify('Projeto animado criado', 'Aberto no Editor Profissional com camadas e keyframes.', 'success');
    openProjectInEditor(saved || project);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">
            Animation Studio & Motion Graphics
          </h1>
          <p className="text-sm text-[#A1A8B5] mt-0.5">
            Combine até 2 estilos de animação, configure presets de movimento, curvas de easing e referências visuais consistentes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleCreateAnimationProject()}
          className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white flex items-center gap-2 whitespace-nowrap shrink-0 self-start"
        >
          <Scissors className="w-4 h-4" />
          <span>Criar Animação no Editor</span>
        </button>
      </div>

      {/* 20 Animation Styles Library */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#F5F7FA]">
            Biblioteca de Estilos (20 categorias)
          </h2>
          <span className="text-xs text-[#38D9F5]">
            Selecionado(s): {selectedStyleIds.length}/2
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
          {ANIMATION_STYLES.map((st) => {
            const active = selectedStyleIds.includes(st.id);
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => toggleStyle(st.id)}
                className={`rounded-xl border overflow-hidden text-start transition-colors ${
                  active
                    ? 'bg-[#202531] border-[#8B5CF6]'
                    : 'bg-[#11141B] border-[#292F3B] hover:border-[#3B4254]'
                }`}
              >
                <div className="aspect-[4/3] bg-[#171B24] overflow-hidden">
                  <img
                    src={st.thumbnail}
                    alt={st.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-semibold text-[#F5F7FA] truncate">{st.name}</p>
                  <p className="text-[11px] text-[#A1A8B5] mt-0.5 line-clamp-2">{st.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Motion Graphics Builder + Character & Style Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#8B5CF6]" />
            <h2 className="font-display text-base font-semibold text-[#F5F7FA]">
              Motion Graphics Studio
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[#A1A8B5] mb-1">Texto animado principal</label>
              <input
                type="text"
                value={titleText}
                onChange={(e) => setTitleText(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#A1A8B5] mb-1">Elemento vetorial / gráfico</label>
                <select
                  value={motionElement}
                  onChange={(e) => setMotionElement(e.target.value as typeof motionElement)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                >
                  <option value="chart-bar">Gráfico em Barras</option>
                  <option value="progress-bar">Barra de Progresso</option>
                  <option value="circle">Elemento Circular</option>
                  <option value="rectangle">Cartão Geométrico</option>
                </select>
              </div>
              <div>
                <label className="block text-[#A1A8B5] mb-1">Curva de velocidade (Easing)</label>
                <select
                  value={easingCurve}
                  onChange={(e) => setEasingCurve(e.target.value as typeof easingCurve)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                >
                  <option value="ease-in-out">Ease In-Out (Suave)</option>
                  <option value="ease-out">Ease Out (Desaceleração)</option>
                  <option value="ease-in">Ease In (Aceleração)</option>
                  <option value="linear">Linear</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[#A1A8B5] mb-2">Presets de animação (14 opções)</label>
              <div className="flex flex-wrap gap-1.5">
                {ANIMATION_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => setSelectedPreset(pr.id)}
                    className={`px-2.5 py-1.5 rounded-md border text-[11px] transition-colors ${
                      selectedPreset === pr.id
                        ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
                        : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Character & Style Reference */}
        <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#38D9F5]" />
            <h2 className="font-display text-base font-semibold text-[#F5F7FA]">
              Character & Style Reference
            </h2>
          </div>
          <p className="text-xs text-[#A1A8B5]">
            Armazene referências visuais de personagens, roupas e paletas para manter consistência entre cenas.
          </p>

          <div className="space-y-2 max-h-40 overflow-y-auto">
            {styleRefs.map((ref) => (
              <div
                key={ref.id}
                className="p-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] flex items-center gap-3"
              >
                {ref.imageUrl && (
                  <img
                    src={ref.imageUrl}
                    alt={ref.name}
                    className="w-12 h-9 object-cover rounded shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F5F7FA] truncate">{ref.name}</p>
                  <p className="text-[11px] text-[#A1A8B5] truncate">{ref.notes}</p>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSaveRef} className="pt-2 border-t border-[#292F3B] space-y-2.5 text-xs">
            <div className="flex gap-2">
              <input
                type="text"
                value={newRefName}
                onChange={(e) => setNewRefName(e.target.value)}
                placeholder="Nome do personagem ou estilo..."
                className="flex-1 h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
              />
              <label className="h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] flex items-center gap-1.5 cursor-pointer hover:border-[#8B5CF6]">
                <Upload className="w-3.5 h-3.5" />
                <span>Imagem</span>
                <input type="file" accept="image/*" onChange={handleUploadRef} className="hidden" />
              </label>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newRefNotes}
                onChange={(e) => setNewRefNotes(e.target.value)}
                placeholder="Cores, roupas, cenário ou características fixas..."
                className="flex-1 h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
              />
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#202531] border border-[#292F3B] hover:border-[#8B5CF6] text-[#F5F7FA] flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Salvar</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  ArrowRight,
  Coins,
  FileText,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Play,
  Plus,
  Scissors,
  Sparkles,
  UserSquare2,
  Video,
  Wand2,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { SYSTEM_MEDIA_ASSETS, VIDEO_TEMPLATES } from '../data/catalog';
import { buildProjectFromTemplate } from '../utils/projectBuilder';

const QUICK_MODES = [
  { id: 'text-to-video', label: 'Texto para vídeo', icon: FileText, screen: 'generator' as const },
  { id: 'image-to-video', label: 'Imagem para vídeo', icon: ImageIcon, screen: 'generator' as const },
  { id: 'image-studio', label: 'Gerar imagem IA', icon: Wand2, screen: 'images' as const },
  { id: 'video-to-video', label: 'Vídeo para vídeo', icon: Video, screen: 'generator' as const },
  { id: 'script-to-video', label: 'Roteiro para vídeo', icon: Film, screen: 'generator' as const },
  { id: 'avatar', label: 'Vídeo com avatar', icon: UserSquare2, screen: 'avatars' as const },
  { id: 'animated', label: 'Vídeo animado', icon: Sparkles, screen: 'animations' as const },
  { id: 'motion', label: 'Motion graphics', icon: Layers, screen: 'animations' as const },
  { id: 'commercial', label: 'Vídeo publicitário', icon: Wand2, screen: 'templates' as const },
  { id: 'social', label: 'Redes sociais', icon: LayoutTemplate, screen: 'templates' as const },
];

const AI_SUGGESTIONS = [
  {
    title: 'Vídeo de 30s sobre empreendedorismo',
    prompt:
      'Crie um vídeo de 30 segundos sobre empreendedorismo, com estilo motion graphics, narração masculina brasileira, legendas animadas, música cinematográfica e transições modernas.',
    meta: 'Motion Graphics · 30s · 16:9',
  },
  {
    title: 'Anúncio vertical para lançamento de produto',
    prompt:
      'Crie um anúncio de 15 segundos em formato 9:16 para lançamento de aplicativo financeiro, ritmo dinâmico, cortes rápidos e legendas de alto contraste.',
    meta: 'Publicidade · 15s · 9:16',
  },
  {
    title: 'Explicativo educacional em animação 3D',
    prompt:
      'Explique como funciona a inteligência artificial generativa em 20 segundos com estética isométrica 3D, narração didática e barra de progresso.',
    meta: 'Isometric 3D · 20s · 16:9',
  },
];

export function DashboardPage() {
  const {
    user,
    t,
    projects,
    historyEntries,
    navigate,
    openProjectInEditor,
    saveProject,
    setGeneratorPresetPrompt,
    setGeneratorPresetMode,
    notify,
  } = useStudio();

  const [promptInput, setPromptInput] = useState('');

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (promptInput.trim()) {
      setGeneratorPresetPrompt(promptInput.trim());
    }
    setGeneratorPresetMode('text-to-video');
    navigate('generator');
  };

  const handleUseTemplate = async (tplId: string) => {
    const tpl = VIDEO_TEMPLATES.find((item) => item.id === tplId);
    if (!tpl || !user) return;
    const project = buildProjectFromTemplate(user.id, tpl);
    const saved = await saveProject(project);
    if (saved) {
      notify('Template carregado', `Projeto "${saved.name}" criado e aberto no editor.`, 'success');
      openProjectInEditor(saved);
    } else {
      openProjectInEditor(project);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      {/* Hero / Central Creation Bar */}
      <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F7FA] tracking-tight text-balance">
              {t('dashboard.greeting')}, {user?.name || 'Criador'}
            </h1>
            <p className="text-sm text-[#A1A8B5] mt-1 max-w-2xl">{t('dashboard.subtitle')}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('credits')}
              className="px-3.5 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs font-medium text-[#A1A8B5] hover:text-[#F5F7FA] flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Coins className="w-4 h-4 text-[#38D9F5]" />
              <span className="font-mono-tabular text-[#F5F7FA]">{user?.credits ?? 0}</span>
              <span>{t('header.credits')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('new-project')}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-sm font-medium text-white hover:opacity-95 transition-opacity flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t('dashboard.createCta')}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handlePromptSubmit} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={t('dashboard.promptPlaceholder')}
              className="flex-1 h-12 px-4 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA] placeholder-[#A1A8B5]/60 focus:outline-none focus:border-[#8B5CF6]"
            />
            <button
              type="submit"
              className="h-12 px-6 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4DFF] text-sm font-medium text-white transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t('dashboard.generateBtn')}</span>
            </button>
          </div>

          <div className="pt-2">
            <p className="text-xs font-medium text-[#A1A8B5] mb-2.5">{t('dashboard.quickModes')}</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_MODES.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      if (m.screen === 'generator') {
                        setGeneratorPresetMode(m.id);
                      }
                      navigate(m.screen);
                    }}
                    className="px-3 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6]/60 hover:bg-[#202531] text-xs font-medium text-[#F5F7FA] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </section>

      {/* Recent Projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#F5F7FA]">
            {t('dashboard.recentProjects')}
          </h2>
          <button
            type="button"
            onClick={() => navigate('projects')}
            className="text-xs font-medium text-[#4389FF] hover:underline flex items-center gap-1 whitespace-nowrap"
          >
            <span>Ver todos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-8 text-center">
            <FolderOpen className="w-8 h-8 text-[#A1A8B5] mx-auto mb-2" />
            <p className="text-sm text-[#F5F7FA] font-medium">Nenhum projeto criado ainda</p>
            <p className="text-xs text-[#A1A8B5] mt-1 mb-4">
              Comece descrevendo uma ideia acima ou escolha um template pronto.
            </p>
            <button
              type="button"
              onClick={() => navigate('generator')}
              className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-xs font-medium text-white"
            >
              Abrir Gerador de Vídeos
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.slice(0, 3).map((proj) => (
              <div
                key={proj.id}
                className="rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden flex flex-col hover:border-[#3B4254] transition-colors"
              >
                <div className="aspect-video bg-[#171B24] relative overflow-hidden">
                  {proj.thumbnailUrl ? (
                    <img
                      src={proj.thumbnailUrl}
                      alt={proj.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#A1A8B5]">
                      <Film className="w-8 h-8" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 start-3 end-3 flex items-center justify-between text-xs text-[#F5F7FA]">
                    <span className="font-mono-tabular">
                      {proj.aspectRatio} · {proj.durationSec}s · {proj.resolution}
                    </span>
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F5F7FA] truncate">{proj.name}</h3>
                    <p className="text-xs text-[#A1A8B5] mt-1 line-clamp-2">{proj.description}</p>
                    <p className="text-[11px] text-[#A1A8B5] mt-2">
                      {proj.style} · {proj.clips.length} elementos
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openProjectInEditor(proj)}
                    className="w-full py-2 px-3 rounded-lg bg-[#171B24] hover:bg-[#202531] border border-[#292F3B] text-xs font-medium text-[#F5F7FA] flex items-center justify-center gap-2 transition-colors"
                  >
                    <Scissors className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    <span>{t('dashboard.openEditor')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Popular Templates */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#F5F7FA]">
            {t('dashboard.popularTemplates')}
          </h2>
          <button
            type="button"
            onClick={() => navigate('templates')}
            className="text-xs font-medium text-[#4389FF] hover:underline flex items-center gap-1 whitespace-nowrap"
          >
            <span>Explorar templates</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {VIDEO_TEMPLATES.slice(0, 3).map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden flex flex-col"
            >
              <div className="aspect-video bg-[#171B24] relative overflow-hidden">
                <img
                  src={tpl.thumbnail}
                  alt={tpl.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <span className="absolute bottom-2.5 start-3 text-xs font-mono-tabular text-[#F5F7FA]">
                  {tpl.category} · {tpl.aspectRatio} · {tpl.durationSec}s
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F7FA]">{tpl.name}</h3>
                  <p className="text-xs text-[#A1A8B5] mt-1">{tpl.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleUseTemplate(tpl.id)}
                  className="w-full py-2 px-3 rounded-lg bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 border border-[#8B5CF6]/40 text-xs font-medium text-[#F5F7FA] flex items-center justify-center gap-2 transition-colors"
                >
                  <Play className="w-3.5 h-3.5 text-[#8B5CF6]" />
                  <span>Usar template</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* AI Suggestions + Library & History Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F5F7FA]">
              {t('dashboard.aiSuggestions')}
            </h2>
            <span className="text-xs text-[#A1A8B5]">Clique para testar no gerador</span>
          </div>
          <div className="space-y-2.5">
            {AI_SUGGESTIONS.map((s) => (
              <button
                key={s.title}
                type="button"
                onClick={() => {
                  setGeneratorPresetPrompt(s.prompt);
                  setGeneratorPresetMode('text-to-video');
                  navigate('generator');
                }}
                className="w-full p-3.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6]/60 text-start transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#F5F7FA]">{s.title}</p>
                  <span className="text-[11px] font-mono-tabular text-[#38D9F5] shrink-0">{s.meta}</span>
                </div>
                <p className="text-xs text-[#A1A8B5] mt-1 line-clamp-2">{s.prompt}</p>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F5F7FA]">
              Biblioteca & Histórico de Produção
            </h2>
            <button
              type="button"
              onClick={() => navigate('library')}
              className="text-xs text-[#4389FF] hover:underline"
            >
              Ver biblioteca
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {SYSTEM_MEDIA_ASSETS.slice(0, 3).map((asset) => (
              <button
                key={asset.id}
                type="button"
                onClick={() => navigate('library')}
                className="rounded-lg bg-[#171B24] border border-[#292F3B] overflow-hidden text-start group"
              >
                <div className="aspect-video bg-[#0B0D12] overflow-hidden">
                  <img
                    src={asset.url}
                    alt={asset.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <p className="p-2 text-[11px] text-[#F5F7FA] truncate">{asset.name}</p>
              </button>
            ))}
          </div>
          <div className="pt-2 border-t border-[#292F3B]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#A1A8B5]">Gerações recentes</span>
              <button
                type="button"
                onClick={() => navigate('history')}
                className="text-[11px] text-[#4389FF] hover:underline"
              >
                Histórico completo
              </button>
            </div>
            {historyEntries.length === 0 ? (
              <p className="text-xs text-[#A1A8B5]">
                Suas gerações de roteiro, narração e vídeo aparecerão aqui.
              </p>
            ) : (
              <div className="space-y-1.5">
                {historyEntries.slice(0, 3).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-[#292F3B]/50 last:border-none"
                  >
                    <span className="text-[#F5F7FA] truncate max-w-[70%]">{h.outputSummary}</span>
                    <span className="font-mono-tabular text-[11px] text-[#A1A8B5]">
                      -{h.creditsUsed} cr
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

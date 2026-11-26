import React, { useMemo, useState } from 'react';
import {
  Archive,
  Cloud,
  Copy,
  Download,
  Edit3,
  Film,
  FolderOpen,
  Heart,
  Play,
  Plus,
  Scissors,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  MEDIA_LIBRARY_CATEGORIES,
  SYSTEM_MEDIA_ASSETS,
  TEMPLATE_CATEGORIES,
  VIDEO_TEMPLATES,
  type VideoTemplateDef,
} from '../data/catalog';
import type { AspectRatio, MediaAsset, ProjectStatus, VideoProject, VideoResolution } from '../types/studio';
import { buildProjectFromScenes, buildProjectFromTemplate } from '../utils/projectBuilder';

export function NewProjectPage() {
  const { user, saveProject, openProjectInEditor, navigate, notify } = useStudio();
  const [name, setName] = useState('Novo Projeto Audiovisual');
  const [description, setDescription] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [resolution, setResolution] = useState<VideoResolution>('1080p');
  const [fps, setFps] = useState<24 | 25 | 30 | 50 | 60>(30);
  const [style, setStyle] = useState('Motion Graphics');

  const handleCreateBlank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const project = buildProjectFromScenes({
      userId: user.id,
      name: name.trim() || 'Novo Projeto',
      description: description.trim() || 'Projeto criado manualmente para edição.',
      aspectRatio,
      resolution,
      fps,
      style,
      modelId: 'alfonsio-motion-engine',
      scenes: [
        {
          id: `scn_init_${Date.now()}`,
          order: 1,
          title: 'Cena 1',
          durationSec: 6,
          visualPrompt: description.trim() || 'Cena inicial em branco',
          narrationText: '',
          subtitleText: name.trim() || 'Cena Inicial',
          cameraMovement: 'static',
          transition: 'fade',
          accentColor: '#8B5CF6',
          bgColor: '#0B0D12',
          mediaType: 'none',
          motionPreset: 'fade-in',
        },
      ],
    });
    const saved = await saveProject(project);
    notify('Projeto criado', 'Timeline pronta para edição manual.', 'success');
    openProjectInEditor(saved || project);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Criar Novo Projeto</h1>
        <p className="text-sm text-[#A1A8B5] mt-1">
          Configure os parâmetros técnicos para iniciar no Editor Profissional ou gere automaticamente com IA.
        </p>
      </div>

      <form
        onSubmit={handleCreateBlank}
        className="rounded-xl bg-[#11141B] border border-[#292F3B] p-6 space-y-4"
      >
        <div>
          <label className="block text-xs text-[#A1A8B5] mb-1.5">Nome do projeto</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full h-10 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA]"
          />
        </div>

        <div>
          <label className="block text-xs text-[#A1A8B5] mb-1.5">Descrição (opcional)</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#A1A8B5] mb-1.5">Proporção</label>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
              className="w-full h-10 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
            >
              <option value="16:9">16:9 · YouTube</option>
              <option value="9:16">9:16 · Reels / TikTok</option>
              <option value="1:1">1:1 · Quadrado</option>
              <option value="4:5">4:5 · Instagram</option>
              <option value="21:9">21:9 · Cinematográfico</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#A1A8B5] mb-1.5">Resolução</label>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as VideoResolution)}
              className="w-full h-10 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
            >
              <option value="720p">720p HD</option>
              <option value="1080p">1080p Full HD</option>
              <option value="1440p">1440p QHD</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#A1A8B5] mb-1.5">Taxa de quadros</label>
            <select
              value={fps}
              onChange={(e) => setFps(Number(e.target.value) as 24 | 25 | 30 | 50 | 60)}
              className="w-full h-10 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
            >
              <option value={24}>24 FPS</option>
              <option value={30}>30 FPS</option>
              <option value={60}>60 FPS</option>
            </select>
          </div>
        </div>

        <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('generator')}
            className="px-4 py-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-xs font-medium text-[#F5F7FA] flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
            <span>Criar com IA a partir de texto</span>
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white flex items-center gap-2"
          >
            <Scissors className="w-4 h-4" />
            <span>Abrir Timeline em Branco</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export function ProjectsPage() {
  const {
    projects,
    searchQuery,
    openProjectInEditor,
    saveProject,
    deleteProject,
    setExportModalOpen,
    setActiveProject,
    navigate,
    notify,
  } = useStudio();

  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (
        searchQuery.trim() &&
        !p.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !p.description.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [projects, statusFilter, searchQuery]);

  const handleDuplicate = async (p: VideoProject) => {
    const copy: VideoProject = {
      ...structuredClone(p),
      id: `prj_${Date.now()}`,
      name: `${p.name} (Cópia)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveProject(copy);
    notify('Projeto duplicado', `${copy.name} criado.`, 'success');
  };

  const handleArchive = async (p: VideoProject) => {
    await saveProject({
      ...p,
      status: p.status === 'archived' ? 'completed' : 'archived',
    });
  };

  const handleRenameSubmit = async (p: VideoProject) => {
    if (renameText.trim()) {
      await saveProject({ ...p, name: renameText.trim() });
    }
    setRenamingId(null);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Meus Projetos</h1>
          <p className="text-sm text-[#A1A8B5] mt-0.5">
            Retome exatamente de onde parou, duplique versões ou exporte em alta qualidade.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('new-project')}
          className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-xs font-medium text-white flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Projeto</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: 'Todos' },
            { id: 'draft', label: 'Em andamento' },
            { id: 'completed', label: 'Concluídos' },
            { id: 'archived', label: 'Arquivados' },
          ] as const
        ).map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setStatusFilter(st.id)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
              statusFilter === st.id
                ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                : 'bg-[#11141B] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]'
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-12 text-center space-y-3">
          <FolderOpen className="w-9 h-9 text-[#A1A8B5] mx-auto" />
          <p className="text-sm font-medium text-[#F5F7FA]">Nenhum projeto encontrado</p>
          <button
            type="button"
            onClick={() => navigate('generator')}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-xs font-medium text-white"
          >
            Gerar primeiro vídeo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden flex flex-col"
            >
              <div className="aspect-video bg-[#171B24] relative overflow-hidden">
                {p.thumbnailUrl ? (
                  <img
                    src={p.thumbnailUrl}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Film className="w-8 h-8 text-[#A1A8B5]" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <span className="absolute bottom-2.5 start-3 text-xs font-mono-tabular text-[#F5F7FA]">
                  {p.aspectRatio} · {p.durationSec}s · {p.status}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  {renamingId === p.id ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        className="flex-1 h-8 px-2 rounded bg-[#171B24] border border-[#8B5CF6] text-xs text-[#F5F7FA]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRenameSubmit(p)}
                        className="px-2.5 rounded bg-[#8B5CF6] text-xs text-white"
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <h3 className="text-sm font-semibold text-[#F5F7FA] truncate">{p.name}</h3>
                  )}
                  <p className="text-xs text-[#A1A8B5] mt-1 line-clamp-2">{p.description}</p>
                  <p className="text-[11px] font-mono-tabular text-[#A1A8B5] mt-2">
                    Editado em {new Date(p.updatedAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#292F3B]">
                  <button
                    type="button"
                    onClick={() => openProjectInEditor(p)}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#171B24] hover:bg-[#202531] border border-[#292F3B] text-xs font-medium text-[#F5F7FA] flex items-center justify-center gap-1.5"
                  >
                    <Scissors className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    <span>Abrir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveProject(p, false);
                      setExportModalOpen(true);
                    }}
                    title="Exportar"
                    className="p-2 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-[#38D9F5]"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(p.id);
                      setRenameText(p.name);
                    }}
                    title="Renomear"
                    className="p-2 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDuplicate(p)}
                    title="Duplicar"
                    className="p-2 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleArchive(p)}
                    title="Arquivar"
                    className="p-2 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-amber-300"
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteProject(p.id)}
                    title="Excluir"
                    className="p-2 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TemplatesPage() {
  const { user, saveProject, openProjectInEditor, notify } = useStudio();
  const [category, setCategory] = useState('Todos');
  const [previewTpl, setPreviewTpl] = useState<VideoTemplateDef | null>(null);

  const filtered = VIDEO_TEMPLATES.filter((t) => category === 'Todos' || t.category === category);

  const useTemplate = async (tpl: VideoTemplateDef) => {
    if (!user) return;
    const project = buildProjectFromTemplate(user.id, tpl);
    const saved = await saveProject(project);
    notify('Template aplicado', `"${tpl.name}" pronto para personalização.`, 'success');
    openProjectInEditor(saved || project);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Template Studio</h1>
        <p className="text-sm text-[#A1A8B5] mt-0.5">
          Estruturas prontas com cenas, legendas e transições configuradas para redes sociais, marketing e empresas.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TEMPLATE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg border text-xs transition-colors ${
              category === cat
                ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA] font-medium'
                : 'bg-[#11141B] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((tpl) => (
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
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
              <div className="absolute bottom-2.5 start-3 end-3 flex items-center justify-between text-xs text-[#F5F7FA]">
                <span>{tpl.category}</span>
                <span className="font-mono-tabular">
                  {tpl.aspectRatio} · {tpl.durationSec}s
                </span>
              </div>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F5F7FA]">{tpl.name}</h3>
                <p className="text-xs text-[#A1A8B5] mt-1">{tpl.description}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewTpl(tpl)}
                  className="px-3 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA] hover:bg-[#202531]"
                >
                  Pré-visualizar
                </button>
                <button
                  type="button"
                  onClick={() => void useTemplate(tpl)}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4DFF] text-xs font-medium text-white flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Usar template</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {previewTpl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-xl rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#F5F7FA]">{previewTpl.name}</h2>
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                className="text-xs text-[#A1A8B5] hover:text-[#F5F7FA]"
              >
                Fechar
              </button>
            </div>
            <div className="space-y-2">
              {previewTpl.scenes.map((sc, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] flex items-center gap-3 text-xs"
                >
                  <img
                    src={sc.imageUrl}
                    alt={sc.title}
                    className="w-16 h-10 object-cover rounded shrink-0"
                  />
                  <div>
                    <p className="font-semibold text-[#F5F7FA]">
                      Cena {idx + 1}: {sc.title} ({sc.durationSec}s)
                    </p>
                    <p className="text-[#A1A8B5]">{sc.subtitle}</p>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const target = previewTpl;
                setPreviewTpl(null);
                void useTemplate(target);
              }}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white"
            >
              Criar Projeto com este Template
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function MediaLibraryPage() {
  const { userAssets, refreshAssets, apiFetch, notify, openDriveImportModal, openDriveSaveModal } =
    useStudio();
  const [category, setCategory] = useState('Todos');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [query, setQuery] = useState('');

  const allAssets: MediaAsset[] = [...userAssets, ...SYSTEM_MEDIA_ASSETS];

  const filtered = allAssets.filter((a) => {
    if (category !== 'Todos' && a.category !== category) return false;
    if (onlyFavorites && !a.favorite) return false;
    if (query.trim() && !a.name.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const type = file.type.startsWith('audio/')
        ? 'audio'
        : file.type.startsWith('video/')
          ? 'video'
          : 'image';
      try {
        await apiFetch('/api/assets', {
          method: 'POST',
          body: JSON.stringify({
            name: file.name,
            category: type === 'audio' ? 'Áudios' : type === 'video' ? 'Vídeos' : 'Imagens',
            type,
            dataUrl: reader.result,
          }),
        });
        await refreshAssets();
        notify('Arquivo importado', `${file.name} adicionado à sua biblioteca.`, 'success');
      } catch (err) {
        notify('Erro no upload', err instanceof Error ? err.message : 'Falha ao importar.', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleFav = async (asset: MediaAsset) => {
    if (asset.source === 'system') return;
    await apiFetch(`/api/assets/${asset.id}/favorite`, { method: 'PATCH' });
    await refreshAssets();
  };

  const removeAsset = async (id: string) => {
    await apiFetch(`/api/assets/${id}`, { method: 'DELETE' });
    await refreshAssets();
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Biblioteca de Mídia & Recursos</h1>
          <p className="text-sm text-[#A1A8B5] mt-0.5">
            Explore recursos organizados em 20 categorias ou importe seus próprios arquivos de vídeo, imagem e áudio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => openDriveImportModal()}
            className="px-4 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#4389FF] text-xs font-medium text-[#F5F7FA] flex items-center gap-2"
          >
            <Cloud className="w-4 h-4 text-[#4389FF]" />
            <span>Importar do Google Drive</span>
          </button>
          <label className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4DFF] text-xs font-medium text-white flex items-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>Importar arquivo</span>
            <input type="file" accept="image/*,audio/*,video/*" onChange={handleUpload} className="hidden" />
          </label>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#A1A8B5] absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar recursos..."
            className="w-full h-9 ps-9 pe-3 rounded-lg bg-[#11141B] border border-[#292F3B] text-xs text-[#F5F7FA]"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyFavorites(!onlyFavorites)}
          className={`h-9 px-3 rounded-lg border text-xs flex items-center gap-2 ${
            onlyFavorites
              ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
              : 'bg-[#11141B] border-[#292F3B] text-[#A1A8B5]'
          }`}
        >
          <Heart className="w-3.5 h-3.5" />
          <span>Favoritos</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {MEDIA_LIBRARY_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-2.5 py-1 rounded-md border text-[11px] ${
              category === cat
                ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                : 'bg-[#11141B] border-[#292F3B] text-[#A1A8B5]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-10 text-center text-xs text-[#A1A8B5]">
          Nenhum recurso encontrado nesta categoria. Importe arquivos acima para adicioná-los aqui.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((asset) => (
            <div
              key={asset.id}
              className="rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden flex flex-col"
            >
              <div className="aspect-video bg-[#171B24] overflow-hidden flex items-center justify-center">
                {asset.type === 'image' ? (
                  <img
                    src={asset.url}
                    alt={asset.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : asset.type === 'audio' ? (
                  <audio controls src={asset.url} className="w-full px-2" />
                ) : (
                  <video controls src={asset.url} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#F5F7FA] truncate">{asset.name}</p>
                  <p className="text-[11px] text-[#A1A8B5] truncate">{asset.category}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      openDriveSaveModal({
                        name: asset.name,
                        mimeType:
                          asset.type === 'video'
                            ? 'video/mp4'
                            : asset.type === 'audio'
                              ? 'audio/wav'
                              : 'image/png',
                        urlOrDataUrl: asset.url,
                      })
                    }
                    className="p-1 text-[#A1A8B5] hover:text-[#4389FF]"
                    aria-label="Salvar no Google Drive"
                    title="Salvar no Google Drive"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                  </button>
                  {asset.source !== 'system' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void toggleFav(asset)}
                        className="p-1 text-[#A1A8B5] hover:text-[#8B5CF6]"
                        aria-label="Favoritar"
                      >
                        <Heart className={`w-3.5 h-3.5 ${asset.favorite ? 'fill-[#8B5CF6] text-[#8B5CF6]' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeAsset(asset.id)}
                        className="p-1 text-[#A1A8B5] hover:text-red-400"
                        aria-label="Remover"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function HistoryPage() {
  const { historyEntries, renderJobs, openDriveSaveModal } = useStudio();

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Histórico de Gerações & Exportações</h1>
        <p className="text-sm text-[#A1A8B5] mt-0.5">
          Registro de execuções de IA e arquivos renderizados disponíveis para download.
        </p>
      </div>

      <section className="rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#292F3B] font-semibold text-sm text-[#F5F7FA]">
          Exportações de Vídeo (FFmpeg)
        </div>
        {renderJobs.length === 0 ? (
          <p className="p-6 text-xs text-[#A1A8B5]">Nenhuma exportação realizada ainda.</p>
        ) : (
          <div className="divide-y divide-[#292F3B]">
            {renderJobs.map((job) => (
              <div key={job.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#F5F7FA]">
                    {job.projectName} · {job.format.toUpperCase()} ({job.resolution})
                  </p>
                  <p className="text-[#A1A8B5] mt-0.5">
                    {job.stage} · {new Date(job.createdAt).toLocaleString()}
                  </p>
                </div>
                {job.status === 'completed' && job.downloadUrl ? (
                  <div className="flex items-center gap-2">
                    <a
                      href={job.downloadUrl}
                      download={`${job.filename}.${job.format}`}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Baixar</span>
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
                      className="px-3 py-1.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#4389FF] text-[#F5F7FA] font-medium flex items-center gap-1.5"
                    >
                      <Cloud className="w-3.5 h-3.5 text-[#4389FF]" />
                      <span>Drive</span>
                    </button>
                  </div>
                ) : (
                  <span className="font-mono-tabular text-[#A1A8B5]">{job.status}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#292F3B] font-semibold text-sm text-[#F5F7FA]">
          Registro de Gerações de IA
        </div>
        {historyEntries.length === 0 ? (
          <p className="p-6 text-xs text-[#A1A8B5]">Nenhuma geração registrada ainda.</p>
        ) : (
          <div className="divide-y divide-[#292F3B]">
            {historyEntries.map((h) => (
              <div key={h.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#F5F7FA] truncate">{h.outputSummary}</p>
                  <p className="text-[#A1A8B5] truncate mt-0.5">{h.prompt}</p>
                </div>
                <div className="text-end shrink-0 font-mono-tabular">
                  <p className="text-[#38D9F5]">-{h.creditsUsed} cr</p>
                  <p className="text-[11px] text-[#A1A8B5]">{h.modelId}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

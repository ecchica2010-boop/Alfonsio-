import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  ExternalLink,
  FileAudio,
  FileImage,
  FileVideo,
  FolderOpen,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  deleteDriveFile,
  downloadDriveFileAsDataUrl,
  DriveTokenExpiredError,
  findDriveFilesByName,
  listDriveMediaFiles,
  resolveStudioUrlToBlob,
  uploadBlobToDrive,
} from '../services/googleDrive';
import type { DriveFileItem, MediaAsset } from '../types/studio';

function formatBytes(sizeStr?: string): string {
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GoogleDriveModal() {
  const {
    driveModal,
    closeDriveModal,
    driveToken,
    driveUser,
    driveConnecting,
    connectDrive,
    disconnectDrive,
    clearDriveSession,
    apiFetch,
    refreshAssets,
    notify,
  } = useStudio();

  const [mediaKind, setMediaKind] = useState<'all' | 'video' | 'image' | 'audio'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<DriveFileItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Save mode state
  const [uploadName, setUploadName] = useState('');
  const [savingToDrive, setSavingToDrive] = useState(false);
  const [duplicateMatch, setDuplicateMatch] = useState<DriveFileItem | null>(null);
  const [savedFileResult, setSavedFileResult] = useState<DriveFileItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (driveModal.open) {
      setErrorMsg(null);
      setDuplicateMatch(null);
      setSavedFileResult(null);
      setConfirmDeleteFile(null);
      if (driveModal.mode === 'save' && driveModal.savePayload) {
        setUploadName(driveModal.savePayload.name);
      }
    }
  }, [driveModal]);

  const fetchFiles = useCallback(async () => {
    if (!driveToken || driveModal.mode !== 'import') return;
    setLoadingFiles(true);
    setErrorMsg(null);
    try {
      const items = await listDriveMediaFiles(driveToken, {
        query: searchTerm,
        mediaKind,
      });
      setFiles(items);
    } catch (err) {
      if (err instanceof DriveTokenExpiredError) {
        clearDriveSession();
      }
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao listar arquivos do Google Drive.');
    } finally {
      setLoadingFiles(false);
    }
  }, [driveToken, driveModal.mode, searchTerm, mediaKind, clearDriveSession]);

  useEffect(() => {
    if (driveModal.open && driveModal.mode === 'import' && driveToken) {
      void fetchFiles();
    }
  }, [driveModal.open, driveModal.mode, driveToken, mediaKind, fetchFiles]);

  if (!driveModal.open) return null;

  const handleImportFile = async (item: DriveFileItem) => {
    if (!driveToken) return;
    setImportingId(item.id);
    setErrorMsg(null);
    try {
      const { dataUrl, mimeType } = await downloadDriveFileAsDataUrl(
        driveToken,
        item.id,
        item.mimeType
      );
      const assetType = mimeType.startsWith('video/')
        ? 'video'
        : mimeType.startsWith('audio/')
          ? 'audio'
          : 'image';
      const category =
        assetType === 'video' ? 'Vídeos' : assetType === 'audio' ? 'Áudios' : 'Imagens';

      const res = await apiFetch<{ asset: MediaAsset }>('/api/assets', {
        method: 'POST',
        body: JSON.stringify({
          name: item.name,
          category,
          type: assetType,
          dataUrl,
        }),
      });
      await refreshAssets();
      notify('Importado do Google Drive', `"${item.name}" está disponível no estúdio.`, 'success');
      if (driveModal.onImported) {
        driveModal.onImported(res.asset);
      }
      closeDriveModal();
    } catch (err) {
      if (err instanceof DriveTokenExpiredError) clearDriveSession();
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao importar arquivo do Drive.');
    } finally {
      setImportingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!driveToken || !confirmDeleteFile) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deleteDriveFile(driveToken, confirmDeleteFile.id);
      setFiles((prev) => prev.filter((f) => f.id !== confirmDeleteFile.id));
      notify('Arquivo excluído do Drive', `"${confirmDeleteFile.name}" foi removido.`, 'info');
      setConfirmDeleteFile(null);
    } catch (err) {
      if (err instanceof DriveTokenExpiredError) clearDriveSession();
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao excluir do Drive.');
    } finally {
      setDeleting(false);
    }
  };

  const executeSaveToDrive = async (overwriteId?: string) => {
    if (!driveToken || !driveModal.savePayload) return;
    const cleanName = uploadName.trim() || driveModal.savePayload.name;
    setSavingToDrive(true);
    setErrorMsg(null);
    try {
      if (!overwriteId && !duplicateMatch) {
        const existing = await findDriveFilesByName(driveToken, cleanName);
        if (existing.length > 0) {
          setDuplicateMatch(existing[0]);
          setSavingToDrive(false);
          return;
        }
      }

      const { blob, mimeType } = await resolveStudioUrlToBlob(
        driveModal.savePayload.urlOrDataUrl,
        driveModal.savePayload.mimeType
      );
      const uploaded = await uploadBlobToDrive(driveToken, {
        name: cleanName,
        mimeType,
        blob,
        existingFileId: overwriteId,
      });
      setDuplicateMatch(null);
      setSavedFileResult(uploaded);
      notify('Salvo no Google Drive', `"${uploaded.name}" enviado para sua conta.`, 'success');
    } catch (err) {
      if (err instanceof DriveTokenExpiredError) clearDriveSession();
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar para o Google Drive.');
    } finally {
      setSavingToDrive(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-2xl rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#292F3B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-[#4389FF]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#F5F7FA]">
                {driveModal.mode === 'save'
                  ? 'Salvar Arquivo no Google Drive'
                  : 'Importar Mídia do Google Drive'}
              </h2>
              {driveUser?.email && (
                <p className="text-[11px] text-[#A1A8B5]">Conectado como {driveUser.email}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {driveToken && (
              <button
                type="button"
                onClick={() => void disconnectDrive()}
                className="px-2.5 py-1.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-[11px] text-[#A1A8B5] hover:text-red-300 flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Desconectar</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeDriveModal}
              className="p-1.5 rounded-lg text-[#A1A8B5] hover:text-[#F5F7FA] hover:bg-[#171B24]"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {!driveToken ? (
            <div className="py-8 px-4 text-center space-y-4 rounded-xl bg-[#171B24] border border-[#292F3B]">
              <FolderOpen className="w-10 h-10 text-[#4389FF] mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <p className="text-sm font-semibold text-[#F5F7FA]">
                  Conecte sua conta Google Drive
                </p>
                <p className="text-xs text-[#A1A8B5]">
                  Com sua permissão, você poderá importar vídeos, imagens e áudios do seu Google Drive para a timeline e salvar suas exportações diretamente na nuvem.
                </p>
              </div>
              <button
                type="button"
                disabled={driveConnecting}
                onClick={() => void connectDrive()}
                className="inline-flex items-center gap-3 px-4 py-2.5 rounded-lg bg-white text-[#1F1F1F] hover:bg-[#F3F4F6] text-xs font-semibold shadow-sm transition-colors disabled:opacity-60 mx-auto"
              >
                {driveConnecting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
                ) : (
                  <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>{driveConnecting ? 'Conectando...' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : driveModal.mode === 'import' ? (
            <>
              <div className="flex flex-col sm:flex-row gap-2">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void fetchFiles();
                  }}
                  className="relative flex-1"
                >
                  <Search className="w-4 h-4 text-[#A1A8B5] absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar arquivos no Drive..."
                    className="w-full h-9 ps-9 pe-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
                  />
                </form>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Todos' },
                      { id: 'video', label: 'Vídeos' },
                      { id: 'image', label: 'Imagens' },
                      { id: 'audio', label: 'Áudios' },
                    ] as const
                  ).map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => setMediaKind(k.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs ${
                        mediaKind === k.id
                          ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                          : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5]'
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void fetchFiles()}
                    className="p-2 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]"
                    title="Atualizar lista"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {confirmDeleteFile && (
                <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/40 space-y-2.5 text-xs">
                  <div className="flex items-start gap-2 text-red-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                    <div>
                      <p className="font-semibold">Confirmar exclusão permanente no Google Drive</p>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        Deseja excluir o arquivo "{confirmDeleteFile.name}" diretamente da sua conta do Google Drive? Esta ação não pode ser desfeita pelo estúdio.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFile(null)}
                      className="px-3 py-1.5 rounded bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleConfirmDelete()}
                      className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white font-medium"
                    >
                      {deleting ? 'Excluindo...' : 'Confirmar exclusão'}
                    </button>
                  </div>
                </div>
              )}

              {loadingFiles ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#A1A8B5]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#4389FF]" />
                  <span>Carregando arquivos de mídia do Google Drive...</span>
                </div>
              ) : files.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#A1A8B5] bg-[#171B24] rounded-lg border border-[#292F3B]">
                  Nenhum arquivo de vídeo, imagem ou áudio encontrado com esse filtro.
                </div>
              ) : (
                <div className="space-y-2 max-h-[360px] overflow-y-auto pe-1">
                  {files.map((item) => {
                    const isVid = item.mimeType.startsWith('video/');
                    const isAud = item.mimeType.startsWith('audio/');
                    const Icon = isVid ? FileVideo : isAud ? FileAudio : FileImage;
                    const busy = importingId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {item.thumbnailLink ? (
                            <img
                              src={item.thumbnailLink}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-12 h-9 rounded object-cover bg-[#0B0D12] shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-9 rounded bg-[#0B0D12] flex items-center justify-center shrink-0">
                              <Icon className="w-4 h-4 text-[#38D9F5]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-[#F5F7FA] truncate">{item.name}</p>
                            <p className="text-[11px] text-[#A1A8B5] font-mono-tabular truncate">
                              {item.mimeType} {formatBytes(item.size) ? `· ${formatBytes(item.size)}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleImportFile(item)}
                            className="px-3 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4DFF] text-white font-medium flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {busy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>{busy ? 'Importando...' : 'Importar'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteFile(item)}
                            className="p-1.5 rounded-lg border border-[#292F3B] text-[#A1A8B5] hover:text-red-400"
                            title="Excluir do Google Drive"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[#A1A8B5] mb-1.5">Nome do arquivo no Google Drive</label>
                <input
                  type="text"
                  value={uploadName}
                  onChange={(e) => {
                    setUploadName(e.target.value);
                    setDuplicateMatch(null);
                  }}
                  className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA]"
                />
              </div>

              {duplicateMatch && (
                <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/40 space-y-2.5">
                  <div className="flex items-start gap-2 text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                    <div>
                      <p className="font-semibold">Arquivo existente detectado no Google Drive</p>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        Já existe "{duplicateMatch.name}" na sua conta. Confirme se deseja substituir o conteúdo existente ou criar uma nova cópia.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDuplicateMatch(null)}
                      className="px-3 py-1.5 rounded bg-[#171B24] border border-[#292F3B] text-[#A1A8B5]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={savingToDrive}
                      onClick={() => void executeSaveToDrive(undefined)}
                      className="px-3 py-1.5 rounded bg-[#202531] border border-[#4389FF] text-[#F5F7FA]"
                    >
                      Criar novo arquivo
                    </button>
                    <button
                      type="button"
                      disabled={savingToDrive}
                      onClick={() => void executeSaveToDrive(duplicateMatch.id)}
                      className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-medium"
                    >
                      Substituir existente
                    </button>
                  </div>
                </div>
              )}

              {savedFileResult ? (
                <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <div>
                      <p className="font-semibold">{savedFileResult.name}</p>
                      <p className="text-[11px] opacity-85">Enviado com sucesso ao Google Drive.</p>
                    </div>
                  </div>
                  {savedFileResult.webViewLink && (
                    <a
                      href={savedFileResult.webViewLink}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium inline-flex items-center gap-1.5 self-start"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir no Drive</span>
                    </a>
                  )}
                </div>
              ) : (
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeDriveModal}
                    className="px-4 py-2 rounded-lg border border-[#292F3B] text-[#A1A8B5]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={savingToDrive || !uploadName.trim()}
                    onClick={() => void executeSaveToDrive()}
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-white font-medium flex items-center gap-2 disabled:opacity-50"
                  >
                    {savingToDrive ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Cloud className="w-4 h-4" />
                    )}
                    <span>{savingToDrive ? 'Enviando...' : 'Enviar para o Drive'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

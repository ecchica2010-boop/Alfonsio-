import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getLanguageDir, translate } from '../i18n/translations';
import type {
  AvatarItem,
  CreditTransaction,
  CustomVoiceRecording,
  GenerationHistoryEntry,
  GoogleDriveUser,
  LanguageCode,
  MediaAsset,
  ProviderStatus,
  RenderJob,
  ScreenId,
  UserProfile,
  VideoProject,
} from '../types/studio';
import {
  clearDriveTokenMemory,
  connectGoogleDrive,
  disconnectGoogleDrive,
  initDriveAuthListener,
} from '../services/googleDrive';

export interface DriveSavePayload {
  name: string;
  mimeType: string;
  urlOrDataUrl: string;
}

export interface DriveModalState {
  open: boolean;
  mode: 'import' | 'save';
  savePayload?: DriveSavePayload;
  onImported?: (asset: MediaAsset) => void;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'error';
  createdAt: string;
  read: boolean;
}

interface StudioContextValue {
  token: string | null;
  user: UserProfile | null;
  authLoading: boolean;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (key: string) => string;
  activeScreen: ScreenId;
  navigate: (screen: ScreenId) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  projects: VideoProject[];
  activeProject: VideoProject | null;
  setActiveProject: (project: VideoProject | null, recordUndo?: boolean) => void;
  openProjectInEditor: (project: VideoProject) => void;
  saveProject: (project: VideoProject) => Promise<VideoProject | null>;
  deleteProject: (projectId: string) => Promise<void>;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  providers: ProviderStatus[];
  userAssets: MediaAsset[];
  refreshAssets: () => Promise<void>;
  customVoices: CustomVoiceRecording[];
  refreshCustomVoices: () => Promise<void>;
  customAvatars: AvatarItem[];
  refreshCustomAvatars: () => Promise<void>;
  creditTransactions: CreditTransaction[];
  refreshCredits: () => Promise<void>;
  historyEntries: GenerationHistoryEntry[];
  renderJobs: RenderJob[];
  refreshHistory: () => Promise<void>;
  notifications: NotificationItem[];
  notify: (title: string, message: string, type?: NotificationItem['type']) => void;
  markNotificationsRead: () => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  exportModalOpen: boolean;
  setExportModalOpen: (open: boolean) => void;
  onboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;
  apiFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
  signIn: (email: string, password: string) => Promise<void>;
  registerAccount: (name: string, email: string, password: string) => Promise<void>;
  signInAsGuest: () => Promise<void>;
  signOut: () => void;
  updateProfile: (patch: Partial<Pick<UserProfile, 'name' | 'preferredLanguage' | 'role' | 'onboardingCompleted'>>) => Promise<void>;
  generatorPresetPrompt: string;
  setGeneratorPresetPrompt: (prompt: string) => void;
  generatorPresetMode: string;
  setGeneratorPresetMode: (mode: string) => void;
  driveToken: string | null;
  driveUser: GoogleDriveUser | null;
  driveConnecting: boolean;
  connectDrive: () => Promise<boolean>;
  disconnectDrive: () => Promise<void>;
  clearDriveSession: () => void;
  driveModal: DriveModalState;
  openDriveImportModal: (onImported?: (asset: MediaAsset) => void) => void;
  openDriveSaveModal: (payload: DriveSavePayload) => void;
  closeDriveModal: () => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  // Token kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [language, setLanguageState] = useState<LanguageCode>('pt-BR');
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [activeProject, setActiveProjectState] = useState<VideoProject | null>(null);
  const [undoStack, setUndoStack] = useState<VideoProject[]>([]);
  const [redoStack, setRedoStack] = useState<VideoProject[]>([]);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [userAssets, setUserAssets] = useState<MediaAsset[]>([]);
  const [customVoices, setCustomVoices] = useState<CustomVoiceRecording[]>([]);
  const [customAvatars, setCustomAvatars] = useState<AvatarItem[]>([]);
  const [creditTransactions, setCreditTransactions] = useState<CreditTransaction[]>([]);
  const [historyEntries, setHistoryEntries] = useState<GenerationHistoryEntry[]>([]);
  const [renderJobs, setRenderJobs] = useState<RenderJob[]>([]);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [generatorPresetPrompt, setGeneratorPresetPrompt] = useState('');
  const [generatorPresetMode, setGeneratorPresetMode] = useState('text-to-video');

  // Google Drive OAuth access token kept strictly in React memory (never persisted to storage)
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveUser, setDriveUser] = useState<GoogleDriveUser | null>(null);
  const [driveConnecting, setDriveConnecting] = useState(false);
  const [driveModal, setDriveModal] = useState<DriveModalState>({
    open: false,
    mode: 'import',
  });

  const autoSaveTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (title: string, message: string, type: NotificationItem['type'] = 'info') => {
      setNotifications((prev) => [
        {
          id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          message,
          type,
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  const markNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const apiFetch = useCallback(
    async <T = unknown>(url: string, init?: RequestInit): Promise<T> => {
      const headers = new Headers(init?.headers || {});
      if (!headers.has('Content-Type') && init?.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || `Erro HTTP ${res.status}`);
      }
      return data as T;
    },
    [token]
  );

  // Sync HTML lang & RTL direction
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = getLanguageDir(language);
  }, [language]);

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      setLanguageState(lang);
      if (token && user) {
        void apiFetch('/api/auth/me', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLanguage: lang }),
        }).catch(() => undefined);
      }
    },
    [token, user, apiFetch]
  );

  const t = useCallback((key: string) => translate(language, key), [language]);

  const loadWorkspaceData = useCallback(async (authToken: string) => {
    const authHeaders = { Authorization: `Bearer ${authToken}` };
    const [provRes, projRes, astRes, vocRes, avtRes, crdRes, hstRes] = await Promise.all([
      fetch('/api/providers').then((r) => r.json()),
      fetch('/api/projects', { headers: authHeaders }).then((r) => r.json()),
      fetch('/api/assets', { headers: authHeaders }).then((r) => r.json()),
      fetch('/api/voices/custom', { headers: authHeaders }).then((r) => r.json()),
      fetch('/api/avatars/custom', { headers: authHeaders }).then((r) => r.json()),
      fetch('/api/credits', { headers: authHeaders }).then((r) => r.json()),
      fetch('/api/history', { headers: authHeaders }).then((r) => r.json()),
    ]);

    if (Array.isArray(provRes.providers)) setProviders(provRes.providers);
    if (Array.isArray(projRes.projects)) {
      setProjects(projRes.projects);
      setActiveProjectState((prev) => prev || projRes.projects[0] || null);
    }
    if (Array.isArray(astRes.assets)) setUserAssets(astRes.assets);
    if (Array.isArray(vocRes.voices)) setCustomVoices(vocRes.voices);
    if (Array.isArray(avtRes.avatars)) setCustomAvatars(avtRes.avatars);
    if (Array.isArray(crdRes.transactions)) setCreditTransactions(crdRes.transactions);
    if (Array.isArray(hstRes.history)) setHistoryEntries(hstRes.history);
    if (Array.isArray(hstRes.renderJobs)) setRenderJobs(hstRes.renderJobs);
  }, []);

  // Sync Firebase Auth state to clear cached Drive token on sign out
  useEffect(() => {
    const unsubscribe = initDriveAuthListener(
      (gUser, accessToken) => {
        setDriveUser(gUser);
        setDriveToken(accessToken);
      },
      () => {
        setDriveToken(null);
        setDriveUser(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const connectDrive = useCallback(async (): Promise<boolean> => {
    setDriveConnecting(true);
    try {
      const res = await connectGoogleDrive();
      setDriveToken(res.token);
      setDriveUser(res.user);
      notify(
        'Google Drive conectado',
        `Conta ${res.user.email || res.user.displayName || 'Google'} autorizada.`,
        'success'
      );
      return true;
    } catch (err) {
      notify(
        'Falha ao conectar Google Drive',
        err instanceof Error ? err.message : 'Autorização cancelada ou bloqueada.',
        'error'
      );
      return false;
    } finally {
      setDriveConnecting(false);
    }
  }, [notify]);

  const disconnectDrive = useCallback(async () => {
    await disconnectGoogleDrive().catch(() => undefined);
    setDriveToken(null);
    setDriveUser(null);
    notify('Google Drive desconectado', 'O token de acesso em memória foi removido.', 'info');
  }, [notify]);

  const clearDriveSession = useCallback(() => {
    clearDriveTokenMemory();
    setDriveToken(null);
  }, []);

  const openDriveImportModal = useCallback((onImported?: (asset: MediaAsset) => void) => {
    setDriveModal({ open: true, mode: 'import', onImported });
  }, []);

  const openDriveSaveModal = useCallback((savePayload: DriveSavePayload) => {
    setDriveModal({ open: true, mode: 'save', savePayload });
  }, []);

  const closeDriveModal = useCallback(() => {
    setDriveModal((prev) => ({ ...prev, open: false }));
  }, []);

  // Initialize guest session on first load so studio is immediately interactive
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: 'pt-BR' }),
        });
        const data = await res.json();
        if (!cancelled && data.token && data.user) {
          setToken(data.token);
          setUser(data.user);
          await loadWorkspaceData(data.token);
        }
      } catch {
        // ignore startup failure
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadWorkspaceData]);

  const refreshAssets = useCallback(async () => {
    if (!token) return;
    const data = await apiFetch<{ assets: MediaAsset[] }>('/api/assets');
    setUserAssets(data.assets);
  }, [token, apiFetch]);

  const refreshCustomVoices = useCallback(async () => {
    if (!token) return;
    const data = await apiFetch<{ voices: CustomVoiceRecording[] }>('/api/voices/custom');
    setCustomVoices(data.voices);
  }, [token, apiFetch]);

  const refreshCustomAvatars = useCallback(async () => {
    if (!token) return;
    const data = await apiFetch<{ avatars: AvatarItem[] }>('/api/avatars/custom');
    setCustomAvatars(data.avatars);
  }, [token, apiFetch]);

  const refreshCredits = useCallback(async () => {
    if (!token) return;
    const data = await apiFetch<{ balance: number; transactions: CreditTransaction[] }>('/api/credits');
    setCreditTransactions(data.transactions);
    setUser((prev) => (prev ? { ...prev, credits: data.balance } : prev));
  }, [token, apiFetch]);

  const refreshHistory = useCallback(async () => {
    if (!token) return;
    const data = await apiFetch<{ history: GenerationHistoryEntry[]; renderJobs: RenderJob[] }>(
      '/api/history'
    );
    setHistoryEntries(data.history);
    setRenderJobs(data.renderJobs);
  }, [token, apiFetch]);

  const saveProject = useCallback(
    async (project: VideoProject): Promise<VideoProject | null> => {
      if (!token) return null;
      setSaveStatus('saving');
      try {
        const res = await apiFetch<{ project: VideoProject }>('/api/projects', {
          method: 'POST',
          body: JSON.stringify({ project }),
        });
        setProjects((prev) => {
          const exists = prev.some((p) => p.id === res.project.id);
          return exists
            ? prev.map((p) => (p.id === res.project.id ? res.project : p))
            : [res.project, ...prev];
        });
        setSaveStatus('saved');
        return res.project;
      } catch {
        setSaveStatus('error');
        return null;
      }
    },
    [token, apiFetch]
  );

  const setActiveProject = useCallback(
    (project: VideoProject | null, recordUndo = true) => {
      if (recordUndo && activeProject && project && activeProject.id === project.id) {
        setUndoStack((prev) => [...prev.slice(-29), activeProject]);
        setRedoStack([]);
      }
      setActiveProjectState(project);
      if (project) {
        setProjects((prev) => {
          const exists = prev.some((p) => p.id === project.id);
          return exists
            ? prev.map((p) => (p.id === project.id ? project : p))
            : [project, ...prev];
        });
        if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = window.setTimeout(() => {
          void saveProject(project);
        }, 700);
      }
    },
    [activeProject, saveProject]
  );

  const openProjectInEditor = useCallback((project: VideoProject) => {
    setUndoStack([]);
    setRedoStack([]);
    setActiveProjectState(project);
    setActiveScreen('editor');
  }, []);

  const deleteProject = useCallback(
    async (projectId: string) => {
      await apiFetch(`/api/projects/${projectId}`, { method: 'DELETE' });
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== projectId);
        if (activeProject?.id === projectId) {
          setActiveProjectState(next[0] || null);
        }
        return next;
      });
      notify('Projeto excluído', 'O projeto foi removido da sua área de trabalho.', 'info');
    },
    [apiFetch, activeProject, notify]
  );

  const undo = useCallback(() => {
    if (undoStack.length === 0 || !activeProject) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, activeProject]);
    setActiveProjectState(prev);
    void saveProject(prev);
  }, [undoStack, activeProject, saveProject]);

  const redo = useCallback(() => {
    if (redoStack.length === 0 || !activeProject) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, activeProject]);
    setActiveProjectState(next);
    void saveProject(next);
  }, [redoStack, activeProject, saveProject]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha no login');
      setToken(data.token);
      setUser(data.user);
      setLanguageState(data.user.preferredLanguage || 'pt-BR');
      setActiveProjectState(null);
      await loadWorkspaceData(data.token);
      setActiveScreen('dashboard');
      notify('Sessão iniciada', `Bem-vindo de volta, ${data.user.name}.`, 'success');
    },
    [loadWorkspaceData, notify]
  );

  const registerAccount = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, language }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha no cadastro');
      setToken(data.token);
      setUser(data.user);
      setActiveProjectState(null);
      await loadWorkspaceData(data.token);
      setActiveScreen('dashboard');
      setOnboardingOpen(true);
      notify('Conta criada', 'Sua conta foi criada com 250 créditos iniciais.', 'success');
    },
    [language, loadWorkspaceData, notify]
  );

  const signInAsGuest = useCallback(async () => {
    const res = await fetch('/api/auth/guest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao iniciar estúdio');
    setToken(data.token);
    setUser(data.user);
    setActiveProjectState(null);
    await loadWorkspaceData(data.token);
    setActiveScreen('dashboard');
  }, [language, loadWorkspaceData]);

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
    setProjects([]);
    setActiveProjectState(null);
    setActiveScreen('login');
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<Pick<UserProfile, 'name' | 'preferredLanguage' | 'role' | 'onboardingCompleted'>>) => {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setUser(res.user);
      if (patch.preferredLanguage) setLanguageState(patch.preferredLanguage);
    },
    [apiFetch]
  );

  const navigate = useCallback((screen: ScreenId) => {
    setActiveScreen(screen);
  }, []);

  const value = useMemo<StudioContextValue>(
    () => ({
      token,
      user,
      authLoading,
      language,
      setLanguage,
      t,
      activeScreen,
      navigate,
      sidebarCollapsed,
      setSidebarCollapsed,
      searchQuery,
      setSearchQuery,
      projects,
      activeProject,
      setActiveProject,
      openProjectInEditor,
      saveProject,
      deleteProject,
      undo,
      redo,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      saveStatus,
      providers,
      userAssets,
      refreshAssets,
      customVoices,
      refreshCustomVoices,
      customAvatars,
      refreshCustomAvatars,
      creditTransactions,
      refreshCredits,
      historyEntries,
      renderJobs,
      refreshHistory,
      notifications,
      notify,
      markNotificationsRead,
      assistantOpen,
      setAssistantOpen,
      exportModalOpen,
      setExportModalOpen,
      onboardingOpen,
      setOnboardingOpen,
      apiFetch,
      signIn,
      registerAccount,
      signInAsGuest,
      signOut,
      updateProfile,
      generatorPresetPrompt,
      setGeneratorPresetPrompt,
      generatorPresetMode,
      setGeneratorPresetMode,
      driveToken,
      driveUser,
      driveConnecting,
      connectDrive,
      disconnectDrive,
      clearDriveSession,
      driveModal,
      openDriveImportModal,
      openDriveSaveModal,
      closeDriveModal,
    }),
    [
      token,
      user,
      authLoading,
      language,
      setLanguage,
      t,
      activeScreen,
      navigate,
      sidebarCollapsed,
      searchQuery,
      projects,
      activeProject,
      setActiveProject,
      openProjectInEditor,
      saveProject,
      deleteProject,
      undo,
      redo,
      undoStack.length,
      redoStack.length,
      saveStatus,
      providers,
      userAssets,
      refreshAssets,
      customVoices,
      refreshCustomVoices,
      customAvatars,
      refreshCustomAvatars,
      creditTransactions,
      refreshCredits,
      historyEntries,
      renderJobs,
      refreshHistory,
      notifications,
      notify,
      markNotificationsRead,
      assistantOpen,
      exportModalOpen,
      onboardingOpen,
      apiFetch,
      signIn,
      registerAccount,
      signInAsGuest,
      signOut,
      updateProfile,
      generatorPresetPrompt,
      generatorPresetMode,
      driveToken,
      driveUser,
      driveConnecting,
      connectDrive,
      disconnectDrive,
      clearDriveSession,
      driveModal,
      openDriveImportModal,
      openDriveSaveModal,
      closeDriveModal,
    ]
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}

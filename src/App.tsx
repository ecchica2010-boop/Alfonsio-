/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { AIAssistantDrawer } from './components/AIAssistantDrawer';
import { AppShell } from './components/AppShell';
import { ExportModal } from './components/ExportModal';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { OnboardingModal } from './components/OnboardingModal';
import { StudioProvider, useStudio } from './context/StudioContext';
import {
  AuthPage,
  CreditsPage,
  HelpPage,
  ProfilePage,
  SettingsPage,
} from './pages/AccountPages';
import { AnimationStudioPage } from './pages/AnimationStudioPage';
import { AvatarStudioPage } from './pages/AvatarStudioPage';
import {
  HistoryPage,
  MediaLibraryPage,
  NewProjectPage,
  ProjectsPage,
  TemplatesPage,
} from './pages/CatalogPages';
import { DashboardPage } from './pages/DashboardPage';
import { ImageStudioPage } from './pages/ImageStudioPage';
import { ProfessionalEditorPage } from './pages/ProfessionalEditorPage';
import { VideoGeneratorPage } from './pages/VideoGeneratorPage';
import { VoiceStudioPage } from './pages/VoiceStudioPage';

function ToastStack() {
  const { notifications } = useStudio();
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [visibleIds, setVisibleIds] = useState<string[]>([]);

  useEffect(() => {
    const latest = notifications[0];
    if (!latest) return;
    setVisibleIds((prev) => (prev.includes(latest.id) ? prev : [latest.id, ...prev.slice(0, 2)]));
    const timer = window.setTimeout(() => {
      setDismissedIds((prev) => ({ ...prev, [latest.id]: true }));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [notifications]);

  const toasts = notifications
    .filter((n) => visibleIds.includes(n.id) && !dismissedIds[n.id])
    .slice(0, 3);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 end-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((item) => {
        const Icon =
          item.type === 'success'
            ? CheckCircle2
            : item.type === 'error'
              ? AlertCircle
              : Info;
        const iconColor =
          item.type === 'success'
            ? 'text-emerald-400'
            : item.type === 'error'
              ? 'text-red-400'
              : 'text-[#38D9F5]';
        return (
          <div
            key={item.id}
            className="pointer-events-auto rounded-xl bg-[#171B24] border border-[#292F3B] shadow-2xl p-3 flex items-start gap-2.5"
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#F5F7FA] truncate">{item.title}</p>
              <p className="text-[11px] text-[#A1A8B5] mt-0.5 leading-snug">{item.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setDismissedIds((prev) => ({ ...prev, [item.id]: true }))}
              className="p-0.5 text-[#A1A8B5] hover:text-[#F5F7FA]"
              aria-label="Fechar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function StudioViewport() {
  const { activeScreen, authLoading, user, setOnboardingOpen } = useStudio();

  useEffect(() => {
    if (activeScreen === 'onboarding') {
      setOnboardingOpen(true);
    }
  }, [activeScreen, setOnboardingOpen]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-[#F5F7FA] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#8B5CF6]" />
          <p className="text-sm text-[#A1A8B5]">Inicializando estúdio Alfonsio AI...</p>
        </div>
      </div>
    );
  }

  if (
    !user ||
    activeScreen === 'login' ||
    activeScreen === 'register' ||
    activeScreen === 'forgot-password'
  ) {
    const authMode =
      activeScreen === 'register' || activeScreen === 'forgot-password'
        ? activeScreen
        : 'login';
    return (
      <>
        <AuthPage mode={authMode} />
        <ToastStack />
      </>
    );
  }

  const renderScreen = () => {
    switch (activeScreen) {
      case 'dashboard':
      case 'onboarding':
        return <DashboardPage />;
      case 'new-project':
        return <NewProjectPage />;
      case 'generator':
        return <VideoGeneratorPage />;
      case 'images':
        return <ImageStudioPage />;
      case 'animations':
        return <AnimationStudioPage />;
      case 'avatars':
        return <AvatarStudioPage />;
      case 'voices':
        return <VoiceStudioPage />;
      case 'editor':
        return <ProfessionalEditorPage />;
      case 'library':
        return <MediaLibraryPage />;
      case 'templates':
        return <TemplatesPage />;
      case 'projects':
        return <ProjectsPage />;
      case 'history':
        return <HistoryPage />;
      case 'settings':
        return <SettingsPage />;
      case 'profile':
        return <ProfilePage />;
      case 'credits':
        return <CreditsPage />;
      case 'help':
        return <HelpPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <AppShell>
      {renderScreen()}
      <ExportModal />
      <GoogleDriveModal />
      <AIAssistantDrawer />
      <OnboardingModal />
      <ToastStack />
    </AppShell>
  );
}

export default function App() {
  return (
    <StudioProvider>
      <StudioViewport />
    </StudioProvider>
  );
}

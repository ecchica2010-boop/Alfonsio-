import React, { useState } from 'react';
import {
  Bell,
  Bot,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Coins,
  Film,
  FolderKanban,
  Globe,
  HelpCircle,
  History,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  LogIn,
  LogOut,
  Menu,
  Mic,
  PlusSquare,
  Scissors,
  Search,
  Settings,
  Sparkles,
  User,
  UserSquare2,
  X,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useStudio } from '../context/StudioContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import type { ScreenId } from '../types/studio';

interface NavItem {
  id: ScreenId;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: Home },
  { id: 'new-project', labelKey: 'nav.newProject', icon: PlusSquare },
  { id: 'generator', labelKey: 'nav.generator', icon: Film },
  { id: 'images', labelKey: 'nav.images', icon: ImageIcon },
  { id: 'animations', labelKey: 'nav.animations', icon: Sparkles },
  { id: 'avatars', labelKey: 'nav.avatars', icon: UserSquare2 },
  { id: 'voices', labelKey: 'nav.voices', icon: Mic },
  { id: 'editor', labelKey: 'nav.editor', icon: Scissors },
  { id: 'library', labelKey: 'nav.library', icon: Layers },
  { id: 'templates', labelKey: 'nav.templates', icon: LayoutTemplate },
  { id: 'projects', labelKey: 'nav.projects', icon: FolderKanban },
  { id: 'history', labelKey: 'nav.history', icon: History },
  { id: 'settings', labelKey: 'nav.settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    t,
    language,
    setLanguage,
    activeScreen,
    navigate,
    sidebarCollapsed,
    setSidebarCollapsed,
    searchQuery,
    setSearchQuery,
    notifications,
    markNotificationsRead,
    setAssistantOpen,
    setOnboardingOpen,
    signOut,
    driveToken,
    openDriveImportModal,
  } = useStudio();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleNav = (id: ScreenId) => {
    navigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#F5F7FA] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#11141B] border-e border-[#292F3B] transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-[#292F3B]">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 text-left min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] rounded-md"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#4389FF] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.2">
                <polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none" />
              </svg>
            </div>
            {!sidebarCollapsed && (
              <span className="font-display font-semibold text-base tracking-tight text-[#F5F7FA] whitespace-nowrap truncate">
                {BRAND_CONFIG.appName}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title={sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
            aria-label={sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
            className="p-1.5 rounded-md text-[#A1A8B5] hover:text-[#F5F7FA] hover:bg-[#171B24] transition-colors"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5" aria-label="Menu principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                title={sidebarCollapsed ? t(item.labelKey) : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#202531] text-[#F5F7FA] border border-[#292F3B]'
                    : 'text-[#A1A8B5] hover:text-[#F5F7FA] hover:bg-[#171B24]/70 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#8B5CF6]' : 'text-[#A1A8B5]'}`} />
                {!sidebarCollapsed && <span className="truncate">{t(item.labelKey)}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-[#292F3B] space-y-1">
          <button
            type="button"
            onClick={() => handleNav('credits')}
            title={sidebarCollapsed ? t('nav.credits') : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeScreen === 'credits'
                ? 'bg-[#202531] text-[#F5F7FA]'
                : 'text-[#A1A8B5] hover:text-[#F5F7FA] hover:bg-[#171B24]'
            }`}
          >
            <Coins className="w-4 h-4 shrink-0 text-[#38D9F5]" />
            {!sidebarCollapsed && (
              <span className="flex items-center justify-between flex-1 min-w-0">
                <span className="truncate">{t('nav.credits')}</span>
                <span className="font-mono-tabular text-xs text-[#F5F7FA]">{user?.credits ?? 0}</span>
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => handleNav('help')}
            title={sidebarCollapsed ? t('nav.help') : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeScreen === 'help'
                ? 'bg-[#202531] text-[#F5F7FA]'
                : 'text-[#A1A8B5] hover:text-[#F5F7FA] hover:bg-[#171B24]'
            }`}
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">{t('nav.help')}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-64 bg-[#11141B] border-e border-[#292F3B] flex flex-col h-full">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#292F3B]">
              <span className="font-display font-semibold text-base text-[#F5F7FA]">{BRAND_CONFIG.appName}</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-[#A1A8B5] hover:text-[#F5F7FA]"
                aria-label="Fechar menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active ? 'bg-[#202531] text-[#F5F7FA]' : 'text-[#A1A8B5] hover:bg-[#171B24]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{t(item.labelKey)}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleNav('credits')}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#A1A8B5] hover:bg-[#171B24]"
              >
                <Coins className="w-4 h-4 text-[#38D9F5]" />
                <span>{t('nav.credits')} ({user?.credits ?? 0})</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav('help')}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#A1A8B5] hover:bg-[#171B24]"
              >
                <HelpCircle className="w-4 h-4" />
                <span>{t('nav.help')}</span>
              </button>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Header Bar */}
        <header className="h-14 shrink-0 bg-[#11141B] border-b border-[#292F3B] px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0 max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ms-2 rounded-lg text-[#A1A8B5] hover:text-[#F5F7FA] hover:bg-[#171B24]"
              aria-label="Abrir navegação"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#A1A8B5] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    navigate('projects');
                  }
                }}
                placeholder={t('header.searchPlaceholder')}
                className="w-full h-9 ps-9 pe-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-sm text-[#F5F7FA] placeholder-[#A1A8B5]/60 focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openDriveImportModal()}
              className={`hidden md:flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                driveToken
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]'
              }`}
              title="Conectar ou importar mídia do Google Drive"
            >
              <Cloud className={`w-3.5 h-3.5 ${driveToken ? 'text-emerald-400' : 'text-[#4389FF]'}`} />
              <span>{driveToken ? 'Drive Conectado' : 'Google Drive'}</span>
            </button>

            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="flex items-center gap-2 h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs font-medium text-[#F5F7FA] hover:bg-[#202531] transition-colors whitespace-nowrap shrink-0"
              title="Abrir Assistente Inteligente de Produção"
            >
              <Bot className="w-4 h-4 text-[#8B5CF6]" />
              <span className="hidden sm:inline">{t('editor.assistant')}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('credits')}
              className="hidden sm:flex items-center gap-2 h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs font-medium text-[#F5F7FA] hover:bg-[#202531] transition-colors whitespace-nowrap shrink-0"
              title="Saldo de créditos"
            >
              <Coins className="w-3.5 h-3.5 text-[#38D9F5]" />
              <span className="font-mono-tabular">{user?.credits ?? 0}</span>
              <span className="text-[#A1A8B5]">{t('header.credits')}</span>
            </button>

            {/* Language Selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setLangMenuOpen(!langMenuOpen);
                  setNotifOpen(false);
                  setProfileMenuOpen(false);
                }}
                className="h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs font-medium text-[#A1A8B5] hover:text-[#F5F7FA] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                aria-label="Selecionar idioma"
              >
                <Globe className="w-3.5 h-3.5" />
                <span className="uppercase font-mono-tabular">{language}</span>
              </button>
              {langMenuOpen && (
                <div className="absolute end-0 mt-2 w-52 rounded-lg bg-[#171B24] border border-[#292F3B] shadow-xl py-1.5 z-40">
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => {
                        setLanguage(l.code);
                        setLangMenuOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-start text-xs flex items-center justify-between hover:bg-[#202531] ${
                        language === l.code ? 'text-[#8B5CF6] font-semibold' : 'text-[#F5F7FA]'
                      }`}
                    >
                      <span>{l.nativeName}</span>
                      <span className="font-mono-tabular text-[11px] text-[#A1A8B5]">{l.code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setLangMenuOpen(false);
                  setProfileMenuOpen(false);
                  markNotificationsRead();
                }}
                className="relative h-9 w-9 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA] flex items-center justify-center"
                aria-label={t('header.notifications')}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-[#8B5CF6] text-[10px] font-mono-tabular text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 rounded-lg bg-[#171B24] border border-[#292F3B] shadow-xl p-3 z-40">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#292F3B]">
                    <span className="text-xs font-semibold text-[#F5F7FA]">{t('header.notifications')}</span>
                    <button
                      type="button"
                      onClick={() => setOnboardingOpen(true)}
                      className="text-[11px] text-[#4389FF] hover:underline"
                    >
                      Tour guiado
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[#A1A8B5] py-4 text-center">Nenhuma notificação recente.</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.map((n) => (
                        <div key={n.id} className="p-2 rounded-md bg-[#11141B] border border-[#292F3B]">
                          <p className="text-xs font-medium text-[#F5F7FA]">{n.title}</p>
                          <p className="text-[11px] text-[#A1A8B5] mt-0.5">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(!profileMenuOpen);
                  setLangMenuOpen(false);
                  setNotifOpen(false);
                }}
                className="h-9 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:bg-[#202531] flex items-center gap-2 whitespace-nowrap shrink-0"
                aria-label="Menu do perfil"
              >
                <div className="w-6 h-6 rounded-md bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 flex items-center justify-center text-xs font-semibold text-[#F5F7FA]">
                  {(user?.name || 'A').slice(0, 1).toUpperCase()}
                </div>
                <span className="hidden md:inline text-xs font-medium text-[#F5F7FA] max-w-[110px] truncate">
                  {user?.name || 'Studio'}
                </span>
              </button>
              {profileMenuOpen && (
                <div className="absolute end-0 mt-2 w-56 rounded-lg bg-[#171B24] border border-[#292F3B] shadow-xl py-1.5 z-40">
                  <div className="px-3 py-2 border-b border-[#292F3B]">
                    <p className="text-xs font-semibold text-[#F5F7FA] truncate">{user?.name}</p>
                    <p className="text-[11px] text-[#A1A8B5] truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('profile');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-start text-xs text-[#F5F7FA] hover:bg-[#202531] flex items-center gap-2"
                  >
                    <User className="w-3.5 h-3.5 text-[#A1A8B5]" />
                    <span>{t('nav.profile')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('settings');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-start text-xs text-[#F5F7FA] hover:bg-[#202531] flex items-center gap-2"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#A1A8B5]" />
                    <span>{t('nav.settings')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOnboardingOpen(true);
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-start text-xs text-[#F5F7FA] hover:bg-[#202531] flex items-center gap-2"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#A1A8B5]" />
                    <span>Onboarding & Tour</span>
                  </button>
                  <div className="my-1 border-t border-[#292F3B]" />
                  {user?.isGuest ? (
                    <button
                      type="button"
                      onClick={() => {
                        navigate('login');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-start text-xs text-[#4389FF] hover:bg-[#202531] flex items-center gap-2"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{t('header.signIn')} / Criar Conta</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        signOut();
                        setProfileMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-start text-xs text-red-400 hover:bg-[#202531] flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t('header.signOut')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active Viewport */}
        <main className="flex-1 min-w-0 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Coins,
  Cpu,
  HelpCircle,
  Keyboard,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useStudio } from '../context/StudioContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import type { LanguageCode } from '../types/studio';

export function CreditsPage() {
  const { user, creditTransactions } = useStudio();

  const costTable = [
    { feature: 'Roteiro & Storyboard (Gemini 4 Hydrogen)', cost: '5 créditos' },
    { feature: 'Narração IA WAV 24kHz (Gemini 3.8 TTS)', cost: '4 créditos' },
    { feature: 'Transcrição automática de áudio', cost: '3 créditos' },
    { feature: 'Exportação MP4/WebM 720p', cost: '6 créditos' },
    { feature: 'Exportação MP4/WebM 1080p Full HD', cost: '10 créditos' },
    { feature: 'Exportação MP4/WebM 1440p QHD', cost: '15 créditos' },
    { feature: 'Geração Veo / Runway / Kling (quando conectado)', cost: '40–50 créditos' },
  ];

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="rounded-xl bg-[#11141B] border border-[#292F3B] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Créditos & Custos</h1>
          <p className="text-sm text-[#A1A8B5] mt-1">
            Estimativa transparente antes da geração e estorno automático em operações não concluídas.
          </p>
        </div>
        <div className="px-5 py-3 rounded-xl bg-[#171B24] border border-[#292F3B] flex items-center gap-3 shrink-0">
          <Coins className="w-6 h-6 text-[#38D9F5]" />
          <div>
            <p className="text-[11px] text-[#A1A8B5]">Saldo disponível</p>
            <p className="font-mono-tabular text-xl font-semibold text-[#F5F7FA]">
              {user?.credits ?? 0}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Tabela de Consumo por Recurso</h2>
          <div className="divide-y divide-[#292F3B] text-xs">
            {costTable.map((row) => (
              <div key={row.feature} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#A1A8B5]">{row.feature}</span>
                <span className="font-mono-tabular text-[#F5F7FA] shrink-0">{row.cost}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Extrato de Movimentações</h2>
          {creditTransactions.length === 0 ? (
            <p className="text-xs text-[#A1A8B5] py-6">Nenhuma movimentação registrada.</p>
          ) : (
            <div className="divide-y divide-[#292F3B] max-h-80 overflow-y-auto text-xs">
              {creditTransactions.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-[#F5F7FA]">{tx.action}</p>
                    <p className="text-[11px] text-[#A1A8B5]">
                      {new Date(tx.createdAt).toLocaleString()} · {tx.status}
                    </p>
                  </div>
                  <div className="text-end font-mono-tabular">
                    <p className={tx.amount >= 0 ? 'text-emerald-400' : 'text-[#F5F7FA]'}>
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                    </p>
                    <p className="text-[11px] text-[#A1A8B5]">Saldo: {tx.balanceAfter}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const {
    language,
    setLanguage,
    providers,
    setOnboardingOpen,
    driveToken,
    driveUser,
    driveConnecting,
    connectDrive,
    disconnectDrive,
    openDriveImportModal,
  } = useStudio();

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Configurações & Integrações</h1>
        <p className="text-sm text-[#A1A8B5] mt-0.5">
          Idioma, armazenamento em nuvem (Google Drive) e status real dos adaptadores de IA conectados ao servidor.
        </p>
      </div>

      <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#F5F7FA]">Preferências da Interface</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[#A1A8B5] mb-1.5">Idioma ativo (suporte RTL para Árabe)</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.dir.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              className="h-9 px-4 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-[#F5F7FA]"
            >
              Reabrir Tour Inicial (Onboarding)
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-[#4389FF]" />
            <div>
              <h2 className="text-sm font-semibold text-[#F5F7FA]">Google Drive (Workspace)</h2>
              <p className="text-xs text-[#A1A8B5]">
                Importe vídeos, imagens e áudios da sua nuvem para a timeline e salve renderizações finais diretamente no Google Drive.
              </p>
            </div>
          </div>

          {driveToken ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openDriveImportModal()}
                className="px-3 py-2 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#4389FF] text-xs font-medium text-[#F5F7FA]"
              >
                Navegar no Drive
              </button>
              <button
                type="button"
                onClick={() => void disconnectDrive()}
                className="px-3 py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-xs font-medium text-red-300"
              >
                Desconectar
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={driveConnecting}
              onClick={() => void connectDrive()}
              className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg bg-white text-[#1F1F1F] hover:bg-[#F3F4F6] text-xs font-semibold shrink-0 self-start"
            >
              {driveConnecting ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
              ) : (
                <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
              )}
              <span>{driveConnecting ? 'Conectando...' : 'Sign in with Google'}</span>
            </button>
          )}
        </div>

        <div className="p-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs flex flex-wrap items-center justify-between gap-2">
          <span className={driveToken ? 'text-emerald-300 font-medium' : 'text-[#A1A8B5]'}>
            {driveToken
              ? `Conectado como ${driveUser?.email || driveUser?.displayName || 'Usuário Google'}`
              : 'Desconectado (autorização OAuth mantida somente em memória durante a sessão)'}
          </span>
          <span className="text-[11px] font-mono-tabular text-[#38D9F5]">
            Escopos: drive.file · drive.readonly
          </span>
        </div>
      </section>

      <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#8B5CF6]" />
          <h2 className="text-sm font-semibold text-[#F5F7FA]">
            Camada de Adaptadores de IA & Renderização
          </h2>
        </div>
        <p className="text-xs text-[#A1A8B5]">
          Credenciais externas são gerenciadas exclusivamente no servidor por variáveis de ambiente e nunca são expostas no navegador.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {providers.map((p) => (
            <div key={p.id} className="p-3.5 rounded-lg bg-[#171B24] border border-[#292F3B] space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F5F7FA]">{p.name}</span>
                <span className={p.available ? 'text-emerald-400 font-medium' : 'text-[#A1A8B5]'}>
                  {p.available ? 'Ativo' : p.envVarHint ? `Requer ${p.envVarHint}` : 'Inativo'}
                </span>
              </div>
              <p className="text-[11px] text-[#A1A8B5]">{p.description}</p>
              <p className="text-[11px] text-[#38D9F5]">{p.limitations}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ProfilePage() {
  const { user, projects, customVoices, customAvatars, userAssets, updateProfile, notify, navigate } =
    useStudio();
  const [name, setName] = useState(user?.name || '');
  const [role, setRole] = useState(user?.role || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ name, role });
      notify('Perfil atualizado', 'Suas informações foram salvas.', 'success');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Perfil & Biblioteca Pessoal</h1>
        {user?.isGuest && (
          <button
            type="button"
            onClick={() => navigate('register')}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-xs font-medium text-white"
          >
            Criar conta definitiva
          </button>
        )}
      </div>

      <form onSubmit={handleSave} className="rounded-xl bg-[#11141B] border border-[#292F3B] p-6 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[#A1A8B5] mb-1.5">Nome completo</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B5] mb-1.5">Função / Especialidade</label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
            />
          </div>
        </div>
        <div>
          <label className="block text-[#A1A8B5] mb-1.5">E-mail</label>
          <input
            type="text"
            disabled
            value={user?.email || ''}
            className="w-full h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#A1A8B5] opacity-75"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-[#8B5CF6] text-white font-medium"
        >
          {saving ? 'Salvando...' : 'Salvar alterações'}
        </button>
      </form>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        {[
          { label: 'Projetos', value: projects.length },
          { label: 'Arquivos pessoais', value: userAssets.length },
          { label: 'Vozes pessoais', value: customVoices.length },
          { label: 'Avatares pessoais', value: customAvatars.length },
        ].map((stat) => (
          <div key={stat.label} className="p-4 rounded-xl bg-[#11141B] border border-[#292F3B]">
            <p className="font-mono-tabular text-xl font-semibold text-[#F5F7FA]">{stat.value}</p>
            <p className="text-xs text-[#A1A8B5] mt-1">{stat.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HelpPage() {
  const shortcuts = [
    { key: 'Space', desc: 'Reproduzir ou pausar preview no Editor Profissional' },
    { key: 'S', desc: 'Dividir clipe selecionado exatamente no cursor de tempo' },
    { key: 'Ctrl + Z', desc: 'Desfazer última edição na timeline' },
    { key: 'Ctrl + Y / Ctrl + Shift + Z', desc: 'Refazer edição desfeita' },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-2.5">
        <HelpCircle className="w-6 h-6 text-[#8B5CF6]" />
        <h1 className="font-display text-2xl font-semibold text-[#F5F7FA]">Central de Ajuda & Atalhos</h1>
      </div>

      <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F7FA]">
          <Keyboard className="w-4 h-4 text-[#38D9F5]" />
          <h2>Atalhos de Teclado do Editor</h2>
        </div>
        <div className="divide-y divide-[#292F3B] text-xs">
          {shortcuts.map((s) => (
            <div key={s.key} className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#A1A8B5]">{s.desc}</span>
              <kbd className="px-2 py-1 rounded bg-[#171B24] border border-[#292F3B] font-mono-tabular text-[#F5F7FA]">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl bg-[#11141B] border border-[#292F3B] p-5 space-y-3 text-xs text-[#A1A8B5] leading-relaxed">
        <h2 className="text-sm font-semibold text-[#F5F7FA]">Guia Rápido de Produção</h2>
        <p>1. Acesse <strong className="text-[#F5F7FA]">Gerador de Vídeos</strong> e descreva sua ideia no Modo Simples ou Profissional.</p>
        <p>2. Edite o roteiro e as cenas geradas pela IA antes de produzir a timeline.</p>
        <p>3. No <strong className="text-[#F5F7FA]">Editor Profissional</strong>, ajuste cortes, legendas, cores, keyframes ou peça ajustes ao Assistente IA.</p>
        <p>4. Clique em <strong className="text-[#F5F7FA]">Exportar vídeo</strong> para renderizar o arquivo MP4 ou WebM final via FFmpeg no servidor.</p>
      </section>
    </div>
  );
}

export function AuthPage({ mode }: { mode: 'login' | 'register' | 'forgot-password' }) {
  const { signIn, registerAccount, signInAsGuest, navigate } = useStudio();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [recoveryPreview, setRecoveryPreview] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else if (mode === 'register') {
        await registerAccount(name, email, password);
      } else if (!recoveryPreview) {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setStatusMsg(data.message);
        if (data.recoveryCodePreview) setRecoveryPreview(data.recoveryCodePreview);
      } else {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, token: resetToken, newPassword: password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setStatusMsg('Senha redefinida com sucesso. Faça login com a nova senha.');
        navigate('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro de autenticação');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-[#11141B] border border-[#292F3B] p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#4389FF] flex items-center justify-center mx-auto mb-3">
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          </div>
          <h1 className="font-display text-xl font-semibold text-[#F5F7FA]">
            {mode === 'login'
              ? `Entrar no ${BRAND_CONFIG.appName}`
              : mode === 'register'
                ? `Criar conta no ${BRAND_CONFIG.appName}`
                : 'Recuperar senha'}
          </h1>
          <p className="text-xs text-[#A1A8B5]">
            Seus projetos, vozes e arquivos permanecem isolados na sua conta.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {mode === 'register' && (
            <div>
              <label className="block text-[#A1A8B5] mb-1.5">Nome</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#A1A8B5] absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full h-10 ps-9 pe-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[#A1A8B5] mb-1.5">E-mail</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#A1A8B5] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@empresa.com"
                className="w-full h-10 ps-9 pe-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
              />
            </div>
          </div>

          {mode === 'forgot-password' && recoveryPreview && (
            <div className="space-y-3">
              <div className="p-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-[#38D9F5]">
                Código gerado: <span className="font-mono-tabular">{recoveryPreview}</span>
              </div>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Cole o código de recuperação"
                className="w-full h-10 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
              />
            </div>
          )}

          {(mode !== 'forgot-password' || recoveryPreview) && (
            <div>
              <label className="block text-[#A1A8B5] mb-1.5">
                {mode === 'forgot-password' ? 'Nova senha' : 'Senha'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#A1A8B5] absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full h-10 ps-9 pe-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-[#F5F7FA]"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {statusMsg && (
            <div className="p-2.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-white font-medium"
          >
            {loading
              ? 'Processando...'
              : mode === 'login'
                ? 'Entrar'
                : mode === 'register'
                  ? 'Criar conta gratuita'
                  : recoveryPreview
                    ? 'Redefinir senha'
                    : 'Solicitar recuperação'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#292F3B] space-y-2.5 text-center text-xs">
          <div className="flex items-center justify-center gap-4 text-[#4389FF]">
            {mode !== 'login' && (
              <button type="button" onClick={() => navigate('login')} className="hover:underline">
                Já tenho conta
              </button>
            )}
            {mode !== 'register' && (
              <button type="button" onClick={() => navigate('register')} className="hover:underline">
                Criar conta
              </button>
            )}
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => navigate('forgot-password')}
                className="text-[#A1A8B5] hover:underline"
              >
                Esqueci a senha
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => void signInAsGuest()}
            className="w-full py-2 rounded-lg border border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]"
          >
            Continuar no Estúdio Demonstração
          </button>
        </div>
      </div>
    </div>
  );
}

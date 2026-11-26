import React, { useState } from 'react';
import { Bot, Check, Loader2, Send, Sparkles, X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import type { AssistantAction } from '../types/studio';
import { applyAssistantAction } from '../utils/projectBuilder';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: AssistantAction[];
  applied?: boolean;
}

const QUICK_PROMPTS = [
  'Adapte o vídeo para TikTok (9:16)',
  'Deixe este vídeo mais dinâmico',
  'Crie legendas modernas sincronizadas',
  'Adicione uma abertura profissional',
  'Aplique cortes rítmicos a cada 4 segundos',
];

export function AIAssistantDrawer() {
  const {
    assistantOpen,
    setAssistantOpen,
    activeProject,
    setActiveProject,
    language,
    apiFetch,
    notify,
  } = useStudio();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Olá! Sou o Diretor Criativo do Alfonsio AI. Posso analisar seu projeto, sugerir melhorias narrativas e executar edições diretamente na sua timeline.',
    },
  ]);

  if (!assistantOpen) return null;

  const sendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;
    if (!textToSend) setInput('');

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      role: 'user',
      text: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await apiFetch<{
        reply: string;
        actions: AssistantAction[];
        source: 'gemini' | 'demo';
      }>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({
          message: query,
          project: activeProject,
          language,
        }),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `ast_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          actions: res.actions,
          applied: false,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Erro ao consultar o assistente.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyActions = (msgId: string, actions: AssistantAction[]) => {
    if (!activeProject) {
      notify('Sem projeto ativo', 'Abra ou crie um projeto para aplicar edições na timeline.', 'error');
      return;
    }
    let updated = activeProject;
    for (const act of actions) {
      updated = applyAssistantAction(updated, act);
    }
    setActiveProject(updated, true);
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m)));
    notify('Alterações aplicadas', `${actions.length} ação(ões) aplicadas na timeline.`, 'success');
  };

  return (
    <div className="fixed inset-y-0 end-0 z-50 w-full max-w-md bg-[#11141B] border-s border-[#292F3B] shadow-2xl flex flex-col">
      <div className="h-14 px-4 border-b border-[#292F3B] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Bot className="w-5 h-5 text-[#8B5CF6]" />
          <div>
            <h2 className="text-sm font-semibold text-[#F5F7FA]">Assistente de Produção IA</h2>
            <p className="text-[11px] text-[#A1A8B5]">
              {activeProject ? `Projeto: ${activeProject.name}` : 'Modo consultivo geral'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setAssistantOpen(false)}
          className="p-1.5 rounded-lg text-[#A1A8B5] hover:text-[#F5F7FA] hover:bg-[#171B24]"
          aria-label="Fechar assistente"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`p-3 rounded-lg text-xs leading-relaxed ${
              msg.role === 'user'
                ? 'bg-[#202531] text-[#F5F7FA] ms-8 border border-[#292F3B]'
                : 'bg-[#171B24] text-[#F5F7FA] me-4 border border-[#292F3B]'
            }`}
          >
            <p className="whitespace-pre-wrap">{msg.text}</p>
            {msg.actions && msg.actions.length > 0 && (
              <div className="mt-3 pt-3 border-t border-[#292F3B] space-y-2">
                <p className="text-[11px] font-semibold text-[#38D9F5] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Pré-visualização de alterações na timeline</span>
                </p>
                <ul className="space-y-1 text-[11px] text-[#A1A8B5]">
                  {msg.actions.map((a, idx) => (
                    <li key={idx}>• {a.label}</li>
                  ))}
                </ul>
                {activeProject && (
                  <button
                    type="button"
                    disabled={msg.applied}
                    onClick={() => handleApplyActions(msg.id, msg.actions!)}
                    className={`mt-2 w-full py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                      msg.applied
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-[#8B5CF6] hover:bg-[#7C4DFF] text-white'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{msg.applied ? 'Aplicado na timeline' : 'Confirmar e aplicar no projeto'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="p-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#A1A8B5] flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
            <span>Analisando timeline e preparando ações...</span>
          </div>
        )}
      </div>

      <div className="px-4 py-2 border-t border-[#292F3B] flex gap-1.5 overflow-x-auto">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void sendMessage(q)}
            className="px-2.5 py-1 rounded-md bg-[#171B24] border border-[#292F3B] text-[11px] text-[#A1A8B5] hover:text-[#F5F7FA] whitespace-nowrap shrink-0"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="p-3 border-t border-[#292F3B] flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Peça cortes, legendas, formatos ou melhorias..."
          className="flex-1 h-9 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA] placeholder-[#A1A8B5]/60 focus:outline-none focus:border-[#8B5CF6]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="h-9 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4DFF] text-white disabled:opacity-50 flex items-center justify-center"
          aria-label="Enviar"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}

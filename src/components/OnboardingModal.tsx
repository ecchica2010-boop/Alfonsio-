import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Film, Globe, Scissors, Sparkles, X } from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useStudio } from '../context/StudioContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';

export function OnboardingModal() {
  const { onboardingOpen, setOnboardingOpen, language, setLanguage, updateProfile, navigate } = useStudio();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState('Criador de Conteúdo');

  if (!onboardingOpen) return null;

  const finish = async (goToGenerator = false) => {
    await updateProfile({ role, preferredLanguage: language, onboardingCompleted: true }).catch(() => undefined);
    setOnboardingOpen(false);
    if (goToGenerator) navigate('generator');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-lg rounded-xl bg-[#11141B] border border-[#292F3B] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#292F3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
            <span className="font-display text-sm font-semibold text-[#F5F7FA]">
              Boas-vindas ao {BRAND_CONFIG.appName}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void finish(false)}
            className="p-1 text-[#A1A8B5] hover:text-[#F5F7FA]"
            aria-label="Fechar onboarding"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {step === 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-[#38D9F5]">
                <Globe className="w-4 h-4" />
                <span>Passo 1 de 3 · Idioma da interface</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-[#F5F7FA]">
                Escolha seu idioma de produção
              </h3>
              <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                {SUPPORTED_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLanguage(l.code)}
                    className={`px-3 py-2 rounded-lg border text-start text-xs flex items-center justify-between ${
                      language === l.code
                        ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                        : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]'
                    }`}
                  >
                    <span>{l.nativeName}</span>
                    {language === l.code && <CheckCircle2 className="w-3.5 h-3.5 text-[#8B5CF6]" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <p className="text-xs text-[#38D9F5]">Passo 2 de 3 · Perfil criativo</p>
              <h3 className="font-display text-lg font-semibold text-[#F5F7FA]">
                Como você pretende utilizar o estúdio?
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  'Criador de Conteúdo',
                  'Marketing & Publicidade',
                  'Educação & Cursos',
                  'Editor Profissional',
                ].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setRole(opt)}
                    className={`p-3 rounded-lg border text-start text-xs font-medium ${
                      role === opt
                        ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                        : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-xs text-[#38D9F5]">Passo 3 de 3 · Fluxo completo</p>
              <h3 className="font-display text-lg font-semibold text-[#F5F7FA]">
                Do roteiro à exportação em MP4
              </h3>
              <div className="space-y-2.5 text-xs text-[#A1A8B5]">
                <div className="p-3 rounded-lg bg-[#171B24] border border-[#292F3B] flex items-start gap-3">
                  <Film className="w-4 h-4 text-[#8B5CF6] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-[#F5F7FA]">1. Gerador Inteligente</p>
                    <p className="mt-0.5">Descreva sua ideia e edite o roteiro dividido em cenas com movimentos de câmera.</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#171B24] border border-[#292F3B] flex items-start gap-3">
                  <Scissors className="w-4 h-4 text-[#4389FF] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-[#F5F7FA]">2. Editor Multi-Trilhas</p>
                    <p className="mt-0.5">Ajuste cortes, textos cinéticos, legendas, cores e áudio e exporte em MP4/WebM real.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="pt-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => (step > 0 ? setStep(step - 1) : void finish(false))}
              className="px-4 py-2 rounded-lg border border-[#292F3B] text-xs text-[#A1A8B5] hover:text-[#F5F7FA]"
            >
              {step > 0 ? 'Voltar' : 'Pular tour'}
            </button>
            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                className="px-5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4DFF] text-xs font-medium text-white flex items-center gap-1.5"
              >
                <span>Continuar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void finish(true)}
                className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white flex items-center gap-1.5"
              >
                <span>Criar meu primeiro vídeo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

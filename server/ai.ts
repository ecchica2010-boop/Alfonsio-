import { GoogleGenAI, Type } from '@google/genai';
import type {
  AspectRatio,
  AssistantAction,
  CameraMovementId,
  LanguageCode,
  ProceduralSceneSpec,
  ProceduralThemeId,
  ProviderStatus,
  SceneItem,
  SemanticAnalysis,
  VideoProject,
} from '../src/types/studio.ts';
import { inferProceduralSpecFromPrompt } from './sceneRenderer.ts';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiClient());
}

export function getProviderStatuses(): ProviderStatus[] {
  const geminiOk = isGeminiConfigured();
  const runwayOk = Boolean(process.env.RUNWAY_API_KEY);
  const klingOk = Boolean(process.env.KLING_API_KEY);
  const elevenOk = Boolean(process.env.ELEVENLABS_API_KEY);
  const heygenOk = Boolean(process.env.HEYGEN_API_KEY);
  const didOk = Boolean(process.env.DID_API_KEY);

  return [
    {
      id: 'alfonsio-motion-engine',
      name: 'Alfonsio FFmpeg Motion Engine',
      vendor: 'Alfonsio Core (Local)',
      category: 'render',
      description:
        'Motor programático local que sintetiza vídeos MP4 reais animados quadro a quadro via FFmpeg a partir da análise semântica, câmera e paleta de cada cena.',
      supportedFeatures: [
        'Texto para Vídeo Programático',
        'Animação de Objetos e Cenários',
        'Movimento de Câmera',
        'MP4 H.264 / WebM VP9',
      ],
      limitations:
        'Composição programática e motion graphics (não substitui vídeo fotorrealista Veo/Runway para cenas live-action complexas).',
      resolutions: ['720p', '1080p', '1440p'],
      maxDurationSec: 120,
      estimatedCredits: 6,
      available: true,
    },
    {
      id: 'gemini-omni-1.2-flash',
      name: 'Google Veo / Omni Flash',
      vendor: 'Google DeepMind',
      category: 'video',
      description:
        'Geração neural de vídeo fotorrealista, imagem-para-vídeo, interpolação de 1º/último frame e vídeo-para-vídeo via Interactions API.',
      supportedFeatures: [
        'Texto para Vídeo',
        'Imagem para Vídeo',
        'Primeiro e Último Frame',
        'Vídeo para Vídeo',
        'Extensão de Cena',
      ],
      limitations: 'Requer chave GEMINI_API_KEY com faturamento ativo (Paid Tier) no Google AI Studio.',
      resolutions: ['720p', '1080p', '4k'],
      maxDurationSec: 15,
      estimatedCredits: 45,
      available: geminiOk,
      requiresPaidKey: true,
      envVarHint: 'GEMINI_API_KEY (Paid Tier)',
    },
    {
      id: 'gemini-3.1-flash-lite-image',
      name: 'Nano Banana Image (Gemini Image)',
      vendor: 'Google AI',
      category: 'image',
      description:
        'Geração de imagens únicas e consistentes por cena para compor storyboards visuais ou servir como frame inicial para animação.',
      supportedFeatures: ['Imagem Única por Cena', 'Consistência de Personagem', 'Edição por Prompt'],
      limitations: 'Gera imagens quadro-chave (requer chave Paid Tier); movimento aplicado na timeline/FFmpeg.',
      resolutions: ['720p', '1080p', '1440p'],
      maxDurationSec: 30,
      estimatedCredits: 8,
      available: geminiOk,
      requiresPaidKey: true,
      envVarHint: 'GEMINI_API_KEY (Paid Tier)',
    },
    {
      id: 'gemini-4-hydrogen',
      name: 'Gemini 4 Hydrogen (Diretor & Roteiro)',
      vendor: 'Google AI',
      category: 'llm',
      description:
        'Análise semântica do prompt, bíblia de continuidade de personagens, divisão em cenas independentes e assistente criativo de edição.',
      supportedFeatures: ['Análise Semântica', 'Roteiro em Cenas', 'Prompts Individuais', 'Assistente Timeline'],
      limitations: 'Atua na etapa cognitiva/roteirização e orquestração da produção.',
      resolutions: ['720p', '1080p', '1440p'],
      maxDurationSec: 180,
      estimatedCredits: 5,
      available: geminiOk,
      envVarHint: 'GEMINI_API_KEY',
    },
    {
      id: 'gemini-3.8-flash-lite-tts',
      name: 'Gemini 3.8 TTS',
      vendor: 'Google AI',
      category: 'voice',
      description: 'Síntese de voz neural em WAV 24kHz para narrações multilíngues com controle de estilo.',
      supportedFeatures: ['Português BR', 'Inglês', 'Espanhol', '5 vozes base', 'Controle de estilo'],
      limitations: 'Apenas vozes pré-definidas no plano padrão.',
      resolutions: ['1080p'],
      maxDurationSec: 180,
      estimatedCredits: 4,
      available: geminiOk,
      envVarHint: 'GEMINI_API_KEY',
    },
    {
      id: 'lyria-3-clip-preview',
      name: 'Lyria 3 Clip (Música IA)',
      vendor: 'Google DeepMind',
      category: 'music',
      description: 'Geração de trilhas sonoras musicais originais de até 30 segundos adaptadas ao clima do projeto.',
      supportedFeatures: ['Trilha Sonora Original', 'Áudio MP3/WAV'],
      limitations: 'Requer chave GEMINI_API_KEY Paid Tier.',
      resolutions: ['1080p'],
      maxDurationSec: 30,
      estimatedCredits: 10,
      available: geminiOk,
      requiresPaidKey: true,
      envVarHint: 'GEMINI_API_KEY (Paid Tier)',
    },
    {
      id: 'runway-gen-adapter',
      name: 'Runway Video Adapter',
      vendor: 'Runway',
      category: 'video',
      description: 'Adaptador independente para geração e transformação vídeo-para-vídeo.',
      supportedFeatures: ['Texto para Vídeo', 'Imagem para Vídeo', 'Vídeo para Vídeo', 'Camera Control'],
      limitations: runwayOk
        ? 'Conectado via RUNWAY_API_KEY.'
        : 'Indisponível: configure RUNWAY_API_KEY no servidor para habilitar.',
      resolutions: ['720p', '1080p'],
      maxDurationSec: 16,
      estimatedCredits: 50,
      available: runwayOk,
      envVarHint: 'RUNWAY_API_KEY',
    },
    {
      id: 'kling-motion-adapter',
      name: 'Kling AI Adapter',
      vendor: 'Kuaishou',
      category: 'video',
      description: 'Adaptador independente para animações complexas de personagens e física corporal.',
      supportedFeatures: ['Animação Corporal', 'Expressão Facial', 'Primeiro e Último Frame'],
      limitations: klingOk
        ? 'Conectado via KLING_API_KEY.'
        : 'Indisponível: configure KLING_API_KEY no servidor para habilitar.',
      resolutions: ['720p', '1080p'],
      maxDurationSec: 10,
      estimatedCredits: 40,
      available: klingOk,
      envVarHint: 'KLING_API_KEY',
    },
    {
      id: 'elevenlabs-voice-adapter',
      name: 'ElevenLabs Voice Adapter',
      vendor: 'ElevenLabs',
      category: 'voice',
      description: 'Adaptador para clonagem de voz autorizada e locuções expressivas multilíngues.',
      supportedFeatures: ['Voice Cloning', 'Estabilidade', 'Emoção'],
      limitations: elevenOk ? 'Conectado via ELEVENLABS_API_KEY.' : 'Requer ELEVENLABS_API_KEY no servidor.',
      resolutions: ['1080p'],
      maxDurationSec: 300,
      estimatedCredits: 12,
      available: elevenOk,
      envVarHint: 'ELEVENLABS_API_KEY',
    },
    {
      id: 'did-avatar-adapter',
      name: 'D-ID Talking Avatar',
      vendor: 'D-ID',
      category: 'avatar',
      description: 'Sincronização labial fotorrealista MP4 a partir de retrato único e áudio neural.',
      supportedFeatures: ['Retrato para Vídeo MP4', 'Lip Sync Real', 'Fluency & Stitch'],
      limitations: didOk ? 'Conectado via DID_API_KEY.' : 'Requer DID_API_KEY no servidor.',
      resolutions: ['720p', '1080p'],
      maxDurationSec: 120,
      estimatedCredits: 35,
      available: didOk,
      envVarHint: 'DID_API_KEY',
    },
    {
      id: 'heygen-avatar-adapter',
      name: 'HeyGen Avatar Adapter',
      vendor: 'HeyGen',
      category: 'avatar',
      description: 'Adaptador independente para apresentadores virtuais de estúdio.',
      supportedFeatures: ['Lip Sync', 'Apresentadores HD', 'Multi-idiomas'],
      limitations: heygenOk ? 'Conectado via HEYGEN_API_KEY.' : 'Requer HEYGEN_API_KEY no servidor.',
      resolutions: ['720p', '1080p'],
      maxDurationSec: 120,
      estimatedCredits: 60,
      available: heygenOk,
      envVarHint: 'HEYGEN_API_KEY',
    },
  ];
}

const ALLOWED_THEMES: ProceduralThemeId[] = [
  'desert-sports-car',
  'alien-bioluminescent-forest',
  'ai-motion-graphics',
  'roblox-voxel-city',
  'futuristic-cyber-city',
  'tech-startup-journey',
  'product-studio-showcase',
  'space-exploration',
  'ocean-nature',
  'financial-market',
  'abstract-kinetic',
];

export async function generateStoryboardWithGemini(params: {
  prompt: string;
  style: string;
  durationSec: number;
  sceneCount: number;
  language: LanguageCode;
  aspectRatio: string;
  cameraMovement: CameraMovementId;
  inputMode: string;
  lighting?: string;
  continuityNotes?: string;
  allowDemoFallback?: boolean;
}): Promise<{
  title: string;
  semanticAnalysis: SemanticAnalysis;
  scenes: SceneItem[];
  source: 'gemini' | 'demo';
  warning?: string;
}> {
  const ai = getGeminiClient();
  const count = Math.min(Math.max(params.sceneCount, 2), 8);
  const perScene = Math.max(3, Math.round(params.durationSec / count));

  if (!ai) {
    if (!params.allowDemoFallback) {
      throw new Error(
        'GEMINI_API_KEY não configurada no servidor. Configure a chave para análise semântica e roteirização com IA, ou ative explicitamente o Modo Demonstração.'
      );
    }
    return buildSemanticDemoStoryboard(params, count, perScene);
  }

  try {
    const requestPayload = {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Execute o pipeline completo de direção audiovisual para transformar a ideia do usuário em um projeto multi-cenas único e visualmente rico.

ENTRADA DO USUÁRIO: "${params.prompt}"
Modo de entrada: ${params.inputMode}
Estilo visual escolhido: ${params.style}
Idioma da narração e legendas: ${params.language}
Proporção: ${params.aspectRatio}
Iluminação desejada: ${params.lighting || 'Definir conforme o ambiente da ideia'}
Notas de continuidade de personagem/marca: ${params.continuityNotes || 'Extrair automaticamente da entrada'}
Quantidade exata de cenas: ${count}
Duração aproximada por cena: ${perScene} segundos
Movimento de câmera base: ${params.cameraMovement}

REGRAS CRÍTICAS:
1. Cada solicitação gera um universo visual totalmente único. Nunca use clichês genéricos desconexos do pedido.
2. Analise semanticamente o pedido: extraia tema, estilo, iluminação, paleta de 4 cores hexadecimais, cenário e personagens principais (com descrição física/visual persistente para manter consistência sem repetir enquadramentos).
3. Divida em ${count} cenas PROGRESSIVAS e DISTINTAS entre si (a cena N+1 deve avançar a narrativa, mudar o enquadramento, ação ou ângulo em relação à cena N).
4. Para cada cena, gere:
   - title: título curto da cena
   - description: resumo narrativo do que acontece nesta cena
   - visualPrompt: prompt visual altamente específico (sujeito, ação exata, cenário, enquadramento, iluminação, estilo, mantendo aparência consistente dos personagens)
   - style: estilo visual da cena
   - characters: lista de personagens presentes
   - environment: ambiente específico desta cena
   - framing: enquadramento cinematográfico (ex: "Plano Geral Aéreo", "Tracking Lateral", "Close-up no Rosto", "Plano Médio Dinâmico")
   - subjectMotion, objectMotion, cameraMotion, environmentMotion, lightingDynamic, depth: movimentos reais detalhados
   - narrationText: texto falado natural adequado a ${perScene}s no idioma ${params.language}
   - subtitleText: legenda curta impactante (máx. 8 palavras)
   - cameraMovement: um de static, dolly-in, dolly-out, zoom-in, zoom-out, pan-left, pan-right, tilt-up, tilt-down, tracking, orbit, crane, aerial, fpv, handheld, cinematic-push
   - transition: um de fade, dissolve, wipe, zoom, blur, slide
   - accentColor, bgColor, skyTopColor, skyBottomColor, groundColor, secondaryColor: hexadecimais #RRGGBB fiéis ao universo descrito no prompt
   - proceduralTheme: escolha o mais próximo entre ${ALLOWED_THEMES.join(', ')}
   - particlesType: um de none, spores, stars, rain, embers, coins, nodes, dust
   - motionPreset: um de fade-in, slide-in, pop, scale, kinetic-typography, reveal`,
            },
          ],
        },
      ],
      config: {
        systemInstruction:
          'Você é o Diretor Audiovisual Sênior e Arquiteto Semântico do Alfonsio AI. Sua missão é interpretar fielmente cada ideia única do usuário, garantir consistência de personagens sem repetir composições de cena e responder estritamente em JSON compacto.',
        responseMimeType: 'application/json',
        maxOutputTokens: 4096,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            semanticAnalysis: {
              type: Type.OBJECT,
              properties: {
                ideaSummary: { type: Type.STRING },
                detectedStyle: { type: Type.STRING },
                tone: { type: Type.STRING },
                lighting: { type: Type.STRING },
                setting: { type: Type.STRING },
                palette: { type: Type.ARRAY, items: { type: Type.STRING } },
                mainCharacters: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      appearance: { type: Type.STRING },
                    },
                    required: ['name', 'appearance'],
                  },
                },
                consistencyRules: { type: Type.STRING },
              },
              required: [
                'ideaSummary',
                'detectedStyle',
                'tone',
                'lighting',
                'setting',
                'palette',
                'mainCharacters',
                'consistencyRules',
              ],
            },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  visualPrompt: { type: Type.STRING },
                  style: { type: Type.STRING },
                  characters: { type: Type.ARRAY, items: { type: Type.STRING } },
                  environment: { type: Type.STRING },
                  framing: { type: Type.STRING },
                  subjectMotion: { type: Type.STRING },
                  objectMotion: { type: Type.STRING },
                  cameraMotion: { type: Type.STRING },
                  environmentMotion: { type: Type.STRING },
                  lightingDynamic: { type: Type.STRING },
                  depth: { type: Type.STRING },
                  narrationText: { type: Type.STRING },
                  subtitleText: { type: Type.STRING },
                  cameraMovement: { type: Type.STRING },
                  transition: { type: Type.STRING },
                  accentColor: { type: Type.STRING },
                  bgColor: { type: Type.STRING },
                  skyTopColor: { type: Type.STRING },
                  skyBottomColor: { type: Type.STRING },
                  groundColor: { type: Type.STRING },
                  secondaryColor: { type: Type.STRING },
                  proceduralTheme: { type: Type.STRING },
                  particlesType: { type: Type.STRING },
                  motionPreset: { type: Type.STRING },
                },
                required: [
                  'title',
                  'description',
                  'visualPrompt',
                  'style',
                  'characters',
                  'environment',
                  'framing',
                  'narrationText',
                  'subtitleText',
                  'cameraMovement',
                  'transition',
                  'accentColor',
                  'bgColor',
                  'motionPreset',
                ],
              },
            },
          },
          required: ['title', 'semanticAnalysis', 'scenes'],
        },
      },
    };

    type ParsedStoryboard = {
      title?: string;
      semanticAnalysis?: SemanticAnalysis;
      scenes?: Array<
        Partial<SceneItem> & {
          subjectMotion?: string;
          objectMotion?: string;
          cameraMotion?: string;
          environmentMotion?: string;
          lightingDynamic?: string;
          depth?: string;
          skyTopColor?: string;
          skyBottomColor?: string;
          groundColor?: string;
          secondaryColor?: string;
          proceduralTheme?: string;
          particlesType?: string;
        }
      >;
    };

    const parseJsonFromResponse = (text: string): ParsedStoryboard => {
      const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      return JSON.parse(cleaned) as ParsedStoryboard;
    };

    let parsed: ParsedStoryboard;
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        ...requestPayload,
      });
      parsed = parseJsonFromResponse(response.text ?? '');
    } catch {
      // Retry cleanly with deterministic flash-lite if 503 OR malformed/truncated JSON
      const fallbackResp = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        ...requestPayload,
      });
      parsed = parseJsonFromResponse(fallbackResp.text ?? '');
    }

    const rawScenes = parsed.scenes || [];
    if (rawScenes.length === 0) {
      throw new Error('O modelo retornou uma lista vazia de cenas.');
    }

    const validHex = (hex: string | undefined, fb: string) => {
      if (!hex) return fb;
      const trimmed = hex.trim();
      const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
      return /^#[0-9A-Fa-f]{6}$/.test(withHash) ? withHash : fb;
    };

    if (parsed.semanticAnalysis?.palette) {
      parsed.semanticAnalysis.palette = parsed.semanticAnalysis.palette.map((c, i) =>
        validHex(c, ['#8B5CF6', '#4389FF', '#38D9F5', '#0B0D12'][i % 4])
      );
    }

    const baseSeed = Date.now();
    const scenes: SceneItem[] = rawScenes.slice(0, count).map((s, idx) => {
      const fallbackSpec = inferProceduralSpecFromPrompt(
        `${s.visualPrompt || ''} ${params.prompt}`,
        s.style || params.style,
        idx + 1,
        s.accentColor
      );

      const theme = ALLOWED_THEMES.includes(s.proceduralTheme as ProceduralThemeId)
        ? (s.proceduralTheme as ProceduralThemeId)
        : fallbackSpec.theme;

      const proceduralSpec: ProceduralSceneSpec = {
        theme,
        skyTopColor: validHex(s.skyTopColor, fallbackSpec.skyTopColor),
        skyBottomColor: validHex(s.skyBottomColor, fallbackSpec.skyBottomColor),
        groundColor: validHex(s.groundColor, fallbackSpec.groundColor),
        accentColor: validHex(s.accentColor, fallbackSpec.accentColor),
        secondaryColor: validHex(s.secondaryColor, fallbackSpec.secondaryColor),
        particlesType: (['none', 'spores', 'stars', 'rain', 'embers', 'coins', 'nodes', 'dust'].includes(
          s.particlesType || ''
        )
          ? s.particlesType
          : fallbackSpec.particlesType) as ProceduralSceneSpec['particlesType'],
        motionDirection: fallbackSpec.motionDirection,
        visualSeed: fallbackSpec.visualSeed + idx * 97,
      };

      return {
        id: `scn_${baseSeed}_${idx + 1}_${Math.random().toString(36).slice(2, 6)}`,
        order: idx + 1,
        title: s.title || `Cena ${idx + 1}`,
        description: s.description || s.visualPrompt || params.prompt,
        durationSec: perScene,
        visualPrompt: s.visualPrompt || `${params.prompt} — cena ${idx + 1}`,
        style: s.style || params.style,
        characters: Array.isArray(s.characters) ? s.characters : [],
        environment: s.environment || parsed.semanticAnalysis?.setting || 'Cenário dinâmico',
        framing: s.framing || 'Plano Médio Cinematográfico',
        motionDetails: {
          subjectMotion: s.subjectMotion || 'Ação principal do personagem/sujeito',
          objectMotion: s.objectMotion || 'Elementos secundários em movimento',
          cameraMotion: s.cameraMotion || params.cameraMovement,
          environmentMotion: s.environmentMotion || 'Atmosfera e luz dinâmica',
          lightingDynamic: s.lightingDynamic || parsed.semanticAnalysis?.lighting || 'Iluminação adaptativa',
          depth: s.depth || 'Paralaxe em camadas com profundidade de campo',
        },
        narrationText: s.narrationText || '',
        subtitleText: s.subtitleText || s.title || '',
        cameraMovement: (s.cameraMovement as CameraMovementId) || params.cameraMovement,
        transition: (s.transition as SceneItem['transition']) || 'dissolve',
        accentColor: proceduralSpec.accentColor,
        bgColor: validHex(s.bgColor, proceduralSpec.skyTopColor),
        mediaType: 'none',
        motionPreset: (s.motionPreset as SceneItem['motionPreset']) || 'kinetic-typography',
        generationStatus: 'idle',
        proceduralSpec,
      };
    });

    const semanticAnalysis: SemanticAnalysis = parsed.semanticAnalysis || {
      ideaSummary: params.prompt,
      detectedStyle: params.style,
      tone: 'Dinâmico e envolvente',
      lighting: params.lighting || 'Cinematográfica',
      setting: scenes[0]?.environment || 'Cenário dedicado',
      palette: [
        scenes[0].proceduralSpec?.skyTopColor || '#0B0D12',
        scenes[0].proceduralSpec?.skyBottomColor || '#171B24',
        scenes[0].accentColor,
        scenes[0].proceduralSpec?.secondaryColor || '#38D9F5',
      ],
      mainCharacters: [],
      consistencyRules: params.continuityNotes || 'Manter paleta e identidade ao longo das cenas.',
    };

    return {
      title: parsed.title || params.prompt.slice(0, 56),
      semanticAnalysis,
      scenes,
      source: 'gemini',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro desconhecido na API Gemini';
    throw new Error(`Falha ao interpretar e gerar roteiro com Gemini: ${message}`);
  }
}

function buildSemanticDemoStoryboard(
  params: {
    prompt: string;
    style: string;
    cameraMovement: CameraMovementId;
    lighting?: string;
  },
  count: number,
  perScene: number
): {
  title: string;
  semanticAnalysis: SemanticAnalysis;
  scenes: SceneItem[];
  source: 'demo';
  warning: string;
} {
  const baseSpec = inferProceduralSpecFromPrompt(params.prompt, params.style, 1);
  const framings = ['Plano Geral de Abertura', 'Tracking Lateral em Movimento', 'Close-up Expressivo', 'Plano Final Cinematográfico'];
  const cams: CameraMovementId[] = [params.cameraMovement, 'tracking', 'orbit', 'cinematic-push'];
  const transitions: SceneItem['transition'][] = ['fade', 'dissolve', 'wipe', 'zoom'];

  const scenes: SceneItem[] = Array.from({ length: count }).map((_, idx) => {
    const spec = inferProceduralSpecFromPrompt(params.prompt, params.style, idx + 1);
    const framing = framings[idx % framings.length];
    return {
      id: `scn_demo_${Date.now()}_${idx + 1}_${Math.random().toString(36).slice(2, 6)}`,
      order: idx + 1,
      title: `Cena ${idx + 1} · ${framing.split(' ')[0]} ${framing.split(' ')[1] || ''}`.trim(),
      description: `Desenvolvimento visual (${framing}) para: ${params.prompt}`,
      durationSec: perScene,
      visualPrompt: `[${params.style}] [${framing}] ${params.prompt} — variação progressiva etapa ${idx + 1} de ${count}`,
      style: params.style,
      characters: ['Protagonista da cena'],
      environment: `Cenário ${spec.theme}`,
      framing,
      motionDetails: {
        subjectMotion: `Ação contínua etapa ${idx + 1}`,
        objectMotion: `Partículas (${spec.particlesType}) e elementos de cena`,
        cameraMotion: cams[idx % cams.length],
        environmentMotion: 'Atmosfera viva em paralaxe',
        lightingDynamic: params.lighting || 'Iluminação temática contrastada',
        depth: 'Primeiro plano e fundo em movimento',
      },
      narrationText:
        idx === 0
          ? `${params.prompt.slice(0, 90)}.`
          : idx === count - 1
            ? `Conclusão visual da jornada: ${params.prompt.slice(0, 60)}.`
            : `Explorando o próximo momento em ${params.style}, com ritmo e detalhamento visual.`,
      subtitleText: `${params.prompt.split(/[,.]/)[0].slice(0, 42)} (${idx + 1}/${count})`,
      cameraMovement: cams[idx % cams.length],
      transition: transitions[idx % transitions.length],
      accentColor: spec.accentColor,
      bgColor: spec.skyTopColor,
      mediaType: 'none',
      motionPreset: idx === 0 ? 'kinetic-typography' : 'slide-in',
      generationStatus: 'idle',
      proceduralSpec: spec,
    };
  });

  return {
    title: params.prompt.slice(0, 52) || 'Projeto Modo Demonstração',
    semanticAnalysis: {
      ideaSummary: params.prompt,
      detectedStyle: params.style,
      tone: 'Narrativo demonstrativo',
      lighting: params.lighting || 'Contraste temático',
      setting: baseSpec.theme,
      palette: [baseSpec.skyTopColor, baseSpec.skyBottomColor, baseSpec.accentColor, baseSpec.secondaryColor],
      mainCharacters: [{ name: 'Elemento Central', appearance: `Baseado em: ${params.prompt.slice(0, 60)}` }],
      consistencyRules: 'Consistência mantida no Modo Demonstração sem reutilizar imagens fixas.',
    },
    scenes,
    source: 'demo',
    warning:
      'Modo demonstração explícito ativo (sem GEMINI_API_KEY). Roteiro e cenas estruturados localmente sem imagens estáticas reutilizadas.',
  };
}

export async function generateVideoWithGeminiOmni(params: {
  prompt: string;
  aspectRatio: AspectRatio;
  durationSec: number;
  resolution: '720p' | '1080p' | '4k';
  startImageBase64?: string;
  startImageMime?: string;
  lastImageBase64?: string;
  lastImageMime?: string;
  inputVideoBase64?: string;
  inputVideoMime?: string;
  previousInteractionId?: string;
}): Promise<{ buffer: Buffer; mimeType: string; interactionId?: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }

  const supportedAspect: '16:9' | '9:16' = params.aspectRatio === '9:16' ? '9:16' : '16:9';
  const clampedDur = Math.max(3, Math.min(params.lastImageBase64 ? 10 : 15, Math.round(params.durationSec)));

  const inputParts: Array<Record<string, unknown>> = [];
  if (params.inputVideoBase64) {
    inputParts.push({
      type: 'video',
      mime_type: params.inputVideoMime || 'video/mp4',
      data: params.inputVideoBase64,
    });
  }
  if (params.startImageBase64) {
    inputParts.push({
      type: 'image',
      mime_type: params.startImageMime || 'image/png',
      data: params.startImageBase64,
    });
  }
  if (params.lastImageBase64) {
    inputParts.push({
      type: 'image',
      mime_type: params.lastImageMime || 'image/png',
      data: params.lastImageBase64,
    });
  }
  inputParts.push({
    type: 'text',
    text: params.prompt,
  });

  const interaction = await ai.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      ...(params.previousInteractionId ? { previous_interaction_id: params.previousInteractionId } : {}),
      input: inputParts.length === 1 ? params.prompt : (inputParts as never),
      background: false,
      store: true,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: supportedAspect,
        duration: `${clampedDur}s`,
        resolution: params.resolution,
      } as never,
    },
    { timeout: 300000 }
  );

  const videoPart = (interaction as unknown as { output_video?: { data?: string; mime_type?: string } }).output_video;
  if (!videoPart?.data) {
    throw new Error('Google Veo / Omni Flash não retornou dados de vídeo.');
  }
  return {
    buffer: Buffer.from(videoPart.data, 'base64'),
    mimeType: videoPart.mime_type || 'video/mp4',
    interactionId: interaction.id,
  };
}

export async function generateImageWithGemini(params: {
  prompt: string;
  aspectRatio: AspectRatio | '4:3' | '3:4';
  modelId?: 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1';
  style?: string;
  negativePrompt?: string;
  referenceImageBase64?: string;
  referenceImageMime?: string;
}): Promise<{ dataUrl: string; mimeType: string; promptUsed: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }

  const allowedAspect =
    params.aspectRatio === '9:16' ||
    params.aspectRatio === '1:1' ||
    params.aspectRatio === '16:9' ||
    params.aspectRatio === '4:3' ||
    params.aspectRatio === '3:4'
      ? params.aspectRatio
      : params.aspectRatio === '4:5'
        ? '3:4'
        : '16:9';

  const enrichedPrompt = [
    params.prompt.trim(),
    params.style ? `Visual style: ${params.style}.` : '',
    params.negativePrompt ? `Avoid: ${params.negativePrompt}.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
  if (params.referenceImageBase64) {
    parts.push({
      inlineData: {
        mimeType: params.referenceImageMime || 'image/png',
        data: params.referenceImageBase64,
      },
    });
  }
  parts.push({ text: enrichedPrompt });

  const model = params.modelId || 'gemini-3.1-flash-lite-image';
  const response = await ai.models.generateContent({
    model,
    contents: {
      parts,
    },
    config: {
      imageConfig: {
        aspectRatio: allowedAspect,
        ...(model === 'gemini-nano-banana-2.1' ? { imageSize: '1K' } : {}),
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const mimeType = part.inlineData.mimeType ?? 'image/png';
      return {
        dataUrl: `data:${mimeType};base64,${part.inlineData.data}`,
        mimeType,
        promptUsed: enrichedPrompt,
      };
    }
  }
  throw new Error('O gerador de imagens Gemini não retornou imagem na resposta.');
}

export async function generateMusicWithLyria(params: {
  prompt: string;
  fullTrack?: boolean;
}): Promise<{ audioDataUrl: string; mimeType: string; lyrics: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }

  const response = await ai.models.generateContentStream({
    model: params.fullTrack ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview',
    contents: params.prompt,
  });

  const audioChunks: Buffer[] = [];
  let lyrics = '';
  let mimeType = 'audio/mpeg';

  for await (const chunk of response) {
    const parts = chunk.candidates?.[0]?.content?.parts;
    if (!parts) continue;
    for (const part of parts) {
      if (part.inlineData?.data) {
        if (audioChunks.length === 0 && part.inlineData.mimeType) {
          mimeType = part.inlineData.mimeType;
        }
        audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
      }
      if (part.text) {
        lyrics += part.text;
      }
    }
  }

  if (audioChunks.length === 0) {
    throw new Error('Lyria não retornou faixas de áudio.');
  }
  const b64 = Buffer.concat(audioChunks).toString('base64');
  return {
    audioDataUrl: `data:${mimeType};base64,${b64}`,
    mimeType,
    lyrics: lyrics.trim(),
  };
}

export async function generateTTSWithGemini(params: {
  text: string;
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  styleInstruction: string;
}): Promise<{ base64Wav: string; mimeType: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY não configurada no servidor. Configure a chave para síntese de voz neural.'
    );
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.text,
            speechMetadata: {
              style: params.styleInstruction || 'Clear, expressive professional narration',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: params.voiceName },
        },
      },
    },
  });

  const part = response.candidates?.[0]?.content?.parts?.[0];
  const base64Audio = part?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('O provedor de voz não retornou dados de áudio.');
  }
  return {
    base64Wav: base64Audio,
    mimeType: part?.inlineData?.mimeType || 'audio/wav',
  };
}

export async function transcribeAudioWithGemini(params: {
  base64Audio: string;
  mimeType: string;
  audioDurationHintSec?: number;
}): Promise<{ text: string; cues: Array<{ startSec: number; durationSec: number; text: string }> }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.base64Audio,
          },
        },
        {
          text: 'Transcribe this audio accurately with natural punctuation in the spoken language.',
        },
      ],
    },
  });

  const fullText = (response.text ?? '').trim();
  if (!fullText) {
    return { text: '', cues: [] };
  }

  // Split transcript into concise timed subtitle cues (approx. 7-9 words each)
  const words = fullText.split(/\s+/).filter(Boolean);
  const cues: Array<{ startSec: number; durationSec: number; text: string }> = [];
  const totalDur = Math.max(2, params.audioDurationHintSec || Math.max(4, words.length * 0.42));
  const chunkSize = 7;

  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '));
  }

  const perChunk = Math.max(1.2, totalDur / Math.max(1, chunks.length));
  chunks.forEach((chunkText, idx) => {
    cues.push({
      startSec: Number((idx * perChunk).toFixed(2)),
      durationSec: Number(perChunk.toFixed(2)),
      text: chunkText,
    });
  });

  return { text: fullText, cues };
}

export async function runAssistantWithGemini(params: {
  message: string;
  project: VideoProject | null;
  language: LanguageCode;
}): Promise<{
  reply: string;
  actions: AssistantAction[];
  source: 'gemini' | 'demo';
}> {
  const ai = getGeminiClient();
  const projectSummary = params.project
    ? {
        name: params.project.name,
        aspectRatio: params.project.aspectRatio,
        durationSec: params.project.durationSec,
        clipCount: params.project.clips.length,
        clips: params.project.clips.map((c) => ({
          id: c.id,
          type: c.type,
          name: c.name,
          startSec: c.startSec,
          durationSec: c.durationSec,
          textContent: c.textContent,
        })),
      }
    : null;

  if (!ai) {
    return buildDemoAssistantResponse(params.message, params.project);
  }

  try {
    const assistantRequest = {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Solicitação do usuário (${params.language}): "${params.message}"
Contexto atual do projeto: ${JSON.stringify(projectSummary)}

Você deve responder com uma explicação objetiva ("reply") e uma lista de ações estruturadas ("actions") aplicáveis diretamente na timeline do projeto quando apropriado.
Tipos de ações válidas para "type":
1. "updateAspectRatio" -> payload: { "aspectRatio": "9:16" | "16:9" | "1:1" | "4:5" | "21:9" }
2. "addTextClip" -> payload: { "text": string, "startSec": number, "durationSec": number, "preset": "kinetic-typography" | "pop" | "fade-in" | "scale" }
3. "addSubtitleTrack" -> payload: { "cues": Array<{ "startSec": number, "durationSec": number, "text": string }> }
4. "applyTransitionAll" -> payload: { "transition": "fade" | "dissolve" | "wipe" | "zoom" | "glitch" | "slide" }
5. "setSpeedAll" -> payload: { "speed": number }
6. "updateColorGradeAll" -> payload: { "contrast": number, "saturation": number, "vignette": number }
7. "splitEverySeconds" -> payload: { "intervalSec": number }

Inclua um "label" legível em português/idioma do usuário para cada ação.`,
            },
          ],
        },
      ],
      config: {
        systemInstruction:
          'Você é o Diretor Criativo e Editor de Vídeo IA do Alfonsio AI. Sempre sugira ações práticas executáveis na timeline quando o usuário pedir edições, legendas, ritmo, cortes ou adaptação de formato.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            actions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  label: { type: Type.STRING },
                  payloadJson: {
                    type: Type.STRING,
                    description: 'Objeto JSON serializado com os parâmetros da ação.',
                  },
                },
                required: ['type', 'label', 'payloadJson'],
              },
            },
          },
          required: ['reply', 'actions'],
        },
      },
    };

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        ...assistantRequest,
      });
    } catch (primaryErr) {
      const msg = primaryErr instanceof Error ? primaryErr.message : '';
      if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
        response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          ...assistantRequest,
        });
      } else {
        throw primaryErr;
      }
    }

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      reply?: string;
      actions?: Array<{ type: string; label: string; payloadJson?: string }>;
    };

    const actions: AssistantAction[] = (parsed.actions || []).map((a) => {
      let payload: Record<string, unknown> = {};
      try {
        payload = a.payloadJson ? JSON.parse(a.payloadJson) : {};
      } catch {
        payload = {};
      }
      return {
        type: a.type as AssistantAction['type'],
        label: a.label,
        payload,
      };
    });

    return {
      reply: parsed.reply || 'Analisei o projeto e preparei sugestões aplicáveis diretamente na timeline.',
      actions,
      source: 'gemini',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro na consulta ao assistente';
    throw new Error(message);
  }
}

function buildDemoAssistantResponse(
  message: string,
  project: VideoProject | null
): { reply: string; actions: AssistantAction[]; source: 'demo' } {
  const lower = message.toLowerCase();
  const actions: AssistantAction[] = [];

  if (lower.includes('tiktok') || lower.includes('reels') || lower.includes('9:16') || lower.includes('vertical')) {
    actions.push({
      type: 'updateAspectRatio',
      label: 'Converter proporção do projeto para 9:16 (Vertical)',
      payload: { aspectRatio: '9:16' },
    });
  }
  if (lower.includes('dinâmico') || lower.includes('dinamico') || lower.includes('ritmo') || lower.includes('corte')) {
    actions.push({
      type: 'applyTransitionAll',
      label: 'Aplicar transições rápidas (Zoom / Slide) entre cenas',
      payload: { transition: 'zoom' },
    });
    actions.push({
      type: 'setSpeedAll',
      label: 'Ajustar velocidade de ritmo para 1.15x',
      payload: { speed: 1.15 },
    });
  }
  if (lower.includes('legenda') || lower.includes('caption') || lower.includes('subt')) {
    const dur = project?.durationSec || 15;
    actions.push({
      type: 'addSubtitleTrack',
      label: 'Gerar trilha de legendas modernas sincronizadas',
      payload: {
        cues: [
          { startSec: 0.3, durationSec: Math.min(4, dur / 3), text: 'Atenção imediata nos primeiros segundos' },
          { startSec: Math.min(4.5, dur / 3), durationSec: Math.min(4, dur / 3), text: 'Narrativa clara e visual profissional' },
        ],
      },
    });
  }
  if (lower.includes('abertura') || lower.includes('título') || lower.includes('titulo')) {
    actions.push({
      type: 'addTextClip',
      label: 'Adicionar título animado de abertura (Kinetic Typography)',
      payload: {
        text: project?.name || 'Apresentação Oficial',
        startSec: 0,
        durationSec: 3.5,
        preset: 'kinetic-typography',
      },
    });
  }
  if (actions.length === 0) {
    actions.push({
      type: 'updateColorGradeAll',
      label: 'Aplicar correção de cor cinematográfica (+Contraste, +Vinheta)',
      payload: { contrast: 14, saturation: 8, vignette: 24 },
    });
  }

  return {
    reply:
      'Modo demonstração (sem GEMINI_API_KEY): analisei sua solicitação e preparei ações estruturadas para você pré-visualizar e aplicar na timeline.',
    actions,
    source: 'demo',
  };
}

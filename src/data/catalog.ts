import type {
  AnimationPreset,
  AspectRatio,
  AvatarItem,
  CameraMovementId,
  LanguageCode,
  MediaAsset,
  TransitionType,
  VoiceOption,
} from '../types/studio';

export interface CameraMovementDef {
  id: CameraMovementId;
  name: string;
  description: string;
  vectorHint: string;
}

export const CAMERA_MOVEMENTS: CameraMovementDef[] = [
  { id: 'static', name: 'Static Camera', description: 'Enquadramento fixo e estável para entrevistas ou foco em texto.', vectorHint: '0,0' },
  { id: 'dolly-in', name: 'Dolly In', description: 'Aproximação física suave para intensificar a emoção.', vectorHint: 'in' },
  { id: 'dolly-out', name: 'Dolly Out', description: 'Afastamento gradual revelando o contexto completo da cena.', vectorHint: 'out' },
  { id: 'zoom-in', name: 'Zoom In', description: 'Aproximação óptica direta ao ponto focal principal.', vectorHint: 'zin' },
  { id: 'zoom-out', name: 'Zoom Out', description: 'Abertura de campo progressiva a partir de um detalhe.', vectorHint: 'zout' },
  { id: 'pan-left', name: 'Pan Left', description: 'Rotação horizontal suave da câmera para a esquerda.', vectorHint: 'left' },
  { id: 'pan-right', name: 'Pan Right', description: 'Rotação horizontal suave da câmera para a direita.', vectorHint: 'right' },
  { id: 'tilt-up', name: 'Tilt Up', description: 'Inclinação vertical ascendente para revelar altura e escala.', vectorHint: 'up' },
  { id: 'tilt-down', name: 'Tilt Down', description: 'Inclinação vertical descendente guiando o olhar.', vectorHint: 'down' },
  { id: 'tracking', name: 'Tracking Shot', description: 'Câmera acompanha lateralmente o movimento do sujeito.', vectorHint: 'track' },
  { id: 'orbit', name: 'Orbit Shot', description: 'Movimento circular em torno do objeto central.', vectorHint: 'orbit' },
  { id: 'crane', name: 'Crane Shot', description: 'Elevação ampla de grua com mudança dramática de perspectiva.', vectorHint: 'crane' },
  { id: 'aerial', name: 'Aerial Shot', description: 'Visão aérea panorâmica estilo drone cinematográfico.', vectorHint: 'aerial' },
  { id: 'fpv', name: 'FPV', description: 'Voo dinâmico imersivo em alta velocidade e curvas fechadas.', vectorHint: 'fpv' },
  { id: 'handheld', name: 'Handheld', description: 'Movimento orgânico de câmera na mão com realismo documental.', vectorHint: 'handheld' },
  { id: 'cinematic-push', name: 'Cinematic Push', description: 'Avanço constante com foco raso e ritmo publicitário.', vectorHint: 'push' },
  { id: 'slow-motion', name: 'Slow Motion', description: 'Desaceleração temporal para destacar detalhes e impacto.', vectorHint: 'slow' },
  { id: 'fast-motion', name: 'Fast Motion', description: 'Aceleração rítmica estilo hyperlapse para transições urbanas.', vectorHint: 'fast' },
  { id: 'rack-focus', name: 'Rack Focus', description: 'Transição seletiva de nitidez entre primeiro plano e fundo.', vectorHint: 'focus' },
];

export interface AnimationStyleDef {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  examplePrompt: string;
}

export const ANIMATION_STYLES: AnimationStyleDef[] = [
  { id: 'motion-graphics', name: 'Motion Graphics', description: 'Tipografia cinética, UI flutuante e formas vetoriais precisas.', thumbnail: '/src/assets/images/template_startup_launch_1795720815894.jpg', examplePrompt: 'Apresentação de produto SaaS com gráficos animados' },
  { id: 'anime', name: 'Anime', description: 'Iluminação cel-shaded cinematográfica e cenários detalhados.', thumbnail: '/src/assets/images/style_anime_cyber_1795720819865.jpg', examplePrompt: 'Cena noturna chuvosa estilo anime teatral' },
  { id: 'roblox', name: 'Roblox Animation', description: 'Personagens blocados estilizados com física divertida e dinâmica.', thumbnail: '/src/assets/images/style_isometric_3d_1795720819866.jpg', examplePrompt: 'Aventura em mundo de blocos estilizados com câmera orbital' },
  { id: '2d', name: 'Animação 2D', description: 'Traço vetorial limpo quadro a quadro para narrativas modernas.', thumbnail: '/src/assets/images/template_startup_launch_1795720815894.jpg', examplePrompt: 'História explicativa 2D com personagens expressivos' },
  { id: '3d', name: 'Animação 3D', description: 'Renderização volumétrica com iluminação global e profundidade.', thumbnail: '/src/assets/images/style_isometric_3d_1795720819866.jpg', examplePrompt: 'Objetos 3D com materiais metálicos e vidro translúcido' },
  { id: 'cartoon', name: 'Cartoon', description: 'Cores vibrantes, expressões exageradas e ritmo ágil.', thumbnail: '/src/assets/images/style_anime_cyber_1795720819865.jpg', examplePrompt: 'Episódio curto estilo desenho animado moderno' },
  { id: 'whiteboard', name: 'Whiteboard Animation', description: 'Ilustrações desenhadas à mão em quadro branco didático.', thumbnail: '/src/assets/images/template_startup_launch_1795720815894.jpg', examplePrompt: 'Aula visual desenhada passo a passo no quadro' },
  { id: 'explainer', name: 'Explainer Animation', description: 'Clareza didática para explicar serviços e fluxos digitais.', thumbnail: '/src/assets/images/style_isometric_3d_1795720819866.jpg', examplePrompt: 'Como funciona nossa plataforma em 30 segundos' },
  { id: 'infographics', name: 'Infográficos Animados', description: 'Gráficos, dados numéricos e diagramas em movimento.', thumbnail: '/src/assets/images/template_startup_launch_1795720815894.jpg', examplePrompt: 'Relatório anual com barras e indicadores animados' },
  { id: 'corporate', name: 'Animação Empresarial', description: 'Linguagem sóbria e elegante para comunicação executiva.', thumbnail: '/src/assets/images/template_cinematic_ad_1795720817752.jpg', examplePrompt: 'Manifesto institucional de marca de tecnologia' },
  { id: 'educational', name: 'Animação Educacional', description: 'Visualização clara de conceitos científicos e históricos.', thumbnail: '/src/assets/images/style_isometric_3d_1795720819866.jpg', examplePrompt: 'Explicação visual sobre energia solar para estudantes' },
  { id: 'stop-motion', name: 'Stop Motion', description: 'Cadência tátil de quadros artesanais com textura real.', thumbnail: '/src/assets/images/template_cinematic_ad_1795720817752.jpg', examplePrompt: 'Objetos de papel e madeira em cena stop motion' },
  { id: 'pixel-art', name: 'Pixel Art', description: 'Estética retrô 16-bit com pixels nítidos e paleta nostálgica.', thumbnail: '/src/assets/images/style_anime_cyber_1795720819865.jpg', examplePrompt: 'Abertura estilo jogo indie retrô 16-bit' },
  { id: 'low-poly', name: 'Low Poly', description: 'Malhas facetadas geométricas com iluminação minimalista.', thumbnail: '/src/assets/images/style_isometric_3d_1795720819866.jpg', examplePrompt: 'Paisagem montanhosa low poly ao amanhecer' },
  { id: 'clay', name: 'Clay Animation', description: 'Modelagem orgânica em massinha com marcas de escultura.', thumbnail: '/src/assets/images/style_isometric_3d_1795720819866.jpg', examplePrompt: 'Personagem artesanal de massinha em estúdio' },
  { id: 'cinematic-3d', name: 'Cinematic 3D', description: 'Fotorrealismo 3D com lentes anamórficas e contraste dramático.', thumbnail: '/src/assets/images/template_cinematic_ad_1795720817752.jpg', examplePrompt: 'Trailer cinematográfico em CGI com iluminação dramática' },
  { id: 'comic-book', name: 'Comic Book', description: 'Hachuras, painéis dinâmicos e estética de quadrinhos.', thumbnail: '/src/assets/images/style_anime_cyber_1795720819865.jpg', examplePrompt: 'Introdução de herói em painéis de HQ' },
  { id: 'futuristic', name: 'Futuristic Animation', description: 'HUDs precisos, arquitetura sci-fi e materiais metálicos.', thumbnail: '/src/assets/images/style_isometric_3d_1795720819866.jpg', examplePrompt: 'Conceito de cidade inteligente em 2040' },
  { id: 'flat-design', name: 'Flat Design', description: 'Formas puras bidimensionais com contraste tipográfico.', thumbnail: '/src/assets/images/template_startup_launch_1795720815894.jpg', examplePrompt: 'Vídeo explicativo minimalista flat design' },
  { id: 'isometric', name: 'Isometric Animation', description: 'Perspectiva isométrica modular ideal para arquitetura e tech.', thumbnail: '/src/assets/images/style_isometric_3d_1795720819866.jpg', examplePrompt: 'Arquitetura de infraestrutura em nuvem isométrica' },
];

export const ANIMATION_PRESETS: Array<{ id: AnimationPreset; label: string }> = [
  { id: 'fade-in', label: 'Fade In' },
  { id: 'fade-out', label: 'Fade Out' },
  { id: 'slide-in', label: 'Slide In' },
  { id: 'slide-out', label: 'Slide Out' },
  { id: 'pop', label: 'Pop' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'elastic', label: 'Elastic' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'scale', label: 'Scale' },
  { id: 'reveal', label: 'Reveal' },
  { id: 'blur', label: 'Blur' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'split-text', label: 'Split Text' },
  { id: 'kinetic-typography', label: 'Kinetic Typography' },
];

export const TRANSITION_LIBRARY: Array<{ id: TransitionType; name: string; description: string }> = [
  { id: 'fade', name: 'Fade', description: 'Transição suave através de escurecimento neutro.' },
  { id: 'dissolve', name: 'Dissolve', description: 'Fusão gradual de opacidade entre duas cenas.' },
  { id: 'wipe', name: 'Wipe', description: 'Varredura geométrica limpa revelando a próxima cena.' },
  { id: 'zoom', name: 'Zoom', description: 'Aproximação dinâmica conectando planos distintos.' },
  { id: 'blur', name: 'Blur', description: 'Desfoque direcional rápido para cortes modernos.' },
  { id: 'glitch', name: 'Glitch', description: 'Interferência digital controlada para ritmo tecnológico.' },
  { id: 'spin', name: 'Spin', description: 'Rotação de eixo rápido ideal para Reels e TikTok.' },
  { id: 'slide', name: 'Slide', description: 'Deslizamento lateral sincronizado com o ritmo.' },
  { id: 'push', name: 'Push', description: 'Empurrão contínuo mantendo continuidade espacial.' },
  { id: 'flash', name: 'Flash', description: 'Pulso luminoso curto para batidas musicais.' },
];

export const DEMO_AVATARS: AvatarItem[] = [
  {
    id: 'avt_elena',
    name: 'Elena Vasconcelos',
    role: 'Apresentadora Corporativa',
    style: 'Executivo · Estúdio Escuro',
    imageUrl: '/src/assets/images/avatar_corporate_elena_1795720817850.jpg',
    languages: ['pt-BR', 'en', 'es'],
    recommendedVoiceId: 'gem-kore-pt',
  },
  {
    id: 'avt_marcus',
    name: 'Marcus Sterling',
    role: 'Criador de Tecnologia & Produto',
    style: 'Keynote · Minimalista',
    imageUrl: '/src/assets/images/avatar_tech_marcus_1795720818497.jpg',
    languages: ['en', 'pt-BR', 'fr', 'de'],
    recommendedVoiceId: 'gem-puck-pt',
  },
  {
    id: 'avt_sofia',
    name: 'Sofia Alencar',
    role: 'Educadora & Âncora de Notícias',
    style: 'Editorial · Bancada',
    imageUrl: '/src/assets/images/avatar_educator_sofia_1795720819340.jpg',
    languages: ['pt-BR', 'en', 'it', 'es'],
    recommendedVoiceId: 'gem-zephyr-pt',
  },
];

export const VOICE_CATEGORIES = [
  'Todas',
  'Masculinas',
  'Femininas',
  'Jovens adultas',
  'Maduras',
  'Narradores',
  'Comerciais',
  'Institucionais',
  'Educacionais',
  'Cinematográficas',
  'Conversacionais',
  'Documentais',
  'Energéticas',
  'Calmas',
  'Emocionais',
];

const BASE_GEMINI_VOICES: VoiceOption[] = [
  {
    id: 'gem-kore-pt',
    name: 'Kore · Clara Executiva',
    language: 'pt-BR',
    languageLabel: 'Português (BR)',
    accent: 'Brasileiro Neutro',
    gender: 'female',
    ageGroup: 'young-adult',
    category: 'Institucionais',
    characteristics: 'Firme, articulada e confiável para apresentações',
    provider: 'gemini-tts',
    prebuiltVoiceName: 'Kore',
    isLive: true,
    sampleText: 'Bem-vindo ao Alfonsio AI. Vamos transformar sua ideia em uma produção audiovisual profissional.',
  },
  {
    id: 'gem-puck-pt',
    name: 'Puck · Lucas Dinâmico',
    language: 'pt-BR',
    languageLabel: 'Português (BR)',
    accent: 'São Paulo',
    gender: 'male',
    ageGroup: 'young-adult',
    category: 'Comerciais',
    characteristics: 'Energético, moderno e direto para anúncios e redes sociais',
    provider: 'gemini-tts',
    prebuiltVoiceName: 'Puck',
    isLive: true,
    sampleText: 'Acelere seus resultados com vídeos criados por inteligência artificial e controle total na timeline.',
  },
  {
    id: 'gem-charon-pt',
    name: 'Charon · Henrique Épico',
    language: 'pt-BR',
    languageLabel: 'Português (BR)',
    accent: 'Brasileiro Grave',
    gender: 'male',
    ageGroup: 'mature',
    category: 'Cinematográficas',
    characteristics: 'Grave, imponente e dramática para trailers e documentários',
    provider: 'gemini-tts',
    prebuiltVoiceName: 'Charon',
    isLive: true,
    sampleText: 'Toda grande transformação começa com uma única visão colocada em movimento.',
  },
  {
    id: 'gem-fenrir-pt',
    name: 'Fenrir · Rafael Documental',
    language: 'pt-BR',
    languageLabel: 'Português (BR)',
    accent: 'Rio de Janeiro',
    gender: 'male',
    ageGroup: 'mature',
    category: 'Documentais',
    characteristics: 'Calmo, profundo e narrativo para histórias longas',
    provider: 'gemini-tts',
    prebuiltVoiceName: 'Fenrir',
    isLive: true,
    sampleText: 'Nos bastidores da inovação, cada detalhe de imagem e som constrói uma narrativa memorável.',
  },
  {
    id: 'gem-zephyr-pt',
    name: 'Zephyr · Marina Educadora',
    language: 'pt-BR',
    languageLabel: 'Português (BR)',
    accent: 'Brasileiro Suave',
    gender: 'female',
    ageGroup: 'young-adult',
    category: 'Educacionais',
    characteristics: 'Didática, acolhedora e clara para cursos e tutoriais',
    provider: 'gemini-tts',
    prebuiltVoiceName: 'Zephyr',
    isLive: true,
    sampleText: 'Nesta lição, vamos estruturar suas cenas e sincronizar legendas animadas em poucos cliques.',
  },
];

export const VOICE_LANGUAGES: Array<{ code: LanguageCode; label: string; accent: string; sample: string }> = [
  { code: 'pt-BR', label: 'Português (BR)', accent: 'Brasil', sample: 'Bem-vindo ao Alfonsio AI. Produção audiovisual com clareza e ritmo profissional.' },
  { code: 'en', label: 'English', accent: 'US / UK', sample: 'Transform your ideas into studio-grade video productions with Alfonsio AI.' },
  { code: 'es', label: 'Español', accent: 'Neutro / ES', sample: 'Convierte tus ideas en producciones audiovisuales profesionales con ritmo preciso.' },
  { code: 'fr', label: 'Français', accent: 'Paris', sample: 'Transformez vos idées en vidéos professionnelles avec voix off claire.' },
  { code: 'de', label: 'Deutsch', accent: 'Berlin', sample: 'Verwandeln Sie Ihre Ideen in professionelle Videos mit klarer Sprachausgabe.' },
  { code: 'it', label: 'Italiano', accent: 'Milano', sample: 'Trasforma le tue idee in produzioni video professionali con voce naturale.' },
  { code: 'zh', label: '中文', accent: 'Mandarin', sample: '用人工智能将创意转化为专业级视听作品与清晰旁白。' },
  { code: 'ja', label: '日本語', accent: 'Tokyo', sample: 'アイデアをプロ品質の映像作品と自然なナレーションに変換します。' },
  { code: 'ko', label: '한국어', accent: 'Seoul', sample: '아이디어를 선명한 내레이션과 함께 전문가 수준의 영상으로 제작하세요.' },
  { code: 'ar', label: 'العربية', accent: 'Modern Standard', sample: 'حوّل أفكارك إلى إنتاج مرئي احترافي مع تعليق صوتي واضح.' },
];

// Authentic Gemini 3.8 TTS engines (multilingual across all 10 supported studio languages)
export const VOICE_LIBRARY: VoiceOption[] = BASE_GEMINI_VOICES;

export const MEDIA_LIBRARY_CATEGORIES = [
  'Todos',
  'Templates',
  'Vídeos',
  'Imagens',
  'Áudios',
  'Músicas',
  'Efeitos sonoros',
  'Ícones',
  'Ilustrações',
  'Formas',
  'Elementos 3D',
  'Texturas',
  'Fundos',
  'Fontes',
  'Stickers',
  'Transições',
  'Efeitos visuais',
  'Animações',
  'Overlays',
  'Mockups',
  'Elementos de interface',
];

export const SYSTEM_MEDIA_ASSETS: MediaAsset[] = [
  {
    id: 'sys_img_1',
    userId: 'system',
    name: 'SaaS Motion Backdrop',
    category: 'Elementos de interface',
    type: 'image',
    url: '/src/assets/images/template_startup_launch_1795720815894.jpg',
    favorite: true,
    source: 'system',
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'sys_img_2',
    userId: 'system',
    name: 'Arquitetura Automotiva Noturna',
    category: 'Imagens',
    type: 'image',
    url: '/src/assets/images/template_cinematic_ad_1795720817752.jpg',
    favorite: false,
    source: 'system',
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'sys_img_3',
    userId: 'system',
    name: 'Estúdio Criador Vertical 9:16',
    category: 'Mockups',
    type: 'image',
    url: '/src/assets/images/template_social_reels_1795720818772.jpg',
    favorite: false,
    source: 'system',
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'sys_img_4',
    userId: 'system',
    name: 'Módulos Isométricos 3D',
    category: 'Elementos 3D',
    type: 'image',
    url: '/src/assets/images/style_isometric_3d_1795720819866.jpg',
    favorite: true,
    source: 'system',
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'sys_img_5',
    userId: 'system',
    name: 'Horizonte Anime Noturno',
    category: 'Ilustrações',
    type: 'image',
    url: '/src/assets/images/style_anime_cyber_1795720819865.jpg',
    favorite: false,
    source: 'system',
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'sys_img_6',
    userId: 'system',
    name: 'Retrato Corporativo Elena',
    category: 'Imagens',
    type: 'image',
    url: '/src/assets/images/avatar_corporate_elena_1795720817850.jpg',
    favorite: false,
    source: 'system',
    createdAt: '2026-01-01T00:00:00Z',
  },
];

export interface VideoTemplateDef {
  id: string;
  name: string;
  category: string;
  durationSec: number;
  aspectRatio: AspectRatio;
  style: string;
  thumbnail: string;
  description: string;
  scenes: Array<{
    title: string;
    durationSec: number;
    subtitle: string;
    imageUrl: string;
    accentColor: string;
  }>;
}

export const TEMPLATE_CATEGORIES = [
  'Todos',
  'Reels',
  'TikTok',
  'YouTube Shorts',
  'Vídeos institucionais',
  'Publicidade',
  'Marketing',
  'Educação',
  'Notícias',
  'Podcasts',
  'Apresentações',
  'Vídeos motivacionais',
  'Conteúdo financeiro',
  'Conteúdo empresarial',
  'Vídeos animados',
  'Explicativos',
  'Cinematográficos',
];

export const VIDEO_TEMPLATES: VideoTemplateDef[] = [
  {
    id: 'tpl_saas_launch',
    name: 'Lançamento de Produto Tech',
    category: 'Marketing',
    durationSec: 15,
    aspectRatio: '16:9',
    style: 'Motion Graphics',
    thumbnail: '/src/assets/images/template_startup_launch_1795720815894.jpg',
    description: 'Estrutura de 3 atos para apresentar software, métricas e chamada de ação.',
    scenes: [
      { title: 'Problema & Gancho', durationSec: 5, subtitle: 'Chega de fluxos lentos', imageUrl: '/src/assets/images/template_startup_launch_1795720815894.jpg', accentColor: '#8B5CF6' },
      { title: 'Demonstração 3D', durationSec: 5, subtitle: 'Automação em tempo real', imageUrl: '/src/assets/images/style_isometric_3d_1795720819866.jpg', accentColor: '#4389FF' },
      { title: 'Convite Final', durationSec: 5, subtitle: 'Comece gratuitamente hoje', imageUrl: '/src/assets/images/template_cinematic_ad_1795720817752.jpg', accentColor: '#38D9F5' },
    ],
  },
  {
    id: 'tpl_reels_creator',
    name: 'Reels Dinâmico para Criadores',
    category: 'Reels',
    durationSec: 12,
    aspectRatio: '9:16',
    style: 'Kinetic Typography',
    thumbnail: '/src/assets/images/template_social_reels_1795720818772.jpg',
    description: 'Formato vertical 9:16 com cortes ágeis e legendas de alto contraste.',
    scenes: [
      { title: 'Gancho 3s', durationSec: 4, subtitle: '3 segredos para escalar sua audiência', imageUrl: '/src/assets/images/template_social_reels_1795720818772.jpg', accentColor: '#8B5CF6' },
      { title: 'Desenvolvimento', durationSec: 4, subtitle: 'Consistência visual e ritmo', imageUrl: '/src/assets/images/avatar_tech_marcus_1795720818497.jpg', accentColor: '#4389FF' },
      { title: 'CTA Vertical', durationSec: 4, subtitle: 'Salve para aplicar agora', imageUrl: '/src/assets/images/template_social_reels_1795720818772.jpg', accentColor: '#38D9F5' },
    ],
  },
  {
    id: 'tpl_cinematic_brand',
    name: 'Manifesto Cinematográfico',
    category: 'Cinematográficos',
    durationSec: 18,
    aspectRatio: '21:9',
    style: 'Cinematic 3D',
    thumbnail: '/src/assets/images/template_cinematic_ad_1795720817752.jpg',
    description: 'Enquadramento widescreen 21:9 com grading dramático e ritmo solene.',
    scenes: [
      { title: 'Abertura Atmosférica', durationSec: 6, subtitle: 'O futuro não espera', imageUrl: '/src/assets/images/template_cinematic_ad_1795720817752.jpg', accentColor: '#38D9F5' },
      { title: 'Construção', durationSec: 6, subtitle: 'Precisão em cada detalhe', imageUrl: '/src/assets/images/style_isometric_3d_1795720819866.jpg', accentColor: '#8B5CF6' },
      { title: 'Assinatura', durationSec: 6, subtitle: 'Engenharia do amanhã', imageUrl: '/src/assets/images/template_cinematic_ad_1795720817752.jpg', accentColor: '#4389FF' },
    ],
  },
  {
    id: 'tpl_anime_story',
    name: 'Narrativa Anime Atmosférica',
    category: 'Vídeos animados',
    durationSec: 15,
    aspectRatio: '16:9',
    style: 'Anime',
    thumbnail: '/src/assets/images/style_anime_cyber_1795720819865.jpg',
    description: 'Sequência ilustrada com estética anime noturna e tipografia estilizada.',
    scenes: [
      { title: 'Prólogo Noturno', durationSec: 5, subtitle: 'Sob as luzes da cidade', imageUrl: '/src/assets/images/style_anime_cyber_1795720819865.jpg', accentColor: '#8B5CF6' },
      { title: 'Ponto de Virada', durationSec: 5, subtitle: 'Cada escolha muda o destino', imageUrl: '/src/assets/images/style_isometric_3d_1795720819866.jpg', accentColor: '#4389FF' },
      { title: 'Epílogo', durationSec: 5, subtitle: 'Capítulo Um', imageUrl: '/src/assets/images/style_anime_cyber_1795720819865.jpg', accentColor: '#38D9F5' },
    ],
  },
  {
    id: 'tpl_corporate_news',
    name: 'Boletim Executivo & Finanças',
    category: 'Conteúdo financeiro',
    durationSec: 15,
    aspectRatio: '16:9',
    style: 'Animação empresarial',
    thumbnail: '/src/assets/images/avatar_corporate_elena_1795720817850.jpg',
    description: 'Apresentação corporativa com espaço para apresentador e barra informativa.',
    scenes: [
      { title: 'Manchete do Dia', durationSec: 5, subtitle: 'Resumo de Mercado · Trimestre 4', imageUrl: '/src/assets/images/avatar_corporate_elena_1795720817850.jpg', accentColor: '#4389FF' },
      { title: 'Indicadores', durationSec: 5, subtitle: 'Crescimento sustentado em tecnologia', imageUrl: '/src/assets/images/template_startup_launch_1795720815894.jpg', accentColor: '#8B5CF6' },
      { title: 'Perspectivas', durationSec: 5, subtitle: 'Próximos passos estratégicos', imageUrl: '/src/assets/images/avatar_educator_sofia_1795720819340.jpg', accentColor: '#38D9F5' },
    ],
  },
  {
    id: 'tpl_tiktok_explainer',
    name: 'Explicativo Rápido TikTok',
    category: 'TikTok',
    durationSec: 12,
    aspectRatio: '9:16',
    style: 'Explainer Animation',
    thumbnail: '/src/assets/images/style_isometric_3d_1795720819866.jpg',
    description: 'Explicação direta em 3 blocos visuais para alto índice de retenção.',
    scenes: [
      { title: 'Pergunta Direta', durationSec: 4, subtitle: 'Você sabe como funciona a IA generativa?', imageUrl: '/src/assets/images/style_isometric_3d_1795720819866.jpg', accentColor: '#8B5CF6' },
      { title: 'Passo 1 e 2', durationSec: 4, subtitle: 'Roteiro + Voz + Edição automática', imageUrl: '/src/assets/images/template_social_reels_1795720818772.jpg', accentColor: '#38D9F5' },
      { title: 'Conclusão', durationSec: 4, subtitle: 'Teste agora no Alfonsio AI', imageUrl: '/src/assets/images/template_startup_launch_1795720815894.jpg', accentColor: '#4389FF' },
    ],
  },
];

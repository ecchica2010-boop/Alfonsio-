export type LanguageCode =
  | 'pt-BR'
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'it'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'ar';

export type ScreenId =
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'onboarding'
  | 'dashboard'
  | 'new-project'
  | 'generator'
  | 'images'
  | 'animations'
  | 'avatars'
  | 'voices'
  | 'editor'
  | 'library'
  | 'templates'
  | 'projects'
  | 'history'
  | 'settings'
  | 'profile'
  | 'credits'
  | 'help';

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '21:9';
export type VideoResolution = '720p' | '1080p' | '1440p' | '4k';
export type ProjectStatus = 'draft' | 'generating' | 'completed' | 'error' | 'archived';

export type GeneratorInputMode =
  | 'text-to-video'
  | 'image-to-video'
  | 'video-to-video'
  | 'first-last-frame'
  | 'script-to-video'
  | 'visual-reference'
  | 'assisted-creation';

export type CameraMovementId =
  | 'static'
  | 'dolly-in'
  | 'dolly-out'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'tilt-up'
  | 'tilt-down'
  | 'tracking'
  | 'orbit'
  | 'crane'
  | 'aerial'
  | 'fpv'
  | 'handheld'
  | 'cinematic-push'
  | 'slow-motion'
  | 'fast-motion'
  | 'rack-focus';

export type TransitionType =
  | 'none'
  | 'fade'
  | 'dissolve'
  | 'wipe'
  | 'zoom'
  | 'blur'
  | 'glitch'
  | 'spin'
  | 'slide'
  | 'push'
  | 'flash';

export type AnimationPreset =
  | 'none'
  | 'fade-in'
  | 'fade-out'
  | 'slide-in'
  | 'slide-out'
  | 'pop'
  | 'bounce'
  | 'elastic'
  | 'typewriter'
  | 'scale'
  | 'reveal'
  | 'blur'
  | 'glitch'
  | 'split-text'
  | 'kinetic-typography';

export type ProceduralThemeId =
  | 'desert-sports-car'
  | 'alien-bioluminescent-forest'
  | 'ai-motion-graphics'
  | 'roblox-voxel-city'
  | 'futuristic-cyber-city'
  | 'tech-startup-journey'
  | 'product-studio-showcase'
  | 'space-exploration'
  | 'ocean-nature'
  | 'financial-market'
  | 'abstract-kinetic';

export interface ProceduralSceneSpec {
  theme: ProceduralThemeId;
  skyTopColor: string;
  skyBottomColor: string;
  groundColor: string;
  accentColor: string;
  secondaryColor: string;
  particlesType: 'none' | 'spores' | 'stars' | 'rain' | 'embers' | 'coins' | 'nodes' | 'dust';
  motionDirection: 'left-to-right' | 'right-to-left' | 'zoom-in' | 'orbit' | 'pulse';
  visualSeed: number;
  hudBadge?: string;
}

export interface SceneMotionDetails {
  subjectMotion?: string;
  objectMotion?: string;
  cameraMotion?: string;
  environmentMotion?: string;
  facialExpression?: string;
  bodyMotion?: string;
  depth?: string;
  lightingDynamic?: string;
}

export interface SceneItem {
  id: string;
  order: number;
  title: string;
  description?: string;
  durationSec: number;
  visualPrompt: string;
  style?: string;
  characters?: string[];
  environment?: string;
  framing?: string;
  motionDetails?: SceneMotionDetails;
  narrationText: string;
  subtitleText: string;
  cameraMovement: CameraMovementId;
  transition: TransitionType;
  accentColor: string;
  bgColor: string;
  mediaType?: 'video' | 'image' | 'none';
  imageUrl?: string;
  lastFrameImageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  motionPreset: AnimationPreset;
  generationStatus?: 'idle' | 'generating' | 'ready' | 'error';
  generationProvider?: string;
  generationError?: string;
  interactionId?: string;
  proceduralSpec?: ProceduralSceneSpec;
}

export interface SemanticAnalysis {
  ideaSummary: string;
  detectedStyle: string;
  tone: string;
  lighting: string;
  setting: string;
  palette: string[];
  mainCharacters: Array<{ name: string; appearance: string }>;
  consistencyRules: string;
}

export interface ContinuityBible {
  characterNotes: string;
  visualIdentityNotes: string;
  palette: string[];
  referenceImages: string[];
}

export interface DiagnosticLogEntry {
  id: string;
  timestamp: string;
  stage: string;
  sceneId?: string;
  provider?: string;
  status: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export interface Keyframe {
  id: string;
  timeSec: number;
  property: 'x' | 'y' | 'scale' | 'rotation' | 'opacity';
  value: number;
  easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
}

export interface ClipColorGrade {
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  exposure: number; // -100 to 100
  temperature: number; // -100 to 100
  tint: number; // -100 to 100
  blur: number; // 0 to 20
  sharpen: number; // 0 to 100
  vignette: number; // 0 to 100
}

export interface ClipTransform {
  x: number; // % offset -100 to 100
  y: number; // % offset -100 to 100
  scale: number; // 0.1 to 3
  rotation: number; // degrees
  opacity: number; // 0 to 1
  cropTop?: number; // % 0 to 45
  cropBottom?: number;
  cropLeft?: number;
  cropRight?: number;
}

export interface TimelineClip {
  id: string;
  trackId: string;
  sceneId?: string;
  groupId?: string;
  type: 'video' | 'image' | 'text' | 'subtitle' | 'audio' | 'shape';
  name: string;
  startSec: number;
  durationSec: number;
  trimStartSec?: number;
  mediaUrl?: string;
  textContent?: string;
  fontFamily?: string;
  fontSize?: number;
  textAlign?: 'left' | 'center' | 'right';
  letterSpacing?: number;
  textColor?: string;
  bgColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  shadowEnabled?: boolean;
  shapeKind?: 'rectangle' | 'circle' | 'progress-bar' | 'chart-bar' | 'badge';
  animationPreset: AnimationPreset;
  transitionIn: TransitionType;
  transitionOut: TransitionType;
  cameraMovement?: CameraMovementId;
  speed: number;
  reversed?: boolean;
  freezeFrame?: boolean;
  volume: number; // 0 to 1
  fadeInSec: number;
  fadeOutSec: number;
  chromaKeyEnabled?: boolean;
  chromaKeyColor?: string;
  transform: ClipTransform;
  colorGrade: ClipColorGrade;
  keyframes: Keyframe[];
}

export interface TimelineTrack {
  id: string;
  name: string;
  type: 'video' | 'overlay' | 'text' | 'audio';
  locked: boolean;
  hidden: boolean;
  muted: boolean;
  volume: number;
}

export interface ProjectRevision {
  id: string;
  timestamp: string;
  label: string;
}

export interface VideoProject {
  id: string;
  userId: string;
  name: string;
  description: string;
  status: ProjectStatus;
  aspectRatio: AspectRatio;
  resolution: VideoResolution;
  fps: 24 | 25 | 30 | 50 | 60;
  durationSec: number;
  style: string;
  modelId: string;
  thumbnailUrl?: string;
  originalPrompt?: string;
  semanticAnalysis?: SemanticAnalysis;
  continuityBible?: ContinuityBible;
  diagnosticLogs?: DiagnosticLogEntry[];
  scenes: SceneItem[];
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  history: ProjectRevision[];
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  userId: string;
  name: string;
  category: string;
  type: 'video' | 'image' | 'audio' | 'music' | 'sfx' | 'element' | 'font';
  url: string;
  durationSec?: number;
  favorite: boolean;
  source: 'system' | 'upload' | 'generated';
  createdAt: string;
}

export interface VoiceOption {
  id: string;
  name: string;
  language: LanguageCode;
  languageLabel: string;
  accent: string;
  gender: 'male' | 'female' | 'neutral';
  ageGroup: 'young-adult' | 'mature';
  category: string;
  characteristics: string;
  provider: 'gemini-tts' | 'elevenlabs' | 'browser-speech' | 'custom-clone' | 'external-adapter';
  prebuiltVoiceName?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  elevenLabsVoiceId?: string;
  previewUrl?: string;
  isLive: boolean;
  sampleText: string;
}

export interface CustomVoiceRecording {
  id: string;
  userId: string;
  name: string;
  language: LanguageCode;
  audioDataUrl: string;
  durationSec: number;
  consentVerified: boolean;
  elevenLabsVoiceId?: string;
  createdAt: string;
}

export interface AvatarItem {
  id: string;
  userId?: string;
  name: string;
  role: string;
  style: string;
  imageUrl: string;
  languages: LanguageCode[];
  recommendedVoiceId: string;
  isCustom?: boolean;
  consentVerified?: boolean;
}

export interface CreditTransaction {
  id: string;
  userId: string;
  action: string;
  category: 'video' | 'image' | 'narration' | 'avatar' | 'transcription' | 'export' | 'refund' | 'grant';
  amount: number; // negative for spend, positive for refund/grant
  balanceAfter: number;
  status: 'completed' | 'refunded' | 'failed';
  createdAt: string;
}

export interface RenderJob {
  id: string;
  userId: string;
  projectId: string;
  projectName: string;
  format: 'mp4' | 'webm';
  resolution: VideoResolution;
  fps: number;
  aspectRatio: AspectRatio;
  includeAudio: boolean;
  filename: string;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  stage: string;
  estimatedSec: number;
  downloadUrl?: string;
  error?: string;
  createdAt: string;
}

export interface VideoGenerationJob {
  id: string;
  userId: string;
  sceneId?: string;
  providerId: string;
  prompt: string;
  aspectRatio: AspectRatio;
  resolution: VideoResolution;
  durationSec: number;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  stage: string;
  mediaType?: 'video' | 'image';
  mediaUrl?: string;
  interactionId?: string;
  requiresPaidKey?: boolean;
  error?: string;
  creditCost: number;
  createdAt: string;
  updatedAt: string;
}

export interface AvatarGenerationJob {
  id: string;
  userId: string;
  avatarId: string;
  avatarName: string;
  providerId: 'did-avatar-adapter' | 'heygen-avatar-adapter';
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  stage: string;
  videoUrl?: string;
  audioUrl?: string;
  durationSec?: number;
  error?: string;
  requiresConfig?: boolean;
  creditCost: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubtitleCue {
  startSec: number;
  durationSec: number;
  text: string;
}

export interface GoogleDriveUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  thumbnailLink?: string;
  webViewLink?: string;
  iconLink?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  isGuest: boolean;
  preferredLanguage: LanguageCode;
  role: string;
  credits: number;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface ProviderStatus {
  id: string;
  name: string;
  vendor: string;
  category: 'llm' | 'video' | 'image' | 'voice' | 'avatar' | 'music' | 'render';
  description: string;
  supportedFeatures: string[];
  limitations: string;
  resolutions: VideoResolution[];
  maxDurationSec: number;
  estimatedCredits: number;
  available: boolean;
  requiresPaidKey?: boolean;
  envVarHint?: string;
}

export interface GenerationHistoryEntry {
  id: string;
  userId: string;
  projectId?: string;
  mode: string;
  prompt: string;
  modelId: string;
  status: 'completed' | 'failed' | 'demo';
  creditsUsed: number;
  outputSummary: string;
  createdAt: string;
}

export interface AssistantAction {
  type:
    | 'updateAspectRatio'
    | 'addSubtitleTrack'
    | 'addTextClip'
    | 'applyTransitionAll'
    | 'setSpeedAll'
    | 'updateColorGradeAll'
    | 'splitEverySeconds'
    | 'replaceScenes';
  label: string;
  payload: Record<string, unknown>;
}

import type {
  AspectRatio,
  AssistantAction,
  ClipColorGrade,
  ContinuityBible,
  DiagnosticLogEntry,
  SceneItem,
  SemanticAnalysis,
  TimelineClip,
  TimelineTrack,
  TransitionType,
  VideoProject,
  VideoResolution,
} from '../types/studio';
import type { VideoTemplateDef } from '../data/catalog';

export const DEFAULT_COLOR_GRADE: ClipColorGrade = {
  brightness: 0,
  contrast: 4,
  saturation: 4,
  exposure: 0,
  temperature: 0,
  tint: 0,
  blur: 0,
  sharpen: 8,
  vignette: 14,
};

export function buildProjectFromScenes(params: {
  id?: string;
  userId: string;
  name: string;
  description: string;
  originalPrompt?: string;
  aspectRatio: AspectRatio;
  resolution: VideoResolution;
  fps: 24 | 25 | 30 | 50 | 60;
  style: string;
  modelId: string;
  scenes: SceneItem[];
  semanticAnalysis?: SemanticAnalysis;
  continuityBible?: ContinuityBible;
  diagnosticLogs?: DiagnosticLogEntry[];
  musicAudioUrl?: string;
  includeSubtitles?: boolean;
}): VideoProject {
  const now = new Date().toISOString();
  const tracks: TimelineTrack[] = [
    { id: 'trk_v1', name: 'Vídeo Principal', type: 'video', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'trk_o1', name: 'Motion & Formas', type: 'overlay', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'trk_t1', name: 'Textos & Legendas', type: 'text', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'trk_a1', name: 'Narração & Áudio', type: 'audio', locked: false, hidden: false, muted: false, volume: 1 },
  ];

  const clips: TimelineClip[] = [];
  let cursor = 0;

  params.scenes.forEach((scene, idx) => {
    const dur = Math.max(2, scene.durationSec || 5);
    const hasVideo = Boolean(scene.videoUrl) || scene.mediaType === 'video';
    const mediaUrl = scene.videoUrl || scene.imageUrl || undefined;
    const clipType: TimelineClip['type'] = hasVideo ? 'video' : 'image';

    clips.push({
      id: `clp_v_${idx + 1}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      trackId: 'trk_v1',
      sceneId: scene.id,
      type: clipType,
      name: `Cena ${idx + 1} · ${scene.title}`,
      startSec: cursor,
      durationSec: dur,
      trimStartSec: 0,
      mediaUrl,
      bgColor: scene.bgColor || '#0E121D',
      animationPreset: scene.motionPreset || 'scale',
      transitionIn: idx === 0 ? 'fade' : scene.transition || 'dissolve',
      transitionOut: scene.transition || 'dissolve',
      cameraMovement: scene.cameraMovement || 'dolly-in',
      speed: 1,
      volume: 1,
      fadeInSec: 0.25,
      fadeOutSec: 0.25,
      transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
      colorGrade: { ...DEFAULT_COLOR_GRADE },
      keyframes: [],
    });

    if (params.includeSubtitles !== false && (scene.subtitleText || scene.narrationText)) {
      clips.push({
        id: `clp_t_${idx + 1}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        trackId: 'trk_t1',
        sceneId: scene.id,
        type: 'subtitle',
        name: `Legenda ${idx + 1}`,
        startSec: cursor + 0.2,
        durationSec: Math.max(1.2, dur - 0.4),
        textContent: scene.subtitleText || scene.narrationText.slice(0, 64),
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 38,
        textAlign: 'center',
        letterSpacing: 0,
        textColor: '#F5F7FA',
        bgColor: 'rgba(11, 13, 18, 0.74)',
        strokeColor: scene.accentColor || '#8B5CF6',
        strokeWidth: 0,
        shadowEnabled: true,
        animationPreset: scene.motionPreset || 'kinetic-typography',
        transitionIn: 'fade',
        transitionOut: 'fade',
        speed: 1,
        volume: 1,
        fadeInSec: 0.15,
        fadeOutSec: 0.15,
        transform: { x: 0, y: 34, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...DEFAULT_COLOR_GRADE },
        keyframes: [],
      });
    }

    if (scene.audioUrl) {
      clips.push({
        id: `clp_a_${idx + 1}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        trackId: 'trk_a1',
        sceneId: scene.id,
        type: 'audio',
        name: `Narração Cena ${idx + 1}`,
        startSec: cursor,
        durationSec: dur,
        trimStartSec: 0,
        mediaUrl: scene.audioUrl,
        animationPreset: 'none',
        transitionIn: 'none',
        transitionOut: 'none',
        speed: 1,
        volume: 0.95,
        fadeInSec: 0.1,
        fadeOutSec: 0.2,
        transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...DEFAULT_COLOR_GRADE },
        keyframes: [],
      });
    }

    cursor += dur;
  });

  if (params.musicAudioUrl) {
    tracks.push({
      id: 'trk_a2',
      name: 'Trilha Sonora',
      type: 'audio',
      locked: false,
      hidden: false,
      muted: false,
      volume: 0.45,
    });
    clips.push({
      id: `clp_music_${Date.now()}`,
      trackId: 'trk_a2',
      type: 'audio',
      name: 'Trilha Musical IA',
      startSec: 0,
      durationSec: cursor,
      trimStartSec: 0,
      mediaUrl: params.musicAudioUrl,
      animationPreset: 'none',
      transitionIn: 'none',
      transitionOut: 'none',
      speed: 1,
      volume: 0.45,
      fadeInSec: 0.6,
      fadeOutSec: 1.0,
      transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
      colorGrade: { ...DEFAULT_COLOR_GRADE },
      keyframes: [],
    });
  }

  // Subtle progress bar overlay synced across duration
  clips.push({
    id: `clp_o_progress_${Date.now()}`,
    trackId: 'trk_o1',
    type: 'shape',
    name: 'Barra de Progresso',
    startSec: 0,
    durationSec: cursor,
    shapeKind: 'progress-bar',
    bgColor: params.scenes[0]?.accentColor || '#8B5CF6',
    animationPreset: 'reveal',
    transitionIn: 'none',
    transitionOut: 'none',
    speed: 1,
    volume: 1,
    fadeInSec: 0,
    fadeOutSec: 0,
    transform: { x: 0, y: -44, scale: 1, rotation: 0, opacity: 0.9 },
    colorGrade: { ...DEFAULT_COLOR_GRADE },
    keyframes: [],
  });

  const thumbImage = params.scenes.find((s) => s.imageUrl)?.imageUrl;

  return {
    id: params.id || `prj_${crypto.randomUUID()}`,
    userId: params.userId,
    name: params.name,
    description: params.description,
    originalPrompt: params.originalPrompt,
    status: 'completed',
    aspectRatio: params.aspectRatio,
    resolution: params.resolution,
    fps: params.fps,
    durationSec: cursor,
    style: params.style,
    modelId: params.modelId,
    thumbnailUrl: thumbImage,
    semanticAnalysis: params.semanticAnalysis,
    continuityBible: params.continuityBible,
    diagnosticLogs: params.diagnosticLogs || [],
    scenes: params.scenes,
    tracks,
    clips,
    history: [{ id: `rev_${Date.now()}`, timestamp: now, label: 'Projeto estruturado no Alfonsio AI' }],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Updates ONLY the single scene and its linked timeline clip without altering any other scenes or clips.
 */
export function updateSingleSceneInProject(
  project: VideoProject,
  updatedScene: SceneItem
): VideoProject {
  const next = structuredClone(project);
  const now = new Date().toISOString();
  next.scenes = next.scenes.map((s) => (s.id === updatedScene.id ? updatedScene : s));

  const newMediaUrl = updatedScene.videoUrl || updatedScene.imageUrl;
  const newClipType: TimelineClip['type'] =
    updatedScene.mediaType === 'video' || Boolean(updatedScene.videoUrl) ? 'video' : 'image';

  next.clips = next.clips.map((c) => {
    if (c.sceneId === updatedScene.id && (c.type === 'video' || c.type === 'image')) {
      return {
        ...c,
        type: newClipType,
        name: `Cena ${updatedScene.order} · ${updatedScene.title}`,
        mediaUrl: newMediaUrl || c.mediaUrl,
        bgColor: updatedScene.bgColor,
        cameraMovement: updatedScene.cameraMovement,
        transitionIn: updatedScene.transition,
      };
    }
    if (c.sceneId === updatedScene.id && c.type === 'subtitle') {
      return {
        ...c,
        textContent: updatedScene.subtitleText || c.textContent,
      };
    }
    return c;
  });

  next.history.unshift({
    id: `rev_${Date.now()}`,
    timestamp: now,
    label: `Cena ${updatedScene.order} regenerada isoladamente`,
  });
  next.updatedAt = now;
  return next;
}

export function buildProjectFromTemplate(userId: string, tpl: VideoTemplateDef): VideoProject {
  const scenes: SceneItem[] = tpl.scenes.map((s, idx) => ({
    id: `scn_tpl_${idx + 1}_${Date.now()}`,
    order: idx + 1,
    title: s.title,
    description: s.subtitle,
    durationSec: s.durationSec,
    visualPrompt: `${tpl.style} · ${s.title}`,
    style: tpl.style,
    narrationText: s.subtitle,
    subtitleText: s.subtitle,
    cameraMovement: idx === 0 ? 'dolly-in' : idx === 1 ? 'orbit' : 'cinematic-push',
    transition: idx === 0 ? 'fade' : 'dissolve',
    accentColor: s.accentColor,
    bgColor: '#0B0D12',
    mediaType: 'image',
    imageUrl: s.imageUrl,
    motionPreset: 'kinetic-typography',
    generationStatus: 'ready',
  }));

  return buildProjectFromScenes({
    userId,
    name: `${tpl.name}`,
    description: tpl.description,
    aspectRatio: tpl.aspectRatio,
    resolution: '1080p',
    fps: 30,
    style: tpl.style,
    modelId: 'alfonsio-motion-engine',
    scenes,
    includeSubtitles: true,
  });
}

export function applyAssistantAction(project: VideoProject, action: AssistantAction): VideoProject {
  const next: VideoProject = structuredClone(project);
  const now = new Date().toISOString();

  if (action.type === 'updateAspectRatio') {
    const ratio = action.payload.aspectRatio as AspectRatio;
    if (['16:9', '9:16', '1:1', '4:5', '21:9'].includes(ratio)) {
      next.aspectRatio = ratio;
    }
  } else if (action.type === 'addTextClip') {
    const text = String(action.payload.text || 'Alfonsio AI');
    const startSec = Number(action.payload.startSec) || 0;
    const durationSec = Math.max(1, Number(action.payload.durationSec) || 3.5);
    const textTrack = next.tracks.find((t) => t.type === 'text') || next.tracks[0];
    next.clips.push({
      id: `clp_ai_txt_${Date.now()}`,
      trackId: textTrack.id,
      type: 'text',
      name: `Título IA · ${text.slice(0, 18)}`,
      startSec,
      durationSec,
      textContent: text,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 46,
      textAlign: 'center',
      letterSpacing: 0,
      textColor: '#FFFFFF',
      bgColor: 'rgba(139, 92, 246, 0.85)',
      strokeColor: '#38D9F5',
      strokeWidth: 0,
      shadowEnabled: true,
      animationPreset: (action.payload.preset as TimelineClip['animationPreset']) || 'kinetic-typography',
      transitionIn: 'fade',
      transitionOut: 'fade',
      speed: 1,
      volume: 1,
      fadeInSec: 0.2,
      fadeOutSec: 0.2,
      transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
      colorGrade: { ...DEFAULT_COLOR_GRADE },
      keyframes: [],
    });
  } else if (action.type === 'addSubtitleTrack') {
    const cues = Array.isArray(action.payload.cues)
      ? (action.payload.cues as Array<{ startSec: number; durationSec: number; text: string }>)
      : [];
    const textTrack = next.tracks.find((t) => t.type === 'text') || next.tracks[0];
    cues.forEach((cue, i) => {
      next.clips.push({
        id: `clp_ai_sub_${Date.now()}_${i}`,
        trackId: textTrack.id,
        type: 'subtitle',
        name: `Legenda IA ${i + 1}`,
        startSec: Number(cue.startSec) || i * 3,
        durationSec: Math.max(1.5, Number(cue.durationSec) || 3),
        textContent: String(cue.text || ''),
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 38,
        textAlign: 'center',
        letterSpacing: 0,
        textColor: '#F5F7FA',
        bgColor: 'rgba(11, 13, 18, 0.78)',
        strokeColor: '#8B5CF6',
        strokeWidth: 0,
        shadowEnabled: true,
        animationPreset: 'pop',
        transitionIn: 'fade',
        transitionOut: 'fade',
        speed: 1,
        volume: 1,
        fadeInSec: 0.15,
        fadeOutSec: 0.15,
        transform: { x: 0, y: 32, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...DEFAULT_COLOR_GRADE },
        keyframes: [],
      });
    });
  } else if (action.type === 'applyTransitionAll') {
    const transition = (action.payload.transition as TransitionType) || 'zoom';
    next.clips = next.clips.map((c) =>
      c.type === 'image' || c.type === 'video'
        ? { ...c, transitionIn: transition, transitionOut: transition }
        : c
    );
  } else if (action.type === 'setSpeedAll') {
    const speed = Math.max(0.5, Math.min(2.5, Number(action.payload.speed) || 1.15));
    next.clips = next.clips.map((c) =>
      c.type === 'image' || c.type === 'video' ? { ...c, speed } : c
    );
  } else if (action.type === 'updateColorGradeAll') {
    const contrast = Number(action.payload.contrast ?? 12);
    const saturation = Number(action.payload.saturation ?? 8);
    const vignette = Number(action.payload.vignette ?? 22);
    next.clips = next.clips.map((c) =>
      c.type === 'image' || c.type === 'video'
        ? { ...c, colorGrade: { ...c.colorGrade, contrast, saturation, vignette } }
        : c
    );
  } else if (action.type === 'splitEverySeconds') {
    const interval = Math.max(2, Number(action.payload.intervalSec) || 4);
    const updatedClips: TimelineClip[] = [];
    for (const c of next.clips) {
      if ((c.type === 'image' || c.type === 'video') && c.durationSec > interval + 1) {
        const firstDur = interval;
        const secondDur = c.durationSec - interval;
        updatedClips.push({ ...c, durationSec: firstDur, name: `${c.name} (A)` });
        updatedClips.push({
          ...c,
          id: `${c.id}_split_${Date.now()}`,
          startSec: c.startSec + firstDur,
          trimStartSec: (c.trimStartSec ?? 0) + firstDur,
          durationSec: secondDur,
          name: `${c.name} (B)`,
          transitionIn: 'zoom',
        });
      } else {
        updatedClips.push(c);
      }
    }
    next.clips = updatedClips;
  }

  next.durationSec = Math.max(
    4,
    next.clips.reduce((max, c) => Math.max(max, c.startSec + c.durationSec), 0)
  );
  next.history.unshift({ id: `rev_${Date.now()}`, timestamp: now, label: `IA: ${action.label}` });
  next.updatedAt = now;
  return next;
}

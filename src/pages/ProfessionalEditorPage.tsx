import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Captions,
  Clapperboard,
  Copy,
  Crop,
  Download,
  Eye,
  EyeOff,
  Film,
  HardDrive,
  KeyRound,
  Layers,
  Link2,
  Loader2,
  Lock,
  Magnet,
  Maximize2,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Scissors,
  SkipBack,
  Sliders,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Unlink,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  ANIMATION_PRESETS,
  SYSTEM_MEDIA_ASSETS,
  TRANSITION_LIBRARY,
  VIDEO_TEMPLATES,
} from '../data/catalog';
import type {
  AnimationPreset,
  AspectRatio,
  SceneItem,
  SubtitleCue,
  TimelineClip,
  TimelineTrack,
  TransitionType,
} from '../types/studio';
import {
  DEFAULT_COLOR_GRADE,
  buildProjectFromTemplate,
  updateSingleSceneInProject,
} from '../utils/projectBuilder';

type LeftDockTab =
  | 'scenes'
  | 'media'
  | 'audio'
  | 'text'
  | 'elements'
  | 'effects'
  | 'transitions'
  | 'captions'
  | 'templates';
type InspectorTab = 'transform' | 'color' | 'text' | 'audio' | 'keyframes';

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

function getAspectDimensions(ratio: AspectRatio): { w: number; h: number } {
  switch (ratio) {
    case '9:16':
      return { w: 540, h: 960 };
    case '1:1':
      return { w: 720, h: 720 };
    case '4:5':
      return { w: 640, h: 800 };
    case '21:9':
      return { w: 1050, h: 450 };
    case '16:9':
    default:
      return { w: 960, h: 540 };
  }
}

function isVideoMedia(clip: TimelineClip): boolean {
  if (clip.type === 'video') return true;
  if (!clip.mediaUrl) return false;
  return /\.(mp4|webm|mov)(\?|$)/i.test(clip.mediaUrl) || clip.mediaUrl.startsWith('data:video/');
}

function interpolateKeyframes(clip: TimelineClip, localTime: number) {
  const base = { ...clip.transform };
  const props: Array<'x' | 'y' | 'scale' | 'rotation' | 'opacity'> = [
    'x',
    'y',
    'scale',
    'rotation',
    'opacity',
  ];
  for (const prop of props) {
    const kfs = clip.keyframes
      .filter((k) => k.property === prop)
      .sort((a, b) => a.timeSec - b.timeSec);
    if (kfs.length === 0) continue;
    if (localTime <= kfs[0].timeSec) {
      base[prop] = kfs[0].value;
    } else if (localTime >= kfs[kfs.length - 1].timeSec) {
      base[prop] = kfs[kfs.length - 1].value;
    } else {
      for (let i = 0; i < kfs.length - 1; i++) {
        const k1 = kfs[i];
        const k2 = kfs[i + 1];
        if (localTime >= k1.timeSec && localTime <= k2.timeSec) {
          const span = Math.max(0.001, k2.timeSec - k1.timeSec);
          let t = (localTime - k1.timeSec) / span;
          if (k1.easing === 'ease-in-out') t = t * t * (3 - 2 * t);
          else if (k1.easing === 'ease-in') t = t * t;
          else if (k1.easing === 'ease-out') t = 1 - (1 - t) * (1 - t);
          base[prop] = k1.value + (k2.value - k1.value) * t;
          break;
        }
      }
    }
  }
  return base;
}

export function ProfessionalEditorPage() {
  const {
    user,
    userAssets,
    activeProject,
    setActiveProject,
    saveProject,
    saveStatus,
    undo,
    redo,
    canUndo,
    canRedo,
    setAssistantOpen,
    setExportModalOpen,
    navigate,
    notify,
    apiFetch,
    refreshCredits,
    openDriveImportModal,
    t,
  } = useStudio();

  const [leftTab, setLeftTab] = useState<LeftDockTab>('scenes');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('transform');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [timelineZoom, setTimelineZoom] = useState(56);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [previewQuality, setPreviewQuality] = useState<'draft' | 'hd'>('hd');
  const [renderTick, setRenderTick] = useState(0);
  const [regeneratingSceneId, setRegeneratingSceneId] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [selectedTranscribeClipId, setSelectedTranscribeClipId] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const timelineTracksAreaRef = useRef<HTMLDivElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const videoCacheRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const dragStateRef = useRef<{
    mode: 'move' | 'resize-right' | 'resize-left';
    clipId: string;
    groupClipIds: string[];
    startX: number;
    startY: number;
    origClips: Record<string, { startSec: number; durationSec: number; trimStartSec: number; trackId: string }>;
  } | null>(null);

  const scrubbingRef = useRef(false);

  const project = activeProject;
  const totalDuration = useMemo(() => {
    if (!project) return 15;
    const clipMax = project.clips.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);
    return Math.max(5, project.durationSec || 0, clipMax);
  }, [project]);

  const selectedClip = useMemo(
    () => project?.clips.find((c) => c.id === selectedClipId) || null,
    [project, selectedClipId]
  );

  // Default left tab: if project has scenes show scenes, otherwise media
  useEffect(() => {
    if (project && project.scenes.length === 0 && leftTab === 'scenes') {
      setLeftTab('media');
    }
  }, [project, leftTab]);

  // Select first clip automatically if none selected
  useEffect(() => {
    if (project && project.clips.length > 0 && !project.clips.some((c) => c.id === selectedClipId)) {
      setSelectedClipId(project.clips[0].id);
      setSelectedClipIds([project.clips[0].id]);
    }
  }, [project, selectedClipId]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, totalDuration]);

  // Sync HTMLVideoElement cache for video clips
  useEffect(() => {
    if (!project) return;
    const hiddenTracks = new Set(project.tracks.filter((tr) => tr.hidden).map((tr) => tr.id));
    const videoClips = project.clips.filter((c) => isVideoMedia(c) && Boolean(c.mediaUrl));
    const activeUrls = new Set(videoClips.map((c) => c.mediaUrl!));

    // Pause inactive cached videos
    for (const [url, vid] of videoCacheRef.current.entries()) {
      if (!activeUrls.has(url)) {
        vid.pause();
        videoCacheRef.current.delete(url);
      }
    }

    for (const clip of videoClips) {
      const url = clip.mediaUrl!;
      let vid = videoCacheRef.current.get(url);
      if (!vid) {
        vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'auto';
        vid.loop = true;
        vid.src = url;
        vid.addEventListener('loadeddata', () => setRenderTick((t) => t + 1));
        vid.addEventListener('seeked', () => setRenderTick((t) => t + 1));
        videoCacheRef.current.set(url, vid);
      }

      const isVisibleNow =
        !hiddenTracks.has(clip.trackId) &&
        currentTime >= clip.startSec &&
        currentTime <= clip.startSec + clip.durationSec;

      if (!isVisibleNow) {
        if (!vid.paused) vid.pause();
        continue;
      }

      const speed = Math.max(0.25, Math.min(2.5, clip.speed || 1));
      vid.playbackRate = speed;
      const localT = Math.max(0, currentTime - clip.startSec);
      const rawOffset = (clip.trimStartSec ?? 0) + localT * speed;
      const vidDur = vid.duration && Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 0;
      const targetOffset = vidDur > 0 ? (clip.freezeFrame ? clip.trimStartSec ?? 0 : rawOffset % vidDur) : rawOffset;

      if (isPlaying && !clip.freezeFrame) {
        if (Math.abs(vid.currentTime - targetOffset) > 0.35 && vid.readyState >= 1) {
          try {
            vid.currentTime = targetOffset;
          } catch {
            // ignore before ready
          }
        }
        if (vid.paused) {
          void vid.play().catch(() => undefined);
        }
      } else {
        if (!vid.paused) vid.pause();
        if (vid.readyState >= 1 && Math.abs(vid.currentTime - targetOffset) > 0.04) {
          try {
            vid.currentTime = targetOffset;
          } catch {
            // ignore seek error
          }
        }
      }
    }
  }, [project, currentTime, isPlaying]);

  // Sync audio clips playback (with track volume + fadeIn/fadeOut envelope + trimStartSec)
  useEffect(() => {
    if (!project) return;
    const trackMap = new Map(project.tracks.map((tr) => [tr.id, tr]));
    const activeAudioClips = project.clips.filter((c) => {
      const tr = trackMap.get(c.trackId);
      return (
        c.type === 'audio' &&
        c.mediaUrl &&
        tr &&
        !tr.muted &&
        currentTime >= c.startSec &&
        currentTime <= c.startSec + c.durationSec
      );
    });

    const activeIds = new Set(activeAudioClips.map((c) => c.id));
    for (const [id, el] of audioElementsRef.current.entries()) {
      if (!activeIds.has(id) || !isPlaying) {
        el.pause();
      }
    }

    if (isPlaying) {
      for (const clip of activeAudioClips) {
        if (!clip.mediaUrl) continue;
        let el = audioElementsRef.current.get(clip.id);
        if (!el) {
          el = new Audio(clip.mediaUrl);
          audioElementsRef.current.set(clip.id, el);
        }
        const tr = trackMap.get(clip.trackId);
        const trackVol = tr?.volume ?? 1;
        const localT = Math.max(0, currentTime - clip.startSec);
        let env = 1;
        if (clip.fadeInSec > 0 && localT < clip.fadeInSec) {
          env *= localT / clip.fadeInSec;
        }
        const rem = clip.durationSec - localT;
        if (clip.fadeOutSec > 0 && rem < clip.fadeOutSec) {
          env *= Math.max(0, rem / clip.fadeOutSec);
        }
        el.volume = Math.max(0, Math.min(1, clip.volume * trackVol * env));
        el.playbackRate = Math.max(0.25, Math.min(2.5, clip.speed || 1));

        const targetOffset = (clip.trimStartSec ?? 0) + localT * (clip.speed || 1);
        if (Math.abs(el.currentTime - targetOffset) > 0.35) {
          try {
            el.currentTime = targetOffset;
          } catch {
            // ignore before metadata load
          }
        }
        if (el.paused) {
          void el.play().catch(() => undefined);
        }
      }
    }
  }, [isPlaying, currentTime, project]);

  // Cleanup audio & video elements on unmount
  useEffect(() => {
    const audioCache = audioElementsRef.current;
    const vidCache = videoCacheRef.current;
    return () => {
      for (const el of audioCache.values()) el.pause();
      for (const vid of vidCache.values()) vid.pause();
    };
  }, []);

  // Render interactive HTML5 Canvas Preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !project) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h } = getAspectDimensions(project.aspectRatio);
    const scaleFactor = previewQuality === 'draft' ? 0.65 : 1;
    canvas.width = Math.round(w * scaleFactor);
    canvas.height = Math.round(h * scaleFactor);

    ctx.save();
    ctx.scale(scaleFactor, scaleFactor);
    ctx.fillStyle = '#0B0D12';
    ctx.fillRect(0, 0, w, h);

    const hiddenTracks = new Set(project.tracks.filter((tr) => tr.hidden).map((tr) => tr.id));
    const visibleClips = project.clips.filter(
      (c) =>
        !hiddenTracks.has(c.trackId) &&
        c.type !== 'audio' &&
        currentTime >= c.startSec &&
        currentTime <= c.startSec + c.durationSec
    );

    const layerWeight = (tp: TimelineClip['type']) =>
      tp === 'video' || tp === 'image' ? 1 : tp === 'shape' ? 2 : 3;
    visibleClips.sort((a, b) => layerWeight(a.type) - layerWeight(b.type));

    for (const clip of visibleClips) {
      const localT = Math.max(0, currentTime - clip.startSec);
      const progress = Math.min(1, localT / Math.max(0.01, clip.durationSec));
      const xf = interpolateKeyframes(clip, localT);

      let animOpacity = xf.opacity;
      let animScale = xf.scale;
      let animOffsetX = 0;
      let animOffsetY = 0;

      if (clip.fadeInSec > 0 && localT < clip.fadeInSec) {
        animOpacity *= localT / clip.fadeInSec;
      }
      const rem = clip.durationSec - localT;
      if (clip.fadeOutSec > 0 && rem < clip.fadeOutSec) {
        animOpacity *= Math.max(0, rem / clip.fadeOutSec);
      }

      if (clip.animationPreset === 'slide-in' && localT < 0.6) {
        animOffsetX = (1 - localT / 0.6) * -60;
      } else if (clip.animationPreset === 'pop' && localT < 0.35) {
        animScale *= 0.8 + (localT / 0.35) * 0.2;
      } else if (clip.animationPreset === 'scale') {
        animScale *= 1 + progress * 0.06;
      }

      if (clip.cameraMovement === 'dolly-in' || clip.cameraMovement === 'zoom-in') {
        animScale *= 1 + progress * 0.08;
      } else if (clip.cameraMovement === 'dolly-out' || clip.cameraMovement === 'zoom-out') {
        animScale *= 1.08 - progress * 0.08;
      } else if (clip.cameraMovement === 'pan-left') {
        animOffsetX -= progress * 28;
      } else if (clip.cameraMovement === 'pan-right') {
        animOffsetX += progress * 28;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, animOpacity));

      const cx = w / 2 + (xf.x / 100) * w + animOffsetX;
      const cy = h / 2 + (xf.y / 100) * h + animOffsetY;
      ctx.translate(cx, cy);
      ctx.rotate((xf.rotation * Math.PI) / 180);
      ctx.scale(animScale, animScale);

      const cg = clip.colorGrade;
      const bright = 100 + (cg?.brightness ?? 0) + (cg?.exposure ?? 0) * 0.5;
      const cont = 100 + (cg?.contrast ?? 0);
      const sat = 100 + (cg?.saturation ?? 0);
      const blur = cg?.blur ?? 0;
      ctx.filter = `brightness(${bright}%) contrast(${cont}%) saturate(${sat}%) blur(${blur}px)`;

      if (clip.type === 'image' || clip.type === 'video') {
        if (clip.bgColor) {
          ctx.fillStyle = clip.bgColor;
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }

        const cropL = Math.max(0, Math.min(45, xf.cropLeft ?? 0)) / 100;
        const cropR = Math.max(0, Math.min(45, xf.cropRight ?? 0)) / 100;
        const cropT = Math.max(0, Math.min(45, xf.cropTop ?? 0)) / 100;
        const cropB = Math.max(0, Math.min(45, xf.cropBottom ?? 0)) / 100;

        const drawMediaSource = (srcEl: HTMLImageElement | HTMLVideoElement, srcW: number, srcH: number) => {
          const sx = srcW * cropL;
          const sy = srcH * cropT;
          const sw = Math.max(2, srcW * (1 - cropL - cropR));
          const sh = Math.max(2, srcH * (1 - cropT - cropB));
          const srcAspect = sw / sh;
          const canvasAspect = w / h;
          let drawW = w;
          let drawH = h;
          if (srcAspect > canvasAspect) {
            drawH = h;
            drawW = h * srcAspect;
          } else {
            drawW = w;
            drawH = w / srcAspect;
          }
          ctx.drawImage(srcEl, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
        };

        if (clip.mediaUrl) {
          if (isVideoMedia(clip)) {
            const vid = videoCacheRef.current.get(clip.mediaUrl);
            if (vid && vid.readyState >= 2 && vid.videoWidth > 0) {
              drawMediaSource(vid, vid.videoWidth, vid.videoHeight);
            }
          } else {
            let img = imageCacheRef.current.get(clip.mediaUrl);
            if (!img) {
              img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => setRenderTick((t) => t + 1);
              img.src = clip.mediaUrl;
              imageCacheRef.current.set(clip.mediaUrl, img);
            }
            if (img.complete && img.naturalWidth > 0) {
              drawMediaSource(img, img.naturalWidth, img.naturalHeight);
            }
          }
        }

        if ((cg?.vignette ?? 0) > 4) {
          const grad = ctx.createRadialGradient(0, 0, w * 0.25, 0, 0, w * 0.72);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, (cg.vignette / 100) * 0.85)})`);
          ctx.fillStyle = grad;
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }
      } else if (clip.type === 'shape') {
        ctx.filter = 'none';
        if (clip.shapeKind === 'progress-bar') {
          const barW = w * 0.88;
          const barH = 6;
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fillRect(-barW / 2, -barH / 2, barW, barH);
          ctx.fillStyle = clip.bgColor || '#8B5CF6';
          ctx.fillRect(-barW / 2, -barH / 2, barW * (currentTime / totalDuration), barH);
        } else if (clip.shapeKind === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, 72, 0, Math.PI * 2);
          ctx.fillStyle = clip.bgColor || '#8B5CF6';
          ctx.fill();
        } else if (clip.shapeKind === 'chart-bar') {
          const bars = [0.45, 0.75, 0.62, 0.92];
          bars.forEach((v, i) => {
            const bh = 140 * v * Math.min(1, progress * 2.5);
            ctx.fillStyle = i % 2 === 0 ? '#8B5CF6' : '#4389FF';
            ctx.fillRect(-100 + i * 54, 70 - bh, 36, bh);
          });
        } else {
          ctx.fillStyle = clip.bgColor || '#8B5CF6';
          ctx.fillRect(-110, -45, 220, 90);
        }
      } else if (clip.type === 'text' || clip.type === 'subtitle') {
        ctx.filter = 'none';
        let txt = clip.textContent || '';
        if (clip.animationPreset === 'typewriter') {
          const chars = Math.max(1, Math.floor(txt.length * Math.min(1, localT / 1.5)));
          txt = txt.slice(0, chars);
        }
        const fSize = Math.round(((clip.fontSize || 36) * w) / 960);
        ctx.font = `600 ${fSize}px "${clip.fontFamily || 'Plus Jakarta Sans'}", sans-serif`;
        const align = clip.textAlign || 'center';
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        const metrics = ctx.measureText(txt);
        const padX = 24;
        const padY = 14;
        const boxW = Math.min(w - 48, metrics.width + padX * 2);
        const boxH = fSize + padY * 2;

        if (clip.bgColor) {
          ctx.fillStyle = clip.bgColor;
          ctx.beginPath();
          ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 10);
          ctx.fill();
        }
        if (clip.shadowEnabled) {
          ctx.shadowColor = 'rgba(0,0,0,0.65)';
          ctx.shadowBlur = 12;
        }

        const drawTextX =
          align === 'left' ? -boxW / 2 + padX : align === 'right' ? boxW / 2 - padX : 0;

        if ((clip.strokeWidth || 0) > 0 && clip.strokeColor) {
          ctx.lineWidth = clip.strokeWidth || 2;
          ctx.strokeStyle = clip.strokeColor;
          ctx.strokeText(txt, drawTextX, 0, w - 72);
        }
        ctx.fillStyle = clip.textColor || '#F5F7FA';
        ctx.fillText(txt, drawTextX, 0, w - 72);
      }

      ctx.restore();
    }

    ctx.restore();
  }, [project, currentTime, previewQuality, totalDuration, renderTick]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleSplitSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Timeline drag (X + cross-track Y), left/right trim, and ruler scrubbing
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (scrubbingRef.current && timelineTracksAreaRef.current) {
        const rect = timelineTracksAreaRef.current.getBoundingClientRect();
        const scrollLeft = timelineTracksAreaRef.current.scrollLeft;
        const x = Math.max(0, e.clientX - rect.left + scrollLeft);
        setCurrentTime(Math.min(totalDuration, x / timelineZoom));
        return;
      }

      const drag = dragStateRef.current;
      if (!drag || !project) return;

      const deltaSec = (e.clientX - drag.startX) / timelineZoom;
      const trackRowHeight = 44; // h-11 = 44px
      const deltaTracks = Math.round((e.clientY - drag.startY) / trackRowHeight);
      const snap = (val: number) => (snapEnabled ? Math.round(val * 4) / 4 : val);

      const updatedClips = project.clips.map((c) => {
        const orig = drag.origClips[c.id];
        if (!orig) return c;
        const trObj = project.tracks.find((tr) => tr.id === c.trackId);
        if (trObj?.locked) return c;

        if (drag.mode === 'move') {
          let nextTrackId = orig.trackId;
          if (drag.groupClipIds.length === 1 && deltaTracks !== 0) {
            const origIdx = project.tracks.findIndex((tr) => tr.id === orig.trackId);
            const targetIdx = Math.max(0, Math.min(project.tracks.length - 1, origIdx + deltaTracks));
            const targetTrack = project.tracks[targetIdx];
            if (targetTrack && !targetTrack.locked) {
              nextTrackId = targetTrack.id;
            }
          }
          return {
            ...c,
            trackId: nextTrackId,
            startSec: Math.max(0, snap(orig.startSec + deltaSec)),
          };
        }

        if (drag.mode === 'resize-right') {
          return {
            ...c,
            durationSec: Math.max(0.5, snap(orig.durationSec + deltaSec)),
          };
        }

        // resize-left: move startSec forward/back while adjusting durationSec & trimStartSec
        const maxTrimForward = orig.durationSec - 0.5;
        const clampedDelta = Math.max(-orig.startSec, Math.min(maxTrimForward, snap(deltaSec)));
        const nextStart = Math.max(0, orig.startSec + clampedDelta);
        const appliedDelta = nextStart - orig.startSec;
        return {
          ...c,
          startSec: nextStart,
          durationSec: Math.max(0.5, orig.durationSec - appliedDelta),
          trimStartSec: Math.max(0, orig.trimStartSec + appliedDelta),
        };
      });

      setActiveProject({ ...project, clips: updatedClips }, false);
    };

    const onUp = () => {
      dragStateRef.current = null;
      scrubbingRef.current = false;
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [project, timelineZoom, snapEnabled, totalDuration, setActiveProject]);

  if (!project) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 rounded-xl bg-[#11141B] border border-[#292F3B] text-center space-y-4">
        <Film className="w-10 h-10 text-[#8B5CF6] mx-auto" />
        <h2 className="font-display text-lg font-semibold text-[#F5F7FA]">
          Nenhum projeto aberto no Editor Profissional
        </h2>
        <p className="text-xs text-[#A1A8B5]">
          Crie um vídeo com IA, escolha um template ou selecione um projeto existente para editar na timeline multi-trilhas.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('generator')}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-xs font-medium text-white"
          >
            Criar com IA
          </button>
          <button
            type="button"
            onClick={() => navigate('projects')}
            className="px-4 py-2 rounded-lg border border-[#292F3B] text-xs text-[#F5F7FA]"
          >
            Abrir Projetos
          </button>
        </div>
      </div>
    );
  }

  const updateSelectedClip = (patch: Partial<TimelineClip>) => {
    if (!selectedClip) return;
    const nextClips = project.clips.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c));
    setActiveProject({ ...project, clips: nextClips }, true);
  };

  const handleSplitSelected = () => {
    if (!selectedClip) return;
    if (
      currentTime <= selectedClip.startSec + 0.2 ||
      currentTime >= selectedClip.startSec + selectedClip.durationSec - 0.2
    ) {
      notify('Posicione o cursor', 'Mova o indicador de tempo dentro do clipe selecionado para dividir.', 'info');
      return;
    }
    const leftDur = currentTime - selectedClip.startSec;
    const rightDur = selectedClip.durationSec - leftDur;
    const splitClip: TimelineClip = {
      ...structuredClone(selectedClip),
      id: `clp_split_${Date.now()}`,
      name: `${selectedClip.name} (2)`,
      startSec: currentTime,
      trimStartSec: (selectedClip.trimStartSec ?? 0) + leftDur * (selectedClip.speed || 1),
      durationSec: rightDur,
    };
    const nextClips = project.clips.map((c) =>
      c.id === selectedClip.id ? { ...c, durationSec: leftDur } : c
    );
    nextClips.push(splitClip);
    setActiveProject({ ...project, clips: nextClips }, true);
    setSelectedClipId(splitClip.id);
    setSelectedClipIds([splitClip.id]);
  };

  const handleDuplicateSelected = () => {
    if (!selectedClip) return;
    const clone: TimelineClip = {
      ...structuredClone(selectedClip),
      id: `clp_dup_${Date.now()}`,
      groupId: undefined,
      name: `${selectedClip.name} · Cópia`,
      startSec: selectedClip.startSec + selectedClip.durationSec,
    };
    setActiveProject({ ...project, clips: [...project.clips, clone] }, true);
    setSelectedClipId(clone.id);
    setSelectedClipIds([clone.id]);
  };

  const handleDeleteSelected = () => {
    const idsToDelete = new Set(
      selectedClipIds.length > 0 ? selectedClipIds : selectedClip ? [selectedClip.id] : []
    );
    if (idsToDelete.size === 0) return;
    const nextClips = project.clips.filter((c) => !idsToDelete.has(c.id));
    setActiveProject({ ...project, clips: nextClips }, true);
    setSelectedClipId(nextClips[0]?.id || null);
    setSelectedClipIds(nextClips[0] ? [nextClips[0].id] : []);
  };

  const handleGroupSelected = () => {
    if (selectedClipIds.length < 2) {
      notify('Selecione 2+ clipes', 'Segure Shift ou Ctrl e clique em mais de um clipe para agrupar.', 'info');
      return;
    }
    const groupId = `grp_${Date.now()}`;
    const setIds = new Set(selectedClipIds);
    const nextClips = project.clips.map((c) => (setIds.has(c.id) ? { ...c, groupId } : c));
    setActiveProject({ ...project, clips: nextClips }, true);
    notify('Clipes agrupados', `${selectedClipIds.length} clipes agora movem juntos.`, 'success');
  };

  const handleUngroupSelected = () => {
    if (!selectedClip?.groupId) return;
    const gid = selectedClip.groupId;
    const nextClips = project.clips.map((c) => (c.groupId === gid ? { ...c, groupId: undefined } : c));
    setActiveProject({ ...project, clips: nextClips }, true);
    notify('Grupo desfeito', 'Clipes desvinculados com sucesso.', 'info');
  };

  const handleRegenerateSceneIsolated = async (scene: SceneItem) => {
    setRegeneratingSceneId(scene.id);
    try {
      const res = await apiFetch<{
        mediaType: 'video' | 'image';
        mediaUrl: string;
        providerId: string;
        interactionId?: string;
        diagnostic: string;
      }>('/api/ai/generate-scene-media', {
        method: 'POST',
        body: JSON.stringify({
          scene,
          providerId: scene.generationProvider || project.modelId || 'alfonsio-motion-engine',
          aspectRatio: project.aspectRatio,
          resolution: project.resolution,
          continuityNotes: project.continuityBible?.characterNotes || '',
        }),
      });

      const updatedScene: SceneItem = {
        ...scene,
        mediaType: res.mediaType,
        videoUrl: res.mediaType === 'video' ? res.mediaUrl : undefined,
        imageUrl: res.mediaType === 'image' ? res.mediaUrl : scene.imageUrl,
        interactionId: res.interactionId || scene.interactionId,
        generationProvider: res.providerId,
        generationStatus: 'ready',
      };
      const updatedProject = updateSingleSceneInProject(project, updatedScene);
      setActiveProject(updatedProject, true);
      void refreshCredits();
      notify(`Cena ${scene.order} regenerada`, res.diagnostic, 'success');
    } catch (err) {
      notify(
        `Falha na Cena ${scene.order}`,
        err instanceof Error ? err.message : 'Erro ao regenerar cena.',
        'error'
      );
    } finally {
      setRegeneratingSceneId(null);
    }
  };

  const addClipToTrack = (
    trackType: TimelineTrack['type'],
    partial: Omit<
      TimelineClip,
      | 'id'
      | 'trackId'
      | 'transform'
      | 'colorGrade'
      | 'keyframes'
      | 'speed'
      | 'volume'
      | 'fadeInSec'
      | 'fadeOutSec'
      | 'animationPreset'
      | 'transitionIn'
      | 'transitionOut'
    > & { animationPreset?: AnimationPreset; transitionIn?: TransitionType }
  ) => {
    const track = project.tracks.find((tr) => tr.type === trackType) || project.tracks[0];
    const newClip: TimelineClip = {
      ...partial,
      id: `clp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      trackId: track.id,
      trimStartSec: 0,
      animationPreset: partial.animationPreset || 'fade-in',
      transitionIn: partial.transitionIn || 'fade',
      transitionOut: 'fade',
      speed: 1,
      volume: 1,
      fadeInSec: 0.2,
      fadeOutSec: 0.2,
      transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
      colorGrade: { ...DEFAULT_COLOR_GRADE },
      keyframes: [],
    };
    setActiveProject({ ...project, clips: [...project.clips, newClip] }, true);
    setSelectedClipId(newClip.id);
    setSelectedClipIds([newClip.id]);
  };

  const handleUploadLocalMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const isAudio = file.type.startsWith('audio/');
      const isVideo = file.type.startsWith('video/');
      let finalUrl = reader.result;
      try {
        const res = await apiFetch<{ asset: { url: string } }>('/api/assets', {
          method: 'POST',
          body: JSON.stringify({
            name: file.name,
            category: isAudio ? 'Áudios' : isVideo ? 'Vídeos' : 'Imagens',
            type: isAudio ? 'audio' : isVideo ? 'video' : 'image',
            dataUrl: reader.result,
          }),
        });
        finalUrl = res.asset.url;
      } catch {
        // Fallback to dataUrl if upload endpoint unavailable
      }
      addClipToTrack(isAudio ? 'audio' : 'video', {
        type: isAudio ? 'audio' : isVideo ? 'video' : 'image',
        name: file.name,
        startSec: currentTime,
        durationSec: 5,
        mediaUrl: finalUrl,
      });
      notify('Mídia adicionada', `${file.name} inserido na timeline.`, 'success');
    };
    reader.readAsDataURL(file);
  };

  const formatSrtTimestamp = (sec: number): string => {
    const clamped = Math.max(0, sec);
    const hrs = Math.floor(clamped / 3600);
    const mins = Math.floor((clamped % 3600) / 60);
    const secs = Math.floor(clamped % 60);
    const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  };

  const formatVttTimestamp = (sec: number): string => formatSrtTimestamp(sec).replace(',', '.');

  const handleExportSubtitlesFile = (ext: 'srt' | 'vtt') => {
    const subs = project.clips
      .filter((c) => (c.type === 'subtitle' || c.type === 'text') && (c.textContent || '').trim())
      .sort((a, b) => a.startSec - b.startSec);

    if (subs.length === 0) {
      notify('Sem legendas', 'Adicione ou transcreva legendas na timeline antes de exportar.', 'info');
      return;
    }

    const body =
      ext === 'vtt'
        ? `WEBVTT\n\n${subs
            .map(
              (c, idx) =>
                `${idx + 1}\n${formatVttTimestamp(c.startSec)} --> ${formatVttTimestamp(
                  c.startSec + c.durationSec
                )}\n${(c.textContent || '').trim()}`
            )
            .join('\n\n')}`
        : subs
            .map(
              (c, idx) =>
                `${idx + 1}\n${formatSrtTimestamp(c.startSec)} --> ${formatSrtTimestamp(
                  c.startSec + c.durationSec
                )}\n${(c.textContent || '').trim()}`
            )
            .join('\n\n');

    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/[^a-z0-9_-]/gi, '_')}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`Arquivo .${ext.toUpperCase()} exportado`, `${subs.length} legenda(s) exportada(s).`, 'success');
  };

  const runTranscribeIntoSubtitles = async (payload: {
    audioUrl?: string;
    audioDataUrl?: string;
    baseStartSec: number;
    durationHintSec?: number;
  }) => {
    setTranscribing(true);
    try {
      const res = await apiFetch<{
        text: string;
        cues: SubtitleCue[];
        creditsRemaining: number;
      }>('/api/ai/transcribe', {
        method: 'POST',
        body: JSON.stringify({
          audioUrl: payload.audioUrl,
          audioDataUrl: payload.audioDataUrl,
          durationHintSec: payload.durationHintSec,
        }),
      });

      const cues =
        Array.isArray(res.cues) && res.cues.length > 0
          ? res.cues
          : [{ startSec: 0, durationSec: 4, text: res.text }];

      const textTrack = project.tracks.find((tr) => tr.type === 'text') || project.tracks[0];
      const newClips: TimelineClip[] = cues.map((cue, idx) => ({
        id: `clp_sub_${Date.now()}_${idx}`,
        trackId: textTrack.id,
        type: 'subtitle',
        name: `Legenda ${idx + 1}`,
        startSec: Number((payload.baseStartSec + Math.max(0, cue.startSec)).toFixed(2)),
        durationSec: Math.max(1.2, Number(cue.durationSec.toFixed(2))),
        trimStartSec: 0,
        textContent: cue.text,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 38,
        textAlign: 'center',
        textColor: '#F5F7FA',
        bgColor: 'rgba(11, 13, 18, 0.78)',
        shadowEnabled: true,
        animationPreset: 'pop',
        transitionIn: 'fade',
        transitionOut: 'fade',
        speed: 1,
        volume: 1,
        fadeInSec: 0.1,
        fadeOutSec: 0.1,
        transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
        colorGrade: { ...DEFAULT_COLOR_GRADE },
        keyframes: [],
      }));

      setActiveProject({ ...project, clips: [...project.clips, ...newClips] }, true);
      if (newClips[0]) {
        setSelectedClipId(newClips[0].id);
        setSelectedClipIds([newClips[0].id]);
      }
      void refreshCredits();
      notify('Legendas geradas por IA', `${newClips.length} legenda(s) inserida(s) na timeline.`, 'success');
    } catch (err) {
      notify(
        'Falha na transcrição',
        err instanceof Error ? err.message : 'Não foi possível transcrever o áudio.',
        'error'
      );
    } finally {
      setTranscribing(false);
    }
  };

  const addTrack = (type: TimelineTrack['type']) => {
    const count = project.tracks.filter((tr) => tr.type === type).length + 1;
    const label =
      type === 'video'
        ? `Vídeo ${count}`
        : type === 'audio'
          ? `Áudio ${count}`
          : type === 'text'
            ? `Texto ${count}`
            : `Camada ${count}`;
    const newTrack: TimelineTrack = {
      id: `trk_${Date.now()}`,
      name: label,
      type,
      locked: false,
      hidden: false,
      muted: false,
      volume: 1,
    };
    setActiveProject({ ...project, tracks: [...project.tracks, newTrack] }, true);
  };

  const toggleTrackProp = (trackId: string, prop: 'locked' | 'hidden' | 'muted') => {
    setActiveProject(
      {
        ...project,
        tracks: project.tracks.map((tr) => (tr.id === trackId ? { ...tr, [prop]: !tr[prop] } : tr)),
      },
      true
    );
  };

  const updateTrackVolume = (trackId: string, volume: number) => {
    setActiveProject(
      {
        ...project,
        tracks: project.tracks.map((tr) => (tr.id === trackId ? { ...tr, volume } : tr)),
      },
      false
    );
  };

  const addKeyframeAtPlayhead = (property: 'x' | 'y' | 'scale' | 'rotation' | 'opacity') => {
    if (!selectedClip) return;
    const localTime = Math.max(0, currentTime - selectedClip.startSec);
    const kf = {
      id: `kf_${Date.now()}`,
      timeSec: Number(localTime.toFixed(2)),
      property,
      value: selectedClip.transform[property],
      easing: 'ease-in-out' as const,
    };
    updateSelectedClip({
      keyframes: [...selectedClip.keyframes, kf],
    });
  };

  const allMediaChoices = [...userAssets, ...SYSTEM_MEDIA_ASSETS];

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col bg-[#0B0D12] overflow-hidden">
      {/* Editor Top Toolbar */}
      <div className="h-12 shrink-0 px-3 lg:px-4 bg-[#11141B] border-b border-[#292F3B] flex items-center justify-between gap-3 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            value={project.name}
            onChange={(e) => setActiveProject({ ...project, name: e.target.value }, false)}
            className="h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-xs font-semibold text-[#F5F7FA] w-44 sm:w-56 truncate focus:outline-none focus:border-[#8B5CF6]"
          />
          <span className="text-[11px] text-[#A1A8B5] whitespace-nowrap hidden md:inline">
            {saveStatus === 'saving'
              ? 'Salvando...'
              : saveStatus === 'saved'
                ? t('editor.saved')
                : 'Pronto'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={undo}
            title="Desfazer (Ctrl+Z)"
            className="h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-xs text-[#A1A8B5] hover:text-[#F5F7FA] disabled:opacity-40 flex items-center gap-1"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={redo}
            title="Refazer (Ctrl+Y)"
            className="h-8 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-xs text-[#A1A8B5] hover:text-[#F5F7FA] disabled:opacity-40 flex items-center gap-1"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <select
            value={project.aspectRatio}
            onChange={(e) =>
              setActiveProject({ ...project, aspectRatio: e.target.value as AspectRatio }, true)
            }
            className="h-8 px-2 rounded bg-[#171B24] border border-[#292F3B] text-xs font-mono-tabular text-[#F5F7FA]"
            title="Proporção do vídeo"
          >
            <option value="16:9">16:9</option>
            <option value="9:16">9:16</option>
            <option value="1:1">1:1</option>
            <option value="4:5">4:5</option>
            <option value="21:9">21:9</option>
          </select>

          <button
            type="button"
            onClick={() => void saveProject(project)}
            className="h-8 px-3 rounded bg-[#171B24] border border-[#292F3B] text-xs font-medium text-[#F5F7FA] hover:bg-[#202531] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-[#38D9F5]" />
            <span className="hidden sm:inline">{t('editor.save')}</span>
          </button>

          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="h-8 px-3 rounded bg-[#171B24] border border-[#292F3B] text-xs font-medium text-[#F5F7FA] hover:bg-[#202531] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span className="hidden sm:inline">{t('editor.assistant')}</span>
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="h-8 px-3.5 rounded bg-gradient-to-r from-[#8B5CF6] to-[#4389FF] text-xs font-medium text-white hover:opacity-95 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('editor.export')}</span>
          </button>
        </div>
      </div>

      {/* Middle Workspace: Left Asset Dock + Center Canvas + Right Inspector */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Dock */}
        <div className="hidden lg:flex lg:col-span-3 border-e border-[#292F3B] bg-[#11141B] min-h-0">
          <div className="w-16 border-e border-[#292F3B] py-2 flex flex-col items-center gap-1 overflow-y-auto shrink-0">
            {(
              [
                { id: 'scenes', label: 'Cenas', icon: Clapperboard },
                { id: 'media', label: 'Mídias', icon: Film },
                { id: 'audio', label: 'Áudios', icon: Music },
                { id: 'text', label: 'Textos', icon: TypeIcon },
                { id: 'elements', label: 'Formas', icon: Layers },
                { id: 'effects', label: 'Efeitos', icon: Sparkles },
                { id: 'transitions', label: 'Transições', icon: Sliders },
                { id: 'captions', label: 'Legendas', icon: Captions },
                { id: 'templates', label: 'Modelos', icon: Plus },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLeftTab(tab.id)}
                  className={`w-14 py-2 rounded-lg flex flex-col items-center gap-1 text-[10px] transition-colors ${
                    leftTab === tab.id
                      ? 'bg-[#202531] text-[#8B5CF6] font-semibold'
                      : 'text-[#A1A8B5] hover:text-[#F5F7FA]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate max-w-full px-1">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 p-3 overflow-y-auto space-y-3">
            {leftTab === 'scenes' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#F5F7FA]">
                    Cenas do Roteiro ({project.scenes.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('generator')}
                    className="text-[11px] text-[#38D9F5] hover:underline"
                  >
                    Gerador IA
                  </button>
                </div>
                {project.scenes.length === 0 ? (
                  <p className="text-xs text-[#A1A8B5]">
                    Este projeto não possui cenas estruturadas. Use Mídias ou o Gerador IA.
                  </p>
                ) : (
                  project.scenes.map((sc) => {
                    const isRegen = regeneratingSceneId === sc.id;
                    return (
                      <div
                        key={sc.id}
                        className="p-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular font-semibold text-[#8B5CF6]">
                            Cena {sc.order} · {sc.durationSec}s
                          </span>
                          <span className="text-[10px] text-[#A1A8B5] truncate">
                            {sc.generationProvider || sc.mediaType || 'pronta'}
                          </span>
                        </div>
                        <p className="font-medium text-[#F5F7FA] truncate">{sc.title}</p>
                        <textarea
                          rows={2}
                          value={sc.visualPrompt}
                          onChange={(e) => {
                            const nextScenes = project.scenes.map((item) =>
                              item.id === sc.id ? { ...item, visualPrompt: e.target.value } : item
                            );
                            setActiveProject({ ...project, scenes: nextScenes }, false);
                          }}
                          className="w-full p-1.5 rounded bg-[#0B0D12] border border-[#292F3B] text-[11px] text-[#F5F7FA]"
                        />
                        <button
                          type="button"
                          disabled={isRegen}
                          onClick={() => void handleRegenerateSceneIsolated(sc)}
                          className="w-full py-1.5 px-2.5 rounded bg-[#202531] border border-[#8B5CF6]/50 hover:bg-[#8B5CF6] text-[11px] text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          {isRegen ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3 h-3" />
                          )}
                          <span>{isRegen ? 'Regenerando...' : 'Regenerar Só Esta Cena'}</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {leftTab === 'media' && (
              <>
                <div className="space-y-2">
                  <label className="w-full py-2 px-3 rounded-lg bg-[#171B24] border border-dashed border-[#292F3B] hover:border-[#8B5CF6] text-xs text-[#F5F7FA] flex items-center justify-center gap-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    <span>Importar vídeo / imagem / áudio</span>
                    <input
                      type="file"
                      accept="image/*,video/*,audio/*"
                      onChange={handleUploadLocalMedia}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      openDriveImportModal((asset) => {
                        addClipToTrack(asset.type === 'audio' ? 'audio' : 'video', {
                          type:
                            asset.type === 'audio'
                              ? 'audio'
                              : asset.type === 'video'
                                ? 'video'
                                : 'image',
                          name: asset.name,
                          startSec: currentTime,
                          durationSec: asset.durationSec || 5,
                          mediaUrl: asset.url,
                        });
                      })
                    }
                    className="w-full py-2 px-3 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#38D9F5] text-xs text-[#F5F7FA] flex items-center justify-center gap-2"
                  >
                    <HardDrive className="w-3.5 h-3.5 text-[#38D9F5]" />
                    <span>Importar do Google Drive</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {allMediaChoices
                    .filter((a) => a.type === 'image' || a.type === 'video')
                    .map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() =>
                          addClipToTrack('video', {
                            type: asset.type === 'video' ? 'video' : 'image',
                            name: asset.name,
                            startSec: currentTime,
                            durationSec: asset.durationSec || 5,
                            mediaUrl: asset.url,
                          })
                        }
                        className="rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] overflow-hidden text-start group"
                      >
                        <div className="aspect-video bg-[#0B0D12] overflow-hidden">
                          {asset.type === 'video' ? (
                            <video src={asset.url} muted className="w-full h-full object-cover" />
                          ) : (
                            <img
                              src={asset.url}
                              alt={asset.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          )}
                        </div>
                        <p className="p-1.5 text-[11px] text-[#F5F7FA] truncate">{asset.name}</p>
                      </button>
                    ))}
                </div>
              </>
            )}

            {leftTab === 'audio' && (
              <div className="space-y-2">
                <p className="text-xs text-[#A1A8B5]">Importe áudio ou gere narrações no Estúdio de Vozes.</p>
                <label className="w-full py-2 px-3 rounded-lg bg-[#171B24] border border-dashed border-[#292F3B] text-xs text-[#F5F7FA] flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#38D9F5]" />
                  <span>Importar MP3 / WAV</span>
                  <input type="file" accept="audio/*" onChange={handleUploadLocalMedia} className="hidden" />
                </label>
                {userAssets
                  .filter((a) => a.type === 'audio' || a.type === 'music')
                  .map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() =>
                        addClipToTrack('audio', {
                          type: 'audio',
                          name: a.name,
                          startSec: currentTime,
                          durationSec: a.durationSec || 6,
                          mediaUrl: a.url,
                        })
                      }
                      className="w-full p-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA] text-start hover:border-[#8B5CF6]"
                    >
                      {a.name}
                    </button>
                  ))}
              </div>
            )}

            {leftTab === 'text' && (
              <div className="space-y-2">
                {[
                  { label: 'Título Principal', size: 48, preset: 'kinetic-typography' as const },
                  { label: 'Subtítulo Moderno', size: 32, preset: 'slide-in' as const },
                  { label: 'Destaque Typewriter', size: 36, preset: 'typewriter' as const },
                  { label: 'Chamada Pop', size: 40, preset: 'pop' as const },
                ].map((tp) => (
                  <button
                    key={tp.label}
                    type="button"
                    onClick={() =>
                      addClipToTrack('text', {
                        type: 'text',
                        name: tp.label,
                        startSec: currentTime,
                        durationSec: 4,
                        textContent: tp.label,
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: tp.size,
                        textAlign: 'center',
                        textColor: '#F5F7FA',
                        bgColor: 'rgba(17, 20, 27, 0.78)',
                        shadowEnabled: true,
                        animationPreset: tp.preset,
                      })
                    }
                    className="w-full p-3 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-start"
                  >
                    <p className="text-xs font-semibold text-[#F5F7FA]">{tp.label}</p>
                    <p className="text-[11px] text-[#A1A8B5] mt-0.5">Preset: {tp.preset}</p>
                  </button>
                ))}
              </div>
            )}

            {leftTab === 'elements' && (
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Barra de Progresso', kind: 'progress-bar' as const },
                  { label: 'Gráfico em Barras', kind: 'chart-bar' as const },
                  { label: 'Retângulo Card', kind: 'rectangle' as const },
                  { label: 'Círculo Destaque', kind: 'circle' as const },
                ].map((el) => (
                  <button
                    key={el.kind}
                    type="button"
                    onClick={() =>
                      addClipToTrack('overlay', {
                        type: 'shape',
                        name: el.label,
                        startSec: currentTime,
                        durationSec: 5,
                        shapeKind: el.kind,
                        bgColor: '#8B5CF6',
                        animationPreset: 'pop',
                      })
                    }
                    className="p-3 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-xs text-[#F5F7FA] text-start"
                  >
                    {el.label}
                  </button>
                ))}
              </div>
            )}

            {leftTab === 'effects' && (
              <div className="space-y-2">
                <p className="text-xs text-[#A1A8B5]">Aplicar animação no clipe selecionado:</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {ANIMATION_PRESETS.map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      disabled={!selectedClip}
                      onClick={() => updateSelectedClip({ animationPreset: pr.id })}
                      className={`p-2 rounded-lg border text-[11px] text-start disabled:opacity-40 ${
                        selectedClip?.animationPreset === pr.id
                          ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                          : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5] hover:text-[#F5F7FA]'
                      }`}
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {leftTab === 'transitions' && (
              <div className="space-y-2">
                <p className="text-xs text-[#A1A8B5]">Aplicar transição de entrada:</p>
                {TRANSITION_LIBRARY.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    disabled={!selectedClip}
                    onClick={() => updateSelectedClip({ transitionIn: tr.id })}
                    className={`w-full p-2.5 rounded-lg border text-start disabled:opacity-40 ${
                      selectedClip?.transitionIn === tr.id
                        ? 'bg-[#202531] border-[#8B5CF6]'
                        : 'bg-[#171B24] border-[#292F3B] hover:border-[#3B4254]'
                    }`}
                  >
                    <p className="text-xs font-medium text-[#F5F7FA]">{tr.name}</p>
                    <p className="text-[11px] text-[#A1A8B5]">{tr.description}</p>
                  </button>
                ))}
              </div>
            )}

            {leftTab === 'captions' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() =>
                    addClipToTrack('text', {
                      type: 'subtitle',
                      name: 'Nova Legenda',
                      startSec: currentTime,
                      durationSec: 3.5,
                      textContent: 'Digite sua legenda sincronizada aqui',
                      fontFamily: 'Plus Jakarta Sans',
                      fontSize: 38,
                      textAlign: 'center',
                      textColor: '#F5F7FA',
                      bgColor: 'rgba(11, 13, 18, 0.78)',
                      shadowEnabled: true,
                      animationPreset: 'pop',
                    })
                  }
                  className="w-full py-2.5 px-3 rounded-lg bg-[#8B5CF6] text-xs font-medium text-white"
                >
                  + Adicionar Legenda no Cursor
                </button>

                <div className="p-3 rounded-lg bg-[#171B24] border border-[#292F3B] space-y-2.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[#F5F7FA]">
                    <Wand2 className="w-3.5 h-3.5 text-[#38D9F5]" />
                    <span>Legendas Automáticas com IA</span>
                  </div>
                  <p className="text-[11px] text-[#A1A8B5]">
                    Transcreva uma faixa de áudio do projeto ou envie um arquivo para gerar legendas sincronizadas.
                  </p>

                  {(() => {
                    const audioClips = project.clips.filter((c) => c.type === 'audio' && Boolean(c.mediaUrl));
                    const targetClip =
                      audioClips.find((c) => c.id === selectedTranscribeClipId) || audioClips[0];
                    return audioClips.length > 0 ? (
                      <div className="space-y-2">
                        <select
                          value={targetClip?.id || ''}
                          onChange={(e) => setSelectedTranscribeClipId(e.target.value)}
                          className="w-full h-8 px-2 rounded bg-[#0B0D12] border border-[#292F3B] text-[11px] text-[#F5F7FA]"
                        >
                          {audioClips.map((ac) => (
                            <option key={ac.id} value={ac.id}>
                              {ac.name} ({ac.startSec.toFixed(1)}s)
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={transcribing || !targetClip}
                          onClick={() => {
                            if (!targetClip?.mediaUrl) return;
                            void runTranscribeIntoSubtitles({
                              audioUrl: targetClip.mediaUrl.startsWith('data:')
                                ? undefined
                                : targetClip.mediaUrl,
                              audioDataUrl: targetClip.mediaUrl.startsWith('data:')
                                ? targetClip.mediaUrl
                                : undefined,
                              baseStartSec: targetClip.startSec,
                              durationHintSec: targetClip.durationSec,
                            });
                          }}
                          className="w-full py-2 px-3 rounded bg-[#202531] border border-[#38D9F5]/50 hover:bg-[#38D9F5]/15 text-[11px] font-medium text-[#F5F7FA] flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          {transcribing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#38D9F5]" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-[#38D9F5]" />
                          )}
                          <span>{transcribing ? 'Transcrevendo...' : 'Transcrever Clipe Selecionado'}</span>
                        </button>
                      </div>
                    ) : null;
                  })()}

                  <label className="w-full py-2 px-3 rounded bg-[#0B0D12] border border-dashed border-[#292F3B] hover:border-[#8B5CF6] text-[11px] text-[#A1A8B5] hover:text-[#F5F7FA] flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    <span>{transcribing ? 'Processando...' : 'Enviar Áudio para Transcrever'}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      disabled={transcribing}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            void runTranscribeIntoSubtitles({
                              audioDataUrl: reader.result,
                              baseStartSec: currentTime,
                            });
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportSubtitlesFile('srt')}
                    className="py-2 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-[11px] text-[#F5F7FA] flex items-center justify-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    <span>Exportar .SRT</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSubtitlesFile('vtt')}
                    className="py-2 px-2.5 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#38D9F5] text-[11px] text-[#F5F7FA] flex items-center justify-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5 text-[#38D9F5]" />
                    <span>Exportar .VTT</span>
                  </button>
                </div>

                <p className="text-[11px] text-[#A1A8B5]">
                  Edite texto, alinhamento, borda e tamanho na aba Texto à direita.
                </p>
              </div>
            )}

            {leftTab === 'templates' && (
              <div className="space-y-2">
                {VIDEO_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      if (!user) return;
                      const p = buildProjectFromTemplate(user.id, tpl);
                      setActiveProject(p, false);
                      setCurrentTime(0);
                    }}
                    className="w-full p-2 rounded-lg bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-start flex items-center gap-2.5"
                  >
                    <img
                      src={tpl.thumbnail}
                      alt={tpl.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-8 object-cover rounded shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#F5F7FA] truncate">{tpl.name}</p>
                      <p className="text-[11px] text-[#A1A8B5]">{tpl.aspectRatio} · {tpl.durationSec}s</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center Video Canvas & Playback Controls */}
        <div
          ref={previewContainerRef}
          className="lg:col-span-6 bg-[#0B0D12] flex flex-col items-center justify-between p-3 min-h-0 relative"
        >
          <div className="w-full flex items-center justify-between text-xs text-[#A1A8B5] px-1">
            <span className="font-mono-tabular">
              {project.aspectRatio} · {project.resolution} · {project.fps} FPS
            </span>
            <div className="flex items-center gap-2">
              <select
                value={previewQuality}
                onChange={(e) => setPreviewQuality(e.target.value as 'draft' | 'hd')}
                className="h-7 px-2 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-[#F5F7FA]"
              >
                <option value="hd">Preview HD</option>
                <option value="draft">Preview Rápido</option>
              </select>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                className="p-1 rounded bg-[#171B24] border border-[#292F3B]"
                aria-label="Diminuir zoom do preview"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(1.3, Number((z + 0.15).toFixed(2))))}
                className="p-1 rounded bg-[#171B24] border border-[#292F3B]"
                aria-label="Aumentar zoom do preview"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (previewContainerRef.current && document.fullscreenEnabled) {
                    void previewContainerRef.current.requestFullscreen().catch(() => undefined);
                  }
                }}
                className="p-1 rounded bg-[#171B24] border border-[#292F3B]"
                aria-label="Tela cheia"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 w-full flex items-center justify-center min-h-0 py-2 overflow-hidden">
            <div
              className="rounded-lg overflow-hidden border border-[#292F3B] shadow-2xl bg-black flex items-center justify-center max-h-full max-w-full"
              style={{ transform: `scale(${previewZoom})` }}
            >
              <canvas
                ref={canvasRef}
                className="max-h-[300px] lg:max-h-[360px] w-auto h-auto object-contain block"
              />
            </div>
          </div>

          {/* Playback Controls */}
          <div className="w-full max-w-lg flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#11141B] border border-[#292F3B]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
                className="p-1.5 rounded text-[#A1A8B5] hover:text-[#F5F7FA]"
                aria-label="Voltar ao início"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="w-8 h-8 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4DFF] text-white flex items-center justify-center"
                aria-label={isPlaying ? t('editor.pause') : t('editor.play')}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ms-0.5" />}
              </button>
            </div>
            <div className="font-mono-tabular text-xs text-[#F5F7FA]">
              {formatTimecode(currentTime)}{' '}
              <span className="text-[#A1A8B5]">/ {formatTimecode(totalDuration)}</span>
            </div>
          </div>
        </div>

        {/* Right Inspector Panel */}
        <div className="hidden lg:flex lg:col-span-3 flex-col border-s border-[#292F3B] bg-[#11141B] min-h-0">
          <div className="flex border-b border-[#292F3B] px-2 pt-2 gap-1 overflow-x-auto">
            {(
              [
                { id: 'transform', label: 'Transformar' },
                { id: 'color', label: 'Cor' },
                { id: 'text', label: 'Texto' },
                { id: 'audio', label: 'Áudio' },
                { id: 'keyframes', label: 'Keyframes' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInspectorTab(tab.id)}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-t-md whitespace-nowrap ${
                  inspectorTab === tab.id
                    ? 'bg-[#171B24] text-[#F5F7FA] border-t border-x border-[#292F3B]'
                    : 'text-[#A1A8B5] hover:text-[#F5F7FA]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 p-3.5 overflow-y-auto space-y-4">
            {!selectedClip ? (
              <p className="text-xs text-[#A1A8B5]">Selecione um elemento na timeline para editar suas propriedades.</p>
            ) : (
              <>
                <div className="pb-2 border-b border-[#292F3B]">
                  <p className="text-xs font-semibold text-[#F5F7FA] truncate">{selectedClip.name}</p>
                  <p className="text-[11px] font-mono-tabular text-[#A1A8B5] mt-0.5">
                    {selectedClip.startSec.toFixed(2)}s · {selectedClip.durationSec.toFixed(2)}s · In:{' '}
                    {(selectedClip.trimStartSec ?? 0).toFixed(2)}s
                  </p>
                </div>

                {inspectorTab === 'transform' && (
                  <div className="space-y-3 text-xs">
                    {[
                      { key: 'x' as const, label: 'Posição X (%)', min: -100, max: 100, step: 1 },
                      { key: 'y' as const, label: 'Posição Y (%)', min: -100, max: 100, step: 1 },
                      { key: 'scale' as const, label: 'Escala', min: 0.2, max: 2.5, step: 0.05 },
                      { key: 'rotation' as const, label: 'Rotação (°)', min: -180, max: 180, step: 1 },
                      { key: 'opacity' as const, label: 'Opacidade', min: 0, max: 1, step: 0.05 },
                    ].map((ctrl) => (
                      <div key={ctrl.key}>
                        <div className="flex justify-between mb-1">
                          <span className="text-[#A1A8B5]">{ctrl.label}</span>
                          <span className="font-mono-tabular text-[#F5F7FA]">
                            {selectedClip.transform[ctrl.key]}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          step={ctrl.step}
                          value={selectedClip.transform[ctrl.key]}
                          onChange={(e) =>
                            updateSelectedClip({
                              transform: {
                                ...selectedClip.transform,
                                [ctrl.key]: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-[#8B5CF6]"
                        />
                      </div>
                    ))}

                    {(selectedClip.type === 'video' || selectedClip.type === 'image') && (
                      <div className="pt-3 border-t border-[#292F3B] space-y-2.5">
                        <div className="flex items-center gap-1.5 text-[#38D9F5] font-medium">
                          <Crop className="w-3.5 h-3.5" />
                          <span>Recorte (Crop %)</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              { key: 'cropTop' as const, label: 'Topo %' },
                              { key: 'cropBottom' as const, label: 'Base %' },
                              { key: 'cropLeft' as const, label: 'Esq. %' },
                              { key: 'cropRight' as const, label: 'Dir. %' },
                            ]
                          ).map((cr) => (
                            <div key={cr.key}>
                              <label className="block text-[10px] text-[#A1A8B5] mb-0.5">{cr.label}</label>
                              <input
                                type="number"
                                min={0}
                                max={45}
                                value={selectedClip.transform[cr.key] ?? 0}
                                onChange={(e) =>
                                  updateSelectedClip({
                                    transform: {
                                      ...selectedClip.transform,
                                      [cr.key]: Math.max(0, Math.min(45, Number(e.target.value) || 0)),
                                    },
                                  })
                                }
                                className="w-full h-7 px-2 rounded bg-[#171B24] border border-[#292F3B] font-mono-tabular text-[#F5F7FA]"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {inspectorTab === 'color' && (
                  <div className="space-y-3 text-xs">
                    {[
                      { key: 'brightness' as const, label: 'Brilho', min: -60, max: 60 },
                      { key: 'contrast' as const, label: 'Contraste', min: -60, max: 60 },
                      { key: 'saturation' as const, label: 'Saturação', min: -100, max: 100 },
                      { key: 'exposure' as const, label: 'Exposição', min: -50, max: 50 },
                      { key: 'blur' as const, label: 'Desfoque (Blur)', min: 0, max: 20 },
                      { key: 'vignette' as const, label: 'Vinheta', min: 0, max: 100 },
                    ].map((ctrl) => (
                      <div key={ctrl.key}>
                        <div className="flex justify-between mb-1">
                          <span className="text-[#A1A8B5]">{ctrl.label}</span>
                          <span className="font-mono-tabular text-[#F5F7FA]">
                            {selectedClip.colorGrade[ctrl.key]}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          value={selectedClip.colorGrade[ctrl.key]}
                          onChange={(e) =>
                            updateSelectedClip({
                              colorGrade: {
                                ...selectedClip.colorGrade,
                                [ctrl.key]: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-[#4389FF]"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {inspectorTab === 'text' && (
                  <div className="space-y-3 text-xs">
                    {selectedClip.type === 'text' || selectedClip.type === 'subtitle' ? (
                      <>
                        <div>
                          <label className="block text-[#A1A8B5] mb-1">Texto / Palavras da legenda</label>
                          <textarea
                            rows={3}
                            value={selectedClip.textContent || ''}
                            onChange={(e) => updateSelectedClip({ textContent: e.target.value })}
                            className="w-full p-2 rounded bg-[#171B24] border border-[#292F3B] text-xs text-[#F5F7FA]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[#A1A8B5] mb-1">Tamanho</label>
                            <input
                              type="number"
                              min={14}
                              max={96}
                              value={selectedClip.fontSize || 38}
                              onChange={(e) => updateSelectedClip({ fontSize: Number(e.target.value) })}
                              className="w-full h-8 px-2 rounded bg-[#171B24] border border-[#292F3B] font-mono-tabular"
                            />
                          </div>
                          <div>
                            <label className="block text-[#A1A8B5] mb-1">Alinhamento</label>
                            <select
                              value={selectedClip.textAlign || 'center'}
                              onChange={(e) =>
                                updateSelectedClip({
                                  textAlign: e.target.value as 'left' | 'center' | 'right',
                                })
                              }
                              className="w-full h-8 px-2 rounded bg-[#171B24] border border-[#292F3B]"
                            >
                              <option value="left">Esquerda</option>
                              <option value="center">Centro</option>
                              <option value="right">Direita</option>
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[#A1A8B5] mb-1">Cor do texto</label>
                            <input
                              type="color"
                              value={selectedClip.textColor || '#F5F7FA'}
                              onChange={(e) => updateSelectedClip({ textColor: e.target.value })}
                              className="w-full h-8 rounded bg-[#171B24] border border-[#292F3B]"
                            />
                          </div>
                          <div>
                            <label className="block text-[#A1A8B5] mb-1">Contorno (px)</label>
                            <input
                              type="number"
                              min={0}
                              max={8}
                              value={selectedClip.strokeWidth || 0}
                              onChange={(e) => updateSelectedClip({ strokeWidth: Number(e.target.value) })}
                              className="w-full h-8 px-2 rounded bg-[#171B24] border border-[#292F3B] font-mono-tabular"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[#A1A8B5] mb-1">Animação tipográfica</label>
                          <select
                            value={selectedClip.animationPreset}
                            onChange={(e) =>
                              updateSelectedClip({ animationPreset: e.target.value as AnimationPreset })
                            }
                            className="w-full h-8 px-2 rounded bg-[#171B24] border border-[#292F3B]"
                          >
                            {ANIMATION_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    ) : (
                      <p className="text-[#A1A8B5]">
                        Selecione um clipe de texto ou legenda para editar tipografia e palavras.
                      </p>
                    )}
                  </div>
                )}

                {inspectorTab === 'audio' && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-[#A1A8B5]">Velocidade</span>
                        <span className="font-mono-tabular text-[#F5F7FA]">{selectedClip.speed}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={2.5}
                        step={0.05}
                        value={selectedClip.speed}
                        onChange={(e) => updateSelectedClip({ speed: Number(e.target.value) })}
                        className="w-full accent-[#8B5CF6]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-[#A1A8B5]">Volume</span>
                        <span className="font-mono-tabular text-[#F5F7FA]">
                          {Math.round(selectedClip.volume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={selectedClip.volume}
                        onChange={(e) => updateSelectedClip({ volume: Number(e.target.value) })}
                        className="w-full accent-[#38D9F5]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[#A1A8B5] mb-1">Fade In (s)</label>
                        <input
                          type="number"
                          min={0}
                          max={3}
                          step={0.1}
                          value={selectedClip.fadeInSec}
                          onChange={(e) => updateSelectedClip({ fadeInSec: Number(e.target.value) })}
                          className="w-full h-8 px-2 rounded bg-[#171B24] border border-[#292F3B] font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-[#A1A8B5] mb-1">Fade Out (s)</label>
                        <input
                          type="number"
                          min={0}
                          max={3}
                          step={0.1}
                          value={selectedClip.fadeOutSec}
                          onChange={(e) => updateSelectedClip({ fadeOutSec: Number(e.target.value) })}
                          className="w-full h-8 px-2 rounded bg-[#171B24] border border-[#292F3B] font-mono-tabular"
                        />
                      </div>
                    </div>
                    <label className="flex items-center justify-between pt-1 cursor-pointer">
                      <span className="text-[#A1A8B5]">Reverter reprodução</span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedClip.reversed)}
                        onChange={(e) => updateSelectedClip({ reversed: e.target.checked })}
                        className="accent-[#8B5CF6]"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-[#A1A8B5]">Congelar quadro (Freeze)</span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedClip.freezeFrame)}
                        onChange={(e) => updateSelectedClip({ freezeFrame: e.target.checked })}
                        className="accent-[#8B5CF6]"
                      />
                    </label>
                  </div>
                )}

                {inspectorTab === 'keyframes' && (
                  <div className="space-y-3 text-xs">
                    <p className="text-[#A1A8B5]">
                      Adicione keyframes no tempo atual do cursor para animar propriedades suavemente.
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['x', 'y', 'scale', 'rotation', 'opacity'] as const).map((prop) => (
                        <button
                          key={prop}
                          type="button"
                          onClick={() => addKeyframeAtPlayhead(prop)}
                          className="px-2.5 py-1.5 rounded bg-[#171B24] border border-[#292F3B] hover:border-[#8B5CF6] text-[11px] text-[#F5F7FA] flex items-center gap-1.5"
                        >
                          <KeyRound className="w-3 h-3 text-[#38D9F5]" />
                          <span className="uppercase">{prop}</span>
                        </button>
                      ))}
                    </div>
                    <div className="space-y-1.5 pt-2">
                      {selectedClip.keyframes.length === 0 ? (
                        <p className="text-[11px] text-[#A1A8B5]">Nenhum keyframe neste elemento.</p>
                      ) : (
                        selectedClip.keyframes.map((kf) => (
                          <div
                            key={kf.id}
                            className="p-2 rounded bg-[#171B24] border border-[#292F3B] flex items-center justify-between"
                          >
                            <span className="font-mono-tabular text-[11px]">
                              {kf.timeSec}s · {kf.property} = {kf.value}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedClip({
                                  keyframes: selectedClip.keyframes.filter((item) => item.id !== kf.id),
                                })
                              }
                              className="text-red-400 hover:text-red-300"
                              aria-label="Remover keyframe"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Multi-Track Timeline */}
      <div className="h-64 shrink-0 border-t border-[#292F3B] bg-[#11141B] flex flex-col">
        {/* Timeline Action Bar */}
        <div className="h-10 px-3 border-b border-[#292F3B] flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!selectedClip}
              onClick={handleSplitSelected}
              className="h-7 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-[#F5F7FA] hover:bg-[#202531] disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Scissors className="w-3 h-3 text-[#8B5CF6]" />
              <span>{t('editor.split')} (S)</span>
            </button>
            <button
              type="button"
              disabled={!selectedClip}
              onClick={handleDuplicateSelected}
              className="h-7 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-[#F5F7FA] hover:bg-[#202531] disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Copy className="w-3 h-3" />
              <span>{t('editor.duplicate')}</span>
            </button>
            <button
              type="button"
              disabled={selectedClipIds.length < 2}
              onClick={handleGroupSelected}
              className="h-7 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-[#F5F7FA] hover:bg-[#202531] disabled:opacity-40 flex items-center gap-1 whitespace-nowrap"
              title="Segure Shift e clique em vários clipes para agrupar"
            >
              <Link2 className="w-3 h-3 text-[#38D9F5]" />
              <span>Agrupar</span>
            </button>
            {selectedClip?.groupId && (
              <button
                type="button"
                onClick={handleUngroupSelected}
                className="h-7 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-[#F5F7FA] hover:bg-[#202531] flex items-center gap-1 whitespace-nowrap"
              >
                <Unlink className="w-3 h-3 text-amber-300" />
                <span>Desagrupar</span>
              </button>
            )}
            <button
              type="button"
              disabled={!selectedClip}
              onClick={handleDeleteSelected}
              className="h-7 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-red-400 hover:bg-[#202531] disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3" />
              <span>{t('editor.delete')}</span>
            </button>
            <button
              type="button"
              onClick={() => addTrack('video')}
              className="h-7 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-[#A1A8B5] hover:text-[#F5F7FA] whitespace-nowrap"
            >
              + Trilha Vídeo
            </button>
            <button
              type="button"
              onClick={() => addTrack('audio')}
              className="h-7 px-2.5 rounded bg-[#171B24] border border-[#292F3B] text-[11px] text-[#A1A8B5] hover:text-[#F5F7FA] whitespace-nowrap"
            >
              + Trilha Áudio
            </button>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSnapEnabled(!snapEnabled)}
              className={`h-7 px-2.5 rounded border text-[11px] flex items-center gap-1.5 ${
                snapEnabled
                  ? 'bg-[#202531] border-[#8B5CF6] text-[#F5F7FA]'
                  : 'bg-[#171B24] border-[#292F3B] text-[#A1A8B5]'
              }`}
            >
              <Magnet className="w-3 h-3" />
              <span>{t('editor.snap')}</span>
            </button>
            <div className="flex items-center gap-1.5 text-[11px] text-[#A1A8B5]">
              <span>Zoom</span>
              <input
                type="range"
                min={24}
                max={120}
                value={timelineZoom}
                onChange={(e) => setTimelineZoom(Number(e.target.value))}
                className="w-20 accent-[#8B5CF6]"
              />
            </div>
          </div>
        </div>

        {/* Tracks + Scrubber Area */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Track Headers */}
          <div className="w-52 shrink-0 border-e border-[#292F3B] bg-[#11141B] overflow-y-auto pt-6">
            {project.tracks.map((tr) => (
              <div
                key={tr.id}
                className="h-11 px-2 border-b border-[#292F3B]/70 flex items-center justify-between gap-1 text-[11px]"
              >
                <span className="truncate text-[#F5F7FA] font-medium flex-1">{tr.name}</span>
                {tr.type === 'audio' && (
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={tr.volume ?? 1}
                    onChange={(e) => updateTrackVolume(tr.id, Number(e.target.value))}
                    title="Volume da trilha"
                    className="w-10 accent-[#38D9F5]"
                  />
                )}
                <div className="flex items-center gap-0.5 shrink-0 text-[#A1A8B5]">
                  <button
                    type="button"
                    onClick={() => toggleTrackProp(tr.id, 'locked')}
                    title="Bloquear trilha"
                    className="p-1 hover:text-[#F5F7FA]"
                  >
                    {tr.locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTrackProp(tr.id, 'hidden')}
                    title="Ocultar trilha"
                    className="p-1 hover:text-[#F5F7FA]"
                  >
                    {tr.hidden ? <EyeOff className="w-3 h-3 text-red-400" /> : <Eye className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTrackProp(tr.id, 'muted')}
                    title="Silenciar trilha"
                    className="p-1 hover:text-[#F5F7FA]"
                  >
                    {tr.muted ? <VolumeX className="w-3 h-3 text-red-400" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Scrollable Clips Grid */}
          <div ref={timelineTracksAreaRef} className="flex-1 overflow-auto relative bg-[#0B0D12]">
            <div
              className="relative min-h-full"
              style={{ width: `${Math.max(800, (totalDuration + 4) * timelineZoom)}px` }}
            >
              {/* Ruler with click + drag scrubbing */}
              <div
                onMouseDown={(e) => {
                  scrubbingRef.current = true;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(0, e.clientX - rect.left);
                  setCurrentTime(Math.min(totalDuration, x / timelineZoom));
                }}
                className="h-6 border-b border-[#292F3B] bg-[#11141B] sticky top-0 z-20 cursor-ew-resize flex items-end"
              >
                {Array.from({ length: Math.ceil(totalDuration + 4) }).map((_, sec) => (
                  <div
                    key={sec}
                    className="absolute bottom-0 border-s border-[#292F3B] ps-1 text-[10px] font-mono-tabular text-[#A1A8B5] select-none"
                    style={{ left: `${sec * timelineZoom}px`, height: sec % 5 === 0 ? '18px' : '9px' }}
                  >
                    {sec % 2 === 0 ? `${sec}s` : ''}
                  </div>
                ))}
              </div>

              {/* Playhead Line */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#38D9F5] z-30 pointer-events-none"
                style={{ left: `${currentTime * timelineZoom}px` }}
              >
                <div className="w-2.5 h-2.5 -ms-1 bg-[#38D9F5] rotate-45" />
              </div>

              {/* Track Rows */}
              {project.tracks.map((tr) => (
                <div
                  key={tr.id}
                  className="h-11 border-b border-[#292F3B]/50 relative bg-[#0B0D12]"
                >
                  {project.clips
                    .filter((c) => c.trackId === tr.id)
                    .map((clip) => {
                      const isSel = clip.id === selectedClipId || selectedClipIds.includes(clip.id);
                      const colorClass =
                        clip.type === 'audio'
                          ? 'bg-[#38D9F5]/20 border-[#38D9F5]/60'
                          : clip.type === 'text' || clip.type === 'subtitle'
                            ? 'bg-[#4389FF]/25 border-[#4389FF]/70'
                            : 'bg-[#8B5CF6]/25 border-[#8B5CF6]/70';

                      const startDrag = (
                        e: React.MouseEvent,
                        mode: 'move' | 'resize-left' | 'resize-right'
                      ) => {
                        e.stopPropagation();
                        let nextSelectedIds = selectedClipIds;
                        if (e.shiftKey || e.ctrlKey || e.metaKey) {
                          nextSelectedIds = selectedClipIds.includes(clip.id)
                            ? selectedClipIds
                            : [...selectedClipIds, clip.id];
                          setSelectedClipIds(nextSelectedIds);
                        } else if (clip.groupId) {
                          nextSelectedIds = project.clips
                            .filter((x) => x.groupId === clip.groupId)
                            .map((x) => x.id);
                          setSelectedClipIds(nextSelectedIds);
                        } else {
                          nextSelectedIds = [clip.id];
                          setSelectedClipIds([clip.id]);
                        }
                        setSelectedClipId(clip.id);
                        if (tr.locked) return;

                        const activeGroup = mode === 'move' ? nextSelectedIds : [clip.id];
                        const origClips: Record<
                          string,
                          { startSec: number; durationSec: number; trimStartSec: number; trackId: string }
                        > = {};
                        for (const id of activeGroup) {
                          const target = project.clips.find((x) => x.id === id);
                          if (target) {
                            origClips[id] = {
                              startSec: target.startSec,
                              durationSec: target.durationSec,
                              trimStartSec: target.trimStartSec ?? 0,
                              trackId: target.trackId,
                            };
                          }
                        }

                        dragStateRef.current = {
                          mode,
                          clipId: clip.id,
                          groupClipIds: activeGroup,
                          startX: e.clientX,
                          startY: e.clientY,
                          origClips,
                        };
                      };

                      return (
                        <div
                          key={clip.id}
                          onMouseDown={(e) => startDrag(e, 'move')}
                          className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center justify-between cursor-grab active:cursor-grabbing select-none overflow-hidden ${colorClass} ${
                            isSel ? 'ring-2 ring-white' : ''
                          }`}
                          style={{
                            left: `${clip.startSec * timelineZoom}px`,
                            width: `${Math.max(28, clip.durationSec * timelineZoom)}px`,
                          }}
                        >
                          {/* Left Trim Handle */}
                          <div
                            onMouseDown={(e) => startDrag(e, 'resize-left')}
                            className="w-2 h-full cursor-ew-resize hover:bg-white/40 shrink-0 -ms-2"
                            title="Aparar início do clipe"
                          />
                          <span className="text-[11px] font-medium text-[#F5F7FA] truncate px-1 flex-1">
                            {clip.groupId ? '🔗 ' : ''}
                            {clip.name}
                          </span>
                          {/* Right Trim Handle */}
                          <div
                            onMouseDown={(e) => startDrag(e, 'resize-right')}
                            className="w-2 h-full cursor-ew-resize hover:bg-white/40 shrink-0 -me-2"
                            title="Aparar duração do clipe"
                          />
                        </div>
                      );
                    })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AspectRatio,
  ProceduralSceneSpec,
  ProceduralThemeId,
  SceneItem,
} from '../src/types/studio.ts';
import { UPLOADS_DIR } from './store.ts';

function parseHexRgb(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex)) return fallback;
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n | 0;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

function blendPixel(
  buf: Uint8Array,
  w: number,
  h: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  alpha: number
) {
  const xi = x | 0;
  const yi = y | 0;
  if (xi < 0 || xi >= w || yi < 0 || yi >= h || alpha <= 0) return;
  const idx = (yi * w + xi) * 4;
  if (alpha >= 0.999) {
    buf[idx] = clampByte(r);
    buf[idx + 1] = clampByte(g);
    buf[idx + 2] = clampByte(b);
    buf[idx + 3] = 255;
    return;
  }
  const inv = 1 - alpha;
  buf[idx] = clampByte(buf[idx] * inv + r * alpha);
  buf[idx + 1] = clampByte(buf[idx + 1] * inv + g * alpha);
  buf[idx + 2] = clampByte(buf[idx + 2] * inv + b * alpha);
  buf[idx + 3] = 255;
}

function fillRect(
  buf: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  rgb: [number, number, number],
  alpha = 1
) {
  const xStart = Math.max(0, Math.floor(x0));
  const yStart = Math.max(0, Math.floor(y0));
  const xEnd = Math.min(w, Math.ceil(x0 + rw));
  const yEnd = Math.min(h, Math.ceil(y0 + rh));
  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      blendPixel(buf, w, h, x, y, rgb[0], rgb[1], rgb[2], alpha);
    }
  }
}

function fillCircle(
  buf: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
  rgb: [number, number, number],
  alpha = 1,
  softGlow = false
) {
  if (radius <= 0) return;
  const r2 = radius * radius;
  const xStart = Math.max(0, Math.floor(cx - radius));
  const xEnd = Math.min(w - 1, Math.ceil(cx + radius));
  const yStart = Math.max(0, Math.floor(cy - radius));
  const yEnd = Math.min(h - 1, Math.ceil(cy + radius));
  for (let y = yStart; y <= yEnd; y++) {
    const dy = y - cy;
    for (let x = xStart; x <= xEnd; x++) {
      const dx = x - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2) {
        const a = softGlow ? alpha * Math.pow(1 - Math.sqrt(d2) / radius, 1.8) : alpha;
        blendPixel(buf, w, h, x, y, rgb[0], rgb[1], rgb[2], a);
      }
    }
  }
}

function drawLine(
  buf: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  thickness: number,
  rgb: [number, number, number],
  alpha = 1
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  const rad = Math.max(0.8, thickness / 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x0 + dx * t;
    const py = y0 + dy * t;
    if (rad <= 1.2) {
      blendPixel(buf, w, h, px, py, rgb[0], rgb[1], rgb[2], alpha);
    } else {
      fillCircle(buf, w, h, px, py, rad, rgb, alpha, false);
    }
  }
}

export function inferProceduralSpecFromPrompt(
  prompt: string,
  style: string,
  sceneOrder: number,
  accentHex?: string
): ProceduralSceneSpec {
  const text = `${prompt} ${style}`.toLowerCase();
  const seed = Math.abs(
    Array.from(text).reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 7), sceneOrder * 131)
  );

  let theme: ProceduralThemeId = 'abstract-kinetic';
  let skyTopColor = '#0B0D12';
  let skyBottomColor = '#171B24';
  let groundColor = '#11141B';
  let accentColor = accentHex && /^#[0-9A-Fa-f]{6}$/.test(accentHex) ? accentHex : '#8B5CF6';
  let secondaryColor = '#38D9F5';
  let particlesType: ProceduralSceneSpec['particlesType'] = 'nodes';

  if (
    text.includes('carro') ||
    text.includes('car') ||
    text.includes('deserto') ||
    text.includes('desert') ||
    text.includes('estrada') ||
    text.includes('pôr do sol') ||
    text.includes('sunset') ||
    text.includes('velocidade')
  ) {
    theme = 'desert-sports-car';
    skyTopColor = '#28112B';
    skyBottomColor = '#E05A2B';
    groundColor = '#4A251B';
    accentColor = text.includes('vermelh') || text.includes('red') ? '#EF4444' : '#F97316';
    secondaryColor = '#FBBF24';
    particlesType = 'dust';
  } else if (
    text.includes('roblox') ||
    text.includes('voxel') ||
    text.includes('bloco') ||
    text.includes('mansão') ||
    text.includes('mansao') ||
    text.includes('minecraft') ||
    text.includes('construindo')
  ) {
    theme = 'roblox-voxel-city';
    skyTopColor = '#1D4ED8';
    skyBottomColor = '#38BDF8';
    groundColor = '#16A34A';
    accentColor = '#FACC15';
    secondaryColor = '#FB7185';
    particlesType = 'embers';
  } else if (
    text.includes('alien') ||
    text.includes('bioluminescen') ||
    text.includes('astronaut') ||
    text.includes('planeta') ||
    text.includes('floresta') ||
    text.includes('criatura') ||
    text.includes('luminos')
  ) {
    theme = 'alien-bioluminescent-forest';
    skyTopColor = '#05081A';
    skyBottomColor = '#132A4A';
    groundColor = '#091A22';
    accentColor = '#22D3EE';
    secondaryColor = '#E879F9';
    particlesType = 'spores';
  } else if (
    text.includes('futurist') ||
    text.includes('cyber') ||
    text.includes('cidade') ||
    text.includes('noite') ||
    text.includes('empresário') ||
    text.includes('empresario') ||
    text.includes('neon')
  ) {
    theme = 'futuristic-cyber-city';
    skyTopColor = '#060714';
    skyBottomColor = '#1E1B4B';
    groundColor = '#0F172A';
    accentColor = '#38D9F5';
    secondaryColor = '#EC4899';
    particlesType = 'rain';
  } else if (
    text.includes('financ') ||
    text.includes('mercado') ||
    text.includes('moeda') ||
    text.includes('dinheiro') ||
    text.includes('cripto') ||
    text.includes('invest')
  ) {
    theme = 'financial-market';
    skyTopColor = '#06131C';
    skyBottomColor = '#0F2937';
    groundColor = '#091B24';
    accentColor = '#10B981';
    secondaryColor = '#FBBF24';
    particlesType = 'coins';
  } else if (
    text.includes('inteligência artificial') ||
    text.includes('inteligencia artificial') ||
    text.includes('motion') ||
    text.includes('gráfico') ||
    text.includes('grafico') ||
    text.includes('geométric') ||
    text.includes('dados') ||
    text.includes('neural')
  ) {
    theme = 'ai-motion-graphics';
    skyTopColor = '#090B16';
    skyBottomColor = '#181433';
    groundColor = '#0E1220';
    accentColor = '#8B5CF6';
    secondaryColor = '#38D9F5';
    particlesType = 'nodes';
  } else if (
    text.includes('tecnolog') ||
    text.includes('startup') ||
    text.includes('empresa') ||
    text.includes('escritório') ||
    text.includes('escritorio') ||
    text.includes('equipe') ||
    text.includes('empreendedor')
  ) {
    theme = 'tech-startup-journey';
    skyTopColor = '#0B1120';
    skyBottomColor = '#1E293B';
    groundColor = '#111827';
    accentColor = '#4389FF';
    secondaryColor = '#8B5CF6';
    particlesType = 'nodes';
  } else if (text.includes('espaço') || text.includes('espaco') || text.includes('galáx') || text.includes('foguete')) {
    theme = 'space-exploration';
    skyTopColor = '#02040C';
    skyBottomColor = '#1B1035';
    groundColor = '#070914';
    accentColor = '#A855F7';
    secondaryColor = '#38D9F5';
    particlesType = 'stars';
  } else if (text.includes('oceano') || text.includes('mar') || text.includes('praia') || text.includes('natureza')) {
    theme = 'ocean-nature';
    skyTopColor = '#0C4A6E';
    skyBottomColor = '#0284C7';
    groundColor = '#082F49';
    accentColor = '#38BDF8';
    secondaryColor = '#34D399';
    particlesType = 'spores';
  } else if (text.includes('produto') || text.includes('lançamento') || text.includes('marca') || text.includes('anúncio')) {
    theme = 'product-studio-showcase';
    skyTopColor = '#09090F';
    skyBottomColor = '#1E1B2E';
    groundColor = '#11131D';
    accentColor = '#8B5CF6';
    secondaryColor = '#38D9F5';
    particlesType = 'embers';
  }

  const dirs: ProceduralSceneSpec['motionDirection'][] = [
    'left-to-right',
    'zoom-in',
    'orbit',
    'right-to-left',
    'pulse',
  ];

  return {
    theme,
    skyTopColor,
    skyBottomColor,
    groundColor,
    accentColor,
    secondaryColor,
    particlesType,
    motionDirection: dirs[(sceneOrder - 1) % dirs.length],
    visualSeed: seed,
  };
}

function getEngineDims(aspectRatio: AspectRatio): { w: number; h: number } {
  switch (aspectRatio) {
    case '9:16':
      return { w: 360, h: 640 };
    case '1:1':
      return { w: 480, h: 480 };
    case '4:5':
      return { w: 432, h: 540 };
    case '21:9':
      return { w: 756, h: 324 };
    case '16:9':
    default:
      return { w: 640, h: 360 };
  }
}

function renderFrame(
  buf: Uint8Array,
  w: number,
  h: number,
  progress: number,
  spec: ProceduralSceneSpec,
  sceneOrder: number
) {
  const skyTop = parseHexRgb(spec.skyTopColor, [11, 13, 18]);
  const skyBot = parseHexRgb(spec.skyBottomColor, [23, 27, 36]);
  const ground = parseHexRgb(spec.groundColor, [17, 20, 27]);
  const accent = parseHexRgb(spec.accentColor, [139, 92, 246]);
  const sec = parseHexRgb(spec.secondaryColor, [56, 217, 245]);

  const horizonY = Math.round(h * (spec.theme === 'ai-motion-graphics' || spec.theme === 'financial-market' ? 0.85 : 0.62));

  // Sky / backdrop gradient
  for (let y = 0; y < h; y++) {
    const rowRgb =
      y < horizonY
        ? lerpRgb(skyTop, skyBot, y / Math.max(1, horizonY))
        : lerpRgb(ground, skyTop, Math.min(1, ((y - horizonY) / Math.max(1, h - horizonY)) * 0.45));
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      buf[idx] = clampByte(rowRgb[0]);
      buf[idx + 1] = clampByte(rowRgb[1]);
      buf[idx + 2] = clampByte(rowRgb[2]);
      buf[idx + 3] = 255;
    }
  }

  const camShift =
    spec.motionDirection === 'left-to-right'
      ? progress * w * 0.14
      : spec.motionDirection === 'right-to-left'
        ? -progress * w * 0.14
        : Math.sin(progress * Math.PI * 2) * w * 0.05;
  const zoomScale = spec.motionDirection === 'zoom-in' ? 1 + progress * 0.18 : 1 + Math.sin(progress * Math.PI) * 0.06;

  // Theme-specific moving world layers
  if (spec.theme === 'desert-sports-car') {
    // Glowing sunset sun
    const sunX = w * (0.68 - sceneOrder * 0.08) + camShift * 0.2;
    const sunY = horizonY - h * 0.12 + progress * h * 0.05;
    fillCircle(buf, w, h, sunX, sunY, Math.min(w, h) * 0.26, sec, 0.25, true);
    fillCircle(buf, w, h, sunX, sunY, Math.min(w, h) * 0.11, [254, 240, 138], 0.95);

    // Distant desert mesas moving with parallax
    for (let m = 0; m < 4; m++) {
      const mx = ((m * w * 0.34 - camShift * 0.3 + w * 2) % (w * 1.3)) - w * 0.15;
      const mw = w * 0.24;
      const mh = h * (0.1 + ((m + sceneOrder) % 3) * 0.04);
      fillRect(buf, w, h, mx, horizonY - mh, mw, mh, [68, 28, 24], 0.92);
    }

    // Perspective desert highway + dashed road center lines
    for (let y = horizonY; y < h; y++) {
      const ry = (y - horizonY) / Math.max(1, h - horizonY);
      const roadHalf = w * (0.04 + ry * 0.42);
      const rxCenter = w * 0.5 + Math.sin(ry * 2.2 + sceneOrder) * w * 0.03;
      fillRect(buf, w, h, rxCenter - roadHalf, y, roadHalf * 2, 1, [30, 27, 36], 0.95);
      // Center speed dash
      if (Math.floor((ry * 12 - progress * 16 + 100) % 2) === 0) {
        fillRect(buf, w, h, rxCenter - 2 - ry * 4, y, 4 + ry * 8, 1, [251, 191, 36], 0.9);
      }
    }

    // Sports Car driving dynamically across the scene
    const carScale = zoomScale * (sceneOrder === 2 ? 1.15 : 0.95);
    const carX =
      sceneOrder % 2 === 1
        ? lerp(w * 0.24, w * 0.68, progress)
        : lerp(w * 0.72, w * 0.34, progress);
    const carY = horizonY + (h - horizonY) * (0.48 + Math.sin(progress * Math.PI * 4) * 0.01);
    const cw = Math.round(135 * carScale);
    const ch = Math.round(34 * carScale);

    // Car shadow & ground reflection
    fillCircle(buf, w, h, carX, carY + ch * 0.55, cw * 0.55, [0, 0, 0], 0.45, true);
    // Lower chassis & aero cabin
    fillRect(buf, w, h, carX - cw * 0.5, carY - ch * 0.2, cw, ch * 0.55, accent, 0.98);
    fillRect(buf, w, h, carX - cw * 0.28, carY - ch * 0.65, cw * 0.46, ch * 0.48, accent, 0.98);
    // Windshield
    fillRect(buf, w, h, carX - cw * 0.12, carY - ch * 0.56, cw * 0.26, ch * 0.32, [15, 23, 42], 0.9);
    // Glowing headlight beam & tail light
    fillCircle(buf, w, h, carX + cw * 0.48, carY + ch * 0.02, 16, [254, 249, 195], 0.55, true);
    fillCircle(buf, w, h, carX - cw * 0.47, carY + ch * 0.02, 10, [248, 113, 113], 0.8, true);
    // Wheels with spinning rim highlights
    const wheelR = ch * 0.34;
    for (const wx of [carX - cw * 0.3, carX + cw * 0.3]) {
      fillCircle(buf, w, h, wx, carY + ch * 0.36, wheelR, [17, 24, 39], 1);
      fillCircle(buf, w, h, wx, carY + ch * 0.36, wheelR * 0.55, [203, 213, 225], 0.9);
      const spokeA = progress * Math.PI * 16;
      drawLine(
        buf,
        w,
        h,
        wx - Math.cos(spokeA) * wheelR * 0.5,
        carY + ch * 0.36 - Math.sin(spokeA) * wheelR * 0.5,
        wx + Math.cos(spokeA) * wheelR * 0.5,
        carY + ch * 0.36 + Math.sin(spokeA) * wheelR * 0.5,
        2,
        [30, 41, 59],
        1
      );
    }
  } else if (spec.theme === 'alien-bioluminescent-forest') {
    // Twin alien moons
    fillCircle(buf, w, h, w * 0.78 - camShift * 0.2, h * 0.22, h * 0.11, sec, 0.32, true);
    fillCircle(buf, w, h, w * 0.78 - camShift * 0.2, h * 0.22, h * 0.055, [245, 208, 254], 0.9);
    fillCircle(buf, w, h, w * 0.24 - camShift * 0.1, h * 0.16, h * 0.035, accent, 0.75);

    // Towering bioluminescent flora silhouettes & glowing caps
    const trees = 7;
    for (let i = 0; i < trees; i++) {
      const tx = ((i * w * 0.18 - camShift * 0.7 + w * 2) % (w * 1.15)) - w * 0.08;
      const th = h * (0.28 + ((i * 3 + sceneOrder) % 4) * 0.09);
      const stemColor: [number, number, number] = i % 2 === 0 ? accent : sec;
      // Curved alien trunk
      drawLine(buf, w, h, tx, horizonY + 12, tx + Math.sin(i + progress * 2) * 10, horizonY - th, 8, [17, 36, 56], 0.95);
      // Bioluminescent canopy glow
      const pulse = 0.65 + 0.35 * Math.sin(progress * Math.PI * 4 + i);
      fillCircle(buf, w, h, tx + Math.sin(i + progress * 2) * 10, horizonY - th, th * 0.35, stemColor, 0.32 * pulse, true);
      fillCircle(buf, w, h, tx + Math.sin(i + progress * 2) * 10, horizonY - th, th * 0.16, stemColor, 0.85 * pulse);
    }

    // Explorer / Astronaut silhouette moving through the glowing forest
    const ex = lerp(w * 0.25, w * 0.65, progress);
    const ey = horizonY + h * 0.12 + Math.sin(progress * Math.PI * 8) * 3;
    const scale = zoomScale * 0.95;
    fillCircle(buf, w, h, ex, ey - 32 * scale, 26 * scale, accent, 0.28, true);
    // Body + backpack + helmet + glowing visor
    fillRect(buf, w, h, ex - 12 * scale, ey - 22 * scale, 24 * scale, 32 * scale, [226, 232, 240], 0.95);
    fillRect(buf, w, h, ex - 18 * scale, ey - 20 * scale, 7 * scale, 22 * scale, [148, 163, 184], 0.95);
    fillCircle(buf, w, h, ex, ey - 34 * scale, 13 * scale, [241, 245, 249], 0.98);
    fillRect(buf, w, h, ex - 2 * scale, ey - 39 * scale, 11 * scale, 9 * scale, accent, 0.95);

    // Floating bioluminescent creature / glowing jellyfish-orb
    const cx = w * 0.65 + Math.cos(progress * Math.PI * 3) * 45;
    const cy = h * 0.36 + Math.sin(progress * Math.PI * 5) * 18;
    fillCircle(buf, w, h, cx, cy, 24, sec, 0.45, true);
    fillCircle(buf, w, h, cx, cy, 9, [255, 255, 255], 0.9);
  } else if (spec.theme === 'roblox-voxel-city') {
    // Bright stylized grid horizon
    for (let gx = 0; gx < w; gx += 32) {
      drawLine(buf, w, h, gx - (camShift % 32), horizonY, gx - (camShift % 32), h, 1, [22, 101, 52], 0.5);
    }
    // Colorful blocky voxel buildings constructing progressively
    const blockColors: [number, number, number][] = [
      [239, 68, 68],
      [59, 130, 246],
      [250, 204, 21],
      [168, 85, 247],
      [16, 185, 129],
    ];
    for (let b = 0; b < 6; b++) {
      const bx = w * (0.1 + b * 0.145) - camShift * 0.4;
      const bw = w * 0.11;
      const maxStories = 2 + ((b + sceneOrder) % 4);
      const visibleStories = Math.max(1, Math.min(maxStories, Math.floor(progress * (maxStories + 2)) + 1));
      const col = blockColors[(b + sceneOrder) % blockColors.length];
      const darkCol: [number, number, number] = [col[0] * 0.72, col[1] * 0.72, col[2] * 0.72];
      for (let st = 0; st < visibleStories; st++) {
        const bh = h * 0.095;
        const by = horizonY - (st + 1) * bh;
        fillRect(buf, w, h, bx, by, bw, bh - 2, col, 0.98);
        fillRect(buf, w, h, bx + bw * 0.72, by, bw * 0.28, bh - 2, darkCol, 0.98);
        // Voxel windows
        fillRect(buf, w, h, bx + bw * 0.18, by + bh * 0.25, bw * 0.18, bh * 0.45, [224, 242, 254], 0.9);
        fillRect(buf, w, h, bx + bw * 0.45, by + bh * 0.25, bw * 0.18, bh * 0.45, [224, 242, 254], 0.9);
      }
    }
    // Blocky Roblox-style character builder in foreground
    const px = lerp(w * 0.2, w * 0.74, progress);
    const py = horizonY + h * 0.14;
    const bounce = Math.abs(Math.sin(progress * Math.PI * 10)) * 8;
    // Head (classic yellow block), blue torso, green legs, swinging arm
    fillRect(buf, w, h, px - 14, py - 58 - bounce, 28, 24, [250, 204, 21], 1);
    fillRect(buf, w, h, px - 18, py - 32 - bounce, 36, 32, [37, 99, 235], 1);
    fillRect(buf, w, h, px - 14, py - bounce, 12, 24, [22, 163, 74], 1);
    fillRect(buf, w, h, px + 2, py - bounce, 12, 24, [22, 163, 74], 1);
    fillRect(buf, w, h, px + 18, py - 32 - bounce - Math.sin(progress * Math.PI * 8) * 10, 11, 24, [250, 204, 21], 1);
  } else if (spec.theme === 'futuristic-cyber-city') {
    // Skyline skyscrapers with neon grid lights
    for (let i = 0; i < 12; i++) {
      const bw = w * 0.085;
      const bx = ((i * bw * 1.08 - camShift * 0.5 + w * 2) % (w * 1.2)) - w * 0.1;
      const bh = h * (0.25 + ((i * 7 + sceneOrder * 3) % 6) * 0.08);
      fillRect(buf, w, h, bx, horizonY - bh, bw * 0.9, bh, [15, 23, 42], 0.96);
      const neon = i % 2 === 0 ? accent : sec;
      fillRect(buf, w, h, bx + 2, horizonY - bh, bw * 0.85, 3, neon, 0.9);
      for (let wy = horizonY - bh + 10; wy < horizonY - 8; wy += 12) {
        if ((wy + i + Math.floor(progress * 4)) % 3 !== 0) {
          fillRect(buf, w, h, bx + 6, wy, bw * 0.6, 4, neon, 0.45);
        }
      }
    }
    // Flying cyber vehicles streaking through sky
    for (let v = 0; v < 4; v++) {
      const vx = ((progress * w * (1.2 + v * 0.3) + v * w * 0.25) % (w + 120)) - 60;
      const vy = h * (0.18 + v * 0.1);
      fillCircle(buf, w, h, vx, vy, 12, sec, 0.55, true);
      fillRect(buf, w, h, vx - 18, vy - 3, 36, 6, v % 2 === 0 ? accent : sec, 0.95);
    }
    // Night walking figure in foreground
    const wx = lerp(w * 0.22, w * 0.62, progress);
    const wy = horizonY + h * 0.14;
    fillCircle(buf, w, h, wx, wy - 48, 10, [30, 41, 59], 1);
    fillRect(buf, w, h, wx - 11, wy - 36, 22, 34, [30, 41, 59], 1);
    fillRect(buf, w, h, wx - 11, wy - 36, 4, 34, accent, 0.9);
  } else if (spec.theme === 'ai-motion-graphics' || spec.theme === 'financial-market' || spec.theme === 'tech-startup-journey') {
    // Animated perspective tech grid
    for (let x = 0; x < w; x += 36) {
      drawLine(buf, w, h, x, 0, x, h, 1, accent, 0.14);
    }
    for (let y = 0; y < h; y += 36) {
      drawLine(buf, w, h, 0, y, w, y, 1, sec, 0.14);
    }

    // Animated rising geometric bars / candlesticks
    const barCount = 7;
    const baseW = w * 0.055;
    for (let i = 0; i < barCount; i++) {
      const targetH = h * (0.18 + ((i * 5 + sceneOrder * 2) % 6) * 0.08);
      const curH = targetH * Math.min(1, progress * 1.6 - i * 0.07);
      if (curH > 2) {
        const bx = w * 0.12 + i * (w * 0.11);
        const col = i % 2 === 0 ? accent : sec;
        fillRect(buf, w, h, bx, horizonY - curH, baseW, curH, col, 0.85);
        fillCircle(buf, w, h, bx + baseW / 2, horizonY - curH, 8, col, 0.65, true);
      }
    }

    // Animated rising trend / neural trajectory line
    let prevX = w * 0.12;
    let prevY = horizonY - h * 0.12;
    for (let i = 1; i <= 6; i++) {
      const nx = w * (0.12 + i * 0.12);
      const ny = horizonY - h * (0.16 + i * 0.075 + Math.sin(progress * Math.PI * 3 + i) * 0.03);
      if (progress >= (i - 1) / 7) {
        drawLine(buf, w, h, prevX, prevY, nx, ny, 3.5, sec, 0.95);
        fillCircle(buf, w, h, nx, ny, 10, sec, 0.4, true);
        fillCircle(buf, w, h, nx, ny, 4.5, [255, 255, 255], 0.95);
      }
      prevX = nx;
      prevY = ny;
    }

    // Orbital ring / geometric badge on right
    const rx = w * 0.78;
    const ry = h * 0.34;
    const rad = Math.min(w, h) * 0.14 * zoomScale;
    for (let a = 0; a < 36; a++) {
      const ang = (a / 36) * Math.PI * 2 + progress * Math.PI * 2;
      const px = rx + Math.cos(ang) * rad;
      const py = ry + Math.sin(ang) * rad;
      fillCircle(buf, w, h, px, py, a % 6 === 0 ? 4 : 2, a % 2 === 0 ? accent : sec, 0.85);
    }
  } else {
    // Space / Ocean / Product / Abstract Kinetic animated worlds
    const cx = w * 0.5 + camShift * 0.4;
    const cy = h * 0.46;
    const pulse = 1 + Math.sin(progress * Math.PI * 2) * 0.15;
    fillCircle(buf, w, h, cx, cy, Math.min(w, h) * 0.34 * pulse, accent, 0.32, true);
    fillCircle(buf, w, h, cx + Math.cos(progress * 4) * 40, cy + Math.sin(progress * 4) * 20, Math.min(w, h) * 0.16, sec, 0.45, true);

    // Animated wave ribbons
    for (let wave = 0; wave < 3; wave++) {
      let lx = 0;
      let ly = h * (0.45 + wave * 0.12);
      for (let x = 16; x <= w; x += 16) {
        const y =
          h * (0.45 + wave * 0.12) +
          Math.sin((x / w) * Math.PI * 4 + progress * Math.PI * 4 + wave + sceneOrder) * 24;
        drawLine(buf, w, h, lx, ly, x, y, 3, wave % 2 === 0 ? accent : sec, 0.75);
        lx = x;
        ly = y;
      }
    }
  }

  // Dynamic Particles layer (spores, stars, rain, coins, dust, nodes)
  const pCount = 26;
  for (let i = 0; i < pCount; i++) {
    const seedFrac = ((spec.visualSeed * (i + 3)) % 997) / 997;
    const seedFrac2 = ((spec.visualSeed * (i + 17)) % 991) / 991;
    let px = ((seedFrac + progress * (0.3 + (i % 3) * 0.18)) % 1) * w;
    let py = ((seedFrac2 - progress * (0.2 + (i % 4) * 0.12) + 2) % 1) * h;

    if (spec.particlesType === 'rain') {
      py = ((seedFrac2 + progress * 2.2) % 1) * h;
      drawLine(buf, w, h, px, py, px - 5, py + 14, 1.4, sec, 0.55);
    } else if (spec.particlesType === 'coins') {
      fillCircle(buf, w, h, px, py, 6, [250, 204, 21], 0.85);
      fillCircle(buf, w, h, px, py, 3, [254, 249, 195], 0.9);
    } else if (spec.particlesType === 'spores' || spec.particlesType === 'embers') {
      const col = i % 2 === 0 ? accent : sec;
      fillCircle(buf, w, h, px, py, 8, col, 0.35, true);
      fillCircle(buf, w, h, px, py, 2.5, [255, 255, 255], 0.9);
    } else {
      fillCircle(buf, w, h, px, py, i % 3 === 0 ? 3 : 1.5, i % 2 === 0 ? sec : [245, 247, 250], 0.7);
    }
  }
}

export async function renderProceduralSceneVideo(params: {
  userId: string;
  scene: SceneItem;
  aspectRatio: AspectRatio;
  fps?: number;
}): Promise<{ mediaUrl: string; filename: string; durationSec: number }> {
  const { userId, scene, aspectRatio } = params;
  const fps = 24;
  const durationSec = Math.max(2, Math.min(12, scene.durationSec || 4));
  const totalFrames = Math.round(durationSec * fps);
  const { w, h } = getEngineDims(aspectRatio);

  const spec =
    scene.proceduralSpec ||
    inferProceduralSpecFromPrompt(
      `${scene.visualPrompt} ${scene.title}`,
      scene.style || 'Motion Graphics',
      scene.order || 1,
      scene.accentColor
    );

  const safeSceneId = (scene.id || 'scn').replace(/[^a-zA-Z0-9_-]/g, '');
  const fileName = `${userId}_scene_${safeSceneId}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.mp4`;
  const outPath = path.resolve(UPLOADS_DIR, fileName);
  if (!outPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Caminho de saída inválido.');
  }

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  await new Promise<void>((resolve, reject) => {
    const proc = spawn(
      '/usr/bin/ffmpeg',
      [
        '-y',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s',
        `${w}x${h}`,
        '-r',
        String(fps),
        '-i',
        'pipe:0',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'ultrafast',
        '-crf',
        '23',
        '-movflags',
        '+faststart',
        outPath,
      ],
      { shell: false }
    );

    let stderr = '';
    proc.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.slice(-400) || `FFmpeg exited with code ${code}`));
    });

    const frameBuf = new Uint8Array(w * h * 4);
    let i = 0;
    const writeNext = () => {
      let ok = true;
      while (i < totalFrames && ok) {
        const progress = totalFrames <= 1 ? 0 : i / (totalFrames - 1);
        renderFrame(frameBuf, w, h, progress, spec, scene.order || 1);
        ok = proc.stdin.write(Buffer.from(frameBuf));
        i++;
      }
      if (i < totalFrames) {
        proc.stdin.once('drain', writeNext);
      } else {
        proc.stdin.end();
      }
    };
    writeNext();
  });

  return {
    mediaUrl: `/api/media/file/${fileName}`,
    filename: fileName,
    durationSec,
  };
}

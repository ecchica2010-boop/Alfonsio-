import type { LanguageCode, VoiceOption } from '../../src/types/studio.ts';

const ELEVENLABS_BASE_URL = 'https://api.elevenlabs.io/v1';

interface CachedVoices {
  fetchedAt: number;
  voices: VoiceOption[];
}

let voiceCache: CachedVoices | null = null;
const CACHE_TTL_MS = 1000 * 60 * 5;

function getElevenLabsKey(): string | null {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key || key.length < 10) return null;
  return key;
}

export function isElevenLabsConfigured(): boolean {
  return Boolean(getElevenLabsKey());
}

function mapLanguageCode(raw?: string): { code: LanguageCode; label: string } {
  const lower = (raw || 'en').toLowerCase();
  if (lower.startsWith('pt')) return { code: 'pt-BR', label: 'Português (BR)' };
  if (lower.startsWith('es')) return { code: 'es', label: 'Español' };
  if (lower.startsWith('fr')) return { code: 'fr', label: 'Français' };
  if (lower.startsWith('de')) return { code: 'de', label: 'Deutsch' };
  if (lower.startsWith('it')) return { code: 'it', label: 'Italiano' };
  if (lower.startsWith('zh')) return { code: 'zh', label: '中文' };
  if (lower.startsWith('ja')) return { code: 'ja', label: '日本語' };
  if (lower.startsWith('ko')) return { code: 'ko', label: '한국어' };
  if (lower.startsWith('ar')) return { code: 'ar', label: 'العربية' };
  return { code: 'en', label: 'English' };
}

export async function listElevenLabsVoices(): Promise<VoiceOption[]> {
  const apiKey = getElevenLabsKey();
  if (!apiKey) return [];

  if (voiceCache && Date.now() - voiceCache.fetchedAt < CACHE_TTL_MS) {
    return voiceCache.voices;
  }

  const res = await fetch(`${ELEVENLABS_BASE_URL}/voices`, {
    method: 'GET',
    headers: {
      'xi-api-key': apiKey,
      accept: 'application/json',
    },
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { detail?: { message?: string } | string };
    const msg =
      typeof errBody.detail === 'string'
        ? errBody.detail
        : errBody.detail?.message || `HTTP ${res.status}`;
    throw new Error(`Falha ao consultar biblioteca ElevenLabs: ${msg}`);
  }

  const data = (await res.json()) as {
    voices?: Array<{
      voice_id: string;
      name: string;
      category?: string;
      description?: string;
      preview_url?: string;
      labels?: Record<string, string>;
    }>;
  };

  const mapped: VoiceOption[] = (data.voices || []).map((v) => {
    const labels = v.labels || {};
    const langInfo = mapLanguageCode(labels.language || labels.accent);
    const rawGender = (labels.gender || '').toLowerCase();
    const gender: VoiceOption['gender'] =
      rawGender === 'female' ? 'female' : rawGender === 'male' ? 'male' : 'neutral';
    const rawAge = (labels.age || '').toLowerCase();
    const ageGroup: VoiceOption['ageGroup'] =
      rawAge.includes('old') || rawAge.includes('middle') ? 'mature' : 'young-adult';

    return {
      id: `el_${v.voice_id}`,
      name: `${v.name} (ElevenLabs)`,
      language: langInfo.code,
      languageLabel: langInfo.label,
      accent: labels.accent || 'Multilíngue',
      gender,
      ageGroup,
      category: labels.use_case || v.category || 'Comerciais',
      characteristics: v.description || labels.description || 'Voz neural ElevenLabs Multilingual v2',
      provider: 'elevenlabs',
      elevenLabsVoiceId: v.voice_id,
      previewUrl: v.preview_url,
      isLive: true,
      sampleText: 'Esta é uma demonstração oficial sintetizada via API ElevenLabs.',
    };
  });

  voiceCache = { fetchedAt: Date.now(), voices: mapped };
  return mapped;
}

export async function synthesizeWithElevenLabs(params: {
  text: string;
  voiceId: string;
  stability?: number;
  similarityBoost?: number;
  style?: number;
  speed?: number;
}): Promise<{ buffer: Buffer; mimeType: string }> {
  const apiKey = getElevenLabsKey();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY não configurada no servidor.');
  }

  const cleanVoiceId = params.voiceId.replace(/^el_/, '');
  const payload = {
    text: params.text.trim(),
    model_id: 'eleven_multilingual_v2',
    voice_settings: {
      stability: Math.max(0, Math.min(1, params.stability ?? 0.5)),
      similarity_boost: Math.max(0, Math.min(1, params.similarityBoost ?? 0.75)),
      style: Math.max(0, Math.min(1, params.style ?? 0.2)),
      use_speaker_boost: true,
      ...(params.speed ? { speed: Math.max(0.7, Math.min(1.2, params.speed)) } : {}),
    },
  };

  const res = await fetch(
    `${ELEVENLABS_BASE_URL}/text-to-speech/${encodeURIComponent(cleanVoiceId)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'content-type': 'application/json',
        accept: 'audio/mpeg',
      },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`ElevenLabs retornou erro HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.byteLength === 0) {
    throw new Error('ElevenLabs retornou um áudio vazio.');
  }
  return { buffer, mimeType: 'audio/mpeg' };
}

export async function cloneVoiceWithElevenLabs(params: {
  name: string;
  description: string;
  audioBuffer: Buffer;
  mimeType: string;
  fileName?: string;
}): Promise<{ voiceId: string }> {
  const apiKey = getElevenLabsKey();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY não configurada para clonagem instantânea de voz.');
  }

  const form = new FormData();
  form.append('name', params.name.trim());
  form.append('description', params.description.trim() || 'Clonagem autorizada no Alfonsio AI');
  const blob = new Blob([new Uint8Array(params.audioBuffer)], {
    type: params.mimeType || 'audio/webm',
  });
  form.append('files', blob, params.fileName || 'voice_sample.webm');

  const res = await fetch(`${ELEVENLABS_BASE_URL}/voices/add`, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      accept: 'application/json',
    },
    body: form,
  });

  const data = (await res.json().catch(() => ({}))) as {
    voice_id?: string;
    detail?: { message?: string } | string;
  };
  if (!res.ok || !data.voice_id) {
    const msg =
      typeof data.detail === 'string'
        ? data.detail
        : data.detail?.message || `HTTP ${res.status}`;
    throw new Error(`Falha ao clonar voz na ElevenLabs: ${msg}`);
  }

  voiceCache = null;
  return { voiceId: data.voice_id };
}

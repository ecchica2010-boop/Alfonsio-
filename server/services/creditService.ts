import type { CreditTransaction } from '../../src/types/studio.ts';
import { adjustCredits } from '../store.ts';

export const CREDIT_PRICING = {
  storyboard: 5,
  sceneMotionEngine: 3,
  sceneVeoOmni: 45,
  sceneImage: 8,
  imageStudio: 8,
  imageEdit: 10,
  runwayVideo: 50,
  klingVideo: 40,
  ttsGemini: 4,
  ttsElevenLabs: 8,
  voiceClone: 15,
  musicLyria: 10,
  transcription: 3,
  avatarDid: 35,
  avatarHeygen: 60,
  export720p: 6,
  export1080p: 10,
  export1440p: 15,
} as const;

const idempotencyRegistry = new Map<string, { timestamp: number; txId?: string }>();
const IDEMPOTENCY_TTL_MS = 1000 * 60 * 5;

function pruneIdempotency(): void {
  const now = Date.now();
  for (const [key, val] of idempotencyRegistry.entries()) {
    if (now - val.timestamp > IDEMPOTENCY_TTL_MS) {
      idempotencyRegistry.delete(key);
    }
  }
}

export function getSceneCreditCost(providerId: string): number {
  switch (providerId) {
    case 'gemini-omni-1.2-flash':
      return CREDIT_PRICING.sceneVeoOmni;
    case 'gemini-3.1-flash-lite-image':
    case 'gemini-nano-banana-2.1':
      return CREDIT_PRICING.sceneImage;
    case 'runway-gen-adapter':
      return CREDIT_PRICING.runwayVideo;
    case 'kling-motion-adapter':
      return CREDIT_PRICING.klingVideo;
    default:
      return CREDIT_PRICING.sceneMotionEngine;
  }
}

export function debitCredits(params: {
  userId: string;
  amount: number;
  action: string;
  category: CreditTransaction['category'];
  idempotencyKey?: string;
}): { ok: boolean; balance: number; duplicate?: boolean; transaction?: CreditTransaction } {
  pruneIdempotency();

  if (params.idempotencyKey) {
    const scopedKey = `${params.userId}:${params.idempotencyKey}`;
    const existing = idempotencyRegistry.get(scopedKey);
    if (existing) {
      return { ok: false, balance: 0, duplicate: true };
    }
    const res = adjustCredits(params.userId, -Math.abs(params.amount), params.action, params.category);
    if (res.ok) {
      idempotencyRegistry.set(scopedKey, { timestamp: Date.now(), txId: res.transaction?.id });
    }
    return res;
  }

  return adjustCredits(params.userId, -Math.abs(params.amount), params.action, params.category);
}

export function refundCredits(userId: string, amount: number, action: string): number {
  if (amount <= 0) return 0;
  const res = adjustCredits(userId, Math.abs(amount), action, 'refund');
  return res.balance;
}

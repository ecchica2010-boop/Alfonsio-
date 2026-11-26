import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  generateImageWithGemini,
  generateMusicWithLyria,
  generateStoryboardWithGemini,
  generateTTSWithGemini,
  generateVideoWithGeminiOmni,
  getProviderStatuses,
  isGeminiConfigured,
  runAssistantWithGemini,
  transcribeAudioWithGemini,
} from './server/ai.ts';
import { renderProceduralSceneVideo } from './server/sceneRenderer.ts';
import { CREDIT_PRICING, debitCredits, refundCredits } from './server/services/creditService.ts';
import {
  enqueueTalkingAvatarJob,
  getTalkingAvatarJob,
  isDidConfigured,
  isHeygenConfigured,
} from './server/services/didService.ts';
import {
  cloneVoiceWithElevenLabs,
  isElevenLabsConfigured,
  listElevenLabsVoices,
  synthesizeWithElevenLabs,
} from './server/services/elevenLabsService.ts';
import {
  parseAndValidateDataUrl,
  persistMediaBuffer,
  persistValidatedDataUrl,
  readMediaFromStudioUrl,
} from './server/services/mediaStorageService.ts';
import {
  cancelExportJob,
  getExportJobStatus,
  startExportRenderJob,
} from './server/services/renderService.ts';
import {
  cancelVideoJobForUser,
  enqueueVideoGenerationJob,
  getVideoJobStatusForUser,
  listVideoJobsForUser,
} from './server/services/veoService.ts';
import {
  addHistoryEntry,
  addUserAsset,
  addUserAvatar,
  addUserVoice,
  adjustCredits,
  createSessionToken,
  createUser,
  deleteProjectForUser,
  deleteUserAsset,
  deleteUserAvatar,
  deleteUserVoice,
  findUserByEmail,
  findUserById,
  getProjectForUser,
  getUserAssets,
  getUserAvatars,
  getUserCreditTransactions,
  getUserHistory,
  getUserProjects,
  getUserRenderJobs,
  getUserVoices,
  resetPasswordWithToken,
  resolveSafeExportPath,
  resolveSafeUploadPath,
  sanitizeUser,
  saveBufferToUploads,
  saveDataUrlToUploads,
  saveProjectForUser,
  setPasswordResetToken,
  toggleAssetFavorite,
  updateUserProfile,
  verifyPassword,
  verifySessionToken,
} from './server/store.ts';
import type {
  AspectRatio,
  AvatarItem,
  CustomVoiceRecording,
  MediaAsset,
  SceneItem,
  VideoProject,
  VideoResolution,
} from './src/types/studio.ts';

dotenv.config();

interface AuthedRequest extends Request {
  userId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sessão não autenticada.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const userId = verifySessionToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Token de sessão inválido ou expirado.' });
    return;
  }
  const user = findUserById(userId);
  if (!user) {
    res.status(401).json({ error: 'Usuário não encontrado.' });
    return;
  }
  req.userId = user.id;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  // Health & Provider status
  app.get('/api/providers', (_req, res) => {
    res.json({ providers: getProviderStatuses() });
  });

  // Auth routes
  app.post('/api/auth/guest', (req, res) => {
    const lang = typeof req.body?.language === 'string' ? req.body.language : 'pt-BR';
    const guestEmail = `studio_${crypto.randomBytes(4).toString('hex')}@guest.alfonsio.local`;
    const user = createUser({
      name: 'Diretor Criativo',
      email: guestEmail,
      password: crypto.randomBytes(16).toString('hex'),
      isGuest: true,
      preferredLanguage: lang as 'pt-BR',
    });
    const token = createSessionToken(user.id);
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, email, password, language } = req.body ?? {};
    if (typeof email !== 'string' || !email.includes('@') || typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Informe um e-mail válido e senha com pelo menos 6 caracteres.' });
      return;
    }
    if (findUserByEmail(email)) {
      res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail.' });
      return;
    }
    const user = createUser({
      name: typeof name === 'string' && name.trim() ? name : email.split('@')[0],
      email,
      password,
      isGuest: false,
      preferredLanguage: typeof language === 'string' ? (language as 'pt-BR') : 'pt-BR',
    });
    const token = createSessionToken(user.id);
    res.status(201).json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Informe e-mail e senha.' });
      return;
    }
    const user = findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'E-mail ou senha incorretos.' });
      return;
    }
    const token = createSessionToken(user.id);
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    const result = setPasswordResetToken(email);
    if (!result) {
      res.json({
        message: 'Se o e-mail estiver cadastrado, o código de recuperação foi gerado.',
      });
      return;
    }
    res.json({
      message: 'Código de recuperação gerado para validação em ambiente local.',
      recoveryCodePreview: result.token,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const { email, token, newPassword } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      typeof token !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.length < 6
    ) {
      res.status(400).json({ error: 'Dados inválidos para redefinição de senha.' });
      return;
    }
    const ok = resetPasswordWithToken(email, token, newPassword);
    if (!ok) {
      res.status(400).json({ error: 'Código de recuperação inválido ou expirado.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = findUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  app.patch('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const updated = updateUserProfile(req.userId!, {
      name: req.body?.name,
      preferredLanguage: req.body?.preferredLanguage,
      role: req.body?.role,
      onboardingCompleted: req.body?.onboardingCompleted,
    });
    if (!updated) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    res.json({ user: sanitizeUser(updated) });
  });

  // Projects CRUD (user-isolated)
  app.get('/api/projects', requireAuth, (req: AuthedRequest, res) => {
    res.json({ projects: getUserProjects(req.userId!) });
  });

  app.post('/api/projects', requireAuth, (req: AuthedRequest, res) => {
    const project = req.body?.project as VideoProject | undefined;
    if (!project || typeof project.name !== 'string') {
      res.status(400).json({ error: 'Estrutura de projeto inválida.' });
      return;
    }
    const saved = saveProjectForUser(req.userId!, {
      ...project,
      id: project.id || `prj_${crypto.randomUUID()}`,
      userId: req.userId!,
    });
    res.json({ project: saved });
  });

  app.delete('/api/projects/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const removed = deleteProjectForUser(id, req.userId!);
    if (!removed) {
      res.status(404).json({ error: 'Projeto não encontrado.' });
      return;
    }
    res.json({ ok: true });
  });

  // AI Storyboard & Semantic Script Generation
  app.post('/api/ai/storyboard', requireAuth, async (req: AuthedRequest, res) => {
    const {
      prompt,
      style = 'Motion Graphics',
      durationSec = 20,
      sceneCount = 4,
      language = 'pt-BR',
      aspectRatio = '16:9',
      cameraMovement = 'dolly-in',
      inputMode = 'text-to-video',
      modelId = 'gemini-4-hydrogen',
      lighting,
      continuityNotes,
      allowDemoFallback = false,
    } = req.body ?? {};

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Descreva o vídeo desejado antes de gerar o roteiro.' });
      return;
    }

    const cleanPrompt = prompt.trim();
    console.log(`[Alfonsio Storyboard] user=${req.userId} mode=${inputMode} style="${style}" prompt="${cleanPrompt.slice(0, 80)}"`);

    const creditCost = 5;
    const debit = adjustCredits(req.userId!, -creditCost, `Análise Semântica & Roteiro (${style})`, 'video');
    if (!debit.ok) {
      res.status(402).json({ error: 'Créditos insuficientes para gerar o roteiro.' });
      return;
    }

    try {
      const result = await generateStoryboardWithGemini({
        prompt: cleanPrompt,
        style,
        durationSec: Number(durationSec) || 20,
        sceneCount: Number(sceneCount) || 4,
        language,
        aspectRatio,
        cameraMovement,
        inputMode,
        lighting,
        continuityNotes,
        allowDemoFallback: Boolean(allowDemoFallback),
      });

      addHistoryEntry({
        id: `hst_${crypto.randomUUID()}`,
        userId: req.userId!,
        mode: inputMode,
        prompt: cleanPrompt,
        modelId,
        status: result.source === 'gemini' ? 'completed' : 'demo',
        creditsUsed: creditCost,
        outputSummary: `${result.title} (${result.scenes.length} cenas únicas)`,
        createdAt: new Date().toISOString(),
      });

      res.json({
        ...result,
        creditsRemaining: debit.balance,
      });
    } catch (err) {
      adjustCredits(req.userId!, creditCost, 'Estorno por falha na geração de roteiro', 'refund');
      const message = err instanceof Error ? err.message : 'Erro ao gerar roteiro';
      console.error('[Alfonsio Storyboard Error]', message);
      res.status(502).json({ error: message });
    }
  });

  // Per-Scene Independent Media Generation (Video MP4 / AI Image / External Adapters)
  app.post('/api/ai/generate-scene-media', requireAuth, async (req: AuthedRequest, res) => {
    const {
      scene,
      providerId = 'alfonsio-motion-engine',
      aspectRatio = '16:9',
      resolution = '720p',
      continuityNotes = '',
      startImageDataUrl,
      lastImageDataUrl,
      inputVideoDataUrl,
    } = req.body ?? {} as {
      scene?: SceneItem;
      providerId?: string;
      aspectRatio?: AspectRatio;
      resolution?: VideoResolution;
      continuityNotes?: string;
      startImageDataUrl?: string;
      lastImageDataUrl?: string;
      inputVideoDataUrl?: string;
    };

    if (!scene || !scene.id || !scene.visualPrompt) {
      res.status(400).json({ error: 'Dados da cena inválidos ou prompt ausente.' });
      return;
    }

    const creditCost =
      providerId === 'gemini-omni-1.2-flash'
        ? 45
        : providerId === 'gemini-3.1-flash-lite-image' || providerId === 'gemini-nano-banana-2.1'
          ? 8
          : providerId === 'runway-gen-adapter'
            ? 50
            : providerId === 'kling-motion-adapter'
              ? 40
              : 3;

    const debit = adjustCredits(
      req.userId!,
      -creditCost,
      `Geração Cena ${scene.order || 1} (${providerId})`,
      providerId.includes('image') ? 'image' : 'video'
    );
    if (!debit.ok) {
      res.status(402).json({ error: 'Créditos insuficientes para gerar esta cena.' });
      return;
    }

    const fullScenePrompt = [
      scene.visualPrompt,
      scene.style ? `Visual style: ${scene.style}.` : '',
      scene.environment ? `Setting: ${scene.environment}.` : '',
      scene.framing ? `Framing: ${scene.framing}.` : '',
      scene.motionDetails?.subjectMotion ? `Subject motion: ${scene.motionDetails.subjectMotion}.` : '',
      scene.motionDetails?.cameraMotion ? `Camera: ${scene.motionDetails.cameraMotion}.` : '',
      continuityNotes ? `Visual continuity: ${continuityNotes}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

    console.log(`[Alfonsio SceneGen] scene=${scene.id} provider=${providerId} prompt="${fullScenePrompt.slice(0, 90)}"`);

    try {
      if (providerId === 'alfonsio-motion-engine') {
        const rendered = await renderProceduralSceneVideo({
          userId: req.userId!,
          scene,
          aspectRatio: aspectRatio as AspectRatio,
        });

        addHistoryEntry({
          id: `hst_${crypto.randomUUID()}`,
          userId: req.userId!,
          mode: 'scene-motion-engine',
          prompt: scene.visualPrompt.slice(0, 120),
          modelId: providerId,
          status: 'completed',
          creditsUsed: creditCost,
          outputSummary: `MP4 Programático: ${scene.title} (${rendered.durationSec}s)`,
          createdAt: new Date().toISOString(),
        });

        res.json({
          sceneId: scene.id,
          mediaType: 'video',
          mediaUrl: rendered.mediaUrl,
          providerId,
          creditsRemaining: debit.balance,
          diagnostic: `MP4 ${aspectRatio} (${rendered.durationSec}s) sintetizado via FFmpeg para "${scene.title}".`,
        });
        return;
      }

      if (providerId === 'gemini-omni-1.2-flash') {
        const parseDataUrl = (url?: string) => {
          if (!url || !url.startsWith('data:')) return undefined;
          const m = url.match(/^data:([^;]+);base64,(.+)$/);
          return m ? { mime: m[1], data: m[2] } : undefined;
        };
        const startImg = parseDataUrl(startImageDataUrl);
        const lastImg = parseDataUrl(lastImageDataUrl);
        const inVid = parseDataUrl(inputVideoDataUrl);

        const videoRes = await generateVideoWithGeminiOmni({
          prompt: fullScenePrompt,
          aspectRatio: aspectRatio as AspectRatio,
          durationSec: Math.max(3, Math.min(15, scene.durationSec || 5)),
          resolution: (resolution === '1440p' ? '1080p' : resolution) as '720p' | '1080p' | '4k',
          startImageBase64: startImg?.data,
          startImageMime: startImg?.mime,
          lastImageBase64: lastImg?.data,
          lastImageMime: lastImg?.mime,
          inputVideoBase64: inVid?.data,
          inputVideoMime: inVid?.mime,
          previousInteractionId: scene.interactionId,
        });

        const savedUrl = saveBufferToUploads(req.userId!, videoRes.buffer, 'mp4', `veo_${scene.id}`);
        if (!savedUrl) {
          throw new Error('Falha ao gravar vídeo gerado no disco do servidor.');
        }

        addHistoryEntry({
          id: `hst_${crypto.randomUUID()}`,
          userId: req.userId!,
          mode: 'gemini-omni-video',
          prompt: scene.visualPrompt.slice(0, 120),
          modelId: providerId,
          status: 'completed',
          creditsUsed: creditCost,
          outputSummary: `Vídeo Veo/Omni: ${scene.title}`,
          createdAt: new Date().toISOString(),
        });

        res.json({
          sceneId: scene.id,
          mediaType: 'video',
          mediaUrl: savedUrl,
          interactionId: videoRes.interactionId,
          providerId,
          creditsRemaining: debit.balance,
          diagnostic: `Vídeo MP4 neural gerado via Google Veo / Omni Flash (${videoRes.interactionId || 'ok'}).`,
        });
        return;
      }

      if (providerId === 'gemini-3.1-flash-lite-image' || providerId === 'gemini-nano-banana-2.1') {
        const imgRes = await generateImageWithGemini({
          prompt: fullScenePrompt,
          aspectRatio: aspectRatio as AspectRatio,
          modelId: providerId,
        });
        const savedUrl = saveDataUrlToUploads(req.userId!, imgRes.dataUrl, `img_${scene.id}`);

        addHistoryEntry({
          id: `hst_${crypto.randomUUID()}`,
          userId: req.userId!,
          mode: 'gemini-scene-image',
          prompt: scene.visualPrompt.slice(0, 120),
          modelId: providerId,
          status: 'completed',
          creditsUsed: creditCost,
          outputSummary: `Frame único IA: ${scene.title}`,
          createdAt: new Date().toISOString(),
        });

        res.json({
          sceneId: scene.id,
          mediaType: 'image',
          mediaUrl: savedUrl || imgRes.dataUrl,
          providerId,
          creditsRemaining: debit.balance,
          diagnostic: `Imagem exclusiva da cena gerada por ${providerId}.`,
        });
        return;
      }

      if (providerId === 'runway-gen-adapter' || providerId === 'kling-motion-adapter') {
        const envName = providerId === 'runway-gen-adapter' ? 'RUNWAY_API_KEY' : 'KLING_API_KEY';
        if (!process.env[envName]) {
          throw new Error(
            `Provedor ${providerId} indisponível: configure a variável ${envName} no servidor para gerar vídeos reais com este adaptador.`
          );
        }
        throw new Error(
          `Chave ${envName} detectada, porém o endpoint externo deste adaptador requer configuração de conta comercial ativa.`
        );
      }

      throw new Error(`Provedor desconhecido: ${providerId}`);
    } catch (err) {
      adjustCredits(req.userId!, creditCost, `Estorno cena ${scene.order || 1} (${providerId})`, 'refund');
      const message = err instanceof Error ? err.message : 'Erro ao gerar mídia da cena';
      const requiresPaidKey =
        message.toLowerCase().includes('billing') ||
        message.toLowerCase().includes('paid') ||
        message.toLowerCase().includes('permission') ||
        message.includes('403');
      console.error(`[Alfonsio SceneGen Error] scene=${scene.id} provider=${providerId}`, message);
      res.status(502).json({
        error: message,
        requiresPaidKey,
        sceneId: scene.id,
        providerId,
      });
    }
  });

  // Async Video Generation Job Queue (Veo / Omni Flash & Motion Engine)
  app.post('/api/video/jobs', requireAuth, (req: AuthedRequest, res) => {
    const {
      sceneId,
      title,
      prompt,
      providerId = 'alfonsio-motion-engine',
      aspectRatio = '16:9',
      resolution = '720p',
      durationSec = 5,
      sceneSnapshot,
      startImageDataUrl,
      lastImageDataUrl,
      inputVideoDataUrl,
      previousInteractionId,
      continuityNotes,
      idempotencyKey,
    } = req.body ?? {};

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Descreva o vídeo desejado.' });
      return;
    }

    const result = enqueueVideoGenerationJob({
      userId: req.userId!,
      sceneId,
      title,
      prompt,
      providerId,
      aspectRatio,
      resolution,
      durationSec: Number(durationSec) || 5,
      sceneSnapshot,
      startImageDataUrl,
      lastImageDataUrl,
      inputVideoDataUrl,
      previousInteractionId,
      continuityNotes,
      idempotencyKey,
    });

    if (!result.ok) {
      const failed = result as { ok: false; status: number; error: string };
      res.status(failed.status).json({ error: failed.error });
      return;
    }

    res.status(202).json({ job: result.job, creditsRemaining: result.creditsRemaining });
  });

  app.get('/api/video/jobs', requireAuth, (req: AuthedRequest, res) => {
    res.json({ jobs: listVideoJobsForUser(req.userId!) });
  });

  app.get('/api/video/jobs/:id', requireAuth, (req: AuthedRequest, res) => {
    const job = getVideoJobStatusForUser(String(req.params.id), req.userId!);
    if (!job) {
      res.status(404).json({ error: 'Tarefa de vídeo não encontrada.' });
      return;
    }
    res.json({ job });
  });

  app.post('/api/video/jobs/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const job = cancelVideoJobForUser(String(req.params.id), req.userId!);
    if (!job) {
      res.status(404).json({ error: 'Tarefa de vídeo não encontrada.' });
      return;
    }
    res.json({ job });
  });

  // Dedicated Image Studio Generation & Image-to-Image Editing
  app.post('/api/ai/generate-image', requireAuth, async (req: AuthedRequest, res) => {
    const {
      prompt,
      aspectRatio = '1:1',
      modelId = 'gemini-3.1-flash-lite-image',
      style = '',
      negativePrompt = '',
      referenceImageDataUrl,
      saveToLibrary = false,
      title,
    } = req.body ?? {};

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Descreva a imagem ou edição desejada.' });
      return;
    }

    const chosenModel =
      modelId === 'gemini-nano-banana-2.1' ? 'gemini-nano-banana-2.1' : 'gemini-3.1-flash-lite-image';
    let refImg: { base64: string; mimeType: string } | undefined;
    if (typeof referenceImageDataUrl === 'string' && referenceImageDataUrl.trim()) {
      try {
        if (referenceImageDataUrl.startsWith('data:')) {
          const parsed = parseAndValidateDataUrl(referenceImageDataUrl, 'image/');
          refImg = { base64: parsed.base64, mimeType: parsed.mimeType };
        } else {
          const read = readMediaFromStudioUrl(referenceImageDataUrl);
          if (read) {
            refImg = { base64: read.buffer.toString('base64'), mimeType: read.mimeType };
          }
        }
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Imagem de referência inválida.' });
        return;
      }
    }

    const creditCost = refImg ? CREDIT_PRICING.imageEdit : CREDIT_PRICING.imageStudio;
    const debit = debitCredits({
      userId: req.userId!,
      amount: creditCost,
      action: `${refImg ? 'Edição' : 'Geração'} de Imagem (${chosenModel})`,
      category: 'image',
    });
    if (!debit.ok) {
      res.status(402).json({ error: 'Créditos insuficientes para gerar imagem.' });
      return;
    }

    try {
      const imgRes = await generateImageWithGemini({
        prompt: prompt.trim(),
        aspectRatio,
        modelId: chosenModel,
        style: typeof style === 'string' ? style : undefined,
        negativePrompt: typeof negativePrompt === 'string' ? negativePrompt : undefined,
        referenceImageBase64: refImg?.base64,
        referenceImageMime: refImg?.mimeType,
      });

      const savedUrl = saveDataUrlToUploads(req.userId!, imgRes.dataUrl, 'studio_img');
      const finalUrl = savedUrl || imgRes.dataUrl;

      let asset: MediaAsset | undefined;
      if (saveToLibrary && savedUrl) {
        asset = {
          id: `ast_${crypto.randomUUID()}`,
          userId: req.userId!,
          name: (typeof title === 'string' && title.trim()) || prompt.trim().slice(0, 42),
          category: 'Imagens',
          type: 'image',
          url: savedUrl,
          favorite: false,
          source: 'generated',
          createdAt: new Date().toISOString(),
        };
        addUserAsset(asset);
      }

      addHistoryEntry({
        id: `hst_${crypto.randomUUID()}`,
        userId: req.userId!,
        mode: refImg ? 'image-edit' : 'image-studio',
        prompt: prompt.trim().slice(0, 120),
        modelId: chosenModel,
        status: 'completed',
        creditsUsed: creditCost,
        outputSummary: `Imagem ${aspectRatio} (${chosenModel})`,
        createdAt: new Date().toISOString(),
      });

      res.json({
        imageUrl: finalUrl,
        dataUrl: imgRes.dataUrl,
        mimeType: imgRes.mimeType,
        modelId: chosenModel,
        asset,
        creditsRemaining: debit.balance,
      });
    } catch (err) {
      refundCredits(req.userId!, creditCost, 'Estorno por falha no Estúdio de Imagens');
      const message = err instanceof Error ? err.message : 'Erro ao gerar imagem';
      const requiresPaidKey =
        message.toLowerCase().includes('billing') ||
        message.toLowerCase().includes('paid') ||
        message.toLowerCase().includes('permission') ||
        message.includes('403');
      res.status(502).json({ error: message, requiresPaidKey });
    }
  });

  // AI Background Music Generation (Lyria)
  app.post('/api/ai/generate-music', requireAuth, async (req: AuthedRequest, res) => {
    const { prompt, fullTrack = false } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Descreva o estilo e o clima da música.' });
      return;
    }

    const creditCost = CREDIT_PRICING.musicLyria;
    const debit = debitCredits({
      userId: req.userId!,
      amount: creditCost,
      action: 'Trilha Sonora Musical (Lyria)',
      category: 'narration',
    });
    if (!debit.ok) {
      res.status(402).json({ error: 'Créditos insuficientes para gerar trilha musical.' });
      return;
    }

    try {
      const music = await generateMusicWithLyria({
        prompt: prompt.trim(),
        fullTrack: Boolean(fullTrack),
      });
      const savedUrl = saveDataUrlToUploads(req.userId!, music.audioDataUrl, 'music');
      res.json({
        audioUrl: savedUrl || music.audioDataUrl,
        lyrics: music.lyrics,
        creditsRemaining: debit.balance,
      });
    } catch (err) {
      refundCredits(req.userId!, creditCost, 'Estorno de trilha musical Lyria');
      const message = err instanceof Error ? err.message : 'Erro ao gerar música com Lyria';
      res.status(502).json({ error: message });
    }
  });

  // Honest Voice Providers Catalog (Gemini 3.8 TTS + Real ElevenLabs Voices)
  app.get('/api/voices/catalog', requireAuth, async (_req: AuthedRequest, res) => {
    const geminiConfigured = isGeminiConfigured();
    const elevenConfigured = isElevenLabsConfigured();
    let elevenLabsVoices: Awaited<ReturnType<typeof listElevenLabsVoices>> = [];
    let elevenError: string | undefined;

    if (elevenConfigured) {
      try {
        elevenLabsVoices = await listElevenLabsVoices();
      } catch (err) {
        elevenError = err instanceof Error ? err.message : 'Erro ao listar vozes ElevenLabs';
      }
    }

    res.json({
      providers: {
        geminiTts: { configured: geminiConfigured },
        elevenLabs: { configured: elevenConfigured, error: elevenError },
      },
      elevenLabsVoices,
    });
  });

  // Unified Real Speech Synthesis (Gemini 3.8 TTS OR ElevenLabs v1)
  app.post('/api/voices/tts', requireAuth, async (req: AuthedRequest, res) => {
    const {
      text,
      provider = 'gemini-tts',
      voiceName = 'Kore',
      elevenLabsVoiceId,
      styleInstruction = 'Clear professional narration',
      stability,
      similarityBoost,
      style,
      speed,
    } = req.body ?? {};

    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Texto para narração não informado.' });
      return;
    }

    if (provider === 'elevenlabs') {
      if (!isElevenLabsConfigured()) {
        res.status(503).json({
          error: 'ELEVENLABS_API_KEY não configurada no servidor.',
          requiresConfig: true,
        });
        return;
      }
      if (typeof elevenLabsVoiceId !== 'string' || !elevenLabsVoiceId.trim()) {
        res.status(400).json({ error: 'Selecione uma voz válida do ElevenLabs.' });
        return;
      }

      const creditCost = CREDIT_PRICING.ttsElevenLabs;
      const debit = debitCredits({
        userId: req.userId!,
        amount: creditCost,
        action: `Narração ElevenLabs (${elevenLabsVoiceId})`,
        category: 'narration',
      });
      if (!debit.ok) {
        res.status(402).json({ error: 'Créditos insuficientes para síntese ElevenLabs.' });
        return;
      }

      try {
        const el = await synthesizeWithElevenLabs({
          text: text.trim().slice(0, 2500),
          voiceId: elevenLabsVoiceId,
          stability: typeof stability === 'number' ? stability : undefined,
          similarityBoost: typeof similarityBoost === 'number' ? similarityBoost : undefined,
          style: typeof style === 'number' ? style : undefined,
          speed: typeof speed === 'number' ? speed : undefined,
        });
        const savedUrl = persistMediaBuffer(req.userId!, el.buffer, 'mp3', 'el_tts');
        const dataUrl = `data:${el.mimeType};base64,${el.buffer.toString('base64')}`;

        addHistoryEntry({
          id: `hst_${crypto.randomUUID()}`,
          userId: req.userId!,
          mode: 'voice-elevenlabs',
          prompt: text.trim().slice(0, 100),
          modelId: 'eleven_multilingual_v2',
          status: 'completed',
          creditsUsed: creditCost,
          outputSummary: `Narração MP3 ElevenLabs`,
          createdAt: new Date().toISOString(),
        });

        res.json({
          audioUrl: savedUrl,
          dataUrl,
          mimeType: el.mimeType,
          provider: 'elevenlabs',
          creditsRemaining: debit.balance,
        });
      } catch (err) {
        refundCredits(req.userId!, creditCost, 'Estorno síntese ElevenLabs');
        res.status(502).json({ error: err instanceof Error ? err.message : 'Erro ElevenLabs' });
      }
      return;
    }

    // Default: Gemini 3.8 TTS
    const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
    const chosenVoice = allowedVoices.has(voiceName) ? voiceName : 'Kore';
    const creditCost = CREDIT_PRICING.ttsGemini;
    const debit = debitCredits({
      userId: req.userId!,
      amount: creditCost,
      action: `Narração IA Gemini (${chosenVoice})`,
      category: 'narration',
    });
    if (!debit.ok) {
      res.status(402).json({ error: 'Créditos insuficientes para síntese de voz.' });
      return;
    }

    try {
      const { base64Wav, mimeType } = await generateTTSWithGemini({
        text: text.trim().slice(0, 1500),
        voiceName: chosenVoice as 'Kore',
        styleInstruction: String(styleInstruction),
      });
      const dataUrl = `data:${mimeType};base64,${base64Wav}`;
      const savedUrl = saveDataUrlToUploads(req.userId!, dataUrl, 'tts');

      addHistoryEntry({
        id: `hst_${crypto.randomUUID()}`,
        userId: req.userId!,
        mode: 'voice-tts',
        prompt: text.trim().slice(0, 100),
        modelId: 'gemini-3.8-flash-lite-tts',
        status: 'completed',
        creditsUsed: creditCost,
        outputSummary: `Narração WAV (${chosenVoice})`,
        createdAt: new Date().toISOString(),
      });

      res.json({
        audioUrl: savedUrl || dataUrl,
        dataUrl,
        mimeType,
        provider: 'gemini-tts',
        creditsRemaining: debit.balance,
      });
    } catch (err) {
      refundCredits(req.userId!, creditCost, 'Estorno por falha na síntese de voz');
      const message = err instanceof Error ? err.message : 'Erro na síntese de voz';
      res.status(502).json({ error: message });
    }
  });

  // Backwards-compatible AI TTS Voiceover endpoint
  app.post('/api/ai/tts', requireAuth, async (req: AuthedRequest, res) => {
    const { text, voiceName = 'Kore', styleInstruction = 'Clear professional narration' } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Texto para narração não informado.' });
      return;
    }

    const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
    const chosenVoice = allowedVoices.has(voiceName) ? voiceName : 'Kore';

    const creditCost = CREDIT_PRICING.ttsGemini;
    const debit = debitCredits({
      userId: req.userId!,
      amount: creditCost,
      action: `Narração IA (${chosenVoice})`,
      category: 'narration',
    });
    if (!debit.ok) {
      res.status(402).json({ error: 'Créditos insuficientes para síntese de voz.' });
      return;
    }

    try {
      const { base64Wav, mimeType } = await generateTTSWithGemini({
        text: text.trim().slice(0, 1500),
        voiceName: chosenVoice as 'Kore',
        styleInstruction: String(styleInstruction),
      });
      const dataUrl = `data:${mimeType};base64,${base64Wav}`;
      const savedUrl = saveDataUrlToUploads(req.userId!, dataUrl, 'tts');

      addHistoryEntry({
        id: `hst_${crypto.randomUUID()}`,
        userId: req.userId!,
        mode: 'voice-tts',
        prompt: text.trim().slice(0, 100),
        modelId: 'gemini-3.8-flash-lite-tts',
        status: 'completed',
        creditsUsed: creditCost,
        outputSummary: `Narração WAV (${chosenVoice})`,
        createdAt: new Date().toISOString(),
      });

      res.json({
        audioUrl: savedUrl || dataUrl,
        dataUrl,
        creditsRemaining: debit.balance,
      });
    } catch (err) {
      refundCredits(req.userId!, creditCost, 'Estorno por falha na síntese de voz');
      const message = err instanceof Error ? err.message : 'Erro na síntese de voz';
      res.status(502).json({ error: message });
    }
  });

  // Real Consented Voice Cloning via ElevenLabs (/v1/voices/add)
  app.post('/api/voices/clone', requireAuth, async (req: AuthedRequest, res) => {
    const { name, description = '', language = 'pt-BR', audioDataUrl, consentVerified } = req.body ?? {};
    if (!consentVerified) {
      res.status(400).json({
        error: 'Consentimento explícito é obrigatório para clonar uma voz.',
      });
      return;
    }
    if (!isElevenLabsConfigured()) {
      res.status(503).json({
        error: 'Clonagem neural instantânea requer ELEVENLABS_API_KEY configurada no servidor.',
        requiresConfig: true,
      });
      return;
    }
    if (typeof name !== 'string' || !name.trim() || typeof audioDataUrl !== 'string') {
      res.status(400).json({ error: 'Informe um nome e envie um áudio válido.' });
      return;
    }

    let parsed;
    try {
      parsed = parseAndValidateDataUrl(audioDataUrl, 'audio/');
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Áudio inválido.' });
      return;
    }

    const creditCost = CREDIT_PRICING.voiceClone;
    const debit = debitCredits({
      userId: req.userId!,
      amount: creditCost,
      action: `Clonagem de Voz ElevenLabs (${name.trim()})`,
      category: 'narration',
    });
    if (!debit.ok) {
      res.status(402).json({ error: 'Créditos insuficientes para clonagem de voz.' });
      return;
    }

    try {
      const cloned = await cloneVoiceWithElevenLabs({
        name: name.trim(),
        description,
        audioBuffer: parsed.buffer,
        mimeType: parsed.mimeType,
      });
      const storedUrl = persistMediaBuffer(
        req.userId!,
        parsed.buffer,
        parsed.mimeType.includes('mp3') ? 'mp3' : parsed.mimeType.includes('wav') ? 'wav' : 'webm',
        'cloned_voice'
      );

      const voice: CustomVoiceRecording = {
        id: `voc_${crypto.randomUUID()}`,
        userId: req.userId!,
        name: name.trim(),
        language,
        audioDataUrl: storedUrl,
        durationSec: 10,
        consentVerified: true,
        elevenLabsVoiceId: cloned.voiceId,
        createdAt: new Date().toISOString(),
      };
      addUserVoice(voice);

      res.status(201).json({ voice, creditsRemaining: debit.balance });
    } catch (err) {
      refundCredits(req.userId!, creditCost, 'Estorno por falha na clonagem ElevenLabs');
      res.status(502).json({ error: err instanceof Error ? err.message : 'Erro ao clonar voz' });
    }
  });

  // Real Talking-Head Avatar Generation (D-ID / HeyGen check)
  app.post('/api/avatars/generate', requireAuth, (req: AuthedRequest, res) => {
    const {
      avatarId,
      avatarName = 'Apresentador',
      avatarImageUrl,
      scriptText,
      voiceProvider = 'gemini-tts',
      geminiVoiceName = 'Kore',
      elevenLabsVoiceId,
      languageLabel = 'Portuguese (Brazil)',
      styleInstruction,
    } = req.body ?? {};

    if (typeof avatarImageUrl !== 'string' || !avatarImageUrl.trim()) {
      res.status(400).json({ error: 'Selecione um avatar ou envie uma fotografia válida.' });
      return;
    }
    if (typeof scriptText !== 'string' || !scriptText.trim()) {
      res.status(400).json({ error: 'Escreva a fala do apresentador.' });
      return;
    }

    const result = enqueueTalkingAvatarJob({
      userId: req.userId!,
      avatarId: typeof avatarId === 'string' ? avatarId : 'custom',
      avatarName: typeof avatarName === 'string' ? avatarName : 'Apresentador',
      avatarImageUrl,
      scriptText,
      voiceProvider: voiceProvider === 'elevenlabs' ? 'elevenlabs' : 'gemini-tts',
      geminiVoiceName,
      elevenLabsVoiceId,
      languageLabel,
      styleInstruction,
    });

    if (!result.ok) {
      const failed = result as { ok: false; status: number; error: string; requiresConfig?: boolean };
      res.status(failed.status).json({
        error: failed.error,
        requiresConfig: failed.requiresConfig,
        didConfigured: isDidConfigured(),
        heygenConfigured: isHeygenConfigured(),
      });
      return;
    }

    res.status(202).json({ job: result.job, creditsRemaining: result.creditsRemaining });
  });

  app.get('/api/avatars/jobs/:id', requireAuth, (req: AuthedRequest, res) => {
    const job = getTalkingAvatarJob(String(req.params.id), req.userId!);
    if (!job) {
      res.status(404).json({ error: 'Tarefa de avatar não encontrada.' });
      return;
    }
    res.json({ job });
  });

  // AI Transcription (supports audioDataUrl or local studio audioUrl + returns timed subtitle cues)
  app.post('/api/ai/transcribe', requireAuth, async (req: AuthedRequest, res) => {
    const { audioDataUrl, audioUrl, durationHintSec } = req.body ?? {};
    let mimeType = 'audio/wav';
    let base64Audio = '';

    try {
      if (typeof audioDataUrl === 'string' && audioDataUrl.startsWith('data:')) {
        const parsed = parseAndValidateDataUrl(audioDataUrl, 'audio/');
        mimeType = parsed.mimeType;
        base64Audio = parsed.base64;
      } else if (typeof audioUrl === 'string' && audioUrl.trim()) {
        const media = readMediaFromStudioUrl(audioUrl.trim());
        if (!media) {
          res.status(404).json({ error: 'Arquivo de áudio do projeto não encontrado para transcrição.' });
          return;
        }
        mimeType = media.mimeType;
        base64Audio = media.buffer.toString('base64');
      } else {
        res.status(400).json({ error: 'Envie ou selecione um clipe de áudio válido para transcrição.' });
        return;
      }
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Áudio inválido.' });
      return;
    }

    const creditCost = CREDIT_PRICING.transcription;
    const debit = debitCredits({
      userId: req.userId!,
      amount: creditCost,
      action: 'Transcrição automática de áudio',
      category: 'transcription',
    });
    if (!debit.ok) {
      res.status(402).json({ error: 'Créditos insuficientes.' });
      return;
    }

    try {
      const result = await transcribeAudioWithGemini({
        mimeType,
        base64Audio,
        audioDurationHintSec: typeof durationHintSec === 'number' ? durationHintSec : undefined,
      });
      res.json({
        text: result.text,
        cues: result.cues,
        creditsRemaining: debit.balance,
      });
    } catch (err) {
      refundCredits(req.userId!, creditCost, 'Estorno de transcrição');
      res.status(502).json({ error: err instanceof Error ? err.message : 'Erro na transcrição' });
    }
  });

  // AI Production Assistant
  app.post('/api/ai/assistant', requireAuth, async (req: AuthedRequest, res) => {
    const { message, project = null, language = 'pt-BR' } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Escreva uma instrução para o assistente.' });
      return;
    }
    try {
      const result = await runAssistantWithGemini({
        message: message.trim(),
        project,
        language,
      });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Erro no assistente criativo.',
      });
    }
  });

  // Media Uploads & Library (user-isolated with strict MIME/size validation)
  app.get('/api/assets', requireAuth, (req: AuthedRequest, res) => {
    res.json({ assets: getUserAssets(req.userId!) });
  });

  app.post('/api/assets', requireAuth, (req: AuthedRequest, res) => {
    const { name, category, type, dataUrl, durationSec, source } = req.body ?? {};
    if (typeof name !== 'string' || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Dados do arquivo inválidos.' });
      return;
    }

    let finalUrl = dataUrl;
    if (dataUrl.startsWith('data:')) {
      try {
        const persisted = persistValidatedDataUrl(req.userId!, dataUrl, 'asset');
        finalUrl = persisted.url;
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Arquivo inválido.' });
        return;
      }
    }

    const asset: MediaAsset = {
      id: `ast_${crypto.randomUUID()}`,
      userId: req.userId!,
      name: name.trim() || 'Arquivo importado',
      category: typeof category === 'string' ? category : 'Vídeos',
      type: type || 'image',
      url: finalUrl,
      durationSec: typeof durationSec === 'number' ? durationSec : undefined,
      favorite: false,
      source: source === 'generated' ? 'generated' : 'upload',
      createdAt: new Date().toISOString(),
    };
    addUserAsset(asset);
    res.status(201).json({ asset });
  });

  app.patch('/api/assets/:id/favorite', requireAuth, (req: AuthedRequest, res) => {
    const updated = toggleAssetFavorite(String(req.params.id), req.userId!);
    if (!updated) {
      res.status(404).json({ error: 'Recurso não encontrado.' });
      return;
    }
    res.json({ asset: updated });
  });

  app.delete('/api/assets/:id', requireAuth, (req: AuthedRequest, res) => {
    const ok = deleteUserAsset(String(req.params.id), req.userId!);
    if (!ok) {
      res.status(404).json({ error: 'Recurso não encontrado.' });
      return;
    }
    res.json({ ok: true });
  });

  // Serve uploaded files safely (with path traversal confinement)
  app.get('/api/media/file/:filename', (req, res) => {
    const safePath = resolveSafeUploadPath(String(req.params.filename));
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Arquivo não encontrado.' });
      return;
    }
    res.sendFile(safePath);
  });

  // Custom Voices ("Minha Voz")
  app.get('/api/voices/custom', requireAuth, (req: AuthedRequest, res) => {
    res.json({ voices: getUserVoices(req.userId!) });
  });

  app.post('/api/voices/custom', requireAuth, (req: AuthedRequest, res) => {
    const { name, language, audioDataUrl, durationSec, consentVerified } = req.body ?? {};
    if (!consentVerified) {
      res.status(400).json({
        error: 'É obrigatório confirmar autorização e consentimento explícito para cadastrar sua voz.',
      });
      return;
    }
    if (typeof name !== 'string' || typeof audioDataUrl !== 'string') {
      res.status(400).json({ error: 'Nome ou gravação de áudio inválida.' });
      return;
    }

    let storedUrl = audioDataUrl;
    try {
      const persisted = persistValidatedDataUrl(req.userId!, audioDataUrl, 'voice', 'audio/');
      storedUrl = persisted.url;
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Áudio inválido.' });
      return;
    }

    const voice: CustomVoiceRecording = {
      id: `voc_${crypto.randomUUID()}`,
      userId: req.userId!,
      name: name.trim(),
      language: language || 'pt-BR',
      audioDataUrl: storedUrl,
      durationSec: Number(durationSec) || 5,
      consentVerified: true,
      createdAt: new Date().toISOString(),
    };
    addUserVoice(voice);
    res.status(201).json({ voice });
  });

  app.delete('/api/voices/custom/:id', requireAuth, (req: AuthedRequest, res) => {
    const ok = deleteUserVoice(String(req.params.id), req.userId!);
    if (!ok) {
      res.status(404).json({ error: 'Voz não encontrada.' });
      return;
    }
    res.json({ ok: true });
  });

  // Custom Avatars
  app.get('/api/avatars/custom', requireAuth, (req: AuthedRequest, res) => {
    res.json({ avatars: getUserAvatars(req.userId!) });
  });

  app.post('/api/avatars/custom', requireAuth, (req: AuthedRequest, res) => {
    const { name, role, style, imageDataUrl, languages, recommendedVoiceId, consentVerified } =
      req.body ?? {};
    if (!consentVerified) {
      res.status(400).json({
        error: 'É obrigatório confirmar consentimento e autorização de uso de imagem.',
      });
      return;
    }
    if (typeof name !== 'string' || typeof imageDataUrl !== 'string') {
      res.status(400).json({ error: 'Nome ou imagem do avatar inválida.' });
      return;
    }

    let storedUrl = imageDataUrl;
    if (imageDataUrl.startsWith('data:')) {
      try {
        const persisted = persistValidatedDataUrl(req.userId!, imageDataUrl, 'avatar', 'image/');
        storedUrl = persisted.url;
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Imagem inválida.' });
        return;
      }
    }

    const avatar: AvatarItem = {
      id: `avt_${crypto.randomUUID()}`,
      userId: req.userId!,
      name: name.trim(),
      role: typeof role === 'string' && role.trim() ? role.trim() : 'Apresentador Personalizado',
      style: typeof style === 'string' && style.trim() ? style.trim() : 'Corporativo',
      imageUrl: storedUrl,
      languages: Array.isArray(languages) && languages.length > 0 ? languages : ['pt-BR'],
      recommendedVoiceId: recommendedVoiceId || 'gem-kore',
      isCustom: true,
      consentVerified: true,
    };
    addUserAvatar(avatar);
    res.status(201).json({ avatar });
  });

  app.delete('/api/avatars/custom/:id', requireAuth, (req: AuthedRequest, res) => {
    const ok = deleteUserAvatar(String(req.params.id), req.userId!);
    if (!ok) {
      res.status(404).json({ error: 'Avatar não encontrado.' });
      return;
    }
    res.json({ ok: true });
  });

  // Credits & History
  app.get('/api/credits', requireAuth, (req: AuthedRequest, res) => {
    const user = findUserById(req.userId!);
    res.json({
      balance: user?.credits ?? 0,
      transactions: getUserCreditTransactions(req.userId!),
    });
  });

  app.get('/api/history', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      history: getUserHistory(req.userId!),
      renderJobs: getUserRenderJobs(req.userId!),
      videoJobs: listVideoJobsForUser(req.userId!),
    });
  });

  // Real FFmpeg Video Export Endpoints
  app.post('/api/render/export', requireAuth, (req: AuthedRequest, res) => {
    const {
      projectId,
      projectSnapshot,
      format = 'mp4',
      resolution = '1080p',
      fps = 30,
      aspectRatio = '16:9',
      includeAudio = true,
      filename = 'alfonsio_video',
    } = req.body ?? {};

    let project = projectId ? getProjectForUser(String(projectId), req.userId!) : undefined;
    if (!project && projectSnapshot && typeof projectSnapshot.name === 'string') {
      project = saveProjectForUser(req.userId!, {
        ...(projectSnapshot as VideoProject),
        userId: req.userId!,
      });
    }
    if (!project) {
      res.status(404).json({ error: 'Projeto não encontrado para exportação.' });
      return;
    }

    const started = startExportRenderJob({
      userId: req.userId!,
      project,
      format: format === 'webm' ? 'webm' : 'mp4',
      resolution,
      fps: Number(fps) || 30,
      aspectRatio,
      includeAudio: Boolean(includeAudio),
      filename: String(filename),
    });

    if (!started.ok) {
      const failed = started as { ok: false; status: number; error: string };
      res.status(failed.status).json({ error: failed.error });
      return;
    }

    res.status(202).json({ job: started.job, creditsRemaining: started.creditsRemaining });
  });

  app.get('/api/render/jobs/:id', requireAuth, (req: AuthedRequest, res) => {
    const job = getExportJobStatus(String(req.params.id), req.userId!);
    if (!job) {
      res.status(404).json({ error: 'Tarefa de exportação não encontrada.' });
      return;
    }
    res.json({ job });
  });

  app.post('/api/render/jobs/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const updated = cancelExportJob(String(req.params.id), req.userId!);
    if (!updated) {
      res.status(404).json({ error: 'Tarefa não encontrada.' });
      return;
    }
    res.json({ job: updated });
  });

  app.get('/api/render/download/:filename', (req, res) => {
    const filePath = resolveSafeExportPath(String(req.params.filename));
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Arquivo exportado não encontrado.' });
      return;
    }
    res.download(filePath);
  });

  // Mount Vite middleware in development or static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alfonsio AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Alfonsio AI server:', err);
  process.exit(1);
});

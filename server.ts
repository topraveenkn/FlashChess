import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';

type MusicMode = 'background' | 'soundtrack' | 'jingle';
type LyriaModel = 'lyria-3-clip-preview' | 'lyria-3-pro-preview';

interface MusicGenerateRequestBody {
  prompt?: string;
  mode?: MusicMode;
  model?: LyriaModel;
  imageData?: string;
  imageMimeType?: string;
}

const ALLOWED_MODELS: ReadonlySet<string> = new Set([
  'lyria-3-clip-preview',
  'lyria-3-pro-preview',
]);

const ALLOWED_IMAGE_MIMES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildMusicalPrompt(rawPrompt: string, mode: MusicMode, hasImage: boolean): string {
  const cleaned = rawPrompt.trim();
  if (!cleaned && hasImage) {
    if (mode === 'jingle') {
      return 'Compose a short, memorable musical jingle cue inspired by the mood, lighting, and atmosphere of this image.';
    }
    if (mode === 'background') {
      return 'Compose cohesive atmospheric background music suitable for looping during gameplay, inspired by the mood, colors, and architecture of this image.';
    }
    return 'Compose a rich custom soundtrack piece inspired by the mood, setting, and details of this image.';
  }

  if (mode === 'jingle') {
    return `Short musical jingle cue (up to 30 seconds, crisp ending): ${cleaned}`;
  }
  if (mode === 'background') {
    return `Atmospheric background music track with steady mood suitable for looping: ${cleaned}`;
  }
  return cleaned;
}

function extractApiError(err: unknown): { status: number; message: string } {
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Unknown error generating music with Lyria.';

  const errStatus =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 500;

  const upper = rawMessage.toUpperCase();

  if (
    errStatus === 403 ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('API_KEY_INVALID') ||
    (errStatus === 400 && upper.includes('API KEY'))
  ) {
    return {
      status: errStatus === 400 ? 400 : 403,
      message:
        'Lyria music generation requires a valid, billing-enabled GEMINI_API_KEY. Please check or select one in Settings > Secrets.',
    };
  }

  if (errStatus === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return {
      status: 429,
      message:
        'Quota exhausted or paid tier required for Lyria music models. Please check your billing-enabled API key in Settings > Secrets.',
    };
  }

  if (errStatus === 404 || upper.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: `Requested Lyria model is unavailable or not found: ${rawMessage}`,
    };
  }

  return {
    status: errStatus >= 400 && errStatus < 600 ? errStatus : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  const envPort = Number(process.env.PORT);
  const port = Number.isInteger(envPort) && envPort > 0 && envPort < 65536 ? envPort : 3002;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '15mb' }));

  app.post('/api/music/generate', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please select a billing-enabled API key in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as MusicGenerateRequestBody;
    const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const mode: MusicMode =
      body.mode === 'jingle' || body.mode === 'background' || body.mode === 'soundtrack'
        ? body.mode
        : 'soundtrack';

    const defaultModel: LyriaModel =
      mode === 'jingle' ? 'lyria-3-clip-preview' : 'lyria-3-pro-preview';
    const selectedModel: LyriaModel =
      typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? (body.model as LyriaModel)
        : defaultModel;

    const rawImageData = typeof body.imageData === 'string' ? body.imageData.trim() : '';
    const hasImage = rawImageData.length > 0;

    if (!rawPrompt && !hasImage) {
      res.status(400).json({
        error: 'Please enter a musical prompt or attach an image (or 3D scene snapshot) to compose music.',
      });
      return;
    }

    if (rawPrompt.length > 1200) {
      res.status(400).json({
        error: 'Prompt is too long. Please keep it under 1,200 characters.',
      });
      return;
    }

    let cleanBase64 = '';
    let safeImageMime = 'image/jpeg';
    if (hasImage) {
      const dataUrlMatch = rawImageData.match(/^data:([^;]+);base64,(.+)$/i);
      if (dataUrlMatch) {
        safeImageMime = ALLOWED_IMAGE_MIMES.has(dataUrlMatch[1].toLowerCase())
          ? dataUrlMatch[1].toLowerCase()
          : 'image/jpeg';
        cleanBase64 = dataUrlMatch[2];
      } else {
        cleanBase64 = rawImageData;
        if (
          typeof body.imageMimeType === 'string' &&
          ALLOWED_IMAGE_MIMES.has(body.imageMimeType.toLowerCase())
        ) {
          safeImageMime = body.imageMimeType.toLowerCase();
        }
      }
      if (cleanBase64.length > 14 * 1024 * 1024) {
        res.status(413).json({
          error: 'Attached image is too large. Please choose an image under 10 MB.',
        });
        return;
      }
    }

    const finalPrompt = buildMusicalPrompt(rawPrompt, mode, hasImage);
    const contents = hasImage
      ? {
          parts: [
            { text: finalPrompt },
            { inlineData: { data: cleanBase64, mimeType: safeImageMime } },
          ],
        }
      : finalPrompt;

    try {
      const stream = await ai.models.generateContentStream({
        model: selectedModel,
        contents,
      });

      const audioChunks: Buffer[] = [];
      let lyrics = '';
      let mimeType = 'audio/mpeg';

      for await (const chunk of stream) {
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
        res.status(502).json({
          error: 'Lyria returned no audio data for this request. Try adjusting your prompt.',
        });
        return;
      }

      const audioBase64 = Buffer.concat(audioChunks).toString('base64');
      const audioDataUrl = `data:${mimeType};base64,${audioBase64}`;

      res.json({
        audioDataUrl,
        mimeType,
        lyrics: lyrics.trim(),
        model: selectedModel,
        mode,
      });
    } catch (err) {
      const mapped = extractApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Wizard Chess 3D server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

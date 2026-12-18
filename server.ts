import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Shared Gemini client for lyrics generation
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client required for Gemini 3.8 TTS models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_STYLES = new Set(['soul', 'rock', 'acoustic']);
const ALLOWED_VOICES = new Set(['Charon', 'Fenrir', 'Puck', 'Kore', 'Zephyr']);

const STYLE_DIRECTIONS: Record<string, string> = {
  soul: 'Warm, soulful concert vocalist singing softly and passionately with smooth melodic phrasing, rich vibrato, gentle breaths, and an emotional belted finish.',
  rock: 'Energetic live arena rock singer singing with bold projection, rhythmic punch, slight grit, driving cadence, and soaring chorus emotion.',
  acoustic: 'Intimate acoustic singer-songwriter singing tenderly right beside the microphone with airy, melodic, heartfelt phrasing and warm pauses.',
};

function extractErrorInfo(err: unknown): { statusCode?: number; message: string } {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    const rawStatus =
      typeof rec.statusCode === 'number'
        ? rec.statusCode
        : typeof rec.status === 'number'
          ? rec.status
          : undefined;
    const msg =
      err instanceof Error
        ? err.message
        : typeof rec.message === 'string'
          ? rec.message
          : String(err);
    return { statusCode: rawStatus, message: msg };
  }
  return { message: String(err ?? 'Unknown server error') };
}

function isTransientError(err: unknown): boolean {
  const { statusCode, message } = extractErrorInfo(err);
  if (statusCode === 503 || statusCode === 504 || statusCode === 502) return true;
  return /service_unavailable|high demand|UNAVAILABLE|503|504|ETIMEDOUT|ECONNRESET/i.test(message);
}

function sanitizeErrorMessage(
  err: unknown,
  serviceLabel: string,
): { status: number; message: string } {
  const { statusCode, message } = extractErrorInfo(err);
  if (statusCode === 401 || statusCode === 403 || /API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(message)) {
    return {
      status: 403,
      message: 'Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (statusCode === 429 || /RESOURCE_EXHAUSTED|429/i.test(message)) {
    return {
      status: 429,
      message: 'Gemini API quota reached. Please wait a moment or check your plan in Settings > Secrets.',
    };
  }
  if (
    statusCode === 503 ||
    /service_unavailable|high demand|UNAVAILABLE|503/i.test(message)
  ) {
    return {
      status: 503,
      message: `${serviceLabel} is temporarily busy. Please try again in a moment.`,
    };
  }
  if (statusCode === 404 || /NOT_FOUND|404/i.test(message)) {
    return {
      status: 404,
      message: `Requested ${serviceLabel} model was not found. Please verify your API configuration.`,
    };
  }
  return {
    status: 502,
    message: `Unable to reach ${serviceLabel} right now. Please try again.`,
  };
}

function logUpstreamError(context: string, err: unknown): void {
  const { statusCode, message } = extractErrorInfo(err);
  console.error(`${context}: [${statusCode ?? 'unknown'}] ${message}`);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/lyrics', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
    return;
  }

  const rawTopic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
  const rawStyle = typeof req.body?.style === 'string' ? req.body.style : 'soul';
  const style = ALLOWED_STYLES.has(rawStyle) ? rawStyle : 'soul';

  if (!rawTopic) {
    res.status(400).json({ error: 'Please enter a song topic or mood.' });
    return;
  }
  if (rawTopic.length > 120) {
    res.status(400).json({ error: 'Song topic must be 120 characters or fewer.' });
    return;
  }

  try {
    const prompt = `Write a short, original, singable 4-to-6 line live concert chorus about: "${rawTopic}". Musical style: ${style}. Return only the lyrics lines with no title, no brackets, no stage directions, and no quotes.`;
    const systemInstruction =
      'You are a songwriter crafting short, vivid, melodic live vocal hooks meant to be sung on stage in 10 to 15 seconds. Keep lines rhythmic, rhyming, and under 10 words each.';

    let interaction;
    try {
      // Use gemini-3.5-flash-lite as primary for fast, reliable chorus generation
      interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
      });
    } catch (primaryErr) {
      if (!isTransientError(primaryErr)) throw primaryErr;
      logUpstreamError('Lyrics primary model unavailable, retrying fallback', primaryErr);
      interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });
    }

    const lyrics = (interaction.output_text ?? '').trim();
    if (!lyrics) {
      res.status(502).json({ error: 'Gemini returned empty lyrics. Please try again.' });
      return;
    }

    res.json({ lyrics, style });
  } catch (err) {
    logUpstreamError('Lyrics generation error', err);
    const { status, message } = sanitizeErrorMessage(err, 'Gemini lyrics service');
    res.status(status).json({ error: message });
  }
});

app.post('/api/sing', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
    return;
  }

  const rawLyrics = typeof req.body?.lyrics === 'string' ? req.body.lyrics.trim() : '';
  const rawStyle = typeof req.body?.style === 'string' ? req.body.style : 'soul';
  const rawVoice = typeof req.body?.voice === 'string' ? req.body.voice : 'Charon';

  if (!rawLyrics) {
    res.status(400).json({ error: 'Please provide lyrics for the singer to perform.' });
    return;
  }
  if (rawLyrics.length > 900) {
    res.status(400).json({ error: 'Lyrics must be 900 characters or fewer.' });
    return;
  }

  const style = ALLOWED_STYLES.has(rawStyle) ? rawStyle : 'soul';
  const voice = ALLOWED_VOICES.has(rawVoice) ? rawVoice : 'Charon';
  const vocalDirection = STYLE_DIRECTIONS[style];

  try {
    const cleanLines = rawLyrics
      .split(/\r?\n/)
      .map((line: string) => line.trim())
      .filter(Boolean);
    const formattedLyrics = cleanLines.join(' <breath> ');
    const plainLyrics = cleanLines.join('. ');

    let interaction;
    try {
      interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-tts',
        input: [
          {
            type: 'text',
            text: formattedLyrics,
            annotations: [
              {
                type: 'speech_metadata',
                style: vocalDirection,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice,
            },
          ],
        },
        store: false,
      });
    } catch (primaryErr) {
      if (!isTransientError(primaryErr)) throw primaryErr;
      logUpstreamError('Gemini 3.8 TTS unavailable, retrying lite TTS', primaryErr);
      await new Promise((r) => setTimeout(r, 600));
      interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: plainLyrics,
            annotations: [
              {
                type: 'speech_metadata',
                style: vocalDirection,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice,
            },
          ],
        },
        store: false,
      });
    }

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Gemini TTS did not return audio data.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      style,
      voice,
    });
  } catch (err) {
    logUpstreamError('Gemini TTS error', err);
    const { status, message } = sanitizeErrorMessage(err, 'Gemini TTS');
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Stage Spotlight server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

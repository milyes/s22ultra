import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function isValidExternalHttpUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname.startsWith('169.254.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.')
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Audio Sync Hub' });
  });

  // Server-side Gemini AI Audio & Transcript Analysis
  app.post('/api/gemini/analyze', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const {
        title,
        fileName,
        durationSeconds,
        fileSizeMb,
        sourceStream,
        existingTranscription,
        customPrompt,
        audioBase64,
        mimeType,
        language,
      } = req.body as {
        title?: string;
        fileName?: string;
        durationSeconds?: number;
        fileSizeMb?: number;
        sourceStream?: string;
        existingTranscription?: string;
        customPrompt?: string;
        audioBase64?: string;
        mimeType?: string;
        language?: 'FRENCH' | 'ENGLISH';
      };

      const isFr = language !== 'ENGLISH';

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const promptInstruction = isFr
        ? `Tu es l'assistant IA Gemini intégré à Audio Sync Hub (Z-CORE).
Analyse cet enregistrement audio et ses métadonnées :
- Titre : ${title || 'Sans titre'}
- Fichier : ${fileName || 'audio.webm'}
- Durée : ${durationSeconds ?? 0} secondes
- Taille : ${fileSizeMb ?? 0} MB
- Flux Source : ${sourceStream || 'Micro Local'}
${existingTranscription ? `- Transcription / Notes existantes : "${existingTranscription}"` : ''}
${customPrompt ? `- Consigne utilisateur prioritaire : "${customPrompt}"` : ''}

Fournis une réponse JSON structurée en français avec :
1. "summary" : Synthèse exécutive claire et concise (2 à 4 phrases).
2. "transcription" : Transcription textuelle exacte et épurée de l'audio (si un fichier audio est joint, transcris-le fidèlement ; sinon améliore/nettoie la transcription existante ou résume le contenu vocal connu).
3. "keyPoints" : Liste de 3 à 5 points clés et actions recommandées.`
        : `You are the Gemini AI assistant integrated into Audio Sync Hub (Z-CORE).
Analyze this audio recording and its metadata:
- Title: ${title || 'Untitled'}
- File: ${fileName || 'audio.webm'}
- Duration: ${durationSeconds ?? 0} seconds
- Size: ${fileSizeMb ?? 0} MB
- Source Stream: ${sourceStream || 'Local Mic'}
${existingTranscription ? `- Existing Transcription / Notes: "${existingTranscription}"` : ''}
${customPrompt ? `- Priority User Prompt: "${customPrompt}"` : ''}

Return a structured JSON response in English with:
1. "summary": Clear and concise executive summary (2 to 4 sentences).
2. "transcription": Accurate, cleaned-up verbatim transcription of the audio (if audio is attached, transcribe it faithfully; otherwise refine existing transcription/notes).
3. "keyPoints": List of 3 to 5 key takeaways and recommended actions.`;

      const parts: Array<
        | { text: string }
        | { inlineData: { data: string; mimeType: string } }
      > = [];

      if (audioBase64 && mimeType) {
        parts.push({
          inlineData: {
            data: audioBase64,
            mimeType,
          },
        });
      }
      parts.push({ text: promptInstruction });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [{ role: 'user', parts }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              transcription: { type: Type.STRING },
              keyPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['summary', 'transcription', 'keyPoints'],
          },
        },
      });

      const rawText = response.text || '{}';
      const parsed = JSON.parse(rawText) as {
        summary?: string;
        transcription?: string;
        keyPoints?: string[];
      };

      res.json({
        summary: parsed.summary || '',
        transcription: parsed.transcription || existingTranscription || '',
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
        rawResponse: rawText,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gemini API error';
      console.error('Gemini analyze error:', error);
      res.status(502).json({ error: message });
    }
  });

  // Validate external Live Stream URL reachability without browser CORS issues
  app.get('/api/stream/check', async (req, res) => {
    const rawUrl = String(req.query.url || '');
    const parsedUrl = isValidExternalHttpUrl(rawUrl);
    if (!parsedUrl) {
      res.status(400).json({
        reachable: false,
        reason: 'Invalid or disallowed stream URL.',
      });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(parsedUrl.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (AudioSyncHub/1.0)',
        },
      });
      clearTimeout(timeout);

      if (response.status >= 200 && response.status < 300) {
        res.json({ reachable: true, status: response.status });
        return;
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location') || '';
        if (
          location.includes('error.tvnow.best') ||
          location.includes('/error') ||
          location.includes('e01.mp4')
        ) {
          res.json({
            reachable: false,
            status: response.status,
            reason:
              'Le fournisseur de flux (tvnow.best) a expiré et redirige vers une page d’erreur.',
          });
          return;
        }
        res.json({ reachable: true, status: response.status, location });
        return;
      }

      res.json({
        reachable: false,
        status: response.status,
        reason: `HTTP ${response.status} from stream server`,
      });
    } catch (err) {
      clearTimeout(timeout);
      res.json({
        reachable: false,
        reason:
          err instanceof Error
            ? err.message
            : 'Connection failed or timed out',
      });
    }
  });

  // Ping IA22 Cloudflare Tunnel URL
  app.get('/api/ia22/ping', async (req, res) => {
    const rawUrl = String(req.query.url || '');
    const parsedUrl = isValidExternalHttpUrl(rawUrl);
    if (!parsedUrl) {
      res.status(400).json({
        success: false,
        statusCode: -1,
        latencyMs: 0,
        error: 'Invalid or disallowed tunnel URL.',
      });
      return;
    }

    const startTime = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    try {
      const response = await fetch(parsedUrl.toString(), {
        method: 'HEAD',
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const latencyMs = Date.now() - startTime;
      const success = response.status >= 200 && response.status < 400;
      res.json({
        success,
        statusCode: response.status,
        latencyMs,
      });
    } catch (err) {
      clearTimeout(timeout);
      const latencyMs = Date.now() - startTime;
      res.json({
        success: false,
        statusCode: -1,
        latencyMs,
        error: err instanceof Error ? err.message : 'Timeout',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Audio Sync Hub server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

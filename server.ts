import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  Boolean(process.env.K_SERVICE) ||
  (process.env.npm_lifecycle_event === 'start' && fs.existsSync(path.join(DIST_DIR, 'index.html')));

// Free-tier Gemini Flash model via Interactions API
const FLASH_MODEL = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = (err instanceof Error ? err.message : String(err)).trim();
  const detail = raw.length > 260 ? `${raw.slice(0, 260)}…` : raw;
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('401')
  ) {
    return {
      status: 403,
      message: `API key rejected by Gemini. Check your GEMINI_API_KEY in Settings > Secrets. (${detail})`,
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message: `Gemini API rate limit reached. Wait a moment and retry. (${detail})`,
    };
  }
  return {
    status: 500,
    message: detail || 'Gemini Flash request failed.',
  };
}

const WORLD_SPEC_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Evocative 2 to 4 word postcard destination title.' },
    region: { type: 'string', description: 'Region and country or realm name.' },
    coordinates: { type: 'string', description: 'Formatted geographic coordinates like 35.0037° N, 135.7785° E.' },
    biome: {
      type: 'string',
      enum: ['canal', 'coastal', 'fjord', 'alpine', 'desert', 'forest'],
      description: 'Best matching 3D landscape biome.',
    },
    atmosphereLabel: { type: 'string', description: '2 to 3 word lighting or weather label.' },
    suggestedNote: {
      type: 'string',
      description: 'A warm 1-sentence postcard field note written as if visiting this place.',
    },
    palette: {
      type: 'object',
      properties: {
        skyTop: { type: 'string', description: 'Hex color for zenith sky.' },
        skyHorizon: { type: 'string', description: 'Hex color for horizon sky.' },
        fogColor: { type: 'string', description: 'Hex color for distant horizon fog.' },
        groundPrimary: { type: 'string', description: 'Hex color for primary ground/terrain.' },
        groundAccent: { type: 'string', description: 'Hex color for path or rock accents.' },
        waterColor: { type: 'string', description: 'Hex color for water surface.' },
        foliageColor: { type: 'string', description: 'Hex color for trees and vegetation.' },
        accentGlow: { type: 'string', description: 'Hex color for lanterns, windows, or warm highlights.' },
      },
      required: [
        'skyTop',
        'skyHorizon',
        'fogColor',
        'groundPrimary',
        'groundAccent',
        'waterColor',
        'foliageColor',
        'accentGlow',
      ],
    },
    lighting: {
      type: 'object',
      properties: {
        sunElevation: { type: 'number', description: 'Sun elevation in degrees from -12 (night) to 62 (midday).' },
        sunAzimuth: { type: 'number', description: 'Sun horizontal compass angle in degrees from 0 to 360.' },
        sunColor: { type: 'string', description: 'Hex color of directional sunlight or moonlight.' },
        sunIntensity: { type: 'number', description: 'Light intensity from 0.25 to 2.5.' },
        hemiSky: { type: 'string', description: 'Hex color for sky hemisphere fill.' },
        hemiGround: { type: 'string', description: 'Hex color for ground bounce fill.' },
        hemiIntensity: { type: 'number', description: 'Hemisphere intensity from 0.3 to 1.2.' },
        fogDensity: { type: 'number', description: 'Exponential fog density between 0.005 and 0.028.' },
        exposure: { type: 'number', description: 'Tone mapping exposure between 0.85 and 1.3.' },
      },
      required: [
        'sunElevation',
        'sunAzimuth',
        'sunColor',
        'sunIntensity',
        'hemiSky',
        'hemiGround',
        'hemiIntensity',
        'fogDensity',
        'exposure',
      ],
    },
    weather: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['clear', 'rain', 'snow', 'mist', 'leaves', 'aurora', 'fireflies'],
        },
        intensity: { type: 'number', description: 'Weather effect strength between 0 and 1.' },
        windSpeed: { type: 'number', description: 'Wind animation multiplier between 0.3 and 2.2.' },
      },
      required: ['type', 'intensity', 'windSpeed'],
    },
  },
  required: [
    'title',
    'region',
    'coordinates',
    'biome',
    'atmosphereLabel',
    'suggestedNote',
    'palette',
    'lighting',
    'weather',
  ],
};

const WEATHER_PATCH_SCHEMA = {
  type: 'object',
  properties: {
    atmosphereLabel: { type: 'string', description: 'Short 2 to 3 word label for this weather/time.' },
    skyTop: { type: 'string', description: 'Hex color for zenith sky.' },
    skyHorizon: { type: 'string', description: 'Hex color for horizon sky.' },
    fogColor: { type: 'string', description: 'Hex color matching skyHorizon for seamless distance fog.' },
    waterColor: { type: 'string', description: 'Hex color for water reflections under this weather.' },
    accentGlow: { type: 'string', description: 'Hex color for warm lanterns or glow accents.' },
    lighting: WORLD_SPEC_SCHEMA.properties.lighting,
    weather: WORLD_SPEC_SCHEMA.properties.weather,
  },
  required: [
    'atmosphereLabel',
    'skyTop',
    'skyHorizon',
    'fogColor',
    'waterColor',
    'accentGlow',
    'lighting',
    'weather',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/privacy', (_req, res) => {
    res.type('html').send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Driftpost – Privacy Policy</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #111315; color: #f2f1ec; max-width: 720px; margin: 0 auto; padding: 48px 24px; line-height: 1.65; }
      h1, h2 { color: #f6f4ee; }
      a { color: #d94a38; }
      p { color: #c4c7cc; }
    </style>
  </head>
  <body>
    <h1>Driftpost Privacy Policy</h1>
    <p>Effective Date: December 2026</p>
    <h2>1. Information Processed</h2>
    <p>Driftpost processes the destination text prompts, weather prompts, and optional landscape photos you submit solely to configure your real-time interactive 3D world scene. Captured postcards and personal field notes are stored locally in your browser's localStorage and are never sold or shared with advertisers.</p>
    <h2>2. Local Storage &amp; Deletion</h2>
    <p>You can delete any saved postcard at any time from the Postcard Album or clear your browser storage to remove all locally saved data.</p>
    <p><a href="/">Return to Driftpost</a></p>
  </body>
</html>`);
  });

  app.get('/terms', (_req, res) => {
    res.type('html').send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Driftpost – Terms of Service</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #111315; color: #f2f1ec; max-width: 720px; margin: 0 auto; padding: 48px 24px; line-height: 1.65; }
      h1, h2 { color: #f6f4ee; }
      a { color: #d94a38; }
      p { color: #c4c7cc; }
    </style>
  </head>
  <body>
    <h1>Driftpost Terms of Service</h1>
    <p>Effective Date: December 2026</p>
    <h2>1. Acceptable Use</h2>
    <p>By using Driftpost, you agree to upload only landscape photos and prompts you have the right to use and to comply with applicable laws.</p>
    <h2>2. Postcards &amp; Sharing</h2>
    <p>You may download and share postcards you capture in Driftpost on social media or personal channels. Driftpost is provided "as is" without warranties of uninterrupted availability.</p>
    <p><a href="/">Return to Driftpost</a></p>
  </body>
</html>`);
  });

  // Compose a 3D playable world specification from text prompt and/or uploaded landscape photo using free-tier Gemini Flash
  app.post('/api/world/compose', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const { title, prompt, imageBase64, mimeType } = req.body as {
      title?: string;
      prompt?: string;
      imageBase64?: string;
      mimeType?: string;
    };

    const userText = [
      'Design a rich, atmospheric 3D landscape world specification for an interactive postcard explorer.',
      title?.trim() ? `Requested Title: ${title.trim()}` : '',
      prompt?.trim() ? `Destination Description: ${prompt.trim()}` : '',
      imageBase64
        ? 'Analyze the attached landscape photograph carefully and match its exact biome, color palette, sky lighting, and mood.'
        : '',
      'All hex colors must be valid 6-digit #RRGGBB strings. Keep fogColor harmonized with skyHorizon so the horizon blends seamlessly.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const input = imageBase64
        ? [
            { type: 'text' as const, text: userText },
            {
              type: 'image' as const,
              data: imageBase64,
              mime_type: (mimeType || 'image/jpeg') as 'image/jpeg' | 'image/png' | 'image/webp',
            },
          ]
        : userText;

      const interaction = await ai.interactions.create({
        model: FLASH_MODEL,
        input,
        system_instruction:
          'You are an art director for an editorial 3D travel postcard engine. Output tasteful, photorealistic natural color palettes and lighting parameters.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: WORLD_SPEC_SCHEMA,
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('Gemini Flash returned an empty world specification.');
      }
      const parsed = JSON.parse(raw);
      res.json({ spec: parsed });
    } catch (err) {
      const mapped = formatApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Translate any live weather or time-of-day prompt into real-time 3D lighting & weather parameters via Gemini Flash
  app.post('/api/world/weather', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const { prompt, worldTitle, biome } = req.body as {
      prompt?: string;
      worldTitle?: string;
      biome?: string;
    };

    if (!prompt?.trim()) {
      res.status(400).json({ error: 'Weather or time-of-day prompt is required.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: FLASH_MODEL,
        input: `Scene: "${worldTitle || 'Landscape'}" (biome: ${biome || 'alpine'}).
User live weather or time-of-day request: "${prompt.trim()}".
Return harmonious 3D sky, fog, water, lighting, and weather particle settings matching this request. All hex colors must be valid #RRGGBB.`,
        system_instruction:
          'You are a real-time atmospheric lighting and weather director for a 3D landscape engine. Produce natural, cinematic, legible lighting palettes.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: WEATHER_PATCH_SCHEMA,
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('Gemini Flash returned an empty atmosphere update.');
      }
      const parsed = JSON.parse(raw);
      res.json({ patch: parsed });
    } catch (err) {
      const mapped = formatApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (IS_PROD) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Driftpost production server listening on http://0.0.0.0:${PORT}`);
    });
  } else {
    // Bind port immediately so dev startup probes succeed without waiting for Vite initialization
    const viteReady = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      }),
    );

    app.use((req, res, next) => {
      viteReady
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Driftpost dev server listening on http://0.0.0.0:${PORT}`);
    });
  }
}

startServer().catch((err) => {
  console.error('Failed to start Driftpost server:', err);
  process.exit(1);
});

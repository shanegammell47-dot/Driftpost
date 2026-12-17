import type {
  WeatherKind,
  WorldAtmospherePatch,
  WorldBiome,
  WorldSceneSpec,
} from '../types/world';

const VALID_BIOMES: WorldBiome[] = ['canal', 'coastal', 'fjord', 'alpine', 'desert', 'forest'];
const VALID_WEATHERS: WeatherKind[] = [
  'clear',
  'rain',
  'snow',
  'mist',
  'leaves',
  'aurora',
  'fireflies',
];

function safeHex(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

function safeNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeSpec(raw: Partial<WorldSceneSpec>, fallbackTitle: string): WorldSceneSpec {
  const biome: WorldBiome = VALID_BIOMES.includes(raw.biome as WorldBiome)
    ? (raw.biome as WorldBiome)
    : 'alpine';
  const weatherType: WeatherKind = VALID_WEATHERS.includes(raw.weather?.type as WeatherKind)
    ? (raw.weather!.type as WeatherKind)
    : 'clear';

  return {
    id: `custom_${Date.now()}`,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : fallbackTitle,
    region:
      typeof raw.region === 'string' && raw.region.trim()
        ? raw.region.trim()
        : 'Dream Destination',
    coordinates:
      typeof raw.coordinates === 'string' && raw.coordinates.trim()
        ? raw.coordinates.trim()
        : '42.3601° N, 12.4964° E',
    biome,
    atmosphereLabel:
      typeof raw.atmosphereLabel === 'string' && raw.atmosphereLabel.trim()
        ? raw.atmosphereLabel.trim()
        : 'Clear Light',
    suggestedNote:
      typeof raw.suggestedNote === 'string' && raw.suggestedNote.trim()
        ? raw.suggestedNote.trim()
        : 'Wish you were here walking along this quiet horizon.',
    palette: {
      skyTop: safeHex(raw.palette?.skyTop, '#2B5B84'),
      skyHorizon: safeHex(raw.palette?.skyHorizon, '#C8DCEB'),
      fogColor: safeHex(raw.palette?.fogColor, '#C4D7E6'),
      groundPrimary: safeHex(raw.palette?.groundPrimary, '#526B45'),
      groundAccent: safeHex(raw.palette?.groundAccent, '#8B7D6B'),
      waterColor: safeHex(raw.palette?.waterColor, '#265973'),
      foliageColor: safeHex(raw.palette?.foliageColor, '#3B5E38'),
      accentGlow: safeHex(raw.palette?.accentGlow, '#F5B041'),
    },
    lighting: {
      sunElevation: safeNum(raw.lighting?.sunElevation, -15, 65, 28),
      sunAzimuth: safeNum(raw.lighting?.sunAzimuth, 0, 360, 140),
      sunColor: safeHex(raw.lighting?.sunColor, '#FFF1D6'),
      sunIntensity: safeNum(raw.lighting?.sunIntensity, 0.2, 2.6, 1.7),
      hemiSky: safeHex(raw.lighting?.hemiSky, '#9FC5E8'),
      hemiGround: safeHex(raw.lighting?.hemiGround, '#5C5040'),
      hemiIntensity: safeNum(raw.lighting?.hemiIntensity, 0.25, 1.3, 0.75),
      fogDensity: safeNum(raw.lighting?.fogDensity, 0.004, 0.03, 0.011),
      exposure: safeNum(raw.lighting?.exposure, 0.8, 1.35, 1.08),
    },
    weather: {
      type: weatherType,
      intensity: safeNum(raw.weather?.intensity, 0, 1, 0.45),
      windSpeed: safeNum(raw.weather?.windSpeed, 0.2, 2.4, 0.8),
    },
  };
}

function sanitizeAtmospherePatch(
  raw: Partial<WorldAtmospherePatch>,
  fallbackLabel: string,
): WorldAtmospherePatch {
  const weatherType: WeatherKind = VALID_WEATHERS.includes(raw.weather?.type as WeatherKind)
    ? (raw.weather!.type as WeatherKind)
    : 'clear';

  return {
    atmosphereLabel:
      typeof raw.atmosphereLabel === 'string' && raw.atmosphereLabel.trim()
        ? raw.atmosphereLabel.trim()
        : fallbackLabel,
    skyTop: safeHex(raw.skyTop, '#244A70'),
    skyHorizon: safeHex(raw.skyHorizon, '#D4A574'),
    fogColor: safeHex(raw.fogColor, '#C99E72'),
    waterColor: safeHex(raw.waterColor, '#284C63'),
    accentGlow: safeHex(raw.accentGlow, '#FFB347'),
    lighting: {
      sunElevation: safeNum(raw.lighting?.sunElevation, -15, 65, 14),
      sunAzimuth: safeNum(raw.lighting?.sunAzimuth, 0, 360, 210),
      sunColor: safeHex(raw.lighting?.sunColor, '#FFD093'),
      sunIntensity: safeNum(raw.lighting?.sunIntensity, 0.2, 2.6, 1.5),
      hemiSky: safeHex(raw.lighting?.hemiSky, '#8AA8C7'),
      hemiGround: safeHex(raw.lighting?.hemiGround, '#4A3F35'),
      hemiIntensity: safeNum(raw.lighting?.hemiIntensity, 0.25, 1.3, 0.65),
      fogDensity: safeNum(raw.lighting?.fogDensity, 0.004, 0.03, 0.013),
      exposure: safeNum(raw.lighting?.exposure, 0.8, 1.35, 1.05),
    },
    weather: {
      type: weatherType,
      intensity: safeNum(raw.weather?.intensity, 0, 1, 0.65),
      windSpeed: safeNum(raw.weather?.windSpeed, 0.2, 2.4, 1.0),
    },
  };
}

export async function composeWorldWithFlash(params: {
  title?: string;
  prompt?: string;
  imageBase64?: string;
  mimeType?: string;
  panoramaUrl?: string;
}): Promise<WorldSceneSpec> {
  const response = await fetch('/api/world/compose', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: params.title,
      prompt: params.prompt,
      imageBase64: params.imageBase64,
      mimeType: params.mimeType,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    spec?: Partial<WorldSceneSpec>;
    error?: string;
  };

  if (!response.ok || !payload.spec) {
    throw new Error(payload.error || `World composer failed (HTTP ${response.status}).`);
  }

  const spec = sanitizeSpec(payload.spec, params.title?.trim() || 'Dream Destination');
  if (params.panoramaUrl) {
    spec.panoramaUrl = params.panoramaUrl;
  }
  return spec;
}

export async function directWeatherWithFlash(params: {
  prompt: string;
  worldTitle: string;
  biome: WorldBiome;
}): Promise<WorldAtmospherePatch> {
  const response = await fetch('/api/world/weather', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    patch?: Partial<WorldAtmospherePatch>;
    error?: string;
  };

  if (!response.ok || !payload.patch) {
    throw new Error(payload.error || `Weather director failed (HTTP ${response.status}).`);
  }

  const shortFallback =
    params.prompt.length > 22 ? `${params.prompt.slice(0, 22).trim()}…` : params.prompt;
  return sanitizeAtmospherePatch(payload.patch, shortFallback);
}

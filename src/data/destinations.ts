import type { WorldAtmospherePatch, WorldSceneSpec } from '../types/world';

export interface CuratedDestination {
  id: string;
  title: string;
  region: string;
  coordinates: string;
  atmosphere: string;
  imageUrl: string;
  accentTint: string;
  sceneSpec: WorldSceneSpec;
}

export interface AtmospherePreset {
  id: string;
  label: string;
  category: 'time' | 'weather';
  patch: WorldAtmospherePatch;
}

export interface CapturedPostcard {
  id: string;
  destinationTitle: string;
  regionLabel: string;
  coordinates: string;
  atmosphereLabel: string;
  dateLabel: string;
  serialNumber: string;
  imageUrl: string;
  note: string;
  createdAt: number;
}

export interface ExpeditionObjective {
  id: 'first-shot' | 'atmosphere-shot' | 'explorer-shot';
  label: string;
  completed: boolean;
}

export const CURATED_DESTINATIONS: CuratedDestination[] = [
  {
    id: 'kyoto-canal',
    title: 'Kyoto Lantern Canal',
    region: 'Higashiyama, Japan',
    coordinates: '35.0037° N, 135.7785° E',
    atmosphere: 'Twilight Lanterns',
    imageUrl: '/src/assets/images/kyoto_lantern_canal_1797219968167.jpg',
    accentTint: '#D9822B',
    sceneSpec: {
      id: 'kyoto-canal',
      title: 'Kyoto Lantern Canal',
      region: 'Higashiyama, Japan',
      coordinates: '35.0037° N, 135.7785° E',
      biome: 'canal',
      atmosphereLabel: 'Twilight Lanterns',
      suggestedNote: 'Amber lanterns shimmered across the quiet canal as evening mist drifted past the willows.',
      panoramaUrl: '/src/assets/images/kyoto_lantern_canal_1797219968167.jpg',
      palette: {
        skyTop: '#162134',
        skyHorizon: '#4A5B73',
        fogColor: '#364354',
        groundPrimary: '#3D4447',
        groundAccent: '#63686C',
        waterColor: '#1E2C3B',
        foliageColor: '#2E4A36',
        accentGlow: '#FFB054',
      },
      lighting: {
        sunElevation: 4,
        sunAzimuth: 205,
        sunColor: '#F3B478',
        sunIntensity: 0.72,
        hemiSky: '#6C84A6',
        hemiGround: '#302A24',
        hemiIntensity: 0.62,
        fogDensity: 0.014,
        exposure: 1.05,
      },
      weather: {
        type: 'fireflies',
        intensity: 0.55,
        windSpeed: 0.55,
      },
    },
  },
  {
    id: 'amalfi-terrace',
    title: 'Amalfi Cliff Terrace',
    region: 'Campania, Italy',
    coordinates: '40.6340° N, 14.6027° E',
    atmosphere: 'Mediterranean Sun',
    imageUrl: '/src/assets/images/amalfi_cliff_terrace_1797219969141.jpg',
    accentTint: '#2E7D9B',
    sceneSpec: {
      id: 'amalfi-terrace',
      title: 'Amalfi Cliff Terrace',
      region: 'Campania, Italy',
      coordinates: '40.6340° N, 14.6027° E',
      biome: 'coastal',
      atmosphereLabel: 'Mediterranean Sun',
      suggestedNote: 'Warm coastal breeze scented with cliffside lemons above a glittering sapphire sea.',
      panoramaUrl: '/src/assets/images/amalfi_cliff_terrace_1797219969141.jpg',
      palette: {
        skyTop: '#2E6EA3',
        skyHorizon: '#C8DCEB',
        fogColor: '#BDD4E3',
        groundPrimary: '#67784C',
        groundAccent: '#C9BFA9',
        waterColor: '#1B658E',
        foliageColor: '#3D6333',
        accentGlow: '#FFE184',
      },
      lighting: {
        sunElevation: 36,
        sunAzimuth: 135,
        sunColor: '#FFF0CE',
        sunIntensity: 2.15,
        hemiSky: '#A8D2F0',
        hemiGround: '#7C6D56',
        hemiIntensity: 0.85,
        fogDensity: 0.0065,
        exposure: 1.12,
      },
      weather: {
        type: 'clear',
        intensity: 0.15,
        windSpeed: 0.75,
      },
    },
  },
  {
    id: 'iceland-fjord',
    title: 'Seyðisfjörður Aurora Shore',
    region: 'Eastfjords, Iceland',
    coordinates: '65.2599° N, 14.0101° W',
    atmosphere: 'Northern Lights',
    imageUrl: '/src/assets/images/iceland_aurora_fjord_1797219969788.jpg',
    accentTint: '#3CA37C',
    sceneSpec: {
      id: 'iceland-fjord',
      title: 'Seyðisfjörður Aurora Shore',
      region: 'Eastfjords, Iceland',
      coordinates: '65.2599° N, 14.0101° W',
      biome: 'fjord',
      atmosphereLabel: 'Northern Lights',
      suggestedNote: 'Emerald northern lights unfolded above the still glacial water along the wooden pier.',
      panoramaUrl: '/src/assets/images/iceland_aurora_fjord_1797219969788.jpg',
      palette: {
        skyTop: '#0C1A2E',
        skyHorizon: '#24455E',
        fogColor: '#1E3A50',
        groundPrimary: '#2A2F33',
        groundAccent: '#5E534A',
        waterColor: '#163144',
        foliageColor: '#2B4036',
        accentGlow: '#FFD180',
      },
      lighting: {
        sunElevation: -4,
        sunAzimuth: 245,
        sunColor: '#9ED7D4',
        sunIntensity: 0.65,
        hemiSky: '#44768E',
        hemiGround: '#20262B',
        hemiIntensity: 0.65,
        fogDensity: 0.009,
        exposure: 1.06,
      },
      weather: {
        type: 'aurora',
        intensity: 0.95,
        windSpeed: 0.6,
      },
    },
  },
  {
    id: 'swiss-meadow',
    title: 'Lauterbrunnen High Path',
    region: 'Bernese Oberland, Switzerland',
    coordinates: '46.5935° N, 7.9091° E',
    atmosphere: 'Alpine Morning',
    imageUrl: '/src/assets/images/swiss_alpine_meadow_1797219971487.jpg',
    accentTint: '#5E8C4A',
    sceneSpec: {
      id: 'swiss-meadow',
      title: 'Lauterbrunnen High Path',
      region: 'Bernese Oberland, Switzerland',
      coordinates: '46.5935° N, 7.9091° E',
      biome: 'alpine',
      atmosphereLabel: 'Alpine Morning',
      suggestedNote: 'Crisp mountain air, wildflower meadows, and granite peaks gleaming above morning mist.',
      panoramaUrl: '/src/assets/images/swiss_alpine_meadow_1797219971487.jpg',
      palette: {
        skyTop: '#2D6BA8',
        skyHorizon: '#CDE1F2',
        fogColor: '#C5D9EA',
        groundPrimary: '#5B7A3E',
        groundAccent: '#9A8465',
        waterColor: '#2E6F8C',
        foliageColor: '#2F5530',
        accentGlow: '#FFD585',
      },
      lighting: {
        sunElevation: 32,
        sunAzimuth: 118,
        sunColor: '#FFF5DD',
        sunIntensity: 2.1,
        hemiSky: '#A9D3F5',
        hemiGround: '#5F6E42',
        hemiIntensity: 0.88,
        fogDensity: 0.007,
        exposure: 1.1,
      },
      weather: {
        type: 'clear',
        intensity: 0.1,
        windSpeed: 0.65,
      },
    },
  },
];

export const DREAM_PROMPT_EXAMPLES: Array<{ label: string; title: string; prompt: string }> = [
  {
    label: 'Marrakech Courtyard',
    title: 'Marrakech Orange Courtyard',
    prompt:
      'A sunlit desert sandstone courtyard garden in Marrakech with carved archways, oasis pool, brass lanterns, and warm golden afternoon light.',
  },
  {
    label: 'Scottish Highland Trail',
    title: 'Glenfinnan Highland Path',
    prompt:
      'A misty alpine highland footpath crossing mossy hills and pine ridges under cool silver clouds and gentle rain.',
  },
  {
    label: 'Big Sur Redwood Trail',
    title: 'Big Sur Coastal Redwoods',
    prompt:
      'A quiet forest path beneath towering coastal redwoods with mossy boulders, glowing waystones, and golden afternoon sunbeams.',
  },
];

export const ATMOSPHERE_PRESETS: AtmospherePreset[] = [
  {
    id: 'golden-hour',
    label: 'Golden Hour',
    category: 'time',
    patch: {
      atmosphereLabel: 'Golden Hour',
      skyTop: '#35496E',
      skyHorizon: '#E8A56B',
      fogColor: '#D69A6B',
      waterColor: '#4E4F5E',
      accentGlow: '#FFB85C',
      lighting: {
        sunElevation: 8,
        sunAzimuth: 220,
        sunColor: '#FFBD73',
        sunIntensity: 2.0,
        hemiSky: '#E6A87E',
        hemiGround: '#524034',
        hemiIntensity: 0.72,
        fogDensity: 0.011,
        exposure: 1.12,
      },
      weather: {
        type: 'clear',
        intensity: 0.2,
        windSpeed: 0.65,
      },
    },
  },
  {
    id: 'summer-rain',
    label: 'Summer Rain',
    category: 'weather',
    patch: {
      atmosphereLabel: 'Summer Rain',
      skyTop: '#384654',
      skyHorizon: '#7C8C99',
      fogColor: '#758490',
      waterColor: '#2F4452',
      accentGlow: '#FFC36D',
      lighting: {
        sunElevation: 18,
        sunAzimuth: 165,
        sunColor: '#C5D4E0',
        sunIntensity: 0.85,
        hemiSky: '#8FA2B2',
        hemiGround: '#3E464C',
        hemiIntensity: 0.82,
        fogDensity: 0.018,
        exposure: 0.98,
      },
      weather: {
        type: 'rain',
        intensity: 0.92,
        windSpeed: 1.35,
      },
    },
  },
  {
    id: 'midnight-aurora',
    label: 'Starlit Aurora',
    category: 'time',
    patch: {
      atmosphereLabel: 'Starlit Aurora',
      skyTop: '#091324',
      skyHorizon: '#1D374E',
      fogColor: '#172E42',
      waterColor: '#112536',
      accentGlow: '#FFD07A',
      lighting: {
        sunElevation: -8,
        sunAzimuth: 260,
        sunColor: '#8ED3CE',
        sunIntensity: 0.45,
        hemiSky: '#3A667E',
        hemiGround: '#1B2229',
        hemiIntensity: 0.56,
        fogDensity: 0.009,
        exposure: 1.04,
      },
      weather: {
        type: 'aurora',
        intensity: 1.0,
        windSpeed: 0.5,
      },
    },
  },
  {
    id: 'morning-mist',
    label: 'Morning Mist',
    category: 'weather',
    patch: {
      atmosphereLabel: 'Morning Mist',
      skyTop: '#6A8399',
      skyHorizon: '#D4DFE6',
      fogColor: '#CFDCE3',
      waterColor: '#567080',
      accentGlow: '#FFE1A8',
      lighting: {
        sunElevation: 14,
        sunAzimuth: 95,
        sunColor: '#FCECD2',
        sunIntensity: 1.15,
        hemiSky: '#C7D8E4',
        hemiGround: '#6B726E',
        hemiIntensity: 0.9,
        fogDensity: 0.023,
        exposure: 1.06,
      },
      weather: {
        type: 'mist',
        intensity: 0.88,
        windSpeed: 0.6,
      },
    },
  },
  {
    id: 'autumn-breeze',
    label: 'Autumn Leaves',
    category: 'weather',
    patch: {
      atmosphereLabel: 'Autumn Breeze',
      skyTop: '#4A6382',
      skyHorizon: '#DFBA96',
      fogColor: '#D4B290',
      waterColor: '#3B5668',
      accentGlow: '#FFAC4F',
      lighting: {
        sunElevation: 20,
        sunAzimuth: 185,
        sunColor: '#FFD699',
        sunIntensity: 1.75,
        hemiSky: '#C5B8AC',
        hemiGround: '#6E5038',
        hemiIntensity: 0.78,
        fogDensity: 0.010,
        exposure: 1.1,
      },
      weather: {
        type: 'leaves',
        intensity: 0.9,
        windSpeed: 1.25,
      },
    },
  },
  {
    id: 'snowfall-dusk',
    label: 'Snowfall Dusk',
    category: 'weather',
    patch: {
      atmosphereLabel: 'Snowfall Dusk',
      skyTop: '#1D2D44',
      skyHorizon: '#6B829E',
      fogColor: '#637A94',
      waterColor: '#253B4E',
      accentGlow: '#FFC875',
      lighting: {
        sunElevation: 2,
        sunAzimuth: 235,
        sunColor: '#C9DCF0',
        sunIntensity: 0.78,
        hemiSky: '#7C96B2',
        hemiGround: '#3E4B57',
        hemiIntensity: 0.75,
        fogDensity: 0.017,
        exposure: 1.02,
      },
      weather: {
        type: 'snow',
        intensity: 0.95,
        windSpeed: 0.9,
      },
    },
  },
];

export function createExpeditionObjectives(): ExpeditionObjective[] {
  return [
    {
      id: 'first-shot',
      label: 'Snap your first live postcard',
      completed: false,
    },
    {
      id: 'atmosphere-shot',
      label: 'Shift weather or time of day, then snap',
      completed: false,
    },
    {
      id: 'explorer-shot',
      label: 'Walk 25m+ and capture a 3rd vista',
      completed: false,
    },
  ];
}

const STORAGE_KEY = 'driftpost_album_v1';

export function loadSavedPostcards(): CapturedPostcard[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CapturedPostcard[]) : [];
  } catch {
    return [];
  }
}

export function persistPostcards(cards: CapturedPostcard[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cards.slice(0, 24)));
  } catch {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cards.slice(0, 8)));
    } catch {
      // Ignore storage failure
    }
  }
}

export function formatPostmarkDate(date = new Date()): string {
  return date
    .toLocaleDateString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    .toUpperCase();
}

export function formatSerialNumber(count: number): string {
  return `NO. ${String(count).padStart(3, '0')}`;
}

export type WorldBiome = 'canal' | 'coastal' | 'fjord' | 'alpine' | 'desert' | 'forest';

export type WeatherKind =
  | 'clear'
  | 'rain'
  | 'snow'
  | 'mist'
  | 'leaves'
  | 'aurora'
  | 'fireflies';

export interface WorldPalette {
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  groundPrimary: string;
  groundAccent: string;
  waterColor: string;
  foliageColor: string;
  accentGlow: string;
}

export interface WorldLighting {
  sunElevation: number; // degrees (-15 night to 65 midday)
  sunAzimuth: number; // degrees (0 to 360)
  sunColor: string;
  sunIntensity: number; // 0.1 to 2.8
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number; // 0.25 to 1.4
  fogDensity: number; // 0.004 to 0.032
  exposure: number; // 0.75 to 1.35
}

export interface WorldWeather {
  type: WeatherKind;
  intensity: number; // 0 to 1
  windSpeed: number; // 0.2 to 2.5
}

export interface WorldAtmospherePatch {
  atmosphereLabel: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  waterColor: string;
  accentGlow: string;
  lighting: WorldLighting;
  weather: WorldWeather;
}

export interface WorldSceneSpec {
  id: string;
  title: string;
  region: string;
  coordinates: string;
  biome: WorldBiome;
  atmosphereLabel: string;
  suggestedNote: string;
  palette: WorldPalette;
  lighting: WorldLighting;
  weather: WorldWeather;
  panoramaUrl?: string;
}

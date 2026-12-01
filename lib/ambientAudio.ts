export type AmbientSoundId = 'white' | 'brown' | 'lofi';

export const AMBIENT_PREFERENCES_KEY = 'craftfocus.audio.preferences';
export const DEFAULT_AUDIO_VOLUME = 0.3;
export const LOFI_CREDIT = {
  title: 'Lofi Hip Hop Loop',
  creator: 'omfgdude (Taylor Harris)',
  sourceUrl: 'https://opengameart.org/content/lofi-hip-hop-loop',
  license: 'CC0 1.0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
} as const;

export const AMBIENT_SOUNDS = [
  { id: 'white', labelKey: 'audio.white', source: () => require('../assets/audio/white-noise.mp3') },
  { id: 'brown', labelKey: 'audio.brown', source: () => require('../assets/audio/brown-noise.mp3') },
  { id: 'lofi', labelKey: 'audio.lofi', source: () => require('../assets/audio/lofi.mp3') },
] as const;

export type AmbientPreferences = { sound: AmbientSoundId; volume: number };

export function parseAmbientPreferences(value: string | null): AmbientPreferences {
  const defaults: AmbientPreferences = { sound: 'white', volume: DEFAULT_AUDIO_VOLUME };
  if (!value) return defaults;
  try {
    const saved = JSON.parse(value);
    return {
      sound: AMBIENT_SOUNDS.some((sound) => sound.id === saved?.sound) ? saved.sound : defaults.sound,
      volume: typeof saved?.volume === 'number' && Number.isFinite(saved.volume)
        ? Math.max(0, Math.min(1, saved.volume))
        : defaults.volume,
    };
  } catch {
    return defaults;
  }
}

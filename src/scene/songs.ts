import type { PerformanceStyle } from './types';

export type GeminiVoiceId = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';

export interface VoiceOption {
  id: GeminiVoiceId;
  label: string;
  character: string;
}

export interface PresetSong {
  id: string;
  title: string;
  style: PerformanceStyle;
  defaultVoice: GeminiVoiceId;
  lyrics: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: 'Charon', label: 'Charon', character: 'Warm Baritone' },
  { id: 'Fenrir', label: 'Fenrir', character: 'Rich & Bold' },
  { id: 'Puck', label: 'Puck', character: 'Bright Tenor' },
  { id: 'Kore', label: 'Kore', character: 'Smooth Alto' },
  { id: 'Zephyr', label: 'Zephyr', character: 'Airy Melodic' },
];

export const PRESET_SONGS: PresetSong[] = [
  {
    id: 'midnight-velvet',
    title: 'Golden Encore',
    style: 'soul',
    defaultVoice: 'Charon',
    lyrics: [
      'Hold the spotlight right here on my face,',
      'Let the quiet room drift into space.',
      'Every heartbeat knows the tune we play,',
      'Sing it slow and wash the night away.',
    ].join('\n'),
  },
  {
    id: 'electric-heart',
    title: 'Raise the Lights',
    style: 'rock',
    defaultVoice: 'Fenrir',
    lyrics: [
      'Turn the amps up loud into the sky,',
      'Feel the thunder rolling right on by.',
      'Hands up high until the rafters shake,',
      'This is one bright fire we are gonna make.',
    ].join('\n'),
  },
  {
    id: 'quiet-harbor',
    title: 'Lanterns by the Rain',
    style: 'acoustic',
    defaultVoice: 'Puck',
    lyrics: [
      'Rain is tapping softly on the window glass,',
      'Counting silver shadows as the evenings pass.',
      'Leave a little lantern burning by the door,',
      'We are right back home upon this wooden floor.',
    ].join('\n'),
  },
];

export function getDefaultSongForStyle(style: PerformanceStyle): PresetSong {
  return PRESET_SONGS.find((s) => s.style === style) ?? PRESET_SONGS[0];
}

/**
 * Converts Web Audio time-domain byte samples (0..255, silence at 128)
 * into a smoothed, noise-gated vocal envelope in [0, 1] for 3D jaw lip-sync.
 */
export function computeRmsEnvelope(samples: Uint8Array, gain = 4.2): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const centered = (samples[i] - 128) / 128;
    sumSq += centered * centered;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  // Noise gate below 0.015 so silence keeps the singer's jaw neatly closed
  if (rms < 0.015) return 0;
  return Math.max(0, Math.min(1, (rms - 0.015) * gain));
}

/**
 * Estimates which lyric line is currently being sung based on playback progress [0..1].
 */
export function getActiveLyricLine(lyrics: string, progress: number): string {
  const lines = lyrics
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return '';
  const clamped = Math.max(0, Math.min(0.999, progress));
  const idx = Math.floor(clamped * lines.length);
  return lines[idx] ?? lines[0];
}

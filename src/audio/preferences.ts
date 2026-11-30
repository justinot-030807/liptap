const STORAGE_KEY = 'liptap.audio-preferences';

export interface AudioPreferences {
  ambienceVolume: number;
  muteInBackground: boolean;
  haptics: boolean;
}

const defaults: AudioPreferences = {
  ambienceVolume: 0.55,
  muteInBackground: true,
  haptics: true,
};

function loadPreferences(): AudioPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<AudioPreferences> | null;
    return {
      ambienceVolume: typeof saved?.ambienceVolume === 'number' && Number.isFinite(saved.ambienceVolume)
        ? Math.max(0, Math.min(1, saved.ambienceVolume))
        : defaults.ambienceVolume,
      muteInBackground: typeof saved?.muteInBackground === 'boolean'
        ? saved.muteInBackground
        : defaults.muteInBackground,
      haptics: typeof saved?.haptics === 'boolean' ? saved.haptics : defaults.haptics,
    };
  } catch {
    return defaults;
  }
}

let preferences = loadPreferences();

export function getAudioPreferences(): AudioPreferences {
  return preferences;
}

export function updateAudioPreferences(patch: Partial<AudioPreferences>): AudioPreferences {
  preferences = { ...preferences, ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // The current session can still use its preferences when storage is unavailable.
  }
  if (!preferences.haptics && patch.haptics === false && supportsHaptics()) navigator.vibrate(0);
  return preferences;
}

const HAPTIC_PATTERNS = {
  punchline: [30, 28, 58],
  choke: [115],
  win: [45, 45, 60, 45, 110],
};

export function supportsHaptics(): boolean {
  return typeof window !== 'undefined'
    && typeof navigator !== 'undefined'
    && typeof navigator.vibrate === 'function'
    && navigator.maxTouchPoints > 0
    && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
}

export function playHaptic(cue: keyof typeof HAPTIC_PATTERNS): void {
  if (preferences.haptics && supportsHaptics() && !document.hidden) {
    navigator.vibrate(HAPTIC_PATTERNS[cue]);
  }
}

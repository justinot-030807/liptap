import type { Settings } from '@/types/game';

export interface AudioBus {
  ctx: AudioContext;
  musicGain: GainNode;
  sfxGain: GainNode;
  masterGain: GainNode;
  noiseBuffer: AudioBuffer;
  pinkNoiseBuffer: AudioBuffer;
  saturationCurve: Float32Array<ArrayBuffer>;
}

let bus: AudioBus | null = null;

let currentSettings: Settings = {
  musicVolume: 0.65,
  sfxVolume: 0.85,
  muted: false,
  textSpeed: 'normal',
  reducedMotion: false,
  autosave: true,
  autosaveEveryWeeks: 4,
  showTutorialTips: true,
};

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined' && typeof globalThis === 'undefined') return null;
  const g = globalThis as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export function isWebAudioSupported(): boolean {
  return getAudioContextConstructor() !== null;
}

function createNoiseBuffer(ctx: AudioContext, seconds: number, pink: boolean): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (!pink) {
      data[i] = white;
    } else {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
      data[i] = Math.max(-1, Math.min(1, sample));
    }
  }
  return buf;
}

function createSoftClipCurve(): Float32Array<ArrayBuffer> {
  const n = 256;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + 12) * x * 20 * (Math.PI / 180)) / (Math.PI + 12 * Math.abs(x));
  }
  return curve;
}

function syncGains(target: AudioBus): void {
  const now = target.ctx.currentTime;
  const musicVol = currentSettings.muted ? 0 : Math.max(0, Math.min(1, currentSettings.musicVolume));
  const sfxVol = currentSettings.muted ? 0 : Math.max(0, Math.min(1, currentSettings.sfxVolume));

  target.masterGain.gain.setTargetAtTime(currentSettings.muted ? 0 : 1, now, 0.015);
  target.musicGain.gain.setTargetAtTime(musicVol * 0.72, now, 0.02);
  target.sfxGain.gain.setTargetAtTime(sfxVol * 0.9, now, 0.015);
}

/** Lazily initialize the shared Web Audio graph (safe no-op in jsdom/SSR). */
export function ensureAudioBus(): AudioBus | null {
  if (bus) return bus;
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  try {
    const ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const masterGain = ctx.createGain();
    const musicGain = ctx.createGain();
    const sfxGain = ctx.createGain();

    musicGain.connect(compressor);
    sfxGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    bus = {
      ctx,
      musicGain,
      sfxGain,
      masterGain,
      noiseBuffer: createNoiseBuffer(ctx, 1.5, false),
      pinkNoiseBuffer: createNoiseBuffer(ctx, 2.0, true),
      saturationCurve: createSoftClipCurve(),
    };
    syncGains(bus);
    return bus;
  } catch {
    return null;
  }
}

export async function unlockSharedAudio(): Promise<void> {
  const b = ensureAudioBus();
  if (!b) return;
  if (b.ctx.state === 'suspended') {
    try {
      await b.ctx.resume();
    } catch {
      // Ignore autoplay blocks until next direct user gesture
    }
  }
}

export function updateAudioSettings(settings: Settings): void {
  currentSettings = { ...settings };
  if (bus) {
    syncGains(bus);
  }
}

export function getAudioSettings(): Settings {
  return currentSettings;
}

import type { Settings } from '@/types/game';
import { createRng, hashSeed } from '@/lib/rng';

export interface AudioBus {
  ctx: AudioContext;
  musicGain: GainNode;
  sfxGain: GainNode;
  ambienceGain: GainNode;
  masterGain: GainNode;
  musicDuck: GainNode;
  noiseBuffer: AudioBuffer;
  pinkNoiseBuffer: AudioBuffer;
  saturationCurve: Float32Array<ArrayBuffer>;
}

let bus: AudioBus | null = null;

type SaveMix = Pick<Settings, 'musicVolume' | 'sfxVolume' | 'muted'>;

let currentSettings: SaveMix = { musicVolume: 0.65, sfxVolume: 0.85, muted: false };
let ambienceVolume = 0.55;
let backgroundMuted = false;
let duckUntil = 0;

function getAudioContextConstructor(): typeof AudioContext | null {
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
  const rng = createRng(hashSeed(pink ? 'audio:pink-noise' : 'audio:white-noise'));
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    const white = rng.float(-1, 1);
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
  target.masterGain.gain.setTargetAtTime(isAudioMuted() ? 0 : 0.9, now, 0.012);
  target.musicGain.gain.setTargetAtTime(clampVolume(currentSettings.musicVolume) * 0.72, now, 0.02);
  target.sfxGain.gain.setTargetAtTime(clampVolume(currentSettings.sfxVolume) * 0.85, now, 0.015);
  target.ambienceGain.gain.setTargetAtTime(ambienceVolume * 0.75, now, 0.025);
}

function clampVolume(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

export function isAudioMuted(): boolean {
  return currentSettings.muted || backgroundMuted;
}

/** This accessor never creates or resumes an audio context. */
export function getAudioBus(): AudioBus | null {
  return bus;
}

function createAudioBus(): AudioBus | null {
  if (bus) return bus;
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  try {
    const ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -8;
    compressor.knee.value = 5;
    compressor.ratio.value = 16;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.12;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    const musicGain = ctx.createGain();
    const sfxGain = ctx.createGain();
    const ambienceGain = ctx.createGain();
    const musicDuck = ctx.createGain();

    musicDuck.connect(musicGain).connect(compressor);
    sfxGain.connect(compressor);
    ambienceGain.connect(compressor);
    const limiter = ctx.createWaveShaper();
    limiter.curve = Float32Array.from({ length: 257 }, (_, i) =>
      Math.max(-0.96, Math.min(0.96, i / 128 - 1)));
    compressor.connect(limiter).connect(masterGain);
    masterGain.connect(ctx.destination);

    bus = {
      ctx,
      musicGain,
      sfxGain,
      ambienceGain,
      masterGain,
      musicDuck,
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

/** Call from a trusted input handler so Safari and mobile browsers allow resume. */
export async function unlockSharedAudio(): Promise<boolean> {
  const b = createAudioBus();
  if (!b) return false;
  if (b.ctx.state !== 'running') {
    try {
      await b.ctx.resume();
    } catch {
      return false;
    }
  }
  return b.ctx.state === 'running';
}

export function updateAudioSettings(settings: SaveMix): void {
  const { musicVolume, sfxVolume, muted } = settings;
  if (musicVolume === currentSettings.musicVolume && sfxVolume === currentSettings.sfxVolume
      && muted === currentSettings.muted) return;
  currentSettings = { musicVolume, sfxVolume, muted };
  if (bus) syncGains(bus);
}

export function updateAmbienceVolume(volume: number): void {
  const next = clampVolume(volume);
  if (next === ambienceVolume) return;
  ambienceVolume = next;
  if (bus) syncGains(bus);
}

export function setBackgroundMuted(muted: boolean): void {
  if (backgroundMuted === muted) return;
  backgroundMuted = muted;
  if (bus) syncGains(bus);
}

export function duckMusic(duration: number): void {
  if (!bus) return;
  const now = bus.ctx.currentTime;
  const gain = bus.musicDuck.gain;
  duckUntil = Math.max(duckUntil, now + duration);
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(0.28, now, 0.018);
  gain.setTargetAtTime(1, duckUntil, 0.09);
}

export function getAudioSettings(): SaveMix {
  return currentSettings;
}

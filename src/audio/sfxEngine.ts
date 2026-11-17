import { render as plinkRender, type Sound } from 'plinkfx/core';
import {
  click as plinkClick,
  comboChain as plinkComboChain,
  crit as plinkCrit,
  kaChing as plinkKaChing,
  levelUp as plinkLevelUp,
  lose as plinkLose,
  roundStart as plinkRoundStart,
  victory as plinkVictory,
} from 'plinkfx/sounds';
import { SFX_FILES, assetUrl } from '@/assets/palettes';
import type { SfxId } from '@/types/media';
import { ensureAudioBus, getAudioSettings, type AudioBus } from './context';

type SfxFileKey = keyof typeof SFX_FILES;

// 20-param ZzFX presets (MIT, KilledByAPixel)
const ZZFX_PRESETS = {
  statTick: [0.65, 0.02, 523, 0.01, 0.04, 0.09, 1, 1.2, 0, 0, 120, 0.04, 0, 0, 0, 0, 0, 0.7, 0.02],
  greatSparkle: [0.85, 0.02, 587, 0.01, 0.08, 0.22, 1, 1.4, 0, 0, 260, 0.05, 0.08, 0, 0, 0, 0.04, 0.8, 0.03],
  comboFanfare: [0.95, 0.01, 523, 0.01, 0.14, 0.34, 1, 1.5, 0, 0, 196, 0.06, 0.09, 0, 0, 0, 0.06, 0.85, 0.05],
  levelUpArp: [0.9, 0.01, 440, 0.01, 0.12, 0.32, 2, 1.3, 0, 0, 220, 0.05, 0.07, 0, 0, 0, 0.05, 0.85, 0.04],
  trophyBurst: [1.0, 0.01, 659, 0.02, 0.18, 0.42, 1, 1.6, 0, 0, 260, 0.07, 0.09, 0, 0, 0, 0.07, 0.9, 0.06],
} as const;

type ZzfxModule = typeof import('zzfx');

const wavCache = new Map<SfxFileKey, AudioBuffer>();
const wavLoading = new Map<SfxFileKey, Promise<void>>();
const plinkBufferCache = new WeakMap<Sound, AudioBuffer[]>();
const lastPlayTime = new Map<string, number>();

let zzfxPromise: Promise<ZzfxModule | null> | null = null;
let zzfxModule: ZzfxModule | null = null;
let preloadedAll = false;

function loadZzfx(): Promise<ZzfxModule | null> {
  if (zzfxModule) return Promise.resolve(zzfxModule);
  if (typeof AudioContext === 'undefined') return Promise.resolve(null);
  if (!zzfxPromise) {
    zzfxPromise = import('zzfx')
      .then((mod) => {
        zzfxModule = mod;
        return mod;
      })
      .catch(() => null);
  }
  return zzfxPromise;
}

function playFloatSamples(
  bus: AudioBus,
  samples: Float32Array,
  sampleRate: number,
  volume = 1,
  playbackRate = 1,
): void {
  if (samples.length === 0) return;
  const buf = bus.ctx.createBuffer(1, samples.length, sampleRate);
  buf.getChannelData(0).set(samples);

  const src = bus.ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = playbackRate;

  const gain = bus.ctx.createGain();
  gain.gain.value = volume;

  src.connect(gain).connect(bus.sfxGain);
  src.start();
}

function playPlinkSound(
  bus: AudioBus,
  sound: Sound,
  volume = 0.8,
  rate = 1,
  variant = 0,
): void {
  let variants = plinkBufferCache.get(sound);
  if (!variants) {
    variants = [];
    plinkBufferCache.set(sound, variants);
  }
  const slot = Math.abs(variant) % 4;
  let buf = variants[slot];
  if (!buf) {
    const rendered = plinkRender(sound, { sampleRate: bus.ctx.sampleRate, seed: slot });
    buf = bus.ctx.createBuffer(1, rendered.length, bus.ctx.sampleRate);
    buf.getChannelData(0).set(rendered);
    variants[slot] = buf;
  }

  const src = bus.ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;

  const gain = bus.ctx.createGain();
  gain.gain.value = volume;

  src.connect(gain).connect(bus.sfxGain);
  src.start();
}

function playZzfxPreset(
  bus: AudioBus,
  params: readonly (number | undefined)[],
  volume = 0.55,
  rate = 1,
): void {
  if (zzfxModule) {
    const samples = zzfxModule.ZZFX.buildSamples(...params);
    playFloatSamples(bus, samples, zzfxModule.ZZFX.sampleRate, volume, rate);
    return;
  }
  void loadZzfx().then((mod) => {
    if (!mod) return;
    const samples = mod.ZZFX.buildSamples(...params);
    playFloatSamples(bus, samples, mod.ZZFX.sampleRate, volume, rate);
  });
}

async function fetchWavBuffer(bus: AudioBus, key: SfxFileKey): Promise<void> {
  if (wavCache.has(key) || typeof fetch === 'undefined') return;
  const existing = wavLoading.get(key);
  if (existing) return existing;

  const job = (async () => {
    try {
      const res = await fetch(assetUrl(SFX_FILES[key]));
      if (!res.ok) return;
      const raw = await res.arrayBuffer();
      const decoded = await bus.ctx.decodeAudioData(raw);
      wavCache.set(key, decoded);
    } catch {
      // Safe fallback to synthesized SFX when offline/not cached yet
    } finally {
      wavLoading.delete(key);
    }
  })();

  wavLoading.set(key, job);
  return job;
}

function playWav(bus: AudioBus, key: SfxFileKey, volume = 0.85, rate = 1): boolean {
  const buf = wavCache.get(key);
  if (!buf) {
    void fetchWavBuffer(bus, key);
    return false;
  }
  const src = bus.ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;

  const gain = bus.ctx.createGain();
  gain.gain.value = volume;

  src.connect(gain).connect(bus.sfxGain);
  src.start();
  return true;
}

/** Preload curated CC0 WAV assets & ZzFX module on user audio unlock. */
export function preloadSfxAssets(): void {
  const bus = ensureAudioBus();
  if (!bus) return;
  void loadZzfx();

  if (preloadedAll) return;
  preloadedAll = true;
  (Object.keys(SFX_FILES) as SfxFileKey[]).forEach((key) => {
    void fetchWavBuffer(bus, key);
  });
}

/** Synthesized 3-detuned-saw DJ Airhorn (100% Web Audio, zero CC-BY-NC files). */
function playAirhornSynth(bus: AudioBus): void {
  const now = bus.ctx.currentTime;
  const bursts: readonly [number, number][] = [
    [0, 0.085],
    [0.125, 0.085],
    [0.25, 0.42],
  ];

  const bp = bus.ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1420, now);
  bp.Q.value = 1.4;

  const shaper = bus.ctx.createWaveShaper();
  shaper.curve = bus.saturationCurve;
  shaper.connect(bp).connect(bus.sfxGain);

  const freqs = [440, 443.4, 554.37];
  for (const [offset, dur] of bursts) {
    const start = now + offset;
    const g = bus.ctx.createGain();
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(0.24, start + 0.012);
    g.gain.setValueAtTime(0.21, start + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    g.connect(shaper);

    for (const f of freqs) {
      const osc = bus.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(f * 0.97, start + dur);
      osc.connect(g);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    }
  }
}

/** Synthesized DJ Vinyl Scratch (bidirectional pitch sweep on bandpass noise + chirp). */
function playScratchSynth(bus: AudioBus): void {
  const now = bus.ctx.currentTime;
  const dur = 0.22;

  const noise = bus.ctx.createBufferSource();
  noise.buffer = bus.noiseBuffer;

  const bp = bus.ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 3.2;
  bp.frequency.setValueAtTime(920, now);
  bp.frequency.exponentialRampToValueAtTime(240, now + 0.06);
  bp.frequency.exponentialRampToValueAtTime(1320, now + 0.13);
  bp.frequency.exponentialRampToValueAtTime(280, now + dur);

  const g = bus.ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.45, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);

  noise.connect(bp).connect(g).connect(bus.sfxGain);
  noise.start(now);
  noise.stop(now + dur + 0.02);

  const osc = bus.ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
  osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
  osc.frequency.exponentialRampToValueAtTime(160, now + dur);

  const og = bus.ctx.createGain();
  og.gain.setValueAtTime(0.18, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + dur);

  osc.connect(og).connect(bus.sfxGain);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

/** Synthesized Crowd Boo / Groan (formant-filtered pink noise swell + low buzz). */
function playCrowdBooSynth(bus: AudioBus): void {
  const now = bus.ctx.currentTime;
  const dur = 0.68;

  const noise = bus.ctx.createBufferSource();
  noise.buffer = bus.pinkNoiseBuffer;

  const formant = bus.ctx.createBiquadFilter();
  formant.type = 'bandpass';
  formant.Q.value = 3.0;
  formant.frequency.setValueAtTime(250, now);
  formant.frequency.linearRampToValueAtTime(155, now + dur);

  const g = bus.ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.55, now + 0.14);
  g.gain.setValueAtTime(0.48, now + 0.38);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);

  noise.connect(formant).connect(g).connect(bus.sfxGain);
  noise.start(now);
  noise.stop(now + dur + 0.02);

  // Low dissonant crowd moan harmonic
  for (const f of [118, 125]) {
    const osc = bus.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.linearRampToValueAtTime(f * 0.78, now + dur);

    const lp = bus.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;

    const og = bus.ctx.createGain();
    og.gain.setValueAtTime(0.001, now);
    og.gain.linearRampToValueAtTime(0.09, now + 0.12);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(lp).connect(og).connect(bus.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
}

/** Synthesized Crowd Cheer / Roar fallback when WAV buffer is not yet decoded. */
function playCrowdCheerSynth(bus: AudioBus, big: boolean): void {
  const now = bus.ctx.currentTime;
  const dur = big ? 0.95 : 0.48;

  const noise = bus.ctx.createBufferSource();
  noise.buffer = bus.pinkNoiseBuffer;

  const bp = bus.ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(950, now);
  bp.frequency.linearRampToValueAtTime(1400, now + dur * 0.4);
  bp.Q.value = 0.65;

  const g = bus.ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(big ? 0.45 : 0.3, now + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);

  noise.connect(bp).connect(g).connect(bus.sfxGain);
  noise.start(now);
  noise.stop(now + dur + 0.02);
}

/** Synthesized Choke tape-stop & mic thump fallback. */
function playChokeSynth(bus: AudioBus): void {
  const now = bus.ctx.currentTime;
  const osc = bus.ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(360, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.36);

  const lp = bus.ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, now);
  lp.frequency.exponentialRampToValueAtTime(160, now + 0.36);

  const g = bus.ctx.createGain();
  g.gain.setValueAtTime(0.28, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

  osc.connect(lp).connect(g).connect(bus.sfxGain);
  osc.start(now);
  osc.stop(now + 0.4);
}

/** Synthesized Round Bell harmonic strike fallback. */
function playRoundBellSynth(bus: AudioBus): void {
  const now = bus.ctx.currentTime;
  for (const [freq, amp] of [
    [880, 0.22],
    [1318.5, 0.14],
    [2093, 0.08],
  ] as const) {
    const osc = bus.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    const g = bus.ctx.createGain();
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(g).connect(bus.sfxGain);
    osc.start(now);
    osc.stop(now + 0.58);
  }
}

export function triggerSfx(id: SfxId, step = 0): void {
  const settings = getAudioSettings();
  if (settings.muted || settings.sfxVolume <= 0) return;

  const bus = ensureAudioBus();
  if (!bus) return;
  if (bus.ctx.state === 'suspended') {
    void bus.ctx.resume().catch(() => {});
  }

  // Mix protection cooldown against rapid multi-trigger clipping
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const prevMs = lastPlayTime.get(id) ?? -999;
  const minCooldown = id === 'click' || id === 'stat_up' ? 32 : 65;
  if (nowMs - prevMs < minCooldown) return;
  lastPlayTime.set(id, nowMs);

  const semitoneRate = 2 ** (Math.max(-6, Math.min(16, step)) / 12);

  switch (id) {
    case 'click': {
      playPlinkSound(bus, plinkClick, 0.65, 1, step);
      break;
    }
    case 'stat_up': {
      playPlinkSound(bus, plinkComboChain, 0.72, semitoneRate, step);
      playZzfxPreset(bus, ZZFX_PRESETS.statTick, 0.25, semitoneRate);
      break;
    }
    case 'great': {
      playPlinkSound(bus, plinkCrit, 0.65, 1, step);
      playZzfxPreset(bus, ZZFX_PRESETS.greatSparkle, 0.45, 1);
      playWav(bus, 'sparkle', 0.55);
      break;
    }
    case 'combo': {
      playZzfxPreset(bus, ZZFX_PRESETS.comboFanfare, 0.52, 1);
      if (!playWav(bus, 'fanfare', 0.72)) {
        playPlinkSound(bus, plinkVictory, 0.68, 1, step);
      }
      break;
    }
    case 'cash': {
      const hadCash = playWav(bus, 'cashRegister', 0.75);
      playWav(bus, 'coinDrop', 0.45);
      if (!hadCash) {
        playPlinkSound(bus, plinkKaChing, 0.75, 1, step);
      }
      break;
    }
    case 'round_bell': {
      if (!playWav(bus, 'roundBell', 0.8)) {
        playPlinkSound(bus, plinkRoundStart, 0.72, 1, step);
      }
      playRoundBellSynth(bus);
      break;
    }
    case 'airhorn': {
      playAirhornSynth(bus);
      break;
    }
    case 'scratch': {
      playScratchSynth(bus);
      playWav(bus, 'scratch', 0.45);
      break;
    }
    case 'crowd_pop': {
      const hadPop = playWav(bus, 'crowdPop', 0.75);
      playWav(bus, 'sub808Short', 0.55);
      if (!hadPop) {
        playCrowdCheerSynth(bus, false);
      }
      break;
    }
    case 'crowd_roar': {
      const hadRoar = playWav(bus, 'crowdRoar', 0.85);
      playWav(bus, 'boomHit', 0.6);
      playWav(bus, 'popper', 0.6);
      if (!hadRoar) {
        playCrowdCheerSynth(bus, true);
      }
      break;
    }
    case 'choke': {
      const hadDeflate = playWav(bus, 'deflate', 0.8);
      playChokeSynth(bus);
      if (!hadDeflate) {
        playPlinkSound(bus, plinkLose, 0.6, 1, step);
      }
      break;
    }
    case 'crowd_boo': {
      playCrowdBooSynth(bus);
      playWav(bus, 'error', 0.42);
      break;
    }
    case 'trophy': {
      playZzfxPreset(bus, ZZFX_PRESETS.trophyBurst, 0.55, 1);
      playWav(bus, 'fanfare', 0.78);
      playWav(bus, 'popper', 0.7);
      if (!playWav(bus, 'crowdRoar', 0.75)) {
        playPlinkSound(bus, plinkVictory, 0.75, 1, step);
      }
      break;
    }
    case 'level_up': {
      playPlinkSound(bus, plinkLevelUp, 0.72, 1, step);
      playZzfxPreset(bus, ZZFX_PRESETS.levelUpArp, 0.45, 1);
      break;
    }
  }
}

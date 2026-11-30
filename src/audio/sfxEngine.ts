import { SFX_FILES, assetUrl } from '@/assets/palettes';
import type { SfxId } from '@/types/media';
import { duckMusic, getAudioBus, getAudioSettings, isAudioMuted, type AudioBus } from './context';

type SfxFileKey = keyof typeof SFX_FILES;
type Cue = SfxId | 'host_call' | 'round_start' | 'time_call' | 'punchline' | 'heavy_punchline';

const wavCache = new Map<SfxFileKey, AudioBuffer>();
const wavLoading = new Map<SfxFileKey, Promise<void>>();
const lastPlayTime = new Map<Cue, number>();

function playChime(
  bus: AudioBus,
  notes: readonly number[],
  level: number,
  rate = 1,
  duration = 0.18,
): void {
  const now = bus.ctx.currentTime;
  for (const [index, note] of notes.entries()) {
    const time = now + index * duration * 0.46;
    const oscillator = bus.ctx.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.value = note * rate;
    const gain = bus.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    oscillator.connect(gain).connect(bus.sfxGain);
    oscillator.start(time);
    oscillator.stop(time + duration);
  }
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

/** Cache short, offline one-shots after the shared context has been unlocked. */
export function preloadSfxAssets(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const files: SfxFileKey[] = [
    'boomHit', 'cashRegister', 'click', 'coinDrop', 'crowdPop', 'crowdRoar',
    'deflate', 'error', 'fanfare', 'popper', 'roundBell', 'scratch', 'sparkle',
  ];
  for (const key of files) {
    void fetchWavBuffer(bus, key);
  }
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

function playBoomSynth(bus: AudioBus): void {
  const now = bus.ctx.currentTime;
  const osc = bus.ctx.createOscillator();
  const gain = bus.ctx.createGain();
  osc.frequency.setValueAtTime(138, now);
  osc.frequency.exponentialRampToValueAtTime(43, now + 0.14);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.49, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
  osc.connect(gain).connect(bus.sfxGain);
  osc.start(now);
  osc.stop(now + 0.43);
}

export function triggerSfx(id: Cue, step = 0): void {
  const bus = getAudioBus();
  if (!bus || isAudioMuted() || getAudioSettings().sfxVolume <= 0) return;

  // Mix protection cooldown against rapid multi-trigger clipping
  const now = bus.ctx.currentTime;
  const prev = lastPlayTime.get(id) ?? -1;
  const minCooldown = id === 'click' || id === 'stat_up' ? 0.032 : 0.065;
  if (now - prev < minCooldown) return;
  lastPlayTime.set(id, now);

  const semitoneRate = 2 ** (Math.max(-6, Math.min(16, step)) / 12);

  switch (id) {
    case 'click': {
      if (!playWav(bus, 'click', 0.55)) playChime(bus, [680], 0.15, 1, 0.037);
      break;
    }
    case 'stat_up': {
      playChime(bus, [523, 784], 0.23, semitoneRate, 0.1);
      break;
    }
    case 'great': {
      playChime(bus, [587, 784, 1175], 0.22);
      playWav(bus, 'sparkle', 0.55);
      break;
    }
    case 'combo': {
      if (!playWav(bus, 'fanfare', 0.72)) {
        playChime(bus, [392, 523, 659, 784], 0.24, 1, 0.22);
      }
      break;
    }
    case 'cash': {
      const hadCash = playWav(bus, 'cashRegister', 0.75);
      playWav(bus, 'coinDrop', 0.45);
      if (!hadCash) {
        playChime(bus, [1047, 1568], 0.23, 1, 0.13);
      }
      break;
    }
    case 'round_start':
    case 'round_bell': {
      if (id === 'round_start') duckMusic(0.52);
      playWav(bus, 'roundBell', 0.53);
      playRoundBellSynth(bus);
      break;
    }
    case 'host_call': {
      duckMusic(0.57);
      playChime(bus, [440, 588], 0.25, 1, 0.19);
      break;
    }
    case 'time_call': {
      duckMusic(0.72);
      playAirhornSynth(bus);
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
    case 'punchline':
    case 'heavy_punchline':
    case 'crowd_pop':
    case 'crowd_roar': {
      const big = id === 'heavy_punchline' || id === 'crowd_roar';
      const punchline = id === 'punchline' || id === 'heavy_punchline';
      if (punchline) {
        duckMusic(big ? 0.85 : 0.48);
        if (!playWav(bus, 'boomHit', big ? 0.86 : 0.65)) playBoomSynth(bus);
      }
      if (!playWav(bus, big ? 'crowdRoar' : 'crowdPop', big ? 0.73 : 0.61)) {
        playCrowdCheerSynth(bus, big);
      }
      break;
    }
    case 'choke': {
      const hadDeflate = playWav(bus, 'deflate', 0.8);
      playChokeSynth(bus);
      if (!hadDeflate) {
        playChime(bus, [349, 185], 0.16);
      }
      break;
    }
    case 'crowd_boo': {
      playCrowdBooSynth(bus);
      playWav(bus, 'error', 0.42);
      break;
    }
    case 'trophy': {
      playChime(bus, [392, 523, 659, 784, 1047], 0.28, 1, 0.25);
      playWav(bus, 'fanfare', 0.45);
      playWav(bus, 'popper', 0.33);
      if (!playWav(bus, 'crowdRoar', 0.45)) playCrowdCheerSynth(bus, true);
      break;
    }
    case 'level_up': {
      playChime(bus, [440, 554, 659, 880], 0.22);
      break;
    }
  }
}

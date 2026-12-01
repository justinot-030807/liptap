import type { BeatStyle, VenueDef } from '@/types/game';
import type { AudioBus } from './context';

export type MusicScreen = 'title' | 'studio' | 'prebattle';
type ExtendedBeatStyle = BeatStyle | 'lo_fi' | 'title' | 'prebattle';
type Venue = VenueDef['backdrop'];

export const CROSSFADE_SECONDS = 0.4;

export interface BeatLoop {
  style: ExtendedBeatStyle;
  bpm: number;
  venue?: Venue;
}

export const SCREEN_LOOPS: Record<MusicScreen, BeatLoop> = {
  title: { style: 'title', bpm: 96 },
  studio: { style: 'lo_fi', bpm: 78 },
  prebattle: { style: 'prebattle', bpm: 86 },
};

const VENUE_MIXES = {
  court: { transpose: 0, cutoff: 1550, accent: [3, 11], accentPitch: 420 },
  bar: { transpose: 2, cutoff: 1080, accent: [7, 15], accentPitch: 610 },
  club: { transpose: -2, cutoff: 2150, accent: [2, 6, 10, 14], accentPitch: 275 },
  tent: { transpose: 3, cutoff: 1750, accent: [5, 13], accentPitch: 320 },
  dome: { transpose: -3, cutoff: 1380, accent: [0, 7, 14], accentPitch: 185 },
  arena: { transpose: -5, cutoff: 1820, accent: [0, 3, 6, 11], accentPitch: 150 },
} as const satisfies Record<Venue, { transpose: number; cutoff: number; accent: readonly number[]; accentPitch: number }>;

const TITLE_MELODY = [
  [0, 523.25], [2, 659.25], [5, 783.99], [8, 659.25], [11, 587.33], [14, 523.25],
  [16, 440], [19, 523.25], [22, 659.25], [26, 587.33], [29, 392],
] as const;

interface StylePattern {
  swing: number;
  kicks: readonly number[];
  snares: readonly number[];
  hats: readonly number[];
  hatRolls: readonly number[];
  bassNotes: readonly (number | null)[];
  chordSteps: readonly number[];
  chordNotes: readonly number[][];
  use808: boolean;
  crackleGain: number;
}

const PATTERNS: Record<ExtendedBeatStyle, StylePattern> = {
  boom_bap: {
    swing: 0.14,
    kicks: [1, 0, 0, 0.5, 0, 0, 0, 0.7, 1, 0, 0.9, 0, 0, 0, 0.4, 0],
    snares: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.3],
    hats: [1, 0, 0.7, 0, 1, 0, 0.7, 0, 1, 0, 0.7, 0, 1, 0, 0.7, 0.4],
    hatRolls: [],
    bassNotes: [55, null, null, 55, null, null, 65.41, null, 55, null, 73.42, null, 65.41, null, 49, null],
    chordSteps: [0, 6, 10],
    chordNotes: [
      [220, 261.63, 329.63, 392], // Am7
      [196, 246.94, 293.66, 349.23], // G6/F
      [174.61, 220, 261.63, 329.63], // Fmaj7
    ],
    use808: false,
    crackleGain: 0.018,
  },
  title: {
    swing: 0.08,
    kicks: [1, 0, 0.7, 0, 0, 0, 0.8, 0, 1, 0, 0.8, 0, 0, 0.5, 0, 0],
    snares: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hats: [1, 0.5, 0.8, 0.5, 1, 0.5, 0.8, 0.5, 1, 0.5, 0.8, 0.5, 1, 0.5, 0.9, 0.6],
    hatRolls: [],
    bassNotes: [65.41, null, null, 65.41, null, null, 98, null, 55, null, null, null, 73.42, null, 49, null],
    chordSteps: [0, 8, 12],
    chordNotes: [
      [261.63, 329.63, 392, 493.88],
      [220, 261.63, 329.63, 392],
      [196, 246.94, 293.66, 349.23],
    ],
    use808: false,
    crackleGain: 0.014,
  },
  prebattle: {
    swing: 0.05,
    kicks: [0.76, 0, 0, 0.42, 0, 0, 0, 0, 0.8, 0, 0, 0.55, 0, 0, 0, 0],
    snares: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.56, 0, 0, 0.19],
    hats: [0, 0, 0.33, 0, 0, 0.24, 0, 0.32, 0, 0, 0.34, 0, 0, 0, 0.36, 0.28],
    hatRolls: [],
    bassNotes: [55, null, null, null, null, null, 58.27, null, 55, null, null, null, null, null, 41.2, null],
    chordSteps: [0, 9, 14],
    chordNotes: [[110, 130.81, 164.81], [116.54, 146.83], [164.81, 174.61]],
    use808: true,
    crackleGain: 0.009,
  },
  jazz_rap: {
    swing: 0.16,
    kicks: [1, 0, 0, 0, 0, 0, 0.6, 0, 0, 0.8, 1, 0, 0, 0, 0, 0.5],
    snares: [0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0.35, 0],
    hats: [0.9, 0, 0.65, 0, 0.85, 0, 0.65, 0, 0.9, 0, 0.65, 0, 0.85, 0, 0.65, 0],
    hatRolls: [],
    bassNotes: [58.27, null, null, 73.42, null, null, 87.31, null, 65.41, null, 82.41, null, 73.42, null, 58.27, null],
    chordSteps: [0, 6, 12],
    chordNotes: [
      [233.08, 277.18, 349.23, 415.3], // Bbm7
      [196, 246.94, 293.66, 349.23],
      [261.63, 311.13, 392, 466.16],
    ],
    use808: false,
    crackleGain: 0.022,
  },
  lo_fi: {
    swing: 0.18,
    kicks: [1, 0, 0, 0, 0, 0, 0.6, 0, 0.8, 0, 0, 0, 0, 0, 0.5, 0],
    snares: [0, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0, 0, 0.85, 0, 0, 0],
    hats: [0.7, 0, 0.45, 0, 0.7, 0, 0.45, 0, 0.7, 0, 0.45, 0, 0.7, 0, 0.45, 0],
    hatRolls: [],
    bassNotes: [55, null, null, null, null, null, 65.41, null, 49, null, null, null, 61.74, null, null, null],
    chordSteps: [0, 8],
    chordNotes: [
      [220, 261.63, 329.63, 392],
      [196, 246.94, 293.66, 369.99],
    ],
    use808: false,
    crackleGain: 0.028,
  },
  trap: {
    swing: 0,
    kicks: [1, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 0.9, 0, 0, 0, 0.6, 0],
    snares: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    hats: [0.9, 0.5, 0.8, 0.5, 0.9, 0.5, 0.8, 0.5, 0.9, 0.5, 0.8, 0.5, 0.9, 0.5, 0.8, 0.6],
    hatRolls: [6, 14, 15],
    bassNotes: [46.25, null, null, null, null, null, 46.25, null, null, null, 51.91, null, null, null, 41.2, null],
    chordSteps: [0, 10],
    chordNotes: [
      [277.18, 329.63, 415.3], // C#m
      [246.94, 293.66, 369.99],
    ],
    use808: true,
    crackleGain: 0.004,
  },
  drill: {
    swing: 0,
    kicks: [1, 0, 0, 0.75, 0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0, 0.7, 0],
    snares: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.85, 0],
    hats: [0.85, 0, 0.7, 0.9, 0, 0.6, 0.85, 0, 0.7, 0.9, 0, 0.6, 0.85, 0.5, 0.8, 0.6],
    hatRolls: [3, 9, 13],
    bassNotes: [41.2, null, null, 51.91, null, null, 41.2, null, null, null, 48.99, null, null, null, 61.74, null],
    chordSteps: [0, 12],
    chordNotes: [
      [246.94, 293.66, 369.99], // Bm
      [220, 261.63, 329.63],
    ],
    use808: true,
    crackleGain: 0.004,
  },
  acapella: {
    swing: 0,
    kicks: [],
    snares: [],
    hats: [],
    hatRolls: [],
    bassNotes: [],
    chordSteps: [],
    chordNotes: [],
    use808: false,
    crackleGain: 0,
  },
};

export class LookaheadBeatSequencer {
  private timerId: number | null = null;
  private beatTimeoutIds = new Set<number>();
  private stepIndex = 0;
  private nextStepTime = 0;
  private vinyl: { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } | null = null;
  private output: GainNode | null = null;
  private fadeOutTimer: number | null = null;
  private fadeStartedAt = 0;

  constructor(
    private readonly loop: BeatLoop,
    private onBeat?: (beatIndex: number) => void,
    private beatCount = 0,
  ) {}

  get nextBeat(): number {
    return this.beatCount;
  }

  start(bus: AudioBus | null): void {
    if (typeof window === 'undefined') return;
    const { style, bpm } = this.loop;
    if (!bus || style === 'acapella' || bpm <= 0) {
      if (!this.onBeat) return;
      this.onBeat(this.beatCount++);
      this.timerId = window.setInterval(() => this.onBeat?.(this.beatCount++), 60000 / (bpm || 80));
      return;
    }

    const now = bus.ctx.currentTime;
    this.fadeStartedAt = now;
    this.output = bus.ctx.createGain();
    this.output.gain.setValueAtTime(0, now);
    this.output.gain.linearRampToValueAtTime(1, now + CROSSFADE_SECONDS);
    this.output.connect(bus.musicDuck);
    this.nextStepTime = now + 0.025;
    this.startVinylBed(bus, this.output, PATTERNS[style].crackleGain);
    this.scheduler(bus, this.output);
    this.timerId = window.setInterval(() => {
      if (this.output) this.scheduler(bus, this.output);
    }, 25);
  }

  stop(fade: boolean): void {
    this.onBeat = undefined;
    if (typeof window === 'undefined') return;
    for (const id of this.beatTimeoutIds) window.clearTimeout(id);
    this.beatTimeoutIds.clear();
    if (this.timerId !== null) window.clearInterval(this.timerId);
    this.timerId = null;
    if (fade && this.output && this.fadeOutTimer === null) {
      fadeOut(this.output, this.fadeStartedAt);
      this.fadeOutTimer = window.setTimeout(() => this.stop(false), CROSSFADE_SECONDS * 1000);
      return;
    }
    if (this.fadeOutTimer !== null) window.clearTimeout(this.fadeOutTimer);
    this.vinyl?.source.stop();
    this.vinyl?.source.disconnect();
    this.vinyl?.filter.disconnect();
    this.vinyl?.gain.disconnect();
    this.output?.disconnect();
    this.vinyl = null;
    this.output = null;
  }

  private get stepDuration(): number {
    return 60 / Math.max(60, Math.min(180, this.loop.bpm)) / 4;
  }

  private startVinylBed(bus: AudioBus, output: GainNode, level: number): void {
    if (!level) return;
    const source = bus.ctx.createBufferSource();
    source.buffer = bus.pinkNoiseBuffer;
    source.loop = true;
    const filter = bus.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    filter.Q.value = 0.8;
    const gain = bus.ctx.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(output);
    source.start();
    this.vinyl = { source, filter, gain };
  }

  private scheduler(bus: AudioBus, output: GainNode): void {
    const now = bus.ctx.currentTime;
    const sixteenthDur = this.stepDuration;
    const pattern = PATTERNS[this.loop.style];
    // Skip stale notes after timer throttling instead of firing a stack of past beats.
    const missed = Math.max(0, Math.ceil((now - this.nextStepTime) / sixteenthDur));
    this.beatCount += Math.ceil((this.stepIndex + missed) / 4) - Math.ceil(this.stepIndex / 4);
    this.stepIndex += missed;
    this.nextStepTime += missed * sixteenthDur;

    while (this.nextStepTime < now + 0.12) {
      const step = this.stepIndex % 16;
      const swingDelay = step % 2 === 1 ? sixteenthDur * pattern.swing : 0;
      const playAt = this.nextStepTime + swingDelay;

      this.scheduleStep(bus, output, pattern, step, playAt, sixteenthDur);

      if (step % 4 === 0 && this.onBeat && typeof window !== 'undefined') {
        const beatNumber = this.beatCount++;
        const delayMs = Math.max(0, Math.round((playAt - bus.ctx.currentTime) * 1000));
        const tid = window.setTimeout(() => {
          this.beatTimeoutIds.delete(tid);
          this.onBeat?.(beatNumber);
        }, delayMs);
        this.beatTimeoutIds.add(tid);
      }

      this.nextStepTime += sixteenthDur;
      this.stepIndex += 1;
    }
  }

  private scheduleStep(
    bus: AudioBus,
    output: GainNode,
    pattern: StylePattern,
    step: number,
    time: number,
    stepDur: number,
  ): void {
    const kickVel = pattern.kicks[step] ?? 0;
    if (kickVel > 0) {
      this.triggerKick(bus, output, time, kickVel, pattern.use808);
    }

    const snareVel = pattern.snares[step] ?? 0;
    if (snareVel > 0) {
      this.triggerSnare(bus, output, time, snareVel, pattern.use808);
    }

    const hatVel = pattern.hats[step] ?? 0;
    if (hatVel > 0) {
      if (pattern.hatRolls.includes(step)) {
        this.triggerHat(bus, output, time, hatVel * 0.85, 0.03);
        this.triggerHat(bus, output, time + stepDur * 0.33, hatVel * 0.7, 0.025);
        this.triggerHat(bus, output, time + stepDur * 0.66, hatVel * 0.9, 0.028);
      } else {
        this.triggerHat(bus, output, time, hatVel, 0.045);
      }
    }

    const mix = this.loop.venue ? VENUE_MIXES[this.loop.venue] : undefined;
    const pitch = mix ? 2 ** (mix.transpose / 12) : 1;
    const bassFreq = pattern.bassNotes[step];
    if (bassFreq) {
      this.triggerBass(bus, output, time, bassFreq * pitch, pattern.use808 ? stepDur * 3.4 : stepDur * 2.1, pattern.use808);
    }

    const chordIdx = pattern.chordSteps.indexOf(step);
    if (chordIdx !== -1) {
      const chord = pattern.chordNotes[chordIdx]!;
      this.triggerRhodesStab(bus, output, time, chord, stepDur * 3.8, pitch, mix?.cutoff ?? 1650);
    }

    if (mix && (mix.accent as readonly number[]).includes(step)) {
      this.triggerPluck(bus, output, time, mix.accentPitch, 0.035, 0.12);
    }
    if (this.loop.style === 'title') {
      const note = TITLE_MELODY.find(([index]) => index === this.stepIndex % 32);
      if (note) this.triggerPluck(bus, output, time, note[1], 0.09, stepDur * 1.8);
    }
  }

  private triggerKick(bus: AudioBus, output: GainNode, time: number, vel: number, is808: boolean): void {
    const osc = bus.ctx.createOscillator();
    const gain = bus.ctx.createGain();
    const shaper = bus.ctx.createWaveShaper();
    shaper.curve = bus.saturationCurve;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(is808 ? 135 : 155, time);
    osc.frequency.exponentialRampToValueAtTime(is808 ? 42 : 47, time + 0.085);

    const peak = 0.62 * vel;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + (is808 ? 0.36 : 0.19));

    osc.connect(shaper).connect(gain).connect(output);
    osc.start(time);
    osc.stop(time + (is808 ? 0.38 : 0.21));
  }

  private triggerSnare(bus: AudioBus, output: GainNode, time: number, vel: number, crispClap: boolean): void {
    // Noise snap
    const noise = bus.ctx.createBufferSource();
    noise.buffer = bus.noiseBuffer;

    const filter = bus.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(crispClap ? 2100 : 1750, time);
    filter.Q.value = crispClap ? 1.1 : 0.8;

    const noiseGain = bus.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.32 * vel, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + (crispClap ? 0.16 : 0.13));

    noise.connect(filter).connect(noiseGain).connect(output);
    noise.start(time);
    noise.stop(time + 0.18);

    // Body thump
    const body = bus.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(crispClap ? 220 : 185, time);
    body.frequency.exponentialRampToValueAtTime(95, time + 0.07);

    const bodyGain = bus.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.24 * vel, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

    body.connect(bodyGain).connect(output);
    body.start(time);
    body.stop(time + 0.1);
  }

  private triggerHat(bus: AudioBus, output: GainNode, time: number, vel: number, dur: number): void {
    const noise = bus.ctx.createBufferSource();
    noise.buffer = bus.noiseBuffer;

    const hp = bus.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7400, time);

    const gain = bus.ctx.createGain();
    gain.gain.setValueAtTime(0.11 * vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    noise.connect(hp).connect(gain).connect(output);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  }

  private triggerBass(
    bus: AudioBus,
    output: GainNode,
    time: number,
    freq: number,
    dur: number,
    is808: boolean,
  ): void {
    const osc = bus.ctx.createOscillator();
    osc.type = is808 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    if (is808 && this.loop.style === 'drill') {
      // Iconic UK/Pinoy drill 808 slide tail
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, time + dur * 0.6);
    }

    const lp = bus.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(is808 ? 220 : 420, time);

    const gain = bus.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(is808 ? 0.34 : 0.25, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp).connect(gain).connect(output);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerRhodesStab(
    bus: AudioBus,
    output: GainNode,
    time: number,
    freqs: readonly number[],
    dur: number,
    pitch: number,
    cutoff: number,
  ): void {
    const lp = bus.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, time);
    lp.frequency.exponentialRampToValueAtTime(cutoff * 0.38, time + dur);

    const gain = bus.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.09, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    lp.connect(gain).connect(output);

    for (const f of freqs) {
      const osc = bus.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * pitch, time);
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }
  }

  private triggerPluck(bus: AudioBus, output: GainNode, time: number, hz: number, level: number, duration: number): void {
    const oscillator = bus.ctx.createOscillator();
    const gain = bus.ctx.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = hz;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    oscillator.connect(gain).connect(output);
    oscillator.start(time);
    oscillator.stop(time + duration);
  }
}

export function fadeOut(output: GainNode, fadeStartedAt: number): void {
  const now = output.context.currentTime;
  const level = Math.max(0, Math.min(1, (now - fadeStartedAt) / CROSSFADE_SECONDS));
  output.gain.cancelScheduledValues(now);
  output.gain.setValueAtTime(level, now);
  output.gain.linearRampToValueAtTime(0, now + CROSSFADE_SECONDS);
}

export function playMusicPreview(bus: AudioBus): void {
  const now = bus.ctx.currentTime;
  for (const [step, hz] of TITLE_MELODY.slice(0, 5)) {
    const start = now + step * 0.105;
    const oscillator = bus.ctx.createOscillator();
    const gain = bus.ctx.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = hz;
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.21, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
    oscillator.connect(gain).connect(bus.musicGain);
    oscillator.start(start);
    oscillator.stop(start + 0.23);
  }
}

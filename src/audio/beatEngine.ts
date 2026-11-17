import type { BeatStyle } from '@/types/game';
import { ensureAudioBus, type AudioBus } from './context';

type ExtendedBeatStyle = BeatStyle | 'old_school' | 'lo_fi';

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
  old_school: {
    swing: 0.08,
    kicks: [1, 0, 0.7, 0, 0, 0, 0.8, 0, 1, 0, 0.8, 0, 0, 0.5, 0, 0],
    snares: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hats: [1, 0.5, 0.8, 0.5, 1, 0.5, 0.8, 0.5, 1, 0.5, 0.8, 0.5, 1, 0.5, 0.9, 0.6],
    hatRolls: [],
    bassNotes: [65.41, null, 130.81, null, 65.41, null, 98, null, 73.42, null, 146.83, null, 82.41, null, 98, null],
    chordSteps: [0, 8],
    chordNotes: [
      [261.63, 311.13, 392, 466.16], // Cm7
      [233.08, 293.66, 349.23, 415.3], // Bb7
    ],
    use808: false,
    crackleGain: 0.014,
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
  private running = false;
  private style: ExtendedBeatStyle = 'boom_bap';
  private bpm = 90;
  private onBeat?: (beatIndex: number) => void;
  private stepIndex = 0;
  private beatCount = 0;
  private nextStepTime = 0;
  private vinylSource: AudioBufferSourceNode | null = null;
  private vinylGain: GainNode | null = null;
  private acapellaFallbackTimer: number | null = null;

  start(style: BeatStyle | string, bpm: number, onBeat?: (beatIndex: number) => void): void {
    this.stop();

    const normalized: ExtendedBeatStyle =
      style in PATTERNS ? (style as ExtendedBeatStyle) : 'boom_bap';
    this.style = normalized;
    this.bpm = bpm;
    this.onBeat = onBeat;
    this.stepIndex = 0;
    this.beatCount = 0;
    this.running = true;

    const bus = ensureAudioBus();
    if (!bus) {
      // Fallback visual beat pulse when Web Audio is unavailable (jsdom/SSR)
      if (typeof window !== 'undefined' && onBeat) {
        const pulseBpm = bpm > 0 ? bpm : 82;
        const ms = Math.max(250, Math.round(60000 / pulseBpm));
        onBeat(0);
        this.acapellaFallbackTimer = window.setInterval(() => {
          if (!this.running) return;
          this.beatCount += 1;
          this.onBeat?.(this.beatCount);
        }, ms);
      }
      return;
    }

    if (normalized === 'acapella' || bpm <= 0) {
      this.startRoomAmbience(bus);
      if (typeof window !== 'undefined' && onBeat) {
        onBeat(0);
        this.acapellaFallbackTimer = window.setInterval(() => {
          if (!this.running) return;
          this.beatCount += 1;
          this.onBeat?.(this.beatCount);
        }, 750);
      }
      return;
    }

    const pattern = PATTERNS[normalized];
    if (pattern.crackleGain > 0) {
      this.startVinylBed(bus, pattern.crackleGain);
    }

    this.nextStepTime = bus.ctx.currentTime + 0.04;
    if (typeof window !== 'undefined') {
      this.timerId = window.setInterval(() => this.scheduler(bus), 25);
    }
  }

  stop(): void {
    this.running = false;
    if (typeof window !== 'undefined') {
      if (this.timerId !== null) {
        window.clearInterval(this.timerId);
        this.timerId = null;
      }
      if (this.acapellaFallbackTimer !== null) {
        window.clearInterval(this.acapellaFallbackTimer);
        this.acapellaFallbackTimer = null;
      }
      for (const tid of this.beatTimeoutIds) {
        window.clearTimeout(tid);
      }
    }
    this.beatTimeoutIds.clear();

    if (this.vinylSource) {
      try {
        this.vinylSource.stop();
        this.vinylSource.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
      this.vinylSource = null;
    }
    if (this.vinylGain) {
      this.vinylGain.disconnect();
      this.vinylGain = null;
    }
  }

  private startVinylBed(bus: AudioBus, level: number): void {
    const src = bus.ctx.createBufferSource();
    src.buffer = bus.pinkNoiseBuffer;
    src.loop = true;

    const hp = bus.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 3400;
    hp.Q.value = 0.8;

    const gain = bus.ctx.createGain();
    gain.gain.value = level;

    src.connect(hp).connect(gain).connect(bus.musicGain);
    src.start();
    this.vinylSource = src;
    this.vinylGain = gain;
  }

  private startRoomAmbience(bus: AudioBus): void {
    const src = bus.ctx.createBufferSource();
    src.buffer = bus.pinkNoiseBuffer;
    src.loop = true;

    const bp = bus.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 380;
    bp.Q.value = 0.7;

    const gain = bus.ctx.createGain();
    gain.gain.value = 0.045;

    src.connect(bp).connect(gain).connect(bus.musicGain);
    src.start();
    this.vinylSource = src;
    this.vinylGain = gain;
  }

  private scheduler(bus: AudioBus): void {
    if (!this.running) return;
    const lookaheadSec = 0.12;
    const safeBpm = Math.max(60, Math.min(180, this.bpm || 90));
    const sixteenthDur = 60 / safeBpm / 4;
    const pattern = PATTERNS[this.style];

    while (this.nextStepTime < bus.ctx.currentTime + lookaheadSec) {
      const step = this.stepIndex % 16;
      const swingDelay = step % 2 === 1 ? sixteenthDur * pattern.swing : 0;
      const playAt = this.nextStepTime + swingDelay;

      this.scheduleStep(bus, pattern, step, playAt, sixteenthDur);

      if (step % 4 === 0 && this.onBeat && typeof window !== 'undefined') {
        const beatNumber = this.beatCount++;
        const delayMs = Math.max(0, Math.round((playAt - bus.ctx.currentTime) * 1000));
        const cb = this.onBeat;
        const tid = window.setTimeout(() => {
          this.beatTimeoutIds.delete(tid);
          if (this.running) cb(beatNumber);
        }, delayMs);
        this.beatTimeoutIds.add(tid);
      }

      this.nextStepTime += sixteenthDur;
      this.stepIndex += 1;
    }
  }

  private scheduleStep(
    bus: AudioBus,
    pattern: StylePattern,
    step: number,
    time: number,
    stepDur: number,
  ): void {
    const kickVel = pattern.kicks[step] ?? 0;
    if (kickVel > 0) {
      this.triggerKick(bus, time, kickVel, pattern.use808);
    }

    const snareVel = pattern.snares[step] ?? 0;
    if (snareVel > 0) {
      this.triggerSnare(bus, time, snareVel, pattern.use808);
    }

    const hatVel = pattern.hats[step] ?? 0;
    if (hatVel > 0) {
      if (pattern.hatRolls.includes(step)) {
        this.triggerHat(bus, time, hatVel * 0.85, 0.03);
        this.triggerHat(bus, time + stepDur * 0.33, hatVel * 0.7, 0.025);
        this.triggerHat(bus, time + stepDur * 0.66, hatVel * 0.9, 0.028);
      } else {
        this.triggerHat(bus, time, hatVel, 0.045);
      }
    }

    const bassFreq = pattern.bassNotes[step];
    if (bassFreq) {
      this.triggerBass(bus, time, bassFreq, pattern.use808 ? stepDur * 3.4 : stepDur * 2.1, pattern.use808);
    }

    const chordIdx = pattern.chordSteps.indexOf(step);
    if (chordIdx !== -1) {
      const chord = pattern.chordNotes[chordIdx % pattern.chordNotes.length];
      if (chord) {
        this.triggerRhodesStab(bus, time, chord, stepDur * 3.8);
      }
    }
  }

  private triggerKick(bus: AudioBus, time: number, vel: number, is808: boolean): void {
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

    osc.connect(shaper).connect(gain).connect(bus.musicGain);
    osc.start(time);
    osc.stop(time + (is808 ? 0.38 : 0.21));
  }

  private triggerSnare(bus: AudioBus, time: number, vel: number, crispClap: boolean): void {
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

    noise.connect(filter).connect(noiseGain).connect(bus.musicGain);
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

    body.connect(bodyGain).connect(bus.musicGain);
    body.start(time);
    body.stop(time + 0.1);
  }

  private triggerHat(bus: AudioBus, time: number, vel: number, dur: number): void {
    const noise = bus.ctx.createBufferSource();
    noise.buffer = bus.noiseBuffer;

    const hp = bus.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7400, time);

    const gain = bus.ctx.createGain();
    gain.gain.setValueAtTime(0.11 * vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    noise.connect(hp).connect(gain).connect(bus.musicGain);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  }

  private triggerBass(
    bus: AudioBus,
    time: number,
    freq: number,
    dur: number,
    is808: boolean,
  ): void {
    const osc = bus.ctx.createOscillator();
    osc.type = is808 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    if (is808 && this.style === 'drill') {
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

    osc.connect(lp).connect(gain).connect(bus.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerRhodesStab(
    bus: AudioBus,
    time: number,
    freqs: readonly number[],
    dur: number,
  ): void {
    const lp = bus.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1650, time);
    lp.frequency.exponentialRampToValueAtTime(620, time + dur);

    const gain = bus.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.09, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    lp.connect(gain).connect(bus.musicGain);

    for (const f of freqs) {
      const osc = bus.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }
  }
}

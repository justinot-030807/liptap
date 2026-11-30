import { createRng, hashSeed } from '@/lib/rng';
import type { VenueDef } from '@/types/game';
import { CROSSFADE_SECONDS, fadeOut } from './beatEngine';
import type { AudioBus } from './context';

type Venue = VenueDef['backdrop'];
type Room = 'court' | 'bar' | 'arena';

const VENUE_ROOMS: Record<Venue, Room> = {
  court: 'court',
  bar: 'bar',
  club: 'bar',
  tent: 'arena',
  dome: 'arena',
  arena: 'arena',
};

const ROOMS = {
  court: { body: 330, voices: 850, wet: 0.1, decay: 0.45 },
  bar: { body: 420, voices: 1280, wet: 0.25, decay: 1.1 },
  arena: { body: 510, voices: 1560, wet: 0.85, decay: 3.1 },
} as const;

const ROOM_SAMPLE_RATE = 16000;
const TAU = 2 * Math.PI;

function createDetails(ctx: BaseAudioContext, room: 'court' | 'bar'): AudioBuffer {
  const seconds = room === 'court' ? 16 : 11;
  const buffer = ctx.createBuffer(1, ROOM_SAMPLE_RATE * seconds, ROOM_SAMPLE_RATE);
  const data = buffer.getChannelData(0);
  const rng = createRng(hashSeed(`ambience:${room}`));
  const layer = (start: number, duration: number, sample: (t: number) => number) => {
    const first = Math.floor(start * ROOM_SAMPLE_RATE);
    const frames = Math.floor(duration * ROOM_SAMPLE_RATE);
    for (let i = 0; i < frames && first + i < data.length; i++) {
      data[first + i] = data[first + i]! + sample(i / ROOM_SAMPLE_RATE);
    }
  };

  if (room === 'court') {
    for (let start = 0.18; start < seconds - 0.6; start += rng.float(0.85, 1.65)) {
      const pitch = rng.float(3150, 4250);
      const level = rng.float(0.009, 0.018);
      for (let chirp = 0; chirp < 4; chirp++) {
        layer(start + chirp * 0.078, 0.047, (t) =>
          level * Math.sin(TAU * (pitch * t + 4600 * t * t)) * Math.sin(Math.PI * t / 0.047) ** 2);
      }
    }
    // A distant engine approaches, drops in pitch, and recedes.
    layer(5, 5.8, (t) => {
      const phase = TAU * (86 * t - 1.25 * t * t);
      const pulse = 0.63 + 0.37 * Math.sin(TAU * 21 * t);
      const body = Math.sin(phase) * 0.45 + Math.sin(phase * 2) * 0.35 + Math.sin(phase * 3) * 0.2;
      return 0.068 * Math.sin(Math.PI * t / 5.8) ** 4 * pulse * body;
    });
  } else {
    for (let start = 0.55; start < seconds - 0.5; start += rng.float(1.35, 2.4)) {
      const pitch = rng.float(1380, 1900);
      const level = rng.float(0.023, 0.046);
      layer(start, 0.37, (t) =>
        level * Math.min(1, t * 550) * Math.exp(-19 * t) *
        (Math.sin(TAU * pitch * t) + 0.55 * Math.sin(TAU * pitch * 1.62 * t)));
    }
  }
  return buffer;
}

function createReverb(ctx: BaseAudioContext, room: Room): AudioBuffer {
  const { decay } = ROOMS[room];
  const frames = Math.ceil(ctx.sampleRate * decay);
  const impulse = ctx.createBuffer(2, frames, ctx.sampleRate);
  const rng = createRng(hashSeed(`reverb:${room}`));
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel);
    for (let i = 0; i < frames; i++) {
      samples[i] = rng.float(-1, 1) * (1 - i / frames) ** 2.8;
    }
  }
  return impulse;
}

const detailsByRoom = new Map<Room, AudioBuffer>();
const impulseByRoom = new Map<Room, AudioBuffer>();

export function crowdLevel(hype: number): number {
  return 0.19 + Math.min(100, Math.abs(hype)) * 0.006;
}

export function startVenueAmbience(bus: AudioBus, venue: Venue, hype: number, preview = false) {
  const { ctx } = bus;
  const now = ctx.currentTime;
  const room = VENUE_ROOMS[venue];
  const mix = ROOMS[room];
  const output = ctx.createGain();
  output.gain.setValueAtTime(0, now);
  output.gain.linearRampToValueAtTime(1, now + CROSSFADE_SECONDS);
  output.connect(bus.ambienceGain);

  const crowd = ctx.createGain();
  crowd.gain.value = crowdLevel(hype);
  crowd.connect(output);

  const reverb = ctx.createConvolver();
  let impulse = impulseByRoom.get(room);
  if (!impulse) {
    impulse = createReverb(ctx, room);
    impulseByRoom.set(room, impulse);
  }
  reverb.buffer = impulse;
  const wet = ctx.createGain();
  wet.gain.value = mix.wet;
  crowd.connect(reverb).connect(wet).connect(output);

  const voices: AudioScheduledSourceNode[] = [];
  const nodes: AudioNode[] = [output, crowd, reverb, wet];
  for (const [frequency, level, rate] of [[mix.body, 0.68, 0.82], [mix.voices, 0.38, 1.09]] as const) {
    const noise = ctx.createBufferSource();
    noise.buffer = bus.pinkNoiseBuffer;
    noise.loop = true;
    noise.playbackRate.value = rate;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = room === 'bar' ? 1.2 : 0.66;
    const gain = ctx.createGain();
    gain.gain.value = level;
    const motion = ctx.createOscillator();
    motion.frequency.value = frequency === mix.body ? 0.83 : 3.13;
    const depth = ctx.createGain();
    depth.gain.value = level * (room === 'arena' ? 0.24 : 0.42);
    motion.connect(depth).connect(gain.gain);
    noise.connect(filter).connect(gain).connect(crowd);
    noise.start(now);
    motion.start(now);
    voices.push(noise, motion);
    nodes.push(filter, gain, depth);
  }

  if (room !== 'arena') {
    let details = detailsByRoom.get(room);
    if (!details) {
      details = createDetails(ctx, room);
      detailsByRoom.set(room, details);
    }
    const source = ctx.createBufferSource();
    source.buffer = details;
    source.loop = true;
    source.connect(output);
    source.start(now);
    voices.push(source);
  }

  const stopAt = (time: number) => {
    voices[0]!.onended = () => {
      for (const node of [...voices, ...nodes]) node.disconnect();
    };
    for (const voice of voices) voice.stop(time);
  };
  if (preview) {
    output.gain.setValueAtTime(1, now + 1.55);
    output.gain.linearRampToValueAtTime(0, now + 1.95);
    stopAt(now + 1.95);
  }

  return {
    setHype(value: number) {
      crowd.gain.setTargetAtTime(crowdLevel(value), ctx.currentTime, 0.15);
    },
    stop() {
      fadeOut(output, now);
      stopAt(ctx.currentTime + CROSSFADE_SECONDS);
    },
  };
}

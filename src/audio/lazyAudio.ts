import type { Settings } from '@/types/game';
import type { GameFeedEvent } from '@/types/actions';
import { onAudioGesture, resumeAudioContext } from './audioContext';
import { updateAudioPreferences } from './preferences';

type Runtime = typeof import('./audioEngine');
type Engine = Runtime['audioEngine'];

let runtime: Runtime | undefined;
let requestRuntime: (() => void) | undefined;
let awakening: Promise<boolean> | undefined;
let settings: Settings | undefined;
let screen: Parameters<Engine['setScreen']>[0] = null;
let scene: Parameters<Engine['setBattleScene']>[0] = null;
let hype = 0;
let pendingBeat: Parameters<Engine['startBeat']> | undefined;
const cues: ((engine: Engine) => void)[] = [];

function cue(play: (engine: Engine) => void) {
  if (runtime) play(runtime.audioEngine);
  else if (awakening && cues.length < 8) cues.push(play);
}

export function bindAudioGestures(request: () => void): () => void {
  requestRuntime = request;
  const unbind = onAudioGesture(() => {
    if (!runtime && !awakening) void audioEngine.unlock();
  });
  return () => {
    unbind();
    requestRuntime = undefined;
  };
}

export function attachAudioRuntime(module: Runtime) {
  runtime = module;
  const engine = module.audioEngine;
  engine.applySettings(settings);
  engine.setScreen(screen);
  engine.setCrowdHype(hype);
  engine.setBattleScene(scene);
  if (pendingBeat) engine.startBeat(...pendingBeat);
  const unbind = module.bindAudioGestures();
  let attached = true;
  void awakening?.then(async () => {
    if (!attached) return;
    await engine.unlock();
    if (attached) for (const play of cues.splice(0)) play(engine);
  });
  return () => {
    attached = false;
    unbind();
    engine.stopBeat();
    engine.setBattleScene(null);
    engine.setScreen(null);
    runtime = undefined;
  };
}

export const audioEngine: Engine = {
  async unlock() {
    if (runtime) return runtime.audioEngine.unlock();
    if (typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.isActive) return;
    if (!awakening) {
      awakening = resumeAudioContext();
      requestRuntime?.();
    }
    await awakening;
  },
  applySettings(next) {
    settings = next;
    runtime?.audioEngine.applySettings(next);
  },
  applyPreferences(patch) {
    return runtime?.audioEngine.applyPreferences(patch) ?? updateAudioPreferences(patch);
  },
  setScreen(next) {
    screen = next;
    runtime?.audioEngine.setScreen(next);
  },
  setBattleScene(next) {
    scene = next;
    runtime?.audioEngine.setBattleScene(next);
  },
  setCrowdHype(next) {
    hype = next;
    runtime?.audioEngine.setCrowdHype(next);
  },
  playBattleCue: (...args) => cue((engine) => engine.playBattleCue(...args)),
  playWinHaptic: () => cue((engine) => engine.playWinHaptic()),
  testSound: async (channel) => runtime?.audioEngine.testSound(channel) ?? 'unavailable',
  playSfx: (...args) => cue((engine) => engine.playSfx(...args)),
  startBeat(...args) {
    pendingBeat = args;
    runtime?.audioEngine.startBeat(...args);
  },
  stopBeat() {
    pendingBeat = undefined;
    runtime?.audioEngine.stopBeat();
  },
};

export function playFeedSfx(event: GameFeedEvent) {
  runtime?.playFeedSfx(event);
}

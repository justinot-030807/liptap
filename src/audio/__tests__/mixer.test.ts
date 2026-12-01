// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

function audioParam() {
  return {
    value: 1,
    cancelScheduledValues: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn<(value: number, time: number, timeConstant: number) => void>(),
    setValueAtTime: vi.fn(),
  };
}

function audioNode() {
  return {
    connect: vi.fn((destination: unknown) => destination),
    disconnect: vi.fn(),
    gain: audioParam(),
    frequency: audioParam(),
    playbackRate: audioParam(),
    Q: audioParam(),
    start: vi.fn(),
    stop: vi.fn(),
  };
}

function mockContext() {
  const context = {
    currentTime: 4,
    state: 'suspended',
    sampleRate: 8000,
    destination: audioNode(),
    createBuffer: vi.fn((_channels: number, size: number) => ({
      getChannelData: () => new Float32Array(size),
    })),
    createBufferSource: vi.fn(audioNode),
    createBiquadFilter: vi.fn(audioNode),
    createConvolver: vi.fn(audioNode),
    createDynamicsCompressor: vi.fn(() => ({
      ...audioNode(),
      threshold: audioParam(),
      knee: audioParam(),
      ratio: audioParam(),
      attack: audioParam(),
      release: audioParam(),
    })),
    createGain: vi.fn(() => ({ ...audioNode(), context })),
    createOscillator: vi.fn(audioNode),
    createWaveShaper: vi.fn(audioNode),
    resume: vi.fn(async () => { context.state = 'running'; }),
  };
  return context;
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  if (vi.isFakeTimers()) vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it('keeps the context locked until a trusted activation and mixes scenes, crowd, and callouts', async () => {
  vi.useFakeTimers();
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const ctx = mockContext();
  const AudioContext = vi.fn(function () { return ctx; });
  vi.stubGlobal('AudioContext', AudioContext);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  const listen = vi.spyOn(window, 'addEventListener');
  const { audioEngine, bindAudioGestures } = await import('@/audio/audioEngine');
  const { getAudioBus } = await import('../context');
  const { crowdLevel } = await import('../ambienceEngine');
  const detach = bindAudioGestures();
  const pulse = vi.fn();

  audioEngine.applySettings(undefined);
  audioEngine.applyPreferences({ ambienceVolume: 0.35 });
  audioEngine.setScreen('title');
  audioEngine.setScreen('studio');
  audioEngine.playSfx('click');
  audioEngine.playBattleCue('punchline', 0.9);
  audioEngine.setBattleScene({
    venue: 'arena', music: 'battle', roundKey: 'test:1',
    beat: { style: 'boom_bap', bpm: 92, venue: 'arena' }, onBeat: pulse,
  });
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  expect(pulse).toHaveBeenCalledWith(0);
  expect(AudioContext).not.toHaveBeenCalled();

  const unlock = listen.mock.calls.find(([event]) => event === 'keydown')?.[1] as (event: object) => void;
  unlock({ type: 'keydown', key: 'Enter', isTrusted: true });
  await vi.advanceTimersByTimeAsync(0);
  expect(AudioContext).toHaveBeenCalledTimes(1);
  expect(ctx.resume).toHaveBeenCalledTimes(1);
  expect(ctx.createDynamicsCompressor).toHaveBeenCalledTimes(1);
  expect(ctx.createConvolver).toHaveBeenCalledTimes(1);
  const bus = getAudioBus()!;
  expect(bus.ambienceGain.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.35 * 0.75, 4, 0.025);

  audioEngine.setCrowdHype(-80);
  const crowdGain = ctx.createGain.mock.results
    .map(({ value }) => (value as ReturnType<typeof audioNode>).gain)
    .find((gain) => gain.setTargetAtTime.mock.calls.some(([level]) => level === crowdLevel(80)));
  expect(crowdGain?.setTargetAtTime).toHaveBeenLastCalledWith(crowdLevel(80), 4, 0.15);
  expect(crowdLevel(-80)).toBe(crowdLevel(80));
  expect(crowdLevel(80)).toBeGreaterThan(crowdLevel(0));

  audioEngine.playBattleCue('punchline', 0.9);
  audioEngine.playBattleCue('host_call', 0);
  expect(bus.musicDuck.gain.setTargetAtTime).toHaveBeenCalledWith(0.28, 4, 0.018);
  expect(bus.musicDuck.gain.setTargetAtTime).toHaveBeenLastCalledWith(1, 4.85, 0.09);

  ctx.currentTime = 6;
  audioEngine.setBattleScene(null);
  const fades = ctx.createGain.mock.results.flatMap(({ value }) => value.gain.linearRampToValueAtTime.mock.calls);
  expect(fades).toContainEqual([0, 6.4]);
  expect(fades).toContainEqual([1, 6.4]);

  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(bus.masterGain.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 6, 0.012);
  audioEngine.applyPreferences({ muteInBackground: false });
  expect(bus.masterGain.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.9, 6, 0.012);

  for (const channel of ['music', 'sfx', 'ambience'] as const) {
    await expect(audioEngine.testSound(channel)).resolves.toBe('playing');
  }
  expect(AudioContext).toHaveBeenCalledTimes(1);
  audioEngine.setScreen(null);
  detach();
  await vi.advanceTimersByTimeAsync(400);
});

it('gates punchline, choke, and win vibration on touch, the preference, and visibility', async () => {
  const vibrate = vi.fn();
  const media = vi.fn(() => ({ matches: true }));
  vi.stubGlobal('navigator', { vibrate, maxTouchPoints: 1 });
  vi.stubGlobal('matchMedia', media);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const { audioEngine } = await import('@/audio/audioEngine');
  audioEngine.applyPreferences({ haptics: true });
  audioEngine.playBattleCue('punchline', 0.9);
  audioEngine.playBattleCue('choke', 0.7);
  audioEngine.playWinHaptic();
  expect(vibrate.mock.calls).toEqual([[[30, 28, 58]], [[115]], [[45, 45, 60, 45, 110]]]);

  hidden.mockReturnValue(true);
  audioEngine.playWinHaptic();
  hidden.mockReturnValue(false);
  media.mockReturnValue({ matches: false });
  audioEngine.playWinHaptic();
  media.mockReturnValue({ matches: true });
  expect(vibrate).toHaveBeenCalledTimes(3);
  audioEngine.applyPreferences({ haptics: false });
  expect(vibrate).toHaveBeenLastCalledWith(0);
  audioEngine.playBattleCue('punchline', 0.9);
  expect(vibrate).toHaveBeenCalledTimes(4);
  expect(JSON.parse(localStorage.getItem('liptap.audio-preferences')!)).toMatchObject({ haptics: false });
});

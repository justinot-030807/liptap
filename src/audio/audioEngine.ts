import type { BattleEvent, BeatStyle, Settings, VenueDef } from '@/types/game';
import type { GameFeedEvent } from '@/types/actions';
import type { SfxId } from '@/types/media';
import { LookaheadBeatSequencer, playMusicPreview, SCREEN_LOOPS, type BeatLoop, type MusicScreen } from './beatEngine';
import { startVenueAmbience } from './ambienceEngine';
import {
  duckMusic, getAudioBus, setBackgroundMuted, unlockSharedAudio, updateAmbienceVolume, updateAudioSettings,
} from './context';
import { getAudioPreferences, playHaptic, updateAudioPreferences, type AudioPreferences } from './preferences';
import { preloadSfxAssets, triggerSfx } from './sfxEngine';

type Venue = VenueDef['backdrop'];
type BeatCallback = (beatIndex: number) => void;
export type AudioChannel = 'music' | 'sfx' | 'ambience';
export interface BattleAudioScene {
  venue: Venue;
  music: 'prebattle' | 'battle' | 'quiet';
  roundKey: string;
  beat: BeatLoop;
  onBeat: BeatCallback;
}

let screen: MusicScreen | null = null;
let battle: BattleAudioScene | null = null;
let manual: { loop: BeatLoop; onBeat?: BeatCallback } | null = null;
let manualStarts = 0;
let currentTrack: { key: string; sequencer: LookaheadBeatSequencer } | null = null;
let currentAmbience: { venue: Venue; bed: ReturnType<typeof startVenueAmbience> } | null = null;
let crowdHype = 0;
let preloaded = false;
const previewUntil = new Map<AudioChannel, number>();
let statStepCounter = 0;

function syncScene(): void {
  const unlockedBus = getAudioBus();
  const bus = unlockedBus?.ctx.state === 'running' ? unlockedBus : null;
  const activeBattle = battle?.music === 'battle' ? battle : null;
  const mode = battle ? battle.music : screen;
  const menuLoop = mode === 'title' || mode === 'studio' || mode === 'prebattle' ? SCREEN_LOOPS[mode] : null;
  const loop = manual?.loop ?? activeBattle?.beat ?? menuLoop;
  const pulse = manual?.onBeat ?? activeBattle?.onBeat;
  const key = manual ? `manual:${manualStarts}` : activeBattle ? `battle:${activeBattle.roundKey}` : mode;
  const trackKey = loop && (bus || pulse) ? `${key}:${bus !== null}` : null;

  if (trackKey !== (currentTrack?.key ?? null)) {
    currentTrack?.sequencer.stop(true);
    currentTrack = null;
    if (trackKey && loop) {
      const sequencer = new LookaheadBeatSequencer(loop, pulse);
      currentTrack = { key: trackKey, sequencer };
      sequencer.start(bus);
    }
  }

  const venue = battle?.venue ?? null;
  if (venue !== (currentAmbience?.venue ?? null)) {
    currentAmbience?.bed.stop();
    currentAmbience = null;
    if (venue && bus) {
      currentAmbience = { venue, bed: startVenueAmbience(bus, venue, crowdHype) };
    }
  }
}

function refreshBackgroundMute(): void {
  const hidden = typeof document !== 'undefined' && document.hidden;
  setBackgroundMuted(hidden && getAudioPreferences().muteInBackground);
}

/** Attach once for the app. Keep the listeners so interrupted contexts can resume on later input. */
export function bindAudioGestures(): () => void {
  const onGesture = (event: PointerEvent | KeyboardEvent) => {
    if (!event.isTrusted || getAudioBus()?.ctx.state === 'running') return;
    if (event.type === 'keydown') {
      const key = event as KeyboardEvent;
      if (key.altKey || key.ctrlKey || key.metaKey || key.key === 'Escape') return;
    } else {
      const pointer = event as PointerEvent;
      const activates = pointer.pointerType === 'mouse' ? 'pointerdown' : 'pointerup';
      if (!pointer.isPrimary || event.type !== activates || pointer.button !== 0) return;
    }
    void audioEngine.unlock();
  };
  window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
  window.addEventListener('pointerup', onGesture, { capture: true, passive: true });
  window.addEventListener('keydown', onGesture, { capture: true, passive: true });
  document.addEventListener('visibilitychange', refreshBackgroundMute);
  refreshBackgroundMute();
  return () => {
    window.removeEventListener('pointerdown', onGesture, true);
    window.removeEventListener('pointerup', onGesture, true);
    window.removeEventListener('keydown', onGesture, true);
    document.removeEventListener('visibilitychange', refreshBackgroundMute);
  };
}

export const audioEngine = {
  async unlock(): Promise<void> {
    const activation = typeof navigator === 'undefined' ? undefined : navigator.userActivation;
    if (getAudioBus()?.ctx.state !== 'running' && activation && !activation.isActive) return;
    updateAmbienceVolume(getAudioPreferences().ambienceVolume);
    refreshBackgroundMute();
    if (await unlockSharedAudio()) {
      syncScene();
      if (!preloaded) {
        preloaded = true;
        preloadSfxAssets();
      }
    }
  },

  applySettings(settings: Settings | undefined): void {
    if (settings) updateAudioSettings(settings);
  },

  applyPreferences(patch: Partial<AudioPreferences>): AudioPreferences {
    const preferences = updateAudioPreferences(patch);
    updateAmbienceVolume(preferences.ambienceVolume);
    refreshBackgroundMute();
    return preferences;
  },

  setScreen(next: MusicScreen | null): void {
    screen = next;
    syncScene();
  },

  setBattleScene(next: BattleAudioScene | null): void {
    battle = next;
    syncScene();
  },

  setCrowdHype(hype: number): void {
    crowdHype = hype;
    currentAmbience?.bed.setHype(hype);
  },

  playBattleCue(kind: BattleEvent['kind'], impact: number): void {
    switch (kind) {
      case 'host_call':
      case 'verdict':
        triggerSfx('host_call');
        break;
      case 'round_start':
        triggerSfx('round_start');
        break;
      case 'time_call':
        triggerSfx('time_call');
        break;
      case 'punchline':
        triggerSfx(impact >= 0.7 ? 'heavy_punchline' : 'punchline');
        playHaptic('punchline');
        break;
      case 'choke':
        triggerSfx('choke');
        playHaptic('choke');
        break;
    }
  },

  playWinHaptic(): void {
    playHaptic('win');
  },

  async testSound(channel: AudioChannel): Promise<'playing' | 'unavailable'> {
    await audioEngine.unlock();
    const bus = getAudioBus();
    if (!bus || bus.ctx.state !== 'running') return 'unavailable';
    if (bus.ctx.currentTime < (previewUntil.get(channel) ?? 0)) return 'playing';
    const { currentTime } = bus.ctx;
    switch (channel) {
      case 'music':
        duckMusic(1.35);
        playMusicPreview(bus);
        previewUntil.set(channel, currentTime + 1.4);
        break;
      case 'sfx':
        triggerSfx('great');
        previewUntil.set(channel, currentTime + 0.4);
        break;
      case 'ambience':
        startVenueAmbience(bus, battle?.venue ?? 'court', 64, true);
        previewUntil.set(channel, currentTime + 1.95);
        break;
    }
    return 'playing';
  },

  playSfx(id: SfxId, step?: number): void {
    if (id === 'stat_up' && step === undefined) {
      statStepCounter = (statStepCounter + 1) % 10;
      triggerSfx(id, statStepCounter);
      return;
    }
    triggerSfx(id, step ?? 0);
  },

  startBeat(style: BeatStyle, bpm: number, onBeat?: (beatIndex: number) => void): void {
    manual = { loop: { style, bpm }, onBeat };
    manualStarts += 1;
    syncScene();
  },

  stopBeat(): void {
    manual = null;
    syncScene();
  },
};

/** Maps simulation `GameFeedEvent` notifications to crisp Kairosoft/FlipTop SFX. */
export function playFeedSfx(event: GameFeedEvent): void {
  switch (event.type) {
    case 'training_done': {
      if (event.result.great) {
        audioEngine.playSfx('great');
      } else {
        audioEngine.playSfx('stat_up');
      }
      if (event.result.leveledUp) {
        audioEngine.playSfx('level_up');
      }
      break;
    }
    case 'combo': {
      audioEngine.playSfx('combo');
      break;
    }
    case 'level_up': {
      audioEngine.playSfx('level_up');
      break;
    }
    case 'cash': {
      if (event.delta > 0) {
        audioEngine.playSfx('cash');
      } else {
        audioEngine.playSfx('click');
      }
      break;
    }
    case 'video_viral': {
      audioEngine.playSfx('crowd_pop');
      break;
    }
    case 'battle_finished': {
      if (event.result.verdict.bodybag) {
        audioEngine.playSfx('crowd_roar');
      } else {
        audioEngine.playSfx('crowd_pop');
      }
      break;
    }
    case 'trophy': {
      audioEngine.playSfx('trophy');
      break;
    }
    case 'unlock': {
      audioEngine.playSfx('great');
      break;
    }
    case 'month_passed': {
      audioEngine.playSfx('click');
      break;
    }
    case 'week_passed': {
      // Keep weekly ticks quiet so 3x turbo simulation never spams audio
      break;
    }
  }
}

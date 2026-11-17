import type { BeatStyle, Settings } from '@/types/game';
import type { GameFeedEvent } from '@/types/actions';
import type { AudioEngineContract, SfxId } from '@/types/media';
import { LookaheadBeatSequencer } from './beatEngine';
import { unlockSharedAudio, updateAudioSettings } from './context';
import { preloadSfxAssets, triggerSfx } from './sfxEngine';

const beatSequencer = new LookaheadBeatSequencer();
let statStepCounter = 0;

/**
 * 100% offline-capable Web Audio engine implementing `AudioEngineContract`.
 * Combines lookahead hip-hop beat synthesis, ZzFX, plinkfx, custom DJ airhorn/scratch/boo
 * synths, and curated CC0 WAV samples. Safe no-op in jsdom/SSR environments.
 */
export const audioEngine: AudioEngineContract = {
  async unlock(): Promise<void> {
    await unlockSharedAudio();
    preloadSfxAssets();
  },

  applySettings(settings: Settings): void {
    updateAudioSettings(settings);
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
    beatSequencer.start(style, bpm, onBeat);
  },

  stopBeat(): void {
    beatSequencer.stop();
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

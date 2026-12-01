import { describe, expect, it } from 'vitest';
import { audioEngine, playFeedSfx } from '@/audio/audioEngine';
import { BEATS } from '@/data';
import type { GameFeedEvent } from '@/types/actions';
import type { SfxId } from '@/types/media';

const ALL_SFX: SfxId[] = [
  'click',
  'stat_up',
  'great',
  'combo',
  'cash',
  'round_bell',
  'airhorn',
  'scratch',
  'crowd_pop',
  'crowd_roar',
  'choke',
  'crowd_boo',
  'trophy',
  'level_up',
];

describe('Offline Web Audio Engine (Node / SSR safe)', () => {
  it('safely handles unlock, settings, every SfxId, and every BeatStyle without AudioContext', async () => {
    await expect(audioEngine.unlock()).resolves.toBeUndefined();

    audioEngine.applySettings({
      musicVolume: 0.7,
      sfxVolume: 0.9,
      muted: false,
      textSpeed: 'normal',
      reducedMotion: false,
      autosave: true,
      autosaveEveryWeeks: 4,
      showTutorialTips: true,
    });

    for (let i = 0; i < ALL_SFX.length; i++) {
      expect(() => audioEngine.playSfx(ALL_SFX[i]!, i)).not.toThrow();
    }

    for (const beat of BEATS) {
      expect(() => audioEngine.startBeat(beat.style, beat.bpm)).not.toThrow();
      expect(() => audioEngine.stopBeat()).not.toThrow();
    }
  });

  it('routes GameFeedEvent variants cleanly through playFeedSfx', () => {
    const events: GameFeedEvent[] = [
      {
        type: 'training_done',
        result: {
          sessionId: 's1',
          mcId: 'mc1',
          drillId: 'd1',
          gains: { bars: 2 },
          hiddenChanges: {},
          xpGained: 10,
          great: true,
          leveledUp: true,
        },
      },
      { type: 'combo', mcId: 'mc1', comboId: 'c1' },
      { type: 'level_up', mcId: 'mc1', level: 2 },
      { type: 'cash', delta: 500, reason: 'purse' },
      { type: 'video_viral', videoId: 'v1', views: 50000 },
      { type: 'trophy', trophyId: 't1' },
      { type: 'week_passed', weekIndex: 2 },
      { type: 'month_passed', month: 2, year: 1 },
      { type: 'unlock', what: 'venue', id: 'venue-b-side' },
    ];

    for (const ev of events) {
      expect(() => playFeedSfx(ev)).not.toThrow();
    }
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllSaves,
  getWeekIndex,
  useGame,
} from '@/engine';
import { TICKS_PER_WEEK } from '@/types/game';
import { STUDIO_WEEKLY_UPKEEP } from '@/data/balance';

describe('clock & career lifecycle', () => {
  beforeEach(() => {
    clearAllSaves();
  });

  it('rejects invalid newGame options and initializes a valid starter career', () => {
    const { actions } = useGame.getState();

    const emptyLabel = actions.newGame({
      managerName: 'Boss',
      labelName: '   ',
      starterMcId: 'mc-lodi-kalabaw',
      difficulty: 'standard',
    });
    expect(emptyLabel.ok).toBe(false);

    const missingMc = actions.newGame({
      managerName: 'Boss',
      labelName: 'Kanto Records',
      starterMcId: 'mc-does-not-exist',
      difficulty: 'standard',
    });
    expect(missingMc.ok).toBe(false);
    if (!missingMc.ok) expect(missingMc.code).toBe('not_found');

    const okRes = actions.newGame({
      managerName: 'Kuya Mike',
      labelName: 'Kanto Kings Records',
      starterMcId: 'mc-lodi-kalabaw',
      seed: 12345,
      difficulty: 'standard',
    });
    expect(okRes.ok).toBe(true);

    const state = useGame.getState().state!;
    expect(state.studio.labelName).toBe('Kanto Kings Records');
    expect(state.studio.tier).toBe(1);
    expect(state.studio.stations.length).toBe(2);
    expect(state.rosterOrder).toEqual(['mc-lodi-kalabaw']);
    expect(state.mcs['mc-lodi-kalabaw']?.status).toBe('signed');
    expect(state.unlocks.venues).toContain('venue-barangay-court');
    expect(state.unlocks.tournaments).toContain('tourney-rookie-cypher-open');
    expect(state.calendar.length).toBeGreaterThanOrEqual(5);

    // Initial auto-save should exist
    const saves = actions.listSaves();
    expect(saves.some((s) => s.slotId === 'auto')).toBe(true);
  });

  it('advances ticks, weeks, months, payroll, and tournament notifications', () => {
    const store = useGame.getState();
    store.actions.newGame({
      managerName: 'Kuya Mike',
      labelName: 'Tondo Sound',
      starterMcId: 'mc-tito-barbs',
      seed: 999,
      difficulty: 'standard',
    });

    const startCash = useGame.getState().state!.finances.cash;
    const starterSalary =
      useGame.getState().state!.mcs['mc-tito-barbs']!.contract!.salary;

    // Pausing stops clock advancement
    useGame.getState().actions.togglePause();
    useGame.getState().actions.tick(10);
    expect(useGame.getState().state!.clock.totalTicks).toBe(0);

    // Unpause and advance 1 full week
    useGame.getState().actions.togglePause();
    useGame.getState().actions.tick(TICKS_PER_WEEK);

    let state = useGame.getState().state!;
    expect(state.clock.totalTicks).toBe(TICKS_PER_WEEK);
    expect(state.clock.date).toEqual({ year: 1, month: 1, week: 2 });
    expect(state.finances.cash).toBe(startCash - starterSalary - STUDIO_WEEKLY_UPKEEP[1]);

    const feed1 = useGame.getState().drainFeed();
    expect(feed1.some((e) => e.type === 'week_passed')).toBe(true);

    // Advance 3 more weeks -> Month 2 Week 1 (Rookie Cypher Open opens)
    useGame.getState().actions.tick(TICKS_PER_WEEK * 3);
    state = useGame.getState().state!;
    expect(state.clock.date).toEqual({ year: 1, month: 2, week: 1 });
    expect(getWeekIndex(state.clock.date)).toBe(4);

    const feed2 = useGame.getState().drainFeed();
    expect(feed2.some((e) => e.type === 'month_passed')).toBe(true);

    const rookieInst = Object.values(state.tournaments.instances).find(
      (i) => i.defId === 'tourney-rookie-cypher-open' && i.year === 1,
    );
    expect(rookieInst?.status).toBe('registration');
  });

  it('grows ViralVideo weekly views and pays YouTube ad revenue on weekly tick', () => {
    useGame.getState().actions.newGame({
      managerName: 'Kuya Mike',
      labelName: 'Viral Label',
      starterMcId: 'mc-kid-bagyo',
      seed: 42,
      difficulty: 'standard',
    });

    const setupRes = useGame
      .getState()
      .actions.scheduleShowcase(
        ['mc-kid-bagyo'],
        ['mc-rival-balut'],
        'venue-barangay-court',
        '1v1',
      );
    expect(setupRes.ok).toBe(true);
    if (!setupRes.ok) return;

    useGame.getState().actions.startBattle(setupRes.value);
    for (let r = 0; r < 3; r++) {
      useGame.getState().actions.chooseTactic('speed_flow');
      useGame.getState().actions.skipRound();
    }
    if (useGame.getState().state?.battles.live?.currentRound === 4) useGame.getState().actions.skipRound();
    const battleRes = useGame.getState().actions.finishBattle();
    expect(battleRes.ok).toBe(true);
    if (!battleRes.ok) return;

    const videoBefore =
      useGame.getState().state!.videos[battleRes.value.videoId]!;
    expect(videoBefore.views).toBeGreaterThan(0);
    expect(videoBefore.weeklyViews.length).toBe(1);

    // Advance 1 week so weekly YouTube payout runs
    useGame.getState().actions.tick(TICKS_PER_WEEK);

    const videoAfter =
      useGame.getState().state!.videos[battleRes.value.videoId]!;
    expect(videoAfter.weeklyViews.length).toBe(2);
    expect(videoAfter.views).toBeGreaterThan(videoBefore.views);
    expect(videoAfter.adRevenueTotal).toBeGreaterThan(
      videoBefore.adRevenueTotal,
    );

    const ledgerHasWeeklyAd = useGame
      .getState()
      .state!.finances.ledger.some(
        (l) => l.kind === 'ad_revenue' && l.note.includes('Weekly'),
      );
    expect(ledgerHasWeeklyAd).toBe(true);
  });
});

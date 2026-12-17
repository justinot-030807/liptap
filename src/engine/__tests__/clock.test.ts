import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllSaves,
  FAST_FORWARD_UNLOCK_MESSAGE,
  getAllKnownMcs,
  getCatalogMc,
  getMcById,
  getWeekIndex,
  isFastForwardUnlocked,
  useGame,
} from '@/engine';
import { setClockSpeed, toggleClockPause } from '@/engine/clock';
import { ensureMcFromPool, instantiateMc } from '@/engine/utils';
import { ISABUHAY_ID, STUDIO_WEEKLY_UPKEEP } from '@/data/balance';
import { MC_POOL, MC_POOL_BY_ID } from '@/data/mcPool';
import { STARTER_MCS } from '@/data/starterMcs';
import { TICKS_PER_WEEK, type MCTemplate } from '@/types/game';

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
    expect(Object.keys(state.mcs).sort()).toEqual(STARTER_MCS.map((mc) => mc.id).sort());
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
        ['mc-tito-barbs'],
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

  it('locks fast-forward (2x/3x) until T5, Isabuhay, or New Game+ and clamps on unpause', () => {
    const { actions } = useGame.getState();
    actions.newGame({
      managerName: 'Boss',
      labelName: 'Lock Test Records',
      starterMcId: 'mc-lodi-kalabaw',
      seed: 101,
      difficulty: 'standard',
    });

    const fresh = useGame.getState().state!;
    expect(isFastForwardUnlocked(fresh)).toBe(false);

    // Direct engine helper rejects 2x/3x without mutating speed or paused state.
    const draft = structuredClone(fresh);
    draft.clock.paused = true;
    draft.clock.speed = 1;
    expect(setClockSpeed(draft, 2)).toEqual({ ok: false, message: FAST_FORWARD_UNLOCK_MESSAGE });
    expect(setClockSpeed(draft, 3)).toEqual({ ok: false, message: FAST_FORWARD_UNLOCK_MESSAGE });
    expect(draft.clock).toMatchObject({ speed: 1, paused: true });

    // Store action also refuses 2x/3x while locked without mutating state reference.
    const beforeRef = useGame.getState().state!;
    actions.setSpeed(2);
    actions.setSpeed(3);
    expect(useGame.getState().state).toBe(beforeRef);
    expect(useGame.getState().state!.clock.speed).toBe(1);

    // Unpausing a tampered/legacy paused speed > 1 clamps back to 1 when locked.
    draft.clock.speed = 3;
    draft.clock.paused = true;
    toggleClockPause(draft);
    expect(draft.clock).toEqual({ ...draft.clock, paused: false, speed: 1 });

    // Unlock via T5 studio tier.
    const atTier5 = structuredClone(fresh);
    atTier5.studio.tier = 5;
    expect(isFastForwardUnlocked(atTier5)).toBe(true);
    expect(setClockSpeed(atTier5, 3)).toEqual({ ok: true });
    expect(atTier5.clock).toMatchObject({ speed: 3, paused: false });

    // Unlock via studio-5 achievement (even at tier 1).
    const withStudioAch = structuredClone(fresh);
    withStudioAch.career.achievements['studio-5'] = { generation: 0, date: { year: 2, month: 1, week: 1 } };
    expect(isFastForwardUnlocked(withStudioAch)).toBe(true);

    // Unlock via isabuhay achievement.
    const withIsaAch = structuredClone(fresh);
    withIsaAch.career.achievements.isabuhay = { generation: 0, date: { year: 2, month: 11, week: 4 } };
    expect(isFastForwardUnlocked(withIsaAch)).toBe(true);

    // Unlock via Isabuhay Hall of Fame entry.
    const withHof = structuredClone(fresh);
    withHof.career.hallOfFame.push({
      id: 'hof-isa-1',
      kind: 'isabuhay',
      generation: 0,
      year: 2,
      honorees: [],
      citation: 'Champion',
      prize: 500_000,
    });
    expect(isFastForwardUnlocked(withHof)).toBe(true);

    // Unlock via Isabuhay trophy.
    const withTrophy = structuredClone(fresh);
    withTrophy.tournaments.trophies.push({
      id: 'trophy-isa-1',
      tournamentDefId: ISABUHAY_ID,
      tournamentInstanceId: 'tinst-1',
      name: 'Isabuhay Championship Belt',
      year: 2,
      mcIds: ['mc-lodi-kalabaw'],
      awardedOn: { year: 2, month: 11, week: 4 },
    });
    expect(isFastForwardUnlocked(withTrophy)).toBe(true);

    // Unlock persists in New Game+ (generation > 0) even with tier 1 and empty trophies.
    const ngPlus = structuredClone(fresh);
    ngPlus.career.generation = 1;
    expect(isFastForwardUnlocked(ngPlus)).toBe(true);
    expect(setClockSpeed(ngPlus, 2)).toEqual({ ok: true });
    expect(ngPlus.clock.speed).toBe(2);
  });

  it('lazily resolves catalog MCs, seeds initialRecord, and blocks memoriam templates', () => {
    const { actions } = useGame.getState();
    actions.newGame({
      managerName: 'Boss',
      labelName: 'Catalog Records',
      starterMcId: 'mc-lodi-kalabaw',
      seed: 77,
      difficulty: 'standard',
    });

    const state = useGame.getState().state!;
    expect(Object.keys(state.mcs)).toHaveLength(STARTER_MCS.length);

    const starterIds = new Set(STARTER_MCS.map((mc) => mc.id));
    const nonStarter = MC_POOL.find((mc) => !starterIds.has(mc.id) && mc.leagueStatus !== 'memoriam');
    expect(nonStarter).toBeDefined();
    if (nonStarter) {
      expect(state.mcs[nonStarter.id]).toBeUndefined();
      const viaCatalog = getCatalogMc(nonStarter.id);
      expect(viaCatalog?.id).toBe(nonStarter.id);
      expect(getCatalogMc(nonStarter.id)).toBe(viaCatalog);
      expect(getMcById(state, nonStarter.id)).toBe(viaCatalog);
      expect(state.mcs[nonStarter.id]).toBeUndefined();

      const known = getAllKnownMcs(state);
      expect(known).toHaveLength(MC_POOL.length);
      expect(known.find((mc) => mc.id === 'mc-lodi-kalabaw')?.status).toBe('signed');
      expect(known.find((mc) => mc.id === nonStarter.id)).toBe(viaCatalog);

      const draft = structuredClone(state);
      const spawned = ensureMcFromPool(draft, nonStarter.id);
      expect(spawned).toBeDefined();
      expect(spawned).not.toBe(viaCatalog);
      expect(draft.mcs[nonStarter.id]).toBe(spawned);
    }

    const base = STARTER_MCS[0]!;
    const withRecord: MCTemplate = {
      ...base,
      id: 'mc-test-seeded',
      hometown: 'Baybay City, Leyte',
      initialRecord: { wins: 13, losses: 1, draws: 2, championships: 1 },
    };
    const seeded = instantiateMc(withRecord);
    expect(seeded.record).toMatchObject({
      wins: 13,
      losses: 1,
      draws: 2,
      koWins: 0,
      championships: 1,
      battlesPlayed: 16,
    });

    const memoriamTpl: MCTemplate = {
      ...base,
      id: 'mc-test-memoriam',
      leagueStatus: 'memoriam',
    };
    MC_POOL_BY_ID[memoriamTpl.id] = memoriamTpl;
    try {
      expect(instantiateMc(memoriamTpl).status).toBe('retired');
      const draft = structuredClone(state);
      expect(ensureMcFromPool(draft, memoriamTpl.id)).toBeUndefined();
      expect(draft.mcs[memoriamTpl.id]).toBeUndefined();
    } finally {
      delete MC_POOL_BY_ID[memoriamTpl.id];
    }
  });
});

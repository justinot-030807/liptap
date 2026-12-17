import { beforeEach, describe, expect, it } from 'vitest';
import { MC_POOL } from '@/data';
import { ISABUHAY_ID } from '@/data/balance';
import { ACHIEVEMENTS, AWARD_CATEGORIES, YEAR_END_AWARDS } from '@/data/career';
import { STARTER_MCS } from '@/data/starterMcs';
import { useGame } from '@/engine';
import { SAVE_VERSION, TICKS_PER_WEEK, type GameState, type Side, type Trophy } from '@/types/game';
import { syncAchievements } from '../achievements';
import { archiveIsabuhayChampion } from '../awards';
import { scheduleShowcase, simulateBattle } from '../battle';
import { validateAndMigrateGameState } from '../persistence';

const starter = 'mc-lodi-kalabaw';
const starterIds = new Set(STARTER_MCS.map((mc) => mc.id));
const rival = MC_POOL.find((mc) => !starterIds.has(mc.id) && mc.leagueStatus !== 'memoriam')!.id;
const { actions } = useGame.getState();

function addBattle(state: GameState, winner: Side, views: number) {
  const setup = scheduleShowcase(state, [starter], [rival], 'venue-barangay-court', '1v1');
  if (!setup.ok) throw new Error(setup.message);
  const result = simulateBattle(state, setup.value);
  result.verdict = { ...result.verdict, winner, bodybag: winner === 'A' };
  state.battles.results[result.id] = result;
  state.battles.history.unshift(result.id);
  state.videos[result.videoId] = {
    id: result.videoId, battleId: result.id, title: `Battle ${state.battles.history.length}`,
    uploadedOn: { ...state.clock.date }, uploadedWeekIndex: 0, views, likes: 0, comments: 0,
    weeklyViews: [views], cpm: 0, adRevenueTotal: 0, viralScore: 0, decay: 0,
    status: 'archived', highlightLine: '', productionQuality: 0,
  };
  state.lifetime.battlesHosted++;
  state.lifetime.totalViews += views;
  if (winner === 'A') {
    state.lifetime.battlesWon++;
    state.lifetime.bodybags++;
  }
}

function addBelt(state: GameState) {
  const trophy: Trophy = {
    id: 'belt-fixture', tournamentDefId: ISABUHAY_ID, tournamentInstanceId: 'isabuhay-fixture',
    name: 'Isabuhay Championship Belt', year: 1, mcIds: [starter], awardedOn: { year: 1, month: 11, week: 3 },
  };
  state.tournaments.trophies.push(trophy);
  state.lifetime.tournamentsWon++;
  return trophy;
}

describe('career milestones', () => {
  beforeEach(() => {
    actions.newGame({ managerName: 'Boss', labelName: 'Test Records', starterMcId: starter, difficulty: 'standard', seed: 112 });
  });

  it('records achievements and queues content unlocks once through game actions', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(30);
    const state = useGame.getState().state!;
    state.studio.labelFame = 120;
    state.finances.cash = 40_000;
    expect(actions.upgradeStudioTier().ok).toBe(true);
    const upgraded = useGame.getState().state!;
    expect(upgraded.career.achievements['studio-2']).toBeDefined();
    expect(upgraded.unlocks.events).toEqual(['studio-live-session']);
    expect(upgraded.career.pendingUnlocks).toEqual(expect.arrayContaining([
      { kind: 'tier', id: '2' }, { kind: 'station', id: 'heavy_bag' },
      { kind: 'venue', id: 'venue-b-side' }, { kind: 'event', id: 'studio-live-session' },
    ]));
    expect(useGame.getState().drainFeed()).toContainEqual({ type: 'achievement', id: 'studio-2' });
    expect(actions.acknowledgeUnlocks().ok).toBe(true);
    actions.tick(TICKS_PER_WEEK);
    expect(useGame.getState().state!.career.pendingUnlocks).toEqual([]);
    expect(useGame.getState().drainFeed()).not.toContainEqual({ type: 'achievement', id: 'studio-2' });
  });

  it('honours five categories once in December and persists the pending ceremony', () => {
    const state = useGame.getState().state!;
    addBattle(state, 'B', 100);
    addBattle(state, 'B', 200);
    addBattle(state, 'A', 1200);
    state.clock.date = { year: 1, month: 12, week: 3 };
    actions.tick(2 * TICKS_PER_WEEK);
    const awarded = useGame.getState().state!;
    expect(awarded.clock.date).toEqual({ year: 1, month: 12, week: 4 });
    expect(awarded.career.pendingAwardsYear).toBe(1);
    expect(awarded.career.hallOfFame.map((entry) => entry.kind)).toEqual(AWARD_CATEGORIES);
    expect(awarded.career.hallOfFame.find((entry) => entry.kind === 'comeback')?.citation).toContain('2 straight losses');
    expect(awarded.career.hallOfFame.find((entry) => entry.kind === 'most_viral')?.citation).toContain('Battle 3');
    expect(awarded.career.hallOfFame.find((entry) => entry.kind === 'best_battle')?.honorees).toHaveLength(2);
    expect(awarded.career.achievements['award-all']).toBeDefined();
    const prizes = Object.values(YEAR_END_AWARDS).reduce((sum, item) => sum + item.prize, 0);
    expect(awarded.finances.ledger.filter((entry) => entry.kind === 'prize').reduce((sum, entry) => sum + entry.amount, 0)).toBe(prizes);

    expect(actions.load('auto').ok).toBe(true);
    expect(useGame.getState().state!.career).toEqual(awarded.career);
    actions.tick(TICKS_PER_WEEK);
    expect(useGame.getState().state!.clock.date).toEqual(awarded.clock.date);
    actions.dismissYearEndAwards();
    actions.tick(TICKS_PER_WEEK);
    expect(useGame.getState().state!.clock.date).toEqual({ year: 2, month: 1, week: 1 });
    expect(useGame.getState().state!.career.hallOfFame).toEqual(awarded.career.hallOfFame);
  });

  it('reconstructs v3 achievements and historical awards without retroactive payouts', () => {
    const state = useGame.getState().state!;
    addBattle(state, 'A', 1_000_000);
    addBelt(state);
    state.clock.date = { year: 2, month: 4, week: 2 };
    state.studio.labelFame = 120;
    state.studio.tier = 2;
    const v3 = JSON.parse(JSON.stringify(state));
    delete v3.career;
    delete v3.unlocks.events;
    v3.version = 3;
    v3.calendar = v3.calendar.filter((entry: { kind: string }) => entry.kind !== 'year_end_awards');
    const migrated = validateAndMigrateGameState(v3);
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    const restored = migrated.value;
    expect(restored.version).toBe(SAVE_VERSION);
    expect(restored.finances).toEqual(state.finances);
    expect(restored.rngState).toBe(state.rngState);
    expect(restored.career.lastAwardsYear).toBe(1);
    expect(restored.career.pendingAwardsYear).toBeNull();
    expect(restored.career.achievements['views-million']).toBeDefined();
    expect(restored.career.achievements.isabuhay).toBeDefined();
    expect(restored.career.hallOfFame.map((entry) => entry.kind)).toEqual(['mc_of_the_year', 'best_battle', 'most_viral', 'rookie', 'isabuhay']);
    expect(restored.unlocks.events).toContain('studio-live-session');
    expect(restored.calendar).toContainEqual(expect.objectContaining({
      kind: 'year_end_awards', date: { year: 2, month: 12, week: 4 },
    }));
    expect(validateAndMigrateGameState(JSON.parse(JSON.stringify(restored)))).toEqual(migrated);
  });

  it('starts a harder career with one trained MC and the permanent honours after Isabuhay', () => {
    expect(actions.startNewGamePlus(starter)).toMatchObject({ ok: false, code: 'locked' });
    const state = useGame.getState().state!;
    expect(actions.signMc('mc-kid-bagyo').ok).toBe(true);
    const old = useGame.getState().state!;
    old.mcs[starter]!.stats.bars = 78;
    old.mcs[starter]!.record.wins = 12;
    archiveIsabuhayChampion(old, addBelt(old));
    syncAchievements(old);
    expect(actions.startNewGamePlus(rival)).toMatchObject({ ok: false, code: 'invalid_input' });
    expect(actions.startNewGamePlus(starter).ok).toBe(true);

    const next = useGame.getState().state!;
    expect(next.meta.saveId).not.toBe(state.meta.saveId);
    expect(next.clock).toMatchObject({ paused: true, date: { year: 1, month: 1, week: 1 } });
    expect(next.rosterOrder).toEqual([starter]);
    expect(next.mcs[starter]!.stats.bars).toBe(78);
    expect(next.mcs[starter]!.record.wins).toBe(0);
    expect(next.tournaments.trophies).toHaveLength(0);
    expect(next.career).toMatchObject({ legacyMcId: starter, generation: 1, hallOfFame: old.career.hallOfFame });
    expect(next.career.achievements.isabuhay).toEqual(old.career.achievements.isabuhay);
    expect(next.career.achievements['new-game-plus']).toBeDefined();

    const booked = scheduleShowcase(next, [starter], [rival], 'venue-barangay-court', '1v1');
    if (!booked.ok) throw new Error(booked.message);
    const stronger = simulateBattle(next, booked.value).rounds[0]!.performances.B.score;
    const normal = simulateBattle({ ...next, career: { ...next.career, generation: 0 } }, booked.value).rounds[0]!.performances.B.score;
    expect(stronger).toBeGreaterThan(normal);
  });
});

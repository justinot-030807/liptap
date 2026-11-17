import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllSaves,
  getEffectiveStats,
  getMcOverall,
  getStationUpgradeCost,
  useGame,
} from '@/engine';
import { STAT_CAP } from '@/types/game';

describe('training, combos, studio & roster management', () => {
  beforeEach(() => {
    clearAllSaves();
    useGame.getState().actions.newGame({
      managerName: 'Coach Jun',
      labelName: 'Barangay Beats',
      starterMcId: 'mc-pluma-verde',
      seed: 777,
      difficulty: 'chill',
    });
  });

  it('completes drills, applies station/staff bonuses, and discovers Kairosoft combos', () => {
    const state0 = useGame.getState().state!;
    const desk = state0.studio.stations.find((s) => s.type === 'writing_desk')!;
    expect(desk).toBeDefined();

    // Build a beat_station at (0, 2) inside 6x5 grid (footprint 2x1)
    const buildRes = useGame
      .getState()
      .actions.buildStation('beat_station', { x: 0, y: 2 });
    expect(buildRes.ok).toBe(true);
    if (!buildRes.ok) return;
    const beatStationId = buildRes.value;

    // Hire beatmaker candidate (index 0)
    const hireRes = useGame.getState().actions.hireStaff(0);
    expect(hireRes.ok).toBe(true);

    // Drain feed before training
    useGame.getState().drainFeed();

    const barsBefore =
      useGame.getState().state!.mcs['mc-pluma-verde']!.stats.bars;
    const flowBefore =
      useGame.getState().state!.mcs['mc-pluma-verde']!.stats.flow;

    // Drill 1: drill-multis (durationTicks: 6) on writing_desk
    const tr1 = useGame
      .getState()
      .actions.startTraining('mc-pluma-verde', 'drill-multis', desk.id);
    expect(tr1.ok).toBe(true);

    // Busy station check
    const dupStation = useGame
      .getState()
      .actions.startTraining('mc-pluma-verde', 'drill-multis', desk.id);
    expect(dupStation.ok).toBe(false);

    useGame.getState().actions.tick(6);

    let state = useGame.getState().state!;
    expect(state.training.active.length).toBe(0);
    expect(state.mcs['mc-pluma-verde']!.stats.bars).toBeGreaterThan(barsBefore);
    expect(state.training.lastDrillByMc['mc-pluma-verde']?.drillId).toBe(
      'drill-multis',
    );

    // Drill 2: drill-rhythm-lab (durationTicks: 5) on beat_station -> triggers combo-lyricist-awakening!
    const tr2 = useGame
      .getState()
      .actions.startTraining(
        'mc-pluma-verde',
        'drill-rhythm-lab',
        beatStationId,
      );
    expect(tr2.ok).toBe(true);

    useGame.getState().actions.tick(5);

    state = useGame.getState().state!;
    expect(state.training.discoveredCombos).toContain('combo-lyricist-awakening');
    expect(state.mcs['mc-pluma-verde']!.traits).toContain('lyricist_awakening');
    expect(state.mcs['mc-pluma-verde']!.stats.flow).toBeGreaterThanOrEqual(
      flowBefore + 6,
    );
    expect(state.lifetime.combosTriggered).toBe(1);

    const feed = useGame.getState().drainFeed();
    expect(
      feed.some(
        (e) =>
          e.type === 'combo' && e.comboId === 'combo-lyricist-awakening',
      ),
    ).toBe(true);
  });

  it('respects potential diminishing returns and STAT_CAP ceiling', () => {
    const state = useGame.getState().state!;
    const desk = state.studio.stations.find((s) => s.type === 'writing_desk')!;
    // Push Pluma Verde's base bars right up to potential (94) and cap (100) via test setup
    // Use repeated training after updating state via store mutation workaround? Instead test multiple drills
    // and also verify cancelTraining refunds 50%
    const cashBefore = state.finances.cash;
    const energyBefore = state.mcs['mc-pluma-verde']!.energy;

    const startRes = useGame
      .getState()
      .actions.startTraining('mc-pluma-verde', 'drill-multis', desk.id);
    expect(startRes.ok).toBe(true);
    if (!startRes.ok) return;

    const cancelRes = useGame.getState().actions.cancelTraining(startRes.value);
    expect(cancelRes.ok).toBe(true);

    const afterCancel = useGame.getState().state!;
    expect(afterCancel.finances.cash).toBe(cashBefore - 75);
    expect(afterCancel.mcs['mc-pluma-verde']!.energy).toBe(energyBefore - 6);
    expect(
      afterCancel.studio.stations.find((s) => s.id === desk.id)?.occupiedBy,
    ).toBeNull();

    // Base stats never exceed STAT_CAP even after repeated drills
    for (let i = 0; i < 20; i++) {
      useGame.getState().actions.restMc('mc-pluma-verde');
      useGame.getState().actions.tick(24);
      useGame
        .getState()
        .actions.startTraining('mc-pluma-verde', 'drill-punchline-lab', desk.id);
      useGame.getState().actions.tick(8);
    }

    const finalMc = useGame.getState().state!.mcs['mc-pluma-verde']!;
    expect(finalMc.stats.bars).toBeLessThanOrEqual(STAT_CAP);

    // Explicit diminishing-returns check at potential ceiling
    useGame.setState((prev) => {
      if (!prev.state) return prev;
      const next = structuredClone(prev.state);
      const mc = next.mcs['mc-pluma-verde']!;
      mc.stats.bars = mc.potential.bars; // already at potential (94)
      mc.energy = 100;
      mc.restWeeks = 0;
      next.finances.cash = 50000;
      return { state: next };
    });
    const atPotBefore =
      useGame.getState().state!.mcs['mc-pluma-verde']!.stats.bars;
    useGame
      .getState()
      .actions.startTraining('mc-pluma-verde', 'drill-punchline-lab', desk.id);
    useGame.getState().actions.tick(8);
    const atPotAfter =
      useGame.getState().state!.mcs['mc-pluma-verde']!.stats.bars;
    // Above potential, drill-punchline-lab (+4 base) gains at most ~1-2 instead of 4+
    expect(atPotAfter - atPotBefore).toBeLessThanOrEqual(2);
    expect(atPotAfter).toBeLessThanOrEqual(STAT_CAP);
  });

  it('gates and executes studio tier upgrades unlocking new stations', () => {
    const actions = useGame.getState().actions;

    // Blocked initially by fame and cash
    const earlyUpg = actions.upgradeStudioTier();
    expect(earlyUpg.ok).toBe(false);
    if (!earlyUpg.ok) expect(earlyUpg.code).toBe('locked');

    useGame.setState((prev) => {
      if (!prev.state) return prev;
      const next = structuredClone(prev.state);
      next.studio.labelFame = 60;
      next.finances.cash = 20000;
      return { state: next };
    });

    const upgRes = actions.upgradeStudioTier();
    expect(upgRes.ok).toBe(true);
    const state = useGame.getState().state!;
    expect(state.studio.tier).toBe(2);
    expect(state.unlocks.stations).toContain('heavy_bag');
    expect(state.unlocks.stations).toContain('video_lab');
  });

  it('handles station collisions, upgrades, moves, sells, gear equipping, and signing', () => {
    const actions = useGame.getState().actions;

    // Collision with writing_desk at (0,0) 2x1
    const overlap = actions.buildStation('beat_station', { x: 1, y: 0 });
    expect(overlap.ok).toBe(false);
    if (!overlap.ok) expect(overlap.code).toBe('invalid_input');

    // Out of bounds (6x5 grid)
    const oob = actions.buildStation('beat_station', { x: 5, y: 0 });
    expect(oob.ok).toBe(false);

    // Upgrade starter desk
    const desk = useGame
      .getState()
      .state!.studio.stations.find((s) => s.type === 'writing_desk')!;
    const cost1 = getStationUpgradeCost(desk);
    expect(cost1).toBe(1200);
    expect(actions.upgradeStation(desk.id).ok).toBe(true);
    const deskLv2 = useGame
      .getState()
      .state!.studio.stations.find((s) => s.id === desk.id)!;
    expect(deskLv2.level).toBe(2);

    // Move & sell station
    expect(actions.moveStation(desk.id, { x: 0, y: 4 }).ok).toBe(true);
    const cashBeforeSell = useGame.getState().state!.finances.cash;
    expect(actions.sellStation(desk.id).ok).toBe(true);
    expect(useGame.getState().state!.finances.cash).toBe(
      cashBeforeSell + Math.round((800 + 1200) * 0.5),
    );

    // Buy & equip gear -> effective stats increase
    const baseEff = getEffectiveStats(
      useGame.getState().state!.mcs['mc-pluma-verde']!,
      useGame.getState().state!,
    );
    const baseOverall = getMcOverall(
      useGame.getState().state!.mcs['mc-pluma-verde']!,
      useGame.getState().state!,
    );

    const buyMic = actions.buyGear('gear-taped-mic');
    expect(buyMic.ok).toBe(true);
    if (!buyMic.ok) return;
    expect(actions.equipGear('mc-pluma-verde', buyMic.value).ok).toBe(true);

    const newEff = getEffectiveStats(
      useGame.getState().state!.mcs['mc-pluma-verde']!,
      useGame.getState().state!,
    );
    expect(newEff.delivery).toBe(baseEff.delivery + 1);
    expect(
      getMcOverall(
        useGame.getState().state!.mcs['mc-pluma-verde']!,
        useGame.getState().state!,
      ),
    ).toBeGreaterThanOrEqual(baseOverall);

    // Unequip gear
    expect(actions.unequipGear('mc-pluma-verde', 'mic').ok).toBe(true);

    // Sign free agent & release
    expect(actions.signMc('mc-lodi-kalabaw').ok).toBe(true);
    expect(useGame.getState().state!.rosterOrder).toContain('mc-lodi-kalabaw');
    expect(actions.releaseMc('mc-lodi-kalabaw').ok).toBe(true);
    // Cannot release last remaining MC
    expect(actions.releaseMc('mc-pluma-verde').ok).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { MC_POOL } from '@/data';
import { CALLOUT_EVENT, WEEKLY_EVENTS } from '@/data/events';
import { STARTER_MCS } from '@/data/starterMcs';
import { useGame } from '@/engine';
import { finishBattle, scheduleShowcase, skipRound, startBattle, startGrudgeMatch } from '@/engine/battle';
import { advanceSimulationTicks, createNewGameState } from '@/engine/clock';
import { getRenewalTerms, processWeeklyContracts, renewContract } from '@/engine/contracts';
import { getWeeklyEventDefinition, processWeeklyEvent, resolveWeeklyEvent } from '@/engine/events';
import { exportSaveFile, importSaveFile } from '@/engine/persistence';
import { changeRivalryHeat, recordBattleRivalries, rivalryHeat } from '@/engine/rivalry';
import { dateFromWeekIndex, ensureMcFromPool } from '@/engine/utils';
import { SAVE_VERSION, TICKS_PER_WEEK, type GameState } from '@/types/game';

const PLAYER = 'mc-lodi-kalabaw';
const STARTER_IDS = new Set(STARTER_MCS.map((mc) => mc.id));
const RIVAL = (
  MC_POOL.filter((mc) => !STARTER_IDS.has(mc.id) && mc.leagueStatus !== 'memoriam' && mc.startsAs === 'rival')
    .sort((a, b) => a.level - b.level || a.id.localeCompare(b.id))[0]
  ?? MC_POOL.find((mc) => !STARTER_IDS.has(mc.id) && mc.leagueStatus !== 'memoriam')
)!.id;
const COURT = 'venue-barangay-court';

function newCareer(seed = 9816): GameState {
  const result = createNewGameState({
    managerName: 'Ate Tess',
    labelName: 'Tape Deck Records',
    starterMcId: PLAYER,
    difficulty: 'chill',
    seed,
  });
  if (!result.ok) throw new Error(result.message);
  result.value.settings.autosave = false;
  return result.value;
}

function playShowcase(state: GameState) {
  const booking = scheduleShowcase(state, [PLAYER], [RIVAL], COURT, '1v1');
  if (!booking.ok) throw new Error(booking.message);
  const started = startBattle(state, booking.value);
  if (!started.ok) throw new Error(started.message);
  return finishLiveBattle(state);
}

function finishLiveBattle(state: GameState) {
  for (let round = 0; round < 3; round++) skipRound(state);
  const result = finishBattle(state, []);
  if (!result.ok) throw new Error(result.message);
  return result.value;
}

describe('weekly world simulation', () => {
  it('draws and resolves a varied event every 2–3 weeks across a seeded 52-week career', () => {
    const state = newCareer();
    const eventWeeks: number[] = [];
    const eventIds = new Set<string>();
    expect(WEEKLY_EVENTS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(WEEKLY_EVENTS.map((event) => event.id)).size).toBe(WEEKLY_EVENTS.length);

    for (let week = 1; week <= 52; week++) {
      advanceSimulationTicks(state, TICKS_PER_WEEK, []);
      const event = state.world.pendingEvent;
      if (!event) continue;
      eventWeeks.push(week);
      eventIds.add(event.definitionId);
      const definition = getWeeklyEventDefinition(event.definitionId)!;
      const safeChoice = definition.choices.findIndex(({ effect }) => (effect.cash ?? 0) >= 0);
      expect(safeChoice).toBeGreaterThanOrEqual(0);
      expect(resolveWeeklyEvent(state, event.id, safeChoice, []).ok).toBe(true);
    }

    expect(eventWeeks.length).toBeGreaterThanOrEqual(17);
    expect(eventWeeks.length).toBeLessThanOrEqual(26);
    expect(eventIds.size).toBeGreaterThanOrEqual(12);
    for (let i = 0; i < eventWeeks.length; i++) {
      const gap = eventWeeks[i]! - (eventWeeks[i - 1] ?? 0);
      expect(gap).toBeGreaterThanOrEqual(2);
      expect(gap).toBeLessThanOrEqual(3);
    }
  });

  it('draws the same event for the same seed and resolves it identically after a JSON reload', () => {
    const original = newCareer(42);
    const sameSeed = newCareer(42);
    advanceSimulationTicks(original, 3 * TICKS_PER_WEEK, []);
    advanceSimulationTicks(sameSeed, 3 * TICKS_PER_WEEK, []);
    const event = original.world.pendingEvent!;
    expect(event).toBeTruthy();
    expect(sameSeed.world.pendingEvent).toEqual(event);

    const imported = importSaveFile(JSON.stringify(exportSaveFile(original)));
    if (!imported.ok) throw new Error(imported.message);
    const copy = imported.value;
    const before = structuredClone(original);
    const index = getWeeklyEventDefinition(event.definitionId)!.choices.findIndex(({ effect }) =>
      (effect.cash ?? 0) >= 0,
    );
    const outcome = resolveWeeklyEvent(original, event.id, index, []);
    expect(outcome.ok).toBe(true);
    expect(resolveWeeklyEvent(copy, event.id, index, [])).toEqual(outcome);
    expect(copy.world).toEqual(original.world);
    expect(copy.mcs).toEqual(original.mcs);
    expect(copy.finances).toEqual(original.finances);
    expect(copy.notifications).toEqual(original.notifications);
    expect(copy.rngState).toBe(original.rngState);
    expect(original.world.recentEventIds[0]).toBe(event.definitionId);
    expect(original.notifications.length).toBeGreaterThan(before.notifications.length);
    expect(resolveWeeklyEvent(original, event.id, index, []).ok).toBe(false);
  });

  it('captures top-20 movement at the next weekly tick', () => {
    const state = newCareer();
    const before = state.world.rankings.entries;
    expect(before.length).toBeGreaterThan(0);
    expect(before.length).toBeLessThanOrEqual(20);
    const rising = before[2]!;
    ensureMcFromPool(state, rising.mcId)!.record.wins += 100;
    const contenderBase = ensureMcFromPool(state, RIVAL)!;
    for (let i = 0; i < 3; i++) {
      const id = `new-contender-${i}`;
      state.mcs[id] = { ...structuredClone(contenderBase), id };
    }
    expect(state.world.rankings.entries[0]!.mcId).not.toBe(rising.mcId);

    advanceSimulationTicks(state, TICKS_PER_WEEK, []);
    expect(state.world.rankings.week).toBe(1);
    expect(state.world.rankings.entries).toHaveLength(20);
    expect(state.world.rankings.entries[0]).toMatchObject({
      mcId: rising.mcId, rank: 1, previousRank: rising.rank,
    });
  });

  it('excludes inactive and retired FlipTop veterans from Top 20 until signed or battled', () => {
    const state = newCareer();
    expect(state.world.rankings.entries.some((entry) => entry.mcId === 'mc-ft-batas')).toBe(false);
    expect(state.mcs['mc-ft-batas']).toBeUndefined();

    const batas = ensureMcFromPool(state, 'mc-ft-batas')!;
    batas.record.battlesPlayed += 1;
    batas.record.wins += 100;
    advanceSimulationTicks(state, TICKS_PER_WEEK, []);
    expect(state.world.rankings.entries[0]?.mcId).toBe('mc-ft-batas');
  });
});

describe('rivalry and grudge matches', () => {
  it('tracks split losses and personals, queues a callout, and puts the old scorecard in the rematch', () => {
    const state = newCareer();
    const previous = playShowcase(state);
    previous.verdict = { winner: 'B', split: '2-1', bodybag: false, callout: 'Split decision' };
    for (const round of previous.rounds) {
      round.performances.A.tactic = 'personals';
      round.performances.B.tactic = 'personals';
    }
    state.mcs[PLAYER]!.rivalries = {};
    state.mcs[RIVAL]!.rivalries = {};
    recordBattleRivalries(state, previous);
    expect(state.mcs[PLAYER]!.rivalries[RIVAL]).toEqual({ heat: 44, lastResultId: previous.id });
    expect(state.mcs[RIVAL]!.rivalries[PLAYER]).toEqual({ heat: 24, lastResultId: previous.id });

    changeRivalryHeat(state, PLAYER, RIVAL, 22);
    state.clock.date = dateFromWeekIndex(state.world.nextEventWeek);
    processWeeklyEvent(state);
    const callout = state.world.pendingEvent!;
    expect(callout).toMatchObject({ definitionId: CALLOUT_EVENT.id, mcId: PLAYER, rivalId: RIVAL });
    expect(resolveWeeklyEvent(state, callout.id, 0, []).ok).toBe(true);

    const normal = structuredClone(state);
    normal.mcs[PLAYER]!.rivalries = {};
    normal.mcs[RIVAL]!.rivalries = {};
    const standard = playShowcase(normal);
    expect(standard.setup.grudge).toBeUndefined();

    expect(startGrudgeMatch(state, PLAYER, RIVAL, COURT).ok).toBe(true);
    expect(state.battles.live?.setup.grudge).toMatchObject({ heat: 74, previousWinner: 'B', crowdBias: 12 });
    const grudge = finishLiveBattle(state);
    const opening = grudge.rounds[0]!.events;
    expect(opening.some((event) => event.kind === 'host_call' && event.text.includes('Grudge Match'))).toBe(true);
    expect(opening.filter((event) => event.text.includes('2-1')).map((event) => event.mcId))
      .toEqual(expect.arrayContaining([PLAYER, RIVAL]));
    const won = grudge.verdict.winner === 'A';
    expect(grudge.rewards.purse).toBe(Math.round(500 * 1.35 * (won ? 1 : 0.35)));
    expect(state.videos[grudge.videoId]!.views).toBeGreaterThan(normal.videos[standard.videoId]!.views);
    expect(rivalryHeat(state, PLAYER, RIVAL)).toBeLessThan(74);
  });

  it('migrates a v1 save and round-trips the new heat and pending callout in slot storage', () => {
    const state = newCareer();
    const { world: _world, ...legacy } = state;
    const legacyMcs = Object.fromEntries(Object.entries(legacy.mcs).map(([id, mc]) => {
      const { personality: _personality, rivalries: _rivalries, ...oldMc } = mc;
      return [id, oldMc];
    }));
    const legacyFile = { ...exportSaveFile(state), version: 1, state: { ...legacy, version: 1, mcs: legacyMcs } };

    const actions = useGame.getState().actions;
    expect(actions.importSave(JSON.stringify(legacyFile)).ok).toBe(true);
    const migrated = useGame.getState().state!;
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.mcs[PLAYER]!.personality).toBe(state.mcs[PLAYER]!.personality);
    expect(migrated.mcs[PLAYER]!.rivalries).toEqual({});
    expect(migrated.world.rankings.entries).toEqual(state.world.rankings.entries);
    expect(migrated.clock).toEqual(state.clock);

    changeRivalryHeat(migrated, RIVAL, PLAYER, 69);
    migrated.clock.date = dateFromWeekIndex(migrated.world.nextEventWeek);
    processWeeklyEvent(migrated);
    const pending = migrated.world.pendingEvent;
    expect(pending?.definitionId).toBe(CALLOUT_EVENT.id);
    expect(actions.save('slot-3').ok).toBe(true);
    expect(actions.importSave(exportSaveFile(state)).ok).toBe(true);
    expect(actions.load('slot-3').ok).toBe(true);
    const reloaded = useGame.getState().state!;
    expect(reloaded.mcs[RIVAL]!.rivalries[PLAYER]).toEqual({ heat: 69, calledOut: true });
    expect(reloaded.world.pendingEvent).toEqual(pending);
    actions.deleteSave('slot-3');
  });
});

describe('MC contract renewal', () => {
  it('lets an unhappy MC demand a higher salary, reject a counter, then sign a renewed deal', () => {
    const state = newCareer();
    const mc = state.mcs[PLAYER]!;
    state.clock.date = dateFromWeekIndex(14);
    state.studio.labelFame = 120;
    mc.record.wins = 8;
    mc.mood = 'tilted';
    const oldSalary = mc.contract!.salary;

    processWeeklyContracts(state);
    const terms = getRenewalTerms(state, mc)!;
    expect(terms.reason).toBe('raise');
    expect(terms.salaryAsk).toBeGreaterThan(oldSalary);
    expect(renewContract(state, mc.id, 'counter').ok).toBe(false);
    expect(mc.contract?.salary).toBe(oldSalary);
    expect(renewContract(state, mc.id, 'accept').ok).toBe(true);
    expect(mc.contract).toMatchObject({
      signedOn: state.clock.date, salary: terms.salaryAsk, lengthWeeks: 52, revenueShare: 0.2,
    });
    expect(mc.contract?.raiseRequested).toBeUndefined();
    expect(mc.mood).toBe('confident');
  });

  it('releases an unhappy MC and returns their equipment at the end of the contract', () => {
    const state = newCareer();
    const mc = state.mcs[PLAYER]!;
    mc.mood = 'slump';
    mc.contract!.lengthWeeks = 1;
    mc.equippedGear.mic = 'owned-mic';
    state.inventory['owned-mic'] = { id: 'owned-mic', defId: 'gear-taped-mic', equippedBy: mc.id };

    advanceSimulationTicks(state, TICKS_PER_WEEK, []);
    expect(mc.status).toBe('free_agent');
    expect(mc.contract).toBeNull();
    expect(state.rosterOrder).not.toContain(mc.id);
    expect(state.inventory['owned-mic']?.equippedBy).toBeNull();
    expect(mc.equippedGear).toEqual({});
  });
});

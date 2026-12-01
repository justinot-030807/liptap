import { DRILLS, GEAR, MC_POOL, TACTICS, TOURNAMENTS, VENUES } from '../src/data';
import { advancePlayback, chooseTactic, finishBattle, getBattleTimingCue, scheduleShowcase, startBattle, submitBattleTiming } from '../src/engine/battle';
import { getBattleRoundBeat } from '../src/engine/battleSim';
import { advanceSimulationTicks, createNewGameState } from '../src/engine/clock';
import { getRenewalTerms, renewContract } from '../src/engine/contracts';
import { getWeeklyEventDefinition, resolveWeeklyEvent } from '../src/engine/events';
import { buyGear, equipGear, signMc } from '../src/engine/roster';
import { getEffectiveStats, getMcOverall, getNextPlayerMatch, getSignedMcs, getStudioTierDef } from '../src/engine/selectors';
import { buildStation, upgradeStudioTier } from '../src/engine/studio';
import { nextTournamentMatch, registerTournament } from '../src/engine/tournament';
import { startTraining } from '../src/engine/training';
import { compareDates, getWeekIndex } from '../src/engine/utils';
import { createRng, hashSeed, type Rng } from '../src/lib/rng';
import type { GameFeedEvent } from '../src/types/actions';
import { TICKS_PER_WEEK, type BattleSetup, type GameState, type MC, type NewGameOptions } from '../src/types/game';

const difficulties = ['chill', 'standard', 'hardcore'] as const;
const starters = MC_POOL.filter((mc) => mc.startsAs === 'free_agent' && mc.level === 1);
const checkpoints = new Set(Array.from({ length: 12 }, (_, index) => (index + 1) * 12));
const titleId = 'tourney-isabuhay';

function playBattle(state: GameState, setup: BattleSetup, rng: Rng, feed: GameFeedEvent[]): boolean {
  if (!startBattle(state, setup).ok) return false;
  const side = setup.sides.A.isPlayer ? 'A' : 'B';
  const lead = state.mcs[setup.sides[side].mcIds[0]]!;
  const stats = getEffectiveStats(lead, state);
  const tactics = [...new Set([...lead.knownTactics, lead.signatureTactic])].filter(
    (id) => setup.format === '2v2' || !TACTICS[id].teamOnly,
  );
  while (state.battles.live?.phase === 'choose_tactic') {
    const live = state.battles.live;
    const beat = getBattleRoundBeat(setup, live.currentRound);
    const previous = live.rounds.at(-1)?.performances[side === 'A' ? 'B' : 'A'].tactic;
    const ranked = tactics.map((id) => {
      const tactic = TACTICS[id];
      const score = stats[tactic.primaryStat] * 0.7 + stats[tactic.secondaryStat] * 0.3
        + (beat.suits.includes(id) ? 10 : 0) + (previous && tactic.beats.includes(previous) ? 6 : 0)
        + (tactic.favoredBy.includes(lead.archetype) ? 5 : 0) - tactic.chokeModifier * 0.8
        - (live.currentRound < 3 ? tactic.staminaCost * 0.35 : 0) + rng.int(0, 8);
      return { id, score };
    }).sort((a, b) => b.score - a.score);
    if (!chooseTactic(state, ranked[0]!.id).ok) throw new Error('Manager chose an invalid tactic');
    while (live.phase === 'round_playing') {
      advancePlayback(state, 1);
      if (getBattleTimingCue(live)) submitBattleTiming(state, rng.chance(0.75) ? 'hit' : 'skip');
    }
  }
  if (!finishBattle(state, feed).ok) throw new Error('Manager could not finish battle');
  return true;
}

function bookBattle(state: GameState, roster: MC[], reserve: number, rng: Rng, feed: GameFeedEvent[]) {
  const date = state.clock.date;
  for (const def of [...TOURNAMENTS].reverse()) {
    const activeId = state.tournaments.registrations[def.id];
    const entered = Object.values(state.tournaments.instances).some((instance) =>
      instance.defId === def.id && instance.year === date.year && instance.entrants.some((entrant) => entrant.isPlayer));
    if (!activeId && !entered && date.month === def.opensOn.month && date.week >= def.opensOn.week
      && state.finances.cash >= def.entryFee + reserve) {
      registerTournament(state, def.id, roster.slice(0, def.format === '2v2' ? 2 : 1).map((mc) => mc.id));
    }
    const instance = state.tournaments.instances[state.tournaments.registrations[def.id] ?? ''];
    if (!instance) continue;
    const match = getNextPlayerMatch(instance, state);
    if (!match || compareDates(date, match.scheduledOn) < 0) continue;
    const setup = nextTournamentMatch(state, instance.id);
    if (setup.ok && playBattle(state, setup.value, rng, feed)) return;
  }

  const week = getWeekIndex(date);
  if (week % 2 !== 0 || !roster[0]) return;
  const lead = roster[0];
  const overall = getMcOverall(lead, state);
  const rivals = Object.values(state.mcs)
    .filter((mc) => mc.status === 'rival' || mc.status === 'free_agent')
    .sort((a, b) => Math.abs(getMcOverall(a, state) - overall) - Math.abs(getMcOverall(b, state) - overall));
  const rival = rng.pick(rivals.slice(0, 5));
  const venue = VENUES.filter((candidate) => candidate.unlockFame <= state.studio.labelFame &&
    (candidate.bookingCost === 0 || state.finances.cash >= candidate.bookingCost + reserve)).at(-1)!;
  const booking = scheduleShowcase(state, [lead.id], [rival.id], venue.id, '1v1');
  if (booking.ok) playBattle(state, booking.value, rng, feed);
}

function simulateCareer(difficulty: NewGameOptions['difficulty'], seed: number) {
  const rng = createRng(hashSeed(`manager:${seed}`));
  const created = createNewGameState({
    labelName: 'Season Bench', managerName: 'AI Manager', difficulty, seed,
    starterMcId: starters[(seed - 1) % starters.length]!.id,
  });
  if (!created.ok) throw new Error(created.message);
  const state = created.value;
  state.settings.autosave = false;
  const curve = [{ cash: state.finances.cash, fame: state.studio.labelFame }];
  let bankruptY1 = false;
  let bankrupt = false;

  for (let week = 0; week < 144; week++) {
    const feed: GameFeedEvent[] = [];
    // Pre-Phase 5 saves have no presentation queue. Dismiss it when the engine provides one.
    if (state.career) {
      state.career.pendingAwardsYear = null;
      state.career.pendingUnlocks = [];
    }
    const pending = state.world.pendingEvent;
    if (pending) {
      const choices = getWeeklyEventDefinition(pending.definitionId)!.choices;
      const affordable = choices.map((choice, index) => ({ choice, index }))
        .filter(({ choice }) => (choice.effect.cash ?? 0) >= -Math.max(0, state.finances.cash - 1500));
      if (affordable.length) resolveWeeklyEvent(state, pending.id, rng.pick(affordable).index, feed);
    }

    const roster = getSignedMcs(state);
    for (const mc of roster) {
      const terms = getRenewalTerms(state, mc);
      if (terms?.reason && (terms.weeksLeft <= 2 || week % 4 === 0)) {
        renewContract(state, mc.id, terms.willCounter ? 'counter' : 'accept');
      }
    }

    const reserve = 3 * (500 + roster.reduce((sum, mc) => sum + (mc.contract?.salary ?? 0), 0));
    if (roster.length < (week >= 20 ? 2 : 1) && state.finances.cash > reserve + 8000) {
      const recruit = MC_POOL.find((mc) => state.mcs[mc.id]?.status === 'free_agent');
      if (recruit) signMc(state, recruit.id);
    }
    const available = getSignedMcs(state).filter((mc) => mc.restWeeks === 0);
    bookBattle(state, available, reserve, rng, feed);

    const nextTier = getStudioTierDef(Math.min(5, state.studio.tier + 1) as GameState['studio']['tier']);
    if (state.finances.cash >= nextTier.upgradeCost + reserve + 12000) upgradeStudioTier(state, feed);
    if (state.finances.cash >= reserve + 3000) {
      for (const [type, position] of [
        ['beat_station', { x: 0, y: 1 }], ['vocal_booth', { x: 0, y: 2 }],
        ['heavy_bag', { x: 4, y: 0 }], ['video_lab', { x: 4, y: 2 }],
      ] as const) {
        if (!state.studio.stations.some((station) => station.type === type)) buildStation(state, type, position);
      }
    }
    const lead = available[0];
    if (lead && week % 4 === 0) {
      const gear = GEAR.find((item) => !lead.equippedGear[item.slot] &&
        state.studio.labelFame >= item.unlockFame && state.finances.cash >= item.price + reserve + 3000);
      if (gear) {
        const owned = buyGear(state, gear.id);
        if (owned.ok) equipGear(state, lead.id, owned.value);
      }
    }

    for (let session = 0; session < 2; session++) {
      for (const mc of available) {
        const jobs = state.studio.stations.flatMap((station) => DRILLS.filter((drill) =>
          drill.station === station.type && drill.minStationLevel <= station.level &&
          state.finances.cash >= reserve + drill.cost && mc.energy >= drill.energyCost,
        ).map((drill) => ({ station, drill, score: Object.entries(drill.statGains).reduce(
          (sum, [key, gain]) => sum + gain * (100 - mc.stats[key as keyof MC['stats']]), 0,
        ) + rng.int(0, 140) })));
        const job = jobs.sort((a, b) => b.score - a.score).find(({ station }) => !station.occupiedBy);
        if (job) startTraining(state, mc.id, job.drill.id, job.station.id);
      }
      advanceSimulationTicks(state, TICKS_PER_WEEK / 2, feed);
    }
    if (state.finances.cash < 0) {
      bankrupt = true;
      if (week < 48) bankruptY1 = true;
    }
    if (checkpoints.has(week + 1)) curve.push({ cash: state.finances.cash, fame: state.studio.labelFame });
  }

  return {
    curve, bankruptY1, bankrupt, wins: state.lifetime.battlesWon, battles: state.lifetime.battlesHosted,
    trophies: state.tournaments.trophies,
    firstTitleYear: state.tournaments.trophies.find((trophy) => trophy.tournamentDefId === titleId)?.year,
  };
}

function median(values: number[]) {
  values.sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  return Math.round((values[middle]! + values[Math.floor((values.length - 1) / 2)]!) / 2);
}

const careers = Number(process.argv[2] ?? 48);
if (!Number.isSafeInteger(careers) || careers < 1) throw new Error('Pass a positive number of careers per difficulty.');
const integer = new Intl.NumberFormat('en-US');
const percent = (wins: number, total: number) => `${total ? (wins * 100 / total).toFixed(1) : '0.0'}%`;
console.log(`${careers} careers per difficulty, seeds 1–${careers}, 3 years each\n`);
for (const difficulty of difficulties) {
  const results = Array.from({ length: careers }, (_, index) => simulateCareer(difficulty, index + 1));
  const titles = [1, 2, 3].map((year) => results.filter((result) => result.firstTitleYear === year).length);
  const totalWins = results.reduce((sum, result) => sum + result.wins, 0);
  const totalBattles = results.reduce((sum, result) => sum + result.battles, 0);
  const tournamentWins = TOURNAMENTS.map((def) => results.reduce(
    (sum, result) => sum + result.trophies.filter((trophy) => trophy.tournamentDefId === def.id).length, 0,
  ));
  console.log(`### ${difficulty}\n`);
  console.log(`Win rate ${percent(totalWins, totalBattles)} (${totalWins}/${totalBattles}) · Y1 bankruptcy ${percent(results.filter((result) => result.bankruptY1).length, careers)} · 3-year bankruptcy ${percent(results.filter((result) => result.bankrupt).length, careers)}`);
  console.log(`Tournament wins (Rookie / VisMin / Dos Por Dos / Bwelta / Isabuhay) ${tournamentWins.join(' / ')} · First Isabuhay (Y1 / Y2 / Y3) ${titles.join(' / ')}\n`);
  console.log('| Checkpoint | Median cash (₱) | Median fame |\n| --- | ---: | ---: |');
  for (const [index, week] of [0, ...checkpoints].entries()) {
    const label = week === 0 ? 'Start' : `Y${Math.ceil(week / 48)} M${Math.floor((week - 1) % 48 / 4) + 1}`;
    console.log(`| ${label} | ${integer.format(median(results.map((result) => result.curve[index]!.cash)))} | ${integer.format(median(results.map((result) => result.curve[index]!.fame)))} |`);
  }
  console.log('');
}

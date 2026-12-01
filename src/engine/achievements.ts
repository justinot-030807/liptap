import { STATION_DEFS } from '@/data';
import { ISABUHAY_ID } from '@/data/balance';
import { ACHIEVEMENTS, type AchievementMetrics } from '@/data/career';
import type { GameFeedEvent } from '@/types/actions';
import type { BattleResult, GameState } from '@/types/game';
import { getSignedMcs, getStudioTierDef } from './selectors';
import { pushNotification } from './utils';

export function playerSideOf(result: BattleResult) {
  const { A, B } = result.setup.sides;
  if (A.isPlayer === B.isPlayer) return undefined;
  return A.isPlayer ? A : B;
}

export function getAchievementProgress(state: GameState) {
  const streaks = new Map<string, number>();
  let bestStreak = 0;
  const wins: BattleResult[] = [];
  for (let index = state.battles.history.length - 1; index >= 0; index--) {
    const result = state.battles.results[state.battles.history[index]!];
    if (!result) continue;
    const side = playerSideOf(result);
    if (!side) continue;
    const won = side.side === result.verdict.winner;
    if (won) wins.push(result);
    for (const mcId of side.mcIds) {
      const streak = won ? (streaks.get(mcId) ?? 0) + 1 : 0;
      streaks.set(mcId, streak);
      bestStreak = Math.max(bestStreak, streak);
    }
  }
  const signed = getSignedMcs(state);
  const trophies = new Set(state.tournaments.trophies.map((trophy) => trophy.tournamentDefId));
  const { lifetime, studio, career } = state;
  const metrics: AchievementMetrics = {
    battles: lifetime.battlesHosted,
    wins: lifetime.battlesWon,
    bodybags: lifetime.bodybags,
    streak: bestStreak,
    venues: new Set(wins.map((result) => result.setup.venueId)).size,
    tagWins: wins.filter((result) => result.setup.format === '2v2').length,
    grudgeWins: wins.filter((result) => result.setup.grudge).length,
    overtimeWins: wins.filter((result) => result.verdict.overtime).length,
    titles: lifetime.tournamentsWon,
    uniqueTitles: trophies.size,
    rookieTitle: Number(trophies.has('tourney-rookie-cypher-open')),
    visminTitle: Number(trophies.has('tourney-vismin-bakbakan')),
    tagTitle: Number(trophies.has('tourney-dos-por-dos')),
    bweltaTitle: Number(trophies.has('tourney-bwelta-balentong')),
    isabuhay: Number(trophies.has(ISABUHAY_ID)),
    tier: studio.tier,
    roster: signed.length,
    rosterCapacity: getStudioTierDef(studio.tier).maxRoster,
    stations: new Set(studio.stations.map((station) => station.type)).size,
    maxStations: studio.stations.filter((station) => station.level >= STATION_DEFS[station.type].maxLevel).length,
    staff: studio.staff.length,
    gear: signed.reduce((best, mc) => Math.max(best, Object.keys(mc.equippedGear).length), 0),
    combos: lifetime.combosTriggered,
    comboKinds: state.training.discoveredCombos.length,
    level: signed.reduce((best, mc) => Math.max(best, mc.level), 0),
    views: lifetime.totalViews,
    videoViews: Object.values(state.videos).reduce((best, video) => Math.max(best, video.views), 0),
    fame: studio.labelFame,
    income: state.finances.lifetimeIncome,
    awardKinds: new Set(career.hallOfFame.flatMap((entry) => entry.kind === 'isabuhay' ? [] : [entry.kind])).size,
    generation: career.generation,
  };

  return ACHIEVEMENTS.map((achievement) => {
    const goal = typeof achievement.target === 'number' ? achievement.target : metrics[achievement.target];
    return {
      ...achievement,
      value: Math.min(metrics[achievement.metric], goal),
      goal,
      earned: Object.hasOwn(career.achievements, achievement.id) ? career.achievements[achievement.id] : undefined,
    };
  });
}

export function syncAchievements(state: GameState, feed?: GameFeedEvent[]): void {
  for (const { id, title, description, earned, value, goal } of getAchievementProgress(state)) {
    if (earned || value < goal) continue;
    state.career.achievements[id] = { generation: state.career.generation, date: { ...state.clock.date } };
    if (feed) {
      feed.push({ type: 'achievement', id });
      pushNotification(state, 'achievement', title, description, id, `achievement-${id}`);
    }
  }
}

import type { GameState, MC, RankingEntry } from '@/types/game';
import { averageStatTotal, getWeekIndex } from './utils';

function leagueRating(mc: MC): number {
  const { wins, losses, championships } = mc.record;
  return Math.max(0, Math.round(
    500 + averageStatTotal(mc.stats) * 8 + wins * 18 - losses * 7 +
    championships * 50 + Math.sqrt(mc.hidden.clout) * 8,
  ));
}

export function refreshRankings(state: GameState): void {
  const previous = new Map(state.world.rankings.entries.map(({ mcId, rank }) => [mcId, rank]));
  const entries = Object.values(state.mcs)
    .filter((mc) => mc.status !== 'retired')
    .map((mc) => ({ mcId: mc.id, rating: leagueRating(mc) }))
    .sort((a, b) => b.rating - a.rating || (a.mcId < b.mcId ? -1 : a.mcId > b.mcId ? 1 : 0))
    .slice(0, 20)
    .map((entry, index): RankingEntry => {
      const previousRank = previous.get(entry.mcId);
      return previousRank === undefined
        ? { ...entry, rank: index + 1 }
        : { ...entry, rank: index + 1, previousRank };
    });
  state.world.rankings = { week: getWeekIndex(state.clock.date), entries };
}

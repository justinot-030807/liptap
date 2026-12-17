import { getFlipTopProfile, MC_POOL_BY_ID } from '@/data';
import { STARTER_MCS } from '@/data/starterMcs';
import type { GameState, MC, RankingEntry } from '@/types/game';
import { averageStatTotal, getAllKnownMcs, getWeekIndex } from './utils';

const STARTER_IDS = new Set(STARTER_MCS.map((mc) => mc.id));

function isRankedContender(state: GameState, mc: MC, signedIds: Set<string>): boolean {
  if (mc.status === 'retired') return false;
  const tpl = MC_POOL_BY_ID[mc.id];
  if (tpl?.leagueStatus === 'memoriam' || getFlipTopProfile(mc.id)?.leagueStatus === 'memoriam') return false;
  if (signedIds.has(mc.id) || mc.status === 'signed') return true;
  if (STARTER_IDS.has(mc.id)) return true;
  if (!tpl || tpl.leagueStatus === undefined || tpl.leagueStatus === 'active') return true;
  const live = Object.hasOwn(state.mcs, mc.id) ? state.mcs[mc.id] : undefined;
  if (!live) return false;
  const init = tpl.initialRecord;
  const basePlayed = init?.battlesPlayed ?? (init?.wins ?? 0) + (init?.losses ?? 0) + (init?.draws ?? 0);
  return live.record.battlesPlayed > basePlayed;
}

function leagueRating(mc: MC): number {
  const { wins, losses, championships } = mc.record;
  return Math.max(0, Math.round(
    500 + averageStatTotal(mc.stats) * 8 + wins * 18 - losses * 7 +
    championships * 50 + Math.sqrt(mc.hidden.clout) * 8,
  ));
}

export function refreshRankings(state: GameState): void {
  const previous = new Map(state.world.rankings.entries.map(({ mcId, rank }) => [mcId, rank]));
  const signedIds = new Set(state.rosterOrder);
  const entries = getAllKnownMcs(state)
    .filter((mc) => isRankedContender(state, mc, signedIds))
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

import { TOURNAMENTS_BY_ID, VENUES_BY_ID } from '@/data';
import { ISABUHAY_ID } from '@/data/balance';
import { YEAR_END_AWARDS, YEAR_END_DATE } from '@/data/career';
import type { GameFeedEvent } from '@/types/actions';
import type { AwardCategory, BattleResult, GameState, HallOfFameEntry, ID, Trophy } from '@/types/game';
import { playerSideOf } from './achievements';
import { getMcById } from './selectors';
import { applyCash, getWeekIndex, pushNotification } from './utils';

interface SeasonMc {
  id: ID;
  wins: number;
  losses: number;
  bodybags: number;
  titles: number;
  losingStreak: number;
  longestRecoveredSlump: number;
}

function honorees(state: GameState, ids: ID[]): HallOfFameEntry['honorees'] {
  return ids.flatMap((id) => {
    const mc = getMcById(state, id);
    return mc ? [{ name: mc.stageName, appearance: { ...mc.appearance } }] : [];
  });
}

export function archiveIsabuhayChampion(state: GameState, trophy: Trophy): void {
  if (trophy.tournamentDefId !== ISABUHAY_ID) return;
  const id = `champion-${state.career.generation}-${trophy.id}`;
  if (state.career.hallOfFame.some((entry) => entry.id === id)) return;
  state.career.hallOfFame.push({
    id, kind: 'isabuhay', generation: state.career.generation, year: trophy.year,
    honorees: honorees(state, trophy.mcIds),
    citation: 'Won the championship belt at Araneta Coliseum.',
    prize: TOURNAMENTS_BY_ID[ISABUHAY_ID]!.prizes.champion,
  });
}

export function scheduleYearEndAwards(state: GameState): void {
  const { year } = state.clock.date;
  const id = `year-end-awards-${year}`;
  if (state.calendar.some((event) => event.id === id)) return;
  state.calendar.push({
    id, date: { year, ...YEAR_END_DATE }, kind: 'year_end_awards', title: 'Year-End Awards',
    resolved: state.career.lastAwardsYear >= year,
  });
}

export function recordYearEndAwards(state: GameState, year: number, feed?: GameFeedEvent[]): void {
  if (year <= state.career.lastAwardsYear) return;
  const cutoff = getWeekIndex({ year, ...YEAR_END_DATE });
  const previousBattlers = new Set<ID>();
  const stats = new Map<ID, SeasonMc>();
  const battles: BattleResult[] = [];
  const entryCount = state.career.hallOfFame.length;

  for (const id of [...state.battles.history].reverse()) {
    const result = state.battles.results[id];
    if (!result) continue;
    const player = playerSideOf(result);
    if (!player) continue;
    const date = result.setup.date;
    if (date.year < year) {
      player.mcIds.forEach((mcId) => previousBattlers.add(mcId));
      continue;
    }
    if (date.year !== year || getWeekIndex(date) >= cutoff) continue;
    battles.push(result);
    for (const mcId of player.mcIds) {
      const entry = stats.get(mcId) ?? {
        id: mcId, wins: 0, losses: 0, bodybags: 0, titles: 0, losingStreak: 0, longestRecoveredSlump: 0,
      };
      if (player.side === result.verdict.winner) {
        entry.wins++;
        if (result.verdict.bodybag) entry.bodybags++;
        entry.longestRecoveredSlump = Math.max(entry.longestRecoveredSlump, entry.losingStreak);
        entry.losingStreak = 0;
      } else {
        entry.losses++;
        entry.losingStreak++;
      }
      stats.set(mcId, entry);
    }
  }

  for (const trophy of state.tournaments.trophies) {
    if (trophy.awardedOn.year !== year || getWeekIndex(trophy.awardedOn) >= cutoff) continue;
    for (const id of trophy.mcIds) {
      const mc = stats.get(id);
      if (mc) mc.titles++;
    }
  }

  function add(kind: AwardCategory, ids: ID[], citation: string) {
    const prize = feed ? YEAR_END_AWARDS[kind].prize : 0;
    state.career.hallOfFame.push({
      id: `award-${state.career.generation}-${year}-${kind}`,
      kind, generation: state.career.generation, year,
      honorees: honorees(state, ids), citation, prize,
    });
    if (feed) applyCash(state, 'prize', prize, YEAR_END_AWARDS[kind].name, feed);
  }

  const seasonRanking = [...stats.values()].filter((mc) => mc.wins > 0).sort((a, b) =>
    b.titles - a.titles || b.wins - a.wins || b.bodybags - a.bodybags || a.losses - b.losses ||
    (a.id < b.id ? -1 : 1));
  const countLabel = (count: number, label: string) => `${count} ${label}${count === 1 ? '' : 's'}`;
  const seasonCitation = (mc: SeasonMc) => [
    countLabel(mc.wins, 'win'), countLabel(mc.bodybags, 'bodybag'), countLabel(mc.titles, 'title'),
  ].join(' · ');
  const top = seasonRanking[0];
  if (top) add('mc_of_the_year', [top.id], seasonCitation(top));

  const bestBattle = battles.map((battle) => ({
    battle,
    score: Math.abs(battle.crowd.peakHype) + (battle.verdict.split === '2-1' ? 15 : 0) +
      (battle.verdict.overtime ? 10 : 0) + battle.rounds.reduce((sum, round) =>
        sum + round.performances.A.punchlinesLanded + round.performances.B.punchlinesLanded, 0),
  })).sort((a, b) => b.score - a.score)[0]?.battle;
  if (bestBattle) {
    add('best_battle', [...bestBattle.setup.sides.A.mcIds, ...bestBattle.setup.sides.B.mcIds],
      `${bestBattle.setup.sides.A.displayName} vs ${bestBattle.setup.sides.B.displayName} · ${VENUES_BY_ID[bestBattle.setup.venueId]?.name ?? 'Live stage'}`);
  }

  const viral = battles.flatMap((battle) => {
    const video = state.videos[battle.videoId];
    if (!video || video.uploadedOn.year !== year || video.uploadedWeekIndex >= cutoff) return [];
    const views = video.weeklyViews.slice(0, cutoff - video.uploadedWeekIndex + 1).reduce((sum, count) => sum + count, 0);
    return [{ battle, video, views }];
  }).sort((a, b) => b.views - a.views)[0];
  if (viral) {
    add('most_viral', playerSideOf(viral.battle)!.mcIds,
      `${viral.views.toLocaleString('en-PH')} views · ${viral.video.title}`);
  }

  const rookie = seasonRanking.find((mc) => !previousBattlers.has(mc.id) && mc.id !== state.career.legacyMcId);
  if (rookie) add('rookie', [rookie.id], seasonCitation(rookie));
  const comeback = seasonRanking.filter((mc) => mc.longestRecoveredSlump >= 2)
    .sort((a, b) => b.longestRecoveredSlump - a.longestRecoveredSlump)[0];
  if (comeback) add('comeback', [comeback.id], `Won again after ${comeback.longestRecoveredSlump} straight losses.`);

  state.career.lastAwardsYear = year;
  if (!feed) return;
  state.career.pendingAwardsYear = year;
  const count = state.career.hallOfFame.length - entryCount;
  pushNotification(state, 'trophy', `Year ${year} Awards`,
    count ? `${count} honours entered the Hall of Fame.` : 'The season closed without a nominee.');
}

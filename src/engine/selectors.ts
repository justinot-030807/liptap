import {
  BEATS,
  GEAR_BY_ID,
  STATION_UPGRADES,
  STUDIO_TIERS,
  TOURNAMENTS,
  TRAITS,
  VENUES_BY_ID,
} from '@/data';
import {
  CORE_STAT_KEYS,
  type BeatDef,
  type BracketMatch,
  type CoreStats,
  type GameState,
  type HiddenStats,
  type ID,
  type MC,
  type StudioStation,
  type StudioTierDef,
  type StudioTierLevel,
  type TournamentDef,
  type TournamentInstance,
  type VenueDef,
} from '@/types/game';
import { getAllKnownMcs, getCatalogMc, isMcInLiveBattle, isMcInTraining } from './utils';

/**
 * Compute effective core stats for an MC:
 * base stats + trait bonuses + equipped gear bonuses.
 * Note: effective values may exceed STAT_CAP (100) via gear/traits.
 */
export function getEffectiveStats(mc: MC, state?: GameState): CoreStats {
  const out: CoreStats = { ...mc.stats };

  for (const traitId of mc.traits) {
    const trait = TRAITS[traitId];
    if (!trait?.statBonus) continue;
    for (const key of CORE_STAT_KEYS) {
      const delta = trait.statBonus[key];
      if (delta) out[key] += delta;
    }
  }

  for (const ownedOrDefId of Object.values(mc.equippedGear)) {
    if (!ownedOrDefId) continue;
    const owned = state?.inventory[ownedOrDefId];
    const defId = owned ? owned.defId : ownedOrDefId;
    const gear = GEAR_BY_ID[defId];
    if (!gear?.statBonus) continue;
    for (const key of CORE_STAT_KEYS) {
      const delta = gear.statBonus[key];
      if (delta) out[key] += delta;
    }
  }

  for (const key of CORE_STAT_KEYS) {
    out[key] = Math.max(1, Math.round(out[key]));
  }

  return out;
}

/**
 * Compute effective hidden stats for an MC (chokeRisk, crowdAppeal, clout)
 * incorporating trait and equipped gear bonuses.
 */
export function getEffectiveHidden(mc: MC, state?: Pick<GameState, 'inventory'>): HiddenStats {
  const out: HiddenStats = { ...mc.hidden };

  for (const traitId of mc.traits) {
    const trait = TRAITS[traitId];
    if (!trait?.hiddenBonus) continue;
    if (trait.hiddenBonus.chokeRisk) out.chokeRisk += trait.hiddenBonus.chokeRisk;
    if (trait.hiddenBonus.crowdAppeal) out.crowdAppeal += trait.hiddenBonus.crowdAppeal;
    if (trait.hiddenBonus.clout) out.clout += trait.hiddenBonus.clout;
  }

  for (const ownedOrDefId of Object.values(mc.equippedGear)) {
    if (!ownedOrDefId) continue;
    const owned = state?.inventory[ownedOrDefId];
    const defId = owned ? owned.defId : ownedOrDefId;
    const gear = GEAR_BY_ID[defId];
    if (!gear?.hiddenBonus) continue;
    if (gear.hiddenBonus.chokeRisk) out.chokeRisk += gear.hiddenBonus.chokeRisk;
    if (gear.hiddenBonus.crowdAppeal) out.crowdAppeal += gear.hiddenBonus.crowdAppeal;
    if (gear.hiddenBonus.clout) out.clout += gear.hiddenBonus.clout;
  }

  out.chokeRisk = Math.max(0, Math.min(100, out.chokeRisk));
  out.crowdAppeal = Math.max(0, Math.min(100, out.crowdAppeal));
  out.clout = Math.max(0, out.clout);

  return out;
}

/** Clean overall rating (1..100+) computed from effective core stats. */
export function getMcOverall(mc: MC, state?: GameState): number {
  const stats = getEffectiveStats(mc, state);
  let sum = 0;
  for (const key of CORE_STAT_KEYS) {
    sum += stats[key];
  }
  return Math.max(1, Math.round(sum / CORE_STAT_KEYS.length));
}

/**
 * Peso cost to upgrade a studio station from its current level to the next,
 * or `null` if the station is already at max level.
 */
export function getStationUpgradeCost(station: StudioStation): number | null {
  const upgradeDef = STATION_UPGRADES.find((u) => u.type === station.type);
  if (!upgradeDef) return null;
  const idx = station.level - 1;
  if (idx < 0 || idx >= upgradeDef.levelCosts.length) return null;
  return upgradeDef.levelCosts[idx] ?? null;
}

/**
 * Tournaments the player's label & roster currently qualify for
 * (meeting `minLabelFame`, roster size for format, and `minClout`).
 */
export function getEligibleTournaments(
  state: Pick<GameState, 'mcs' | 'rosterOrder' | 'studio' | 'inventory'>,
): TournamentDef[] {
  const signedMcs = state.rosterOrder
    .map((id) => state.mcs[id])
    .filter((m): m is MC => Boolean(m && m.status === 'signed'));
  const clouts = signedMcs.map((mc) => getEffectiveHidden(mc, state).clout).sort((a, b) => b - a);
  const topClout = clouts[0] ?? 0;
  const topPairAverage = (topClout + (clouts[1] ?? 0)) / 2;
  return TOURNAMENTS.filter((t) => {
    if (state.studio.labelFame < t.minLabelFame) return false;
    return t.format === '2v2'
      ? clouts.length >= 2 && topPairAverage >= t.minClout
      : clouts.length >= 1 && topClout >= t.minClout;
  });
}

/**
 * Finds the next ready (or live) bracket match involving a player entrant
 * in the given tournament instance.
 */
export function getNextPlayerMatch(
  instance: TournamentInstance,
  state?: GameState,
): BracketMatch | null {
  const playerEntrantIds = new Set(
    instance.entrants
      .filter((e) => {
        if (e.isPlayer) return true;
        if (!state) return false;
        return e.mcIds.some((id) => state.mcs[id]?.status === 'signed');
      })
      .map((e) => e.id),
  );

  if (playerEntrantIds.size === 0) return null;

  const roundOrder = new Map(instance.rounds.map((r, i) => [r, i]));

  const candidates = instance.matches
    .filter(
      (m) =>
        (m.status === 'ready' || m.status === 'live') &&
        ((m.entrantA && playerEntrantIds.has(m.entrantA)) ||
          (m.entrantB && playerEntrantIds.has(m.entrantB))),
    )
    .sort((a, b) => {
      const ra = roundOrder.get(a.round) ?? 99;
      const rb = roundOrder.get(b.round) ?? 99;
      if (ra !== rb) return ra - rb;
      return a.slot - b.slot;
    });

  return candidates[0] ?? null;
}

export function getMcById(state: GameState, id: ID): MC | undefined {
  return state.mcs[id] ?? getCatalogMc(id);
}

export function getVenueById(id: ID): VenueDef | undefined {
  return VENUES_BY_ID[id];
}

export function getBeatById(id: ID): BeatDef | undefined {
  return BEATS.find((b) => b.id === id);
}

export function getStudioTierDef(tier: StudioTierLevel): StudioTierDef {
  return STUDIO_TIERS.find((t) => t.tier === tier) ?? STUDIO_TIERS[0]!;
}

export function getSignedMcs(state: GameState): MC[] {
  return state.rosterOrder
    .map((id) => state.mcs[id])
    .filter((m): m is MC => Boolean(m && m.status === 'signed'));
}

export function getFreeAgents(state: GameState): MC[] {
  return getAllKnownMcs(state).filter((m) => m.status === 'free_agent');
}

export function getRivals(state: GameState): MC[] {
  return getAllKnownMcs(state).filter((m) => m.status === 'rival');
}

export function isMcBusy(state: GameState, mcId: ID): boolean {
  const mc = state.mcs[mcId];
  if (!mc) return false;
  return (
    mc.restWeeks > 0 ||
    isMcInTraining(state, mcId) ||
    isMcInLiveBattle(state, mcId)
  );
}

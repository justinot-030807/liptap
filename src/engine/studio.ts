import {
  STATION_DEFS,
  STATION_UPGRADES,
  STUDIO_TIERS,
} from '@/data';
import type { ActionResult, GameFeedEvent } from '@/types/actions';
import type {
  Footprint,
  GameState,
  GridPoint,
  ID,
  StaffMember,
  StaffTemplate,
  StationType,
  StudioStation,
} from '@/types/game';
import { getStationUpgradeCost, getStudioTierDef } from './selectors';
import {
  applyCash,
  checkUnlocks,
  recordContentUnlock,
  err,
  nextId,
  ok,
  okVoid,
  pushNotification,
  takeRng,
  commitRng,
} from './utils';

function canPlaceStation(
  state: GameState,
  footprint: Footprint,
  pos: GridPoint,
  ignoreStationId?: ID,
): boolean {
  if (!Number.isInteger(pos.x) || !Number.isInteger(pos.y)) return false;
  const tierDef = getStudioTierDef(state.studio.tier);
  if (
    pos.x < 0 ||
    pos.y < 0 ||
    pos.x + footprint.w > tierDef.gridSize.w ||
    pos.y + footprint.h > tierDef.gridSize.h
  ) {
    return false;
  }

  for (const existing of state.studio.stations) {
    if (ignoreStationId && existing.id === ignoreStationId) continue;
    const def = STATION_DEFS[existing.type];
    const overlapX =
      pos.x < existing.position.x + def.footprint.w &&
      pos.x + footprint.w > existing.position.x;
    const overlapY =
      pos.y < existing.position.y + def.footprint.h &&
      pos.y + footprint.h > existing.position.y;
    if (overlapX && overlapY) {
      return false;
    }
  }

  return true;
}

export function buildStation(
  state: GameState,
  type: StationType,
  position: GridPoint,
): ActionResult<ID> {
  const def = STATION_DEFS[type];
  if (!def) {
    return err('not_found', `Hindi kilalang station type: "${type}".`);
  }

  if (state.studio.tier < def.unlockTier) {
    return err(
      'locked',
      `Kailangan ng Studio Tier ${def.unlockTier} bago maitayo ang ${def.name}.`,
    );
  }

  const tierDef = getStudioTierDef(state.studio.tier);
  if (state.studio.stations.length >= tierDef.maxStations) {
    return err(
      'limit_reached',
      `Puno na ang station slots (${state.studio.stations.length}/${tierDef.maxStations}). Mag-upgrade ng studio tier!`,
    );
  }

  if (!canPlaceStation(state, def.footprint, position)) {
    return err(
      'invalid_input',
      `Hindi kasya ang ${def.name} (${def.footprint.w}x${def.footprint.h}) sa pwestong (${position.x}, ${position.y}).`,
    );
  }

  if (state.finances.cash < def.buildCost) {
    return err(
      'insufficient_funds',
      `Kulang ang pondo para sa ${def.name} (₱${def.buildCost.toLocaleString('en-PH')}).`,
    );
  }

  applyCash(state, 'build', -def.buildCost, `Built ${def.name}`);

  const station: StudioStation = {
    id: nextId(state, 'stn'),
    type,
    level: 1,
    position: { x: position.x, y: position.y },
    occupiedBy: null,
  };
  state.studio.stations.push(station);

  return ok(station.id);
}

export function upgradeStation(
  state: GameState,
  stationId: ID,
): ActionResult {
  const station = state.studio.stations.find((s) => s.id === stationId);
  if (!station) {
    return err('not_found', 'Hindi mahanap ang station na ito.');
  }
  if (station.occupiedBy !== null) {
    return err('busy', 'May nag-eensayo pa sa station na ito.');
  }

  const def = STATION_DEFS[station.type];
  const cost = getStationUpgradeCost(station);
  if (station.level >= def.maxLevel || cost === null) {
    return err('limit_reached', `Max level na ang ${def.name}.`);
  }

  if (state.finances.cash < cost) {
    return err(
      'insufficient_funds',
      `Kulang ang pera para i-upgrade ang ${def.name} (₱${cost.toLocaleString('en-PH')}).`,
    );
  }

  applyCash(
    state,
    'upgrade',
    -cost,
    `Upgraded ${def.name} to Lv.${station.level + 1}`,
  );
  station.level += 1;

  return okVoid();
}

export function moveStation(
  state: GameState,
  stationId: ID,
  position: GridPoint,
): ActionResult {
  const station = state.studio.stations.find((s) => s.id === stationId);
  if (!station) {
    return err('not_found', 'Hindi mahanap ang station na ito.');
  }
  if (station.occupiedBy !== null) {
    return err('busy', 'Hindi pwedeng ilipat ang station habang may nag-eensayo.');
  }

  const def = STATION_DEFS[station.type];
  if (!canPlaceStation(state, def.footprint, position, station.id)) {
    return err(
      'invalid_input',
      `Hindi kasya o may nakaharang sa (${position.x}, ${position.y}).`,
    );
  }

  station.position = { x: position.x, y: position.y };
  return okVoid();
}

export function sellStation(state: GameState, stationId: ID): ActionResult {
  const idx = state.studio.stations.findIndex((s) => s.id === stationId);
  if (idx === -1) {
    return err('not_found', 'Hindi mahanap ang station na ito.');
  }
  const station = state.studio.stations[idx]!;
  if (station.occupiedBy !== null) {
    return err('busy', 'May nag-eensayo pa sa station na ito.');
  }

  const def = STATION_DEFS[station.type];
  const upg = STATION_UPGRADES.find((u) => u.type === station.type);
  let totalInvested = def.buildCost;
  if (upg) {
    for (let i = 0; i < station.level - 1; i++) {
      totalInvested += upg.levelCosts[i] ?? 0;
    }
  }
  const refund = Math.round(totalInvested * 0.5);

  applyCash(state, 'build', refund, `Sold ${def.name} (Lv.${station.level})`);
  state.studio.stations.splice(idx, 1);

  return okVoid();
}

export function upgradeStudioTier(
  state: GameState,
  feed: GameFeedEvent[],
): ActionResult {
  if (state.studio.tier >= 5) {
    return err('limit_reached', 'Nasa pinakamataas na Studio Tier ka na!');
  }

  const nextTier = STUDIO_TIERS.find((t) => t.tier === state.studio.tier + 1);
  if (!nextTier) {
    return err('limit_reached', 'Wala nang mas mataas na Studio Tier.');
  }

  if (state.studio.labelFame < nextTier.requiredFame) {
    return err(
      'locked',
      `Kailangan ng ${nextTier.requiredFame} Label Fame para sa ${nextTier.name}.`,
    );
  }

  if (state.finances.cash < nextTier.upgradeCost) {
    return err(
      'insufficient_funds',
      `Kulang ang pondo para sa ${nextTier.name} (₱${nextTier.upgradeCost.toLocaleString('en-PH')}).`,
    );
  }

  applyCash(
    state,
    'upgrade',
    -nextTier.upgradeCost,
    `Upgraded studio to ${nextTier.name}`,
    feed,
  );
  state.studio.tier = nextTier.tier;
  recordContentUnlock(state, feed, 'tier', String(nextTier.tier));
  pushNotification(
    state,
    'unlock',
    `Bagong Studio: ${nextTier.name}!`,
    nextTier.description,
  );
  checkUnlocks(state, feed);

  return okVoid();
}

const PROCEDURAL_STAFF_NAMES: Record<StaffTemplate['role'], string[]> = {
  beatmaker: ['DJ Kiko', 'Pards Loops', 'Sampaloc Beats', 'Noypi MPC'],
  hype_man: ['Kuya Ingay', 'Tito Sigaw', 'Bong Hype', 'Dondon Mic'],
  videographer: ['Direk Manny', 'Cam Boyet', 'Rica Cuts', 'Lenny Lens'],
  manager: ['Boss Arturo', 'Ma’am Sol', 'Donya Vicky', 'Kuya Rodel'],
};

export function hireStaff(
  state: GameState,
  candidateIndex: number,
): ActionResult<ID> {
  if (
    !Number.isInteger(candidateIndex) ||
    candidateIndex < 0 ||
    candidateIndex >= state.staffCandidates.length
  ) {
    return err('not_found', 'Walang staff candidate sa napiling index.');
  }

  const tierDef = getStudioTierDef(state.studio.tier);
  if (state.studio.staff.length >= tierDef.maxStaff) {
    return err(
      'limit_reached',
      `Puno na ang staff slots (${state.studio.staff.length}/${tierDef.maxStaff}). Mag-upgrade ng studio tier!`,
    );
  }

  const candidate = state.staffCandidates[candidateIndex]!;
  if (state.finances.cash < candidate.hireFee) {
    return err(
      'insufficient_funds',
      `Kulang ang pondo para i-hire si ${candidate.nickname} (₱${candidate.hireFee.toLocaleString('en-PH')}).`,
    );
  }

  applyCash(
    state,
    'hire',
    -candidate.hireFee,
    `Hired ${candidate.nickname} (${candidate.role})`,
  );

  const member: StaffMember = {
    id: nextId(state, 'stf'),
    name: candidate.name,
    nickname: candidate.nickname,
    role: candidate.role,
    skill: candidate.skill,
    salary: candidate.salary,
    hiredOn: { ...state.clock.date },
    appearance: { ...candidate.appearance },
    quip: candidate.quip,
  };
  state.studio.staff.push(member);
  state.staffCandidates.splice(candidateIndex, 1);

  if (state.staffCandidates.length < 4) {
    const rng = takeRng(state);
    const names = PROCEDURAL_STAFF_NAMES[candidate.role];
    const nickname = rng.pick(names);
    const skill = rng.int(2, 6);
    state.staffCandidates.push({
      name: `${nickname} Reyes`,
      nickname,
      role: candidate.role,
      skill,
      salary: 400 + skill * 150,
      hireFee: 900 + skill * 420,
      quip: candidate.quip,
      appearance: { ...candidate.appearance, seed: rng.int(200, 9999) },
    });
    commitRng(state, rng);
  }

  return ok(member.id);
}

export function fireStaff(state: GameState, staffId: ID): ActionResult {
  const idx = state.studio.staff.findIndex((s) => s.id === staffId);
  if (idx === -1) {
    return err('not_found', 'Hindi mahanap ang staff member na ito.');
  }
  state.studio.staff.splice(idx, 1);
  return okVoid();
}

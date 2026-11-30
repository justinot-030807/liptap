import { GEAR_BY_ID, MC_POOL_BY_ID } from '@/data';
import type { ActionResult } from '@/types/actions';
import type { GameState, GearSlot, ID, OwnedGear } from '@/types/game';
import { getStudioTierDef } from './selectors';
import {
  applyCash,
  ensureMcFromPool,
  err,
  getStaffSkillSum,
  isMcInLiveBattle,
  isMcInTraining,
  nextId,
  ok,
  okVoid,
} from './utils';

export function isMcInActiveTournament(state: GameState, mcId: ID): boolean {
  for (const instanceId of Object.values(state.tournaments.registrations)) {
    const inst = state.tournaments.instances[instanceId];
    if (!inst || inst.status === 'completed') continue;
    if (inst.entrants.some((e) => e.isPlayer && e.mcIds.includes(mcId))) {
      return true;
    }
  }
  return false;
}

export function signMc(state: GameState, templateOrMcId: ID): ActionResult<ID> {
  const mc = ensureMcFromPool(state, templateOrMcId);
  if (!mc) {
    return err('not_found', `Hindi mahanap ang MC ("${templateOrMcId}").`);
  }

  if (mc.status === 'signed') {
    return err('invalid_state', `Nasa roster mo na si ${mc.stageName}.`);
  }
  if (mc.status === 'retired') {
    return err('invalid_state', `Nagretiro na si ${mc.stageName}.`);
  }

  const tierDef = getStudioTierDef(state.studio.tier);
  if (state.rosterOrder.length >= tierDef.maxRoster) {
    return err(
      'limit_reached',
      `Puno na ang roster (${state.rosterOrder.length}/${tierDef.maxRoster}). I-upgrade muna ang studio tier!`,
    );
  }

  if (mc.status === 'rival') {
    const requiredFame = Math.max(50, Math.round(mc.hidden.clout * 1.2));
    if (state.studio.labelFame < requiredFame) {
      return err(
        'locked',
        `Kailangan ng ${requiredFame} Label Fame para ma-pirate si ${mc.stageName}.`,
      );
    }
  }

  const tpl = MC_POOL_BY_ID[mc.id];
  const baseFee = tpl ? tpl.signingFee : Math.max(1000, mc.level * 1200);
  const baseSalary = tpl ? tpl.askingSalary : Math.max(500, mc.level * 450);

  const managerSkill = getStaffSkillSum(state, 'manager');
  const discount = Math.min(0.4, managerSkill * 0.04);
  const rivalMultiplier = mc.status === 'rival' ? 1.25 : 1;
  const finalFee = Math.round(baseFee * rivalMultiplier * (1 - discount));

  if (state.finances.cash < finalFee) {
    return err(
      'insufficient_funds',
      `Kulang ang pera para pirmahan si ${mc.stageName} (kailangan ₱${finalFee.toLocaleString('en-PH')}).`,
    );
  }

  applyCash(state, 'signing', -finalFee, `Signed ${mc.stageName}`);
  mc.status = 'signed';
  mc.mood = 'confident';
  mc.restWeeks = 0;
  mc.contract = {
    salary: baseSalary,
    signedOn: { ...state.clock.date },
    lengthWeeks: 52,
    revenueShare: 0.2,
  };

  if (!state.rosterOrder.includes(mc.id)) {
    state.rosterOrder.push(mc.id);
  }

  return ok(mc.id);
}

export function releaseMc(state: GameState, mcId: ID): ActionResult {
  const mc = state.mcs[mcId];
  if (!mc) {
    return err('not_found', 'Hindi mahanap ang MC na ito.');
  }
  if (mc.status !== 'signed') {
    return err('invalid_state', `Hindi naka-sign sa label si ${mc.stageName}.`);
  }
  if (state.rosterOrder.length <= 1) {
    return err('invalid_state', 'Kailangan ng kahit isang MC sa roster ng label!');
  }
  if (isMcInTraining(state, mcId)) {
    return err('busy', `Nag-eensayo pa si ${mc.stageName}.`);
  }
  if (isMcInLiveBattle(state, mcId)) {
    return err('busy', `Nasa gitna ng laban si ${mc.stageName}.`);
  }
  if (isMcInActiveTournament(state, mcId)) {
    return err('busy', `Nasa active tournament bracket pa si ${mc.stageName}.`);
  }

  removeMcFromRoster(state, mc);
  return okVoid();
}

/** Release equipment and preserve the MC's career when a deal ends. */
export function removeMcFromRoster(state: GameState, mc: GameState['mcs'][ID]): void {
  for (const [slot, ownedId] of Object.entries(mc.equippedGear) as [GearSlot, ID | undefined][]) {
    if (!ownedId) continue;
    const item = state.inventory[ownedId];
    if (item) {
      item.equippedBy = null;
    }
    delete mc.equippedGear[slot];
  }

  mc.status = 'free_agent';
  mc.contract = null;
  mc.restWeeks = 0;
  state.rosterOrder = state.rosterOrder.filter((id) => id !== mc.id);
}

export function restMc(state: GameState, mcId: ID): ActionResult {
  const mc = state.mcs[mcId];
  if (!mc) {
    return err('not_found', 'Hindi mahanap ang MC na ito.');
  }
  if (mc.status !== 'signed') {
    return err('invalid_state', `Hindi naka-sign sa label si ${mc.stageName}.`);
  }
  if (isMcInTraining(state, mcId)) {
    return err('busy', `Tapusin muna ang training ni ${mc.stageName}.`);
  }
  if (isMcInLiveBattle(state, mcId)) {
    return err('busy', `Nasa laban pa si ${mc.stageName}.`);
  }
  if (mc.restWeeks > 0) {
    return err('busy', `Nagpapahinga na si ${mc.stageName}.`);
  }

  mc.restWeeks = 1;
  mc.energy = mc.maxEnergy;
  if (mc.mood === 'tired' || mc.mood === 'tilted' || mc.mood === 'slump') {
    mc.mood = 'steady';
  } else if (mc.mood === 'steady') {
    mc.mood = 'confident';
  }

  return okVoid();
}

export function buyGear(state: GameState, gearDefId: ID): ActionResult<ID> {
  const def = GEAR_BY_ID[gearDefId];
  if (!def) {
    return err('not_found', `Walang gear na "${gearDefId}".`);
  }
  if (state.studio.labelFame < def.unlockFame && !state.unlocks.gear.includes(def.id)) {
    return err(
      'locked',
      `Kailangan ng ${def.unlockFame} Label Fame para mabili ang ${def.name}.`,
    );
  }
  if (state.finances.cash < def.price) {
    return err(
      'insufficient_funds',
      `Kulang ang pera para sa ${def.name} (₱${def.price.toLocaleString('en-PH')}).`,
    );
  }

  applyCash(state, 'gear', -def.price, `Bought gear: ${def.name}`);

  const ownedId = nextId(state, 'gear');
  const item: OwnedGear = {
    id: ownedId,
    defId: def.id,
    equippedBy: null,
  };
  state.inventory[ownedId] = item;

  return ok(ownedId);
}

export function equipGear(
  state: GameState,
  mcId: ID,
  ownedGearId: ID,
): ActionResult {
  const mc = state.mcs[mcId];
  if (!mc) {
    return err('not_found', 'Hindi mahanap ang MC na ito.');
  }
  if (mc.status !== 'signed') {
    return err('invalid_state', `Hindi naka-sign si ${mc.stageName}.`);
  }
  if (isMcInLiveBattle(state, mcId)) {
    return err('busy', `Hindi pwedeng magpalit ng gear habang nasa laban si ${mc.stageName}.`);
  }

  const item = state.inventory[ownedGearId];
  if (!item) {
    return err('not_found', 'Wala sa inventory ang gear na ito.');
  }
  const def = GEAR_BY_ID[item.defId];
  if (!def) {
    return err('not_found', 'Hindi makita ang gear definition.');
  }

  if (item.equippedBy && item.equippedBy !== mcId) {
    if (isMcInLiveBattle(state, item.equippedBy)) {
      return err('busy', 'Suot pa ng MC na nasa live battle ang gear na ito.');
    }
    const prevMc = state.mcs[item.equippedBy];
    if (prevMc && prevMc.equippedGear[def.slot] === ownedGearId) {
      delete prevMc.equippedGear[def.slot];
    }
  }

  const existingOwnedId = mc.equippedGear[def.slot];
  if (existingOwnedId && state.inventory[existingOwnedId]) {
    state.inventory[existingOwnedId]!.equippedBy = null;
  }

  mc.equippedGear[def.slot] = ownedGearId;
  item.equippedBy = mcId;

  return okVoid();
}

export function unequipGear(
  state: GameState,
  mcId: ID,
  slot: GearSlot,
): ActionResult {
  const mc = state.mcs[mcId];
  if (!mc) {
    return err('not_found', 'Hindi mahanap ang MC na ito.');
  }
  if (mc.status !== 'signed') {
    return err('invalid_state', `Hindi naka-sign si ${mc.stageName}.`);
  }
  if (isMcInLiveBattle(state, mcId)) {
    return err('busy', `Hindi pwedeng magtanggal ng gear habang nasa laban si ${mc.stageName}.`);
  }

  const ownedId = mc.equippedGear[slot];
  if (!ownedId) {
    return err('not_found', `Walang nakasuot na gear sa ${slot} slot.`);
  }

  if (state.inventory[ownedId]) {
    state.inventory[ownedId]!.equippedBy = null;
  }
  delete mc.equippedGear[slot];

  return okVoid();
}

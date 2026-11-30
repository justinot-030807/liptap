import { COMBOS, DRILLS_BY_ID, STATION_DEFS, TRAITS } from '@/data';
import type { ActionResult, GameFeedEvent } from '@/types/actions';
import {
  CORE_STAT_KEYS,
  STAT_CAP,
  type BattleTactic,
  type GameState,
  type HiddenDelta,
  type ID,
  type StatDelta,
  type TrainingResult,
  type TrainingSession,
} from '@/types/game';
import { MOOD_IMPACT, personalityTrainingBonus } from './personality';
import {
  applyCash,
  awardMcXp,
  clamp,
  commitRng,
  err,
  getStaffSkillSum,
  isMcInLiveBattle,
  isMcInTraining,
  nextId,
  ok,
  okVoid,
  pushNotification,
  takeRng,
} from './utils';

export function startTraining(
  state: GameState,
  mcId: ID,
  drillId: ID,
  stationId: ID,
): ActionResult<ID> {
  const mc = state.mcs[mcId];
  if (!mc) {
    return err('not_found', 'Hindi mahanap ang MC na ito.');
  }
  if (mc.status !== 'signed') {
    return err('invalid_state', `Hindi naka-sign sa label si ${mc.stageName}.`);
  }
  if (mc.restWeeks > 0) {
    return err('busy', `Nagpapahinga pa si ${mc.stageName}.`);
  }
  if (isMcInTraining(state, mcId)) {
    return err('busy', `May kasalukuyang training pa si ${mc.stageName}.`);
  }
  if (isMcInLiveBattle(state, mcId)) {
    return err('busy', `Nasa live battle si ${mc.stageName}.`);
  }

  const drill = DRILLS_BY_ID[drillId];
  if (!drill) {
    return err('not_found', `Hindi mahanap ang drill ("${drillId}").`);
  }

  const station = state.studio.stations.find((s) => s.id === stationId);
  if (!station) {
    return err('not_found', 'Hindi mahanap ang napiling station.');
  }
  if (station.type !== drill.station) {
    return err(
      'invalid_input',
      `Hindi bagay ang ${drill.name} sa ${STATION_DEFS[station.type].name}.`,
    );
  }
  if (station.level < drill.minStationLevel) {
    return err(
      'locked',
      `Kailangan ng Lv.${drill.minStationLevel} ${STATION_DEFS[station.type].name} para sa ${drill.name}.`,
    );
  }
  if (station.occupiedBy !== null) {
    return err('busy', 'May ibang MC na gumagamit ng station na ito.');
  }
  if (mc.energy < drill.energyCost) {
    return err(
      'insufficient_energy',
      `Pagod na si ${mc.stageName} (kailangan ${drill.energyCost} energy).`,
    );
  }
  if (state.finances.cash < drill.cost) {
    return err(
      'insufficient_funds',
      `Kulang ang pondo para sa ${drill.name} (₱${drill.cost.toLocaleString('en-PH')}).`,
    );
  }

  applyCash(state, 'training', -drill.cost, `${mc.stageName}: ${drill.name}`);
  mc.energy -= drill.energyCost;
  if (mc.energy <= 15) {
    mc.mood = 'tired';
  }

  const session: TrainingSession = {
    id: nextId(state, 'trn'),
    mcId,
    drillId,
    stationId,
    startTick: state.clock.totalTicks,
    endTick: state.clock.totalTicks + drill.durationTicks,
  };

  station.occupiedBy = mcId;
  state.training.active.push(session);

  return ok(session.id);
}

export function cancelTraining(state: GameState, sessionId: ID): ActionResult {
  const idx = state.training.active.findIndex((s) => s.id === sessionId);
  if (idx === -1) {
    return err('not_found', 'Hindi mahanap ang training session.');
  }
  const session = state.training.active[idx]!;
  state.training.active.splice(idx, 1);

  const station = state.studio.stations.find((s) => s.id === session.stationId);
  if (station && station.occupiedBy === session.mcId) {
    station.occupiedBy = null;
  }

  const mc = state.mcs[session.mcId];
  const drill = DRILLS_BY_ID[session.drillId];
  if (mc && drill) {
    mc.energy = Math.min(mc.maxEnergy, mc.energy + Math.round(drill.energyCost * 0.5));
    const refund = Math.round(drill.cost * 0.5);
    if (refund > 0) {
      applyCash(state, 'training', refund, `Cancelled ${drill.name}`);
    }
  }

  return okVoid();
}

export function completeTrainingSession(
  state: GameState,
  session: TrainingSession,
  feed: GameFeedEvent[],
): void {
  const station = state.studio.stations.find((s) => s.id === session.stationId);
  if (station && station.occupiedBy === session.mcId) {
    station.occupiedBy = null;
  }

  const mc = state.mcs[session.mcId];
  const drill = DRILLS_BY_ID[session.drillId];
  if (!mc || !drill) return;

  const rng = takeRng(state);
  const stationDef = STATION_DEFS[drill.station];
  const stationMult = station
    ? 1 + (station.level - 1) * stationDef.gainBonusPerLevel
    : 1;
  const beatmakerSkill = getStaffSkillSum(state, 'beatmaker');
  const beatmakerMult = 1 + beatmakerSkill * 0.03;

  const motivation = MOOD_IMPACT[mc.mood].training * personalityTrainingBonus(mc.personality, drill.station);

  const greatChance = clamp(
    drill.greatChance + (mc.mood === 'fired_up' ? 0.05 : 0),
    0,
    0.5,
  );
  const great = rng.chance(greatChance);
  const greatMult = great ? 1.5 : 1;

  const appliedGains: StatDelta = {};

  for (const key of CORE_STAT_KEYS) {
    const base = drill.statGains[key];
    if (!base || base <= 0) continue;

    const staffBonus = key === 'flow' || key === 'delivery' ? beatmakerMult : 1;
    const raw = base * stationMult * staffBonus * motivation * greatMult;
    const current = mc.stats[key];
    const pot = mc.potential[key];

    if (current >= STAT_CAP) continue;

    let actual = 0;
    if (current < pot) {
      const rounded = Math.max(1, Math.round(raw));
      const room = pot - current;
      if (rounded <= room) {
        actual = rounded;
      } else {
        const overflow = rounded - room;
        actual = room + Math.floor(overflow * 0.25);
      }
    } else {
      // Training past potential yields diminishing gains toward STAT_CAP
      const reduced = raw * 0.25;
      const whole = Math.floor(reduced);
      const frac = reduced - whole;
      actual = whole + (rng.chance(frac) ? 1 : 0);
    }

    actual = Math.min(STAT_CAP - current, Math.max(0, actual));
    if (actual > 0) {
      mc.stats[key] = current + actual;
      appliedGains[key] = actual;
    }
  }

  const appliedHidden: HiddenDelta = {};
  if (drill.hiddenChanges) {
    if (drill.hiddenChanges.chokeRisk) {
      const before = mc.hidden.chokeRisk;
      mc.hidden.chokeRisk = clamp(before + drill.hiddenChanges.chokeRisk, 0, 100);
      appliedHidden.chokeRisk = mc.hidden.chokeRisk - before;
    }
    if (drill.hiddenChanges.crowdAppeal) {
      const before = mc.hidden.crowdAppeal;
      mc.hidden.crowdAppeal = clamp(before + drill.hiddenChanges.crowdAppeal, 0, 100);
      appliedHidden.crowdAppeal = mc.hidden.crowdAppeal - before;
    }
    if (drill.hiddenChanges.clout) {
      const gain = Math.round(drill.hiddenChanges.clout * greatMult);
      mc.hidden.clout = Math.max(0, mc.hidden.clout + gain);
      appliedHidden.clout = gain;
    }
  }

  let newTactic: BattleTactic | undefined;
  if (drill.unlocksTactic && !mc.knownTactics.includes(drill.unlocksTactic)) {
    mc.knownTactics.push(drill.unlocksTactic);
    newTactic = drill.unlocksTactic;
  }

  commitRng(state, rng);

  // Kairosoft combo check against the MC's previous completed drill
  let comboId: ID | undefined;
  let newTrait: TrainingResult['newTrait'];

  const prev = state.training.lastDrillByMc[mc.id];
  if (prev && prev.drillId !== drill.id) {
    const deltaTicks = state.clock.totalTicks - prev.finishedTick;
    const matchedCombo = COMBOS.find(
      (c) =>
        deltaTicks <= c.windowTicks &&
        ((c.drillIds[0] === prev.drillId && c.drillIds[1] === drill.id) ||
          (c.drillIds[1] === prev.drillId && c.drillIds[0] === drill.id)),
    );

    if (matchedCombo) {
      comboId = matchedCombo.id;

      for (const key of CORE_STAT_KEYS) {
        const bonus = matchedCombo.bonusGains[key];
        if (!bonus || bonus <= 0) continue;
        const room = STAT_CAP - mc.stats[key];
        const actualBonus = Math.min(room, bonus);
        if (actualBonus > 0) {
          mc.stats[key] += actualBonus;
          appliedGains[key] = (appliedGains[key] ?? 0) + actualBonus;
        }
      }

      if (matchedCombo.bonusHidden) {
        if (matchedCombo.bonusHidden.chokeRisk) {
          const before = mc.hidden.chokeRisk;
          mc.hidden.chokeRisk = clamp(
            before + matchedCombo.bonusHidden.chokeRisk,
            0,
            100,
          );
          appliedHidden.chokeRisk =
            (appliedHidden.chokeRisk ?? 0) + (mc.hidden.chokeRisk - before);
        }
        if (matchedCombo.bonusHidden.crowdAppeal) {
          const before = mc.hidden.crowdAppeal;
          mc.hidden.crowdAppeal = clamp(
            before + matchedCombo.bonusHidden.crowdAppeal,
            0,
            100,
          );
          appliedHidden.crowdAppeal =
            (appliedHidden.crowdAppeal ?? 0) + (mc.hidden.crowdAppeal - before);
        }
        if (matchedCombo.bonusHidden.clout) {
          mc.hidden.clout += matchedCombo.bonusHidden.clout;
          appliedHidden.clout =
            (appliedHidden.clout ?? 0) + matchedCombo.bonusHidden.clout;
        }
      }

      if (
        matchedCombo.grantsTrait &&
        !mc.traits.includes(matchedCombo.grantsTrait)
      ) {
        mc.traits.push(matchedCombo.grantsTrait);
        newTrait = matchedCombo.grantsTrait;
      }

      if (!state.training.discoveredCombos.includes(matchedCombo.id)) {
        state.training.discoveredCombos.push(matchedCombo.id);
      }
      state.lifetime.combosTriggered += 1;

      feed.push({ type: 'combo', mcId: mc.id, comboId: matchedCombo.id });
      const traitName = newTrait ? ` (${TRAITS[newTrait]?.name ?? newTrait})` : '';
      pushNotification(
        state,
        'combo',
        `COMBO! ${matchedCombo.name}`,
        `${mc.stageName} triggered ${matchedCombo.name}${traitName}! ${matchedCombo.description}`,
        mc.id,
      );
    }
  }

  state.training.lastDrillByMc[mc.id] = {
    drillId: drill.id,
    finishedTick: state.clock.totalTicks,
  };

  if (great) {
    pushNotification(
      state,
      'great',
      `GREAT! ${mc.stageName}`,
      `Solid ang ${drill.name} session — x1.5 stat & XP boost!`,
      mc.id,
    );
  }

  const xpGained = Math.round(drill.xp * greatMult);
  const leveledUp = awardMcXp(state, mc, xpGained, feed);

  const result: TrainingResult = {
    sessionId: session.id,
    mcId: mc.id,
    drillId: drill.id,
    gains: appliedGains,
    hiddenChanges: appliedHidden,
    xpGained,
    great,
    comboId,
    leveledUp,
    newTactic,
    newTrait,
  };

  state.training.recentResults.unshift(result);
  if (state.training.recentResults.length > 50) {
    state.training.recentResults.length = 50;
  }

  feed.push({ type: 'training_done', result });
}

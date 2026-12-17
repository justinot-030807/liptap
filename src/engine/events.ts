import { GEAR_BY_ID, getFlipTopProfile, MC_POOL_BY_ID, TRAITS } from '@/data';
import { CALLOUT_EVENT, WEEKLY_EVENTS, type WeeklyEventDefinition } from '@/data/events';
import { formatPeso } from '@/lib/utils';
import type { ActionResult, GameFeedEvent } from '@/types/actions';
import { CORE_STAT_KEYS, STAT_CAP, type GameState, type MC, type Range, type WeeklyEvent } from '@/types/game';
import { changeRivalryHeat, findRivalCallout, markCallout, rivalryHeat } from './rivalry';
import { getMcById } from './selectors';
import { applyCash, checkUnlocks, clamp, ensureMcFromPool, err, getAllKnownMcs, getWeekIndex, ok, pushNotification, recordContentUnlock } from './utils';
import { eventRng, nextEventWeek } from './world';

const EVENT_DEFINITIONS = new Map(
  [...WEEKLY_EVENTS, CALLOUT_EVENT].map((def) => [def.id, def]),
);

export function getWeeklyEventDefinition(id: string): WeeklyEventDefinition | undefined {
  return EVENT_DEFINITIONS.get(id);
}

export function formatWeeklyEventText(state: GameState, event: WeeklyEvent, text: string): string {
  const mc = event.mcId ? getMcById(state, event.mcId) : undefined;
  const rival = event.rivalId ? getMcById(state, event.rivalId) : undefined;
  return text.replaceAll('{mc}', () => mc?.stageName ?? 'ang crew')
    .replaceAll('{rival}', () => rival?.stageName ?? 'ang karibal');
}

const inRange = (value: number, range?: Range) =>
  !range || (range.min <= value && value <= range.max);

export function processWeeklyEvent(state: GameState): void {
  const week = getWeekIndex(state.clock.date);
  const { world } = state;
  if (world.pendingEvent || week < world.nextEventWeek) return;

  const callout = findRivalCallout(state);
  if (callout) {
    const { mcId, rivalId } = callout;
    markCallout(state, mcId, rivalId);
    world.pendingEvent = { id: `weekly-${week}`, definitionId: CALLOUT_EVENT.id, week, mcId, rivalId };
  } else {
    world.pendingEvent = drawWeeklyEvent(state, week);
  }
  world.nextEventWeek = nextEventWeek(state.rngSeed, week);
}

function drawWeeklyEvent(state: GameState, week: number): WeeklyEvent | null {
  const roster = state.rosterOrder.map((id) => state.mcs[id]).filter((mc): mc is MC => mc?.status === 'signed');
  const rivals = getAllKnownMcs(state).filter(
    (mc) => mc.status === 'rival'
      && MC_POOL_BY_ID[mc.id]?.leagueStatus !== 'memoriam'
      && getFlipTopProfile(mc.id)?.leagueStatus !== 'memoriam',
  );
  const eligible = WEEKLY_EVENTS.flatMap((def) => {
    if (def.unlock && !state.unlocks.events.includes(def.id)) return [];
    const gate = def.trigger;
    if (!inRange(state.studio.labelFame, gate?.fame) || !inRange(roster.length, gate?.roster) ||
        (gate?.months && !gate.months.includes(state.clock.date.month))) return [];
    if (def.subject === 'label') return [{ def, subjects: [] as MC[] }];
    if (def.subject === 'rivalry' && !rivals.length) return [];
    const subjects = roster.filter((mc) =>
      (!gate?.traits || gate.traits.some((trait) => mc.traits.includes(trait))) &&
      (!gate?.moods || gate.moods.includes(mc.mood)) &&
      (!gate?.personalities || gate.personalities.includes(mc.personality)),
    );
    return subjects.length ? [{ def, subjects }] : [];
  });
  // Keep the board varied. Repeats are allowed only if all eligible cards are recent.
  const fresh = eligible.filter(({ def }) => !state.world.recentEventIds.includes(def.id));
  const pool = fresh.length ? fresh : eligible;
  if (!pool.length) return null;

  const rng = eventRng(state.rngSeed, week);
  let roll = rng.int(1, pool.reduce((sum, { def }) => sum + def.weight, 0));
  const selection = pool.find(({ def }) => (roll -= def.weight) <= 0)!;
  const { def, subjects } = selection;
  const event: WeeklyEvent = { id: `weekly-${week}`, definitionId: def.id, week };
  if (subjects.length) event.mcId = rng.pick(subjects).id;
  if (def.subject === 'rivalry') event.rivalId = rng.pick(rivals).id;
  return event;
}

export interface EventOutcome {
  title: string;
  message: string;
  chips: { label: string; tone: 'up' | 'down' | 'neutral' }[];
  mcId?: string;
}

export function resolveWeeklyEvent(
  state: GameState,
  eventId: string,
  choiceIndex: number,
  feed: GameFeedEvent[],
): ActionResult<EventOutcome> {
  const event = state.world.pendingEvent;
  if (!event || event.id !== eventId) return err('not_found', 'Tapos na ang event na ito.');
  const def = getWeeklyEventDefinition(event.definitionId);
  const choice = Number.isInteger(choiceIndex) ? def?.choices[choiceIndex] : undefined;
  if (!def || !choice) return err('invalid_input', 'Pumili ng sagot para sa event na ito.');

  const { effect } = choice;
  if (effect.cash !== undefined && effect.cash < 0 && state.finances.cash < -effect.cash) {
    return err('insufficient_funds', `Kailangan ng ${formatPeso(-effect.cash)} para sa choice na ito.`);
  }

  const title = formatWeeklyEventText(state, event, def.title);
  const outcome: EventOutcome = {
    title,
    message: formatWeeklyEventText(state, event, choice.response),
    chips: [],
  };
  const chip = (label: string, tone: EventOutcome['chips'][number]['tone']) => {
    outcome.chips.push({ label, tone });
  };
  const delta = (label: string, diff: number) => {
    if (diff) chip(`${diff > 0 ? '+' : '−'}${Math.abs(diff)} ${label}`, diff > 0 ? 'up' : 'down');
  };

  if (effect.cash) {
    applyCash(state, 'weekly_event', effect.cash, title, feed);
    chip(`${effect.cash > 0 ? '+' : '−'}${formatPeso(Math.abs(effect.cash))}`, effect.cash > 0 ? 'up' : 'down');
  }
  if (effect.fame) {
    state.studio.labelFame += effect.fame;
    delta('Label Fame', effect.fame);
    checkUnlocks(state, feed);
  }

  const mc = event.mcId ? state.mcs[event.mcId] : undefined;
  if (mc?.status === 'signed') {
    outcome.mcId = mc.id;
    if (effect.energy) {
      let amount = effect.energy;
      if (amount < 0 && mc.personality === 'hustler') amount = Math.round(amount * 0.75);
      if (amount > 0 && mc.personality === 'moody') amount = Math.round(amount * 1.25);
      const oldEnergy = mc.energy;
      mc.energy = clamp(oldEnergy + amount, 0, mc.maxEnergy);
      delta('Energy', mc.energy - oldEnergy);
    }
    if (effect.clout) {
      const gain = effect.clout + (effect.clout > 0 && mc.personality === 'cocky' ? 2 : 0);
      const oldClout = mc.hidden.clout;
      mc.hidden.clout = Math.max(0, oldClout + gain);
      delta('Clout', mc.hidden.clout - oldClout);
    }
    if (effect.mood && effect.mood !== mc.mood) {
      mc.mood = effect.mood;
      chip(`Mood · ${effect.mood.replaceAll('_', ' ')}`, 'neutral');
    }
    for (const stat of CORE_STAT_KEYS) {
      const amount = effect.stats?.[stat];
      if (!amount) continue;
      const oldStat = mc.stats[stat];
      const bonus = amount > 0 && mc.personality === 'veteran' && stat === 'bars' ? 1 : 0;
      mc.stats[stat] = clamp(oldStat + amount + bonus, 1, STAT_CAP);
      delta(stat[0]!.toUpperCase() + stat.slice(1), mc.stats[stat] - oldStat);
    }
    if (effect.gainTrait && !mc.traits.includes(effect.gainTrait)) {
      mc.traits.push(effect.gainTrait);
      chip(`Gained ${TRAITS[effect.gainTrait].name}`, 'up');
    }
    if (effect.loseTrait && mc.traits.includes(effect.loseTrait)) {
      mc.traits = mc.traits.filter((trait) => trait !== effect.loseTrait);
      chip(`Lost ${TRAITS[effect.loseTrait].name}`, 'neutral');
    }
    const rivalView = event.rivalId ? getMcById(state, event.rivalId) : undefined;
    if (
      effect.heat &&
      event.rivalId &&
      rivalView &&
      rivalView.status !== 'signed' &&
      rivalView.status !== 'retired' &&
      MC_POOL_BY_ID[event.rivalId]?.leagueStatus !== 'memoriam' &&
      getFlipTopProfile(event.rivalId)?.leagueStatus !== 'memoriam'
    ) {
      const rival = ensureMcFromPool(state, event.rivalId);
      if (rival) {
        const oldHeat = rivalryHeat(state, mc.id, rival.id);
        const heat = effect.heat < 0 && mc.personality === 'humble' ? effect.heat - 5 : effect.heat;
        changeRivalryHeat(state, rival.id, mc.id, heat);
        if (heat < 0 || event.definitionId === CALLOUT_EVENT.id) changeRivalryHeat(state, mc.id, rival.id, heat);
        delta('Rivalry Heat', rivalryHeat(state, mc.id, rival.id) - oldHeat);
      }
    }
  }
  if (effect.unlockGear && !state.unlocks.gear.includes(effect.unlockGear)) {
    const gear = GEAR_BY_ID[effect.unlockGear];
    if (gear) {
      state.unlocks.gear.push(gear.id);
      recordContentUnlock(state, feed, 'gear', gear.id);
      chip(`Unlocked ${gear.name}`, 'up');
    }
  }

  state.world.pendingEvent = null;
  state.world.recentEventIds = [def.id, ...state.world.recentEventIds].slice(0, 8);
  pushNotification(state, 'info', title, outcome.message, outcome.mcId);
  return ok(outcome);
}

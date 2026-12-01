import {
  GEAR,
  MC_POOL_BY_ID,
  STATION_LIST,
  TOURNAMENTS,
  VENUES,
} from '@/data';
import { MILESTONE_EVENTS } from '@/data/events';
import { createRng, type Rng } from '@/lib/rng';
import { personalityFor } from './personality';
import type { ActionErrorCode, ActionResult, GameFeedEvent } from '@/types/actions';
import {
  CORE_STAT_KEYS,
  MONTHS_PER_YEAR,
  STAT_CAP,
  WEEKS_PER_MONTH,
  type Archetype,
  type CoreStatKey,
  type ContentUnlock,
  type GameDate,
  type GameState,
  type ID,
  type LedgerKind,
  type MC,
  type MCTemplate,
  type Month,
  type NotificationKind,
  type StaffRole,
  type WeekOfMonth,
} from '@/types/game';

export function ok<T>(value: T): ActionResult<T> {
  return { ok: true, value };
}

export function okVoid(): ActionResult<void> {
  return { ok: true, value: undefined };
}

export function err(code: ActionErrorCode, message: string): ActionResult<never> {
  return { ok: false, code, message };
}

export function cloneState(state: GameState): GameState {
  if (typeof structuredClone === 'function') {
    return structuredClone(state);
  }
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function takeRng(state: GameState): Rng {
  return createRng(state.rngState);
}

export function commitRng(state: GameState, rng: Rng): void {
  state.rngState = rng.state;
}

export function nextId(state: GameState, prefix: string): ID {
  const rng = takeRng(state);
  const hex = rng.int(0, 0xffffffff).toString(16).padStart(8, '0');
  const tickPart = state.clock.totalTicks.toString(36);
  commitRng(state, rng);
  return `${prefix}-${tickPart}-${hex}`;
}

export function getWeekIndex(date: GameDate): number {
  return (
    ((date.year - 1) * MONTHS_PER_YEAR + (date.month - 1)) * WEEKS_PER_MONTH +
    (date.week - 1)
  );
}

export function dateFromWeekIndex(weekIndex: number): GameDate {
  const safe = Math.max(0, Math.floor(weekIndex));
  const weeksPerYear = MONTHS_PER_YEAR * WEEKS_PER_MONTH;
  const year = Math.floor(safe / weeksPerYear) + 1;
  const rem = safe % weeksPerYear;
  const month = (Math.floor(rem / WEEKS_PER_MONTH) + 1) as Month;
  const week = ((rem % WEEKS_PER_MONTH) + 1) as WeekOfMonth;
  return { year, month, week };
}

export function addWeeks(date: GameDate, weeks: number): GameDate {
  return dateFromWeekIndex(getWeekIndex(date) + weeks);
}

export function compareDates(a: GameDate, b: GameDate): number {
  return getWeekIndex(a) - getWeekIndex(b);
}

export function applyCash(
  state: GameState,
  kind: LedgerKind,
  amount: number,
  note: string,
  feed?: GameFeedEvent[],
): void {
  const rounded = Math.round(amount);
  state.finances.cash += rounded;
  if (rounded >= 0) {
    state.finances.lifetimeIncome += rounded;
  } else {
    state.finances.lifetimeExpenses += Math.abs(rounded);
  }
  state.finances.ledger.unshift({
    id: nextId(state, 'led'),
    date: { ...state.clock.date },
    kind,
    amount: rounded,
    note,
  });
  if (state.finances.ledger.length > 200) {
    state.finances.ledger.length = 200;
  }
  if (feed && rounded !== 0) {
    feed.push({ type: 'cash', delta: rounded, reason: note });
  }
}

export function pushNotification(
  state: GameState,
  kind: NotificationKind,
  title: string,
  body: string,
  refId?: ID,
  id = nextId(state, 'notif'),
): void {
  state.notifications.unshift({
    id,
    kind,
    title,
    body,
    date: { ...state.clock.date },
    tick: state.clock.totalTicks,
    read: false,
    refId,
  });
  if (state.notifications.length > 100) {
    state.notifications.length = 100;
  }
}

export function getXpForNextLevel(level: number): number {
  return 40 + Math.max(0, level - 1) * 25;
}

const ARCHETYPE_PRIMARY_STAT: Record<Archetype, CoreStatKey> = {
  lyricist: 'bars',
  comedy: 'presence',
  speed_flow: 'flow',
  aggro: 'delivery',
  freestyle: 'freestyle',
  technical: 'bars',
};

export function awardMcXp(
  state: GameState,
  mc: MC,
  xp: number,
  feed: GameFeedEvent[],
): boolean {
  if (xp <= 0) return false;
  mc.xp += Math.round(xp);
  let leveledUp = false;

  while (mc.xp >= getXpForNextLevel(mc.level)) {
    mc.xp -= getXpForNextLevel(mc.level);
    mc.level += 1;
    leveledUp = true;
    mc.maxEnergy = Math.min(120, mc.maxEnergy + 2);
    mc.energy = Math.min(mc.maxEnergy, mc.energy + 10);

    const primary = ARCHETYPE_PRIMARY_STAT[mc.archetype];
    if (mc.stats[primary] < STAT_CAP) {
      mc.stats[primary] = Math.min(STAT_CAP, mc.stats[primary] + 1);
    }

    feed.push({ type: 'level_up', mcId: mc.id, level: mc.level });
    pushNotification(
      state,
      'level_up',
      `${mc.stageName} leveled up to Lv.${mc.level}!`,
      `Mas lumalim ang laro — +1 ${primary.toUpperCase()} at +2 Max Energy.`,
      mc.id,
    );
  }

  return leveledUp;
}

export function instantiateMc(tpl: MCTemplate, overrides?: Partial<MC>): MC {
  return {
    id: tpl.id,
    name: tpl.name,
    stageName: tpl.stageName,
    hometown: tpl.hometown,
    archetype: tpl.archetype,
    age: tpl.age,
    bio: tpl.bio,
    appearance: { ...tpl.appearance },
    stats: { ...tpl.stats },
    potential: { ...tpl.potential },
    hidden: { ...tpl.hidden },
    record: {
      wins: 0,
      losses: 0,
      koWins: 0,
      championships: 0,
      battlesPlayed: 0,
      totalViews: 0,
      bestStreak: 0,
      currentStreak: 0,
    },
    energy: tpl.maxEnergy,
    maxEnergy: tpl.maxEnergy,
    mood: 'steady',
    personality: personalityFor(tpl.id, tpl.age),
    rivalries: {},
    xp: 0,
    level: tpl.level,
    equippedGear: {},
    traits: [...tpl.traits],
    knownTactics: [...tpl.knownTactics],
    signatureTactic: tpl.signatureTactic,
    signatureLines: [...tpl.signatureLines],
    status: tpl.startsAs,
    contract: null,
    restWeeks: 0,
    rivalIds: [],
    ...overrides,
  };
}

export function ensureMcFromPool(state: GameState, id: ID): MC | undefined {
  if (state.mcs[id]) return state.mcs[id];
  const tpl = MC_POOL_BY_ID[id];
  if (!tpl) return undefined;
  const mc = instantiateMc(tpl);
  state.mcs[mc.id] = mc;
  return mc;
}

export function getStaffSkillSum(state: GameState, role: StaffRole): number {
  return state.studio.staff
    .filter((s) => s.role === role)
    .reduce((sum, s) => sum + s.skill, 0);
}

export function isMcInTraining(state: GameState, mcId: ID): boolean {
  return state.training.active.some((s) => s.mcId === mcId);
}

export function isMcInLiveBattle(state: GameState, mcId: ID): boolean {
  const live = state.battles.live;
  if (!live) return false;
  return (
    live.setup.sides.A.mcIds.includes(mcId) ||
    live.setup.sides.B.mcIds.includes(mcId)
  );
}

export function recordContentUnlock(
  state: GameState, feed: GameFeedEvent[], kind: ContentUnlock['kind'], id: ID,
): void {
  if (!state.career.pendingUnlocks.some((unlock) => unlock.kind === kind && unlock.id === id)) {
    state.career.pendingUnlocks.push({ kind, id });
  }
  feed.push({ type: 'unlock', what: kind, id });
}

export function checkUnlocks(state: GameState, feed: GameFeedEvent[]): void {
  const fame = state.studio.labelFame;
  const tier = state.studio.tier;

  for (const venue of VENUES) {
    if (fame >= venue.unlockFame && !state.unlocks.venues.includes(venue.id)) {
      state.unlocks.venues.push(venue.id);
      recordContentUnlock(state, feed, 'venue', venue.id);
      pushNotification(
        state,
        'unlock',
        `Bagong Venue: ${venue.name}`,
        `Pwede na mag-book sa ${venue.name} (${venue.city})!`,
        venue.id,
      );
    }
  }

  for (const tourney of TOURNAMENTS) {
    if (
      fame >= tourney.minLabelFame &&
      !state.unlocks.tournaments.includes(tourney.id)
    ) {
      state.unlocks.tournaments.push(tourney.id);
      recordContentUnlock(state, feed, 'tournament', tourney.id);
      pushNotification(
        state,
        'unlock',
        `Tournament Unlocked: ${tourney.name}`,
        tourney.tagline,
        tourney.id,
      );
    }
  }

  for (const station of STATION_LIST) {
    if (tier >= station.unlockTier && !state.unlocks.stations.includes(station.type)) {
      state.unlocks.stations.push(station.type);
      recordContentUnlock(state, feed, 'station', station.type);
      pushNotification(
        state,
        'unlock',
        `Bagong Station: ${station.name}`,
        `Pwede nang itayo sa studio ang ${station.name}.`,
        station.type,
      );
    }
  }

  for (const gear of GEAR) {
    if (fame >= gear.unlockFame && !state.unlocks.gear.includes(gear.id)) {
      state.unlocks.gear.push(gear.id);
      recordContentUnlock(state, feed, 'gear', gear.id);
    }
  }

  for (const event of MILESTONE_EVENTS) {
    if (!event.unlock || tier < event.unlock.tier || fame < event.unlock.fame || state.unlocks.events.includes(event.id)) continue;
    state.unlocks.events.push(event.id);
    recordContentUnlock(state, feed, 'event', event.id);
    pushNotification(state, 'unlock', event.title, 'This opportunity can now appear in weekly events.', event.id);
  }
}

export function averageStatTotal(stats: Record<CoreStatKey, number>): number {
  let sum = 0;
  for (const k of CORE_STAT_KEYS) {
    sum += stats[k];
  }
  return sum / CORE_STAT_KEYS.length;
}

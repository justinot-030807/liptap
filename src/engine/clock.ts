import {
  GEAR,
  MC_POOL,
  MC_POOL_BY_ID,
  STAFF_CANDIDATES,
  STATION_LIST,
  TOURNAMENTS,
  VENUES,
} from '@/data';
import { hashSeed } from '@/lib/rng';
import type { ActionResult, GameFeedEvent } from '@/types/actions';
import {
  SAVE_VERSION,
  TICKS_PER_WEEK,
  type GameSpeed,
  type GameState,
  type ID,
  type MC,
  type NewGameOptions,
} from '@/types/game';
import { saveToSlot } from './persistence';
import { processWeeklyContracts } from './contracts';
import { processWeeklyEvent } from './events';
import { refreshRankings } from './rankings';
import {
  openTournamentsForCurrentWeek,
  seedYearlyTournaments,
} from './tournament';
import { completeTrainingSession } from './training';
import { createWorldState } from './world';
import {
  addWeeks,
  applyCash,
  checkUnlocks,
  commitRng,
  err,
  getStaffSkillSum,
  getWeekIndex,
  instantiateMc,
  isMcInTraining,
  nextId,
  ok,
  pushNotification,
  takeRng,
} from './utils';

const DIFFICULTY_PRESETS: Record<
  NewGameOptions['difficulty'],
  { cash: number; fame: number }
> = {
  chill: { cash: 20000, fame: 15 },
  standard: { cash: 12000, fame: 5 },
  hardcore: { cash: 7000, fame: 0 },
};

const STUDIO_WEEKLY_UPKEEP: Record<number, number> = {
  1: 300,
  2: 800,
  3: 1800,
  4: 4000,
  5: 9000,
};

export function createNewGameState(
  opts: NewGameOptions,
): ActionResult<GameState> {
  const managerName = opts.managerName?.trim() ?? '';
  const labelName = opts.labelName?.trim() ?? '';
  if (!managerName) {
    return err('invalid_input', 'Ilagay ang pangalan ng manager.');
  }
  if (!labelName) {
    return err('invalid_input', 'Ilagay ang pangalan ng record label.');
  }

  const starterTpl = MC_POOL_BY_ID[opts.starterMcId];
  if (!starterTpl) {
    return err(
      'not_found',
      `Hindi mahanap ang starter MC ("${opts.starterMcId}").`,
    );
  }

  const preset = DIFFICULTY_PRESETS[opts.difficulty] ?? DIFFICULTY_PRESETS.standard;
  const seed =
    opts.seed ??
    hashSeed(`${labelName}:${managerName}:${opts.starterMcId}:${opts.difficulty}`);
  const now = new Date().toISOString();
  const startDate = { year: 1, month: 1 as const, week: 1 as const };

  const mcs: Record<ID, MC> = {};
  for (const tpl of MC_POOL) {
    const isStarter = tpl.id === starterTpl.id;
    mcs[tpl.id] = instantiateMc(
      tpl,
      isStarter
        ? {
            status: 'signed',
            mood: 'fired_up',
            contract: {
              salary: tpl.askingSalary,
              signedOn: { ...startDate },
              lengthWeeks: 52,
              revenueShare: 0.2,
            },
          }
        : undefined,
    );
  }

  const state: GameState = {
    version: SAVE_VERSION,
    meta: {
      saveId: nextIdSafe(seed),
      createdAt: now,
      updatedAt: now,
      playTimeSeconds: 0,
      managerName,
    },
    clock: {
      date: startDate,
      tick: 0,
      totalTicks: 0,
      speed: 1,
      paused: opts.startPaused ?? false,
    },
    finances: {
      cash: preset.cash,
      ledger: [],
      lifetimeIncome: preset.cash,
      lifetimeExpenses: 0,
    },
    studio: {
      labelName,
      tier: 1,
      labelFame: preset.fame,
      stations: [
        {
          id: 'stn-starter-desk',
          type: 'writing_desk',
          level: 1,
          position: { x: 0, y: 0 },
          occupiedBy: null,
        },
        {
          id: 'stn-starter-cypher',
          type: 'cypher_corner',
          level: 1,
          position: { x: 2, y: 0 },
          occupiedBy: null,
        },
      ],
      staff: [],
    },
    mcs,
    rosterOrder: [starterTpl.id],
    staffCandidates: STAFF_CANDIDATES.map((s) => ({
      ...s,
      appearance: { ...s.appearance },
    })),
    training: {
      active: [],
      discoveredCombos: [],
      lastDrillByMc: {},
      recentResults: [],
    },
    battles: {
      live: null,
      chemistry: {},
      results: {},
      history: [],
    },
    videos: {},
    world: createWorldState(seed, 0),
    tournaments: {
      instances: {},
      registrations: {},
      trophies: [],
    },
    inventory: {},
    calendar: [],
    notifications: [],
    unlocks: {
      venues: VENUES.filter((v) => v.unlockFame <= preset.fame).map((v) => v.id),
      tournaments: TOURNAMENTS.filter((t) => t.minLabelFame <= preset.fame).map(
        (t) => t.id,
      ),
      stations: STATION_LIST.filter((s) => s.unlockTier <= 1).map((s) => s.type),
      gear: GEAR.filter((g) => g.unlockFame <= preset.fame).map((g) => g.id),
    },
    lifetime: {
      battlesHosted: 0,
      battlesWon: 0,
      bodybags: 0,
      tournamentsWon: 0,
      totalViews: 0,
      combosTriggered: 0,
    },
    settings: {
      musicVolume: 0.6,
      sfxVolume: 0.8,
      muted: false,
      textSpeed: 'normal',
      reducedMotion: false,
      autosave: true,
      autosaveEveryWeeks: 2,
      showTutorialTips: true,
    },
    rngSeed: seed,
    rngState: seed,
  };

  seedYearlyTournaments(state);
  refreshRankings(state);

  pushNotification(
    state,
    'info',
    `Welcome sa ${labelName}!`,
    `Naka-sign na si ${starterTpl.stageName}. Mag-ensayo sa studio at sumabak sa barangay battle!`,
    starterTpl.id,
  );

  if (state.settings.autosave) {
    saveToSlot(state, 'auto');
  }

  return ok(state);
}

function nextIdSafe(seed: number): ID {
  return `save-${(seed >>> 0).toString(16).padStart(8, '0')}`;
}

export function setClockSpeed(state: GameState, speed: GameSpeed): void {
  state.clock.speed = speed;
  state.clock.paused = speed === 0;
}

export function toggleClockPause(state: GameState): void {
  if (state.clock.paused) {
    state.clock.paused = false;
    if (state.clock.speed === 0) {
      state.clock.speed = 1;
    }
  } else {
    state.clock.paused = true;
  }
}

export function advanceSimulationTicks(
  state: GameState,
  ticks: number,
  feed: GameFeedEvent[],
  duringBattlePrep = false,
): void {
  if (duringBattlePrep) {
    if (state.battles.live?.phase !== 'prep') return;
  } else if (state.clock.paused || state.clock.speed === 0 || state.battles.live !== null) {
    return;
  }

  const steps = Math.max(0, Math.floor(ticks));
  for (let i = 0; i < steps; i++) {
    stepSingleTick(state, feed);
  }
}

function stepSingleTick(state: GameState, feed: GameFeedEvent[]): void {
  state.clock.totalTicks += 1;
  state.clock.tick += 1;

  // 1. Complete training drills whose endTick has arrived
  const finished = state.training.active.filter(
    (s) => s.endTick <= state.clock.totalTicks,
  );
  if (finished.length > 0) {
    const finishedIds = new Set(finished.map((s) => s.id));
    state.training.active = state.training.active.filter(
      (s) => !finishedIds.has(s.id),
    );
    for (const session of finished) {
      completeTrainingSession(state, session, feed);
    }
  }

  // 2. Idle MC energy recovery
  for (const mcId of state.rosterOrder) {
    const mc = state.mcs[mcId];
    if (!mc || mc.status !== 'signed') continue;
    if (mc.restWeeks > 0 || isMcInTraining(state, mcId)) continue;
    if (mc.energy < mc.maxEnergy) {
      mc.energy = Math.min(mc.maxEnergy, mc.energy + 2);
    }
    if (mc.energy >= 60 && mc.mood === 'tired') {
      mc.mood = 'steady';
    }
  }

  // 3. Weekly cycle
  if (state.clock.tick >= TICKS_PER_WEEK) {
    state.clock.tick = 0;
    state.clock.date = addWeeks(state.clock.date, 1);
    const weekIndex = getWeekIndex(state.clock.date);

    feed.push({ type: 'week_passed', weekIndex });

    if (state.clock.date.week === 1) {
      feed.push({
        type: 'month_passed',
        month: state.clock.date.month,
        year: state.clock.date.year,
      });
      if (state.clock.date.month === 1) {
        seedYearlyTournaments(state);
      }
    }

    processWeeklyRestAndMood(state);
    processWeeklyPayroll(state, feed);
    processWeeklyContracts(state);
    processWeeklyVideos(state, weekIndex, feed);
    openTournamentsForCurrentWeek(state, feed);
    maybeSpawnScoutingEvent(state);
    checkUnlocks(state, feed);
    processWeeklyEvent(state);
    refreshRankings(state);

    if (
      state.battles.live?.phase !== 'prep' &&
      state.settings.autosave &&
      weekIndex % Math.max(1, state.settings.autosaveEveryWeeks) === 0
    ) {
      saveToSlot(state, 'auto');
    }
  }
}

function processWeeklyRestAndMood(state: GameState): void {
  const hypeManSkill = getStaffSkillSum(state, 'hype_man');

  for (const mcId of state.rosterOrder) {
    const mc = state.mcs[mcId];
    if (!mc) continue;

    if (mc.restWeeks > 0) {
      mc.restWeeks = Math.max(0, mc.restWeeks - 1);
      mc.energy = mc.maxEnergy;
      if (
        mc.restWeeks === 0 &&
        (mc.mood === 'tired' || mc.mood === 'tilted' || mc.mood === 'slump')
      ) {
        mc.mood = 'steady';
      }
    } else if (hypeManSkill > 0 && mc.mood === 'steady' && mc.energy >= 70) {
      const rng = takeRng(state);
      if (rng.chance(Math.min(0.4, hypeManSkill * 0.05))) {
        mc.mood = 'confident';
      }
      commitRng(state, rng);
    }
  }
}

function processWeeklyPayroll(
  state: GameState,
  feed: GameFeedEvent[],
): void {
  let rosterPayroll = 0;
  for (const mcId of state.rosterOrder) {
    const mc = state.mcs[mcId];
    if (mc?.status === 'signed' && mc.contract) {
      rosterPayroll += mc.contract.salary;
    }
  }
  if (rosterPayroll > 0) {
    applyCash(state, 'salary', -rosterPayroll, 'Weekly MC salaries', feed);
  }

  const staffPayroll = state.studio.staff.reduce((s, st) => s + st.salary, 0);
  if (staffPayroll > 0) {
    applyCash(
      state,
      'staff_salary',
      -staffPayroll,
      'Weekly staff salaries',
      feed,
    );
  }

  const upkeep = STUDIO_WEEKLY_UPKEEP[state.studio.tier] ?? 300;
  if (upkeep > 0) {
    applyCash(state, 'booking', -upkeep, 'Weekly studio rent & utilities', feed);
  }

  if (state.finances.cash < 0) {
    pushNotification(
      state,
      'warning',
      'Kulang ang Pondo!',
      `Negative ang cash (${state.finances.cash.toLocaleString('en-PH')} ₱). Sumabak sa showcase battle para makabawi!`,
    );
  }
}

function processWeeklyVideos(
  state: GameState,
  weekIndex: number,
  feed: GameFeedEvent[],
): void {
  let totalAdRevenue = 0;

  for (const video of Object.values(state.videos)) {
    const age = weekIndex - video.uploadedWeekIndex;
    if (age <= 0) continue;

    const prevWeekly =
      video.weeklyViews[video.weeklyViews.length - 1] ??
      Math.round(video.views * 0.4);

    if (video.status === 'archived' && prevWeekly < 60) {
      video.weeklyViews.push(0);
      continue;
    }

    const rng = takeRng(state);
    const mult =
      age <= 2 && video.viralScore >= 65
        ? Math.max(0.85, video.decay + 0.15)
        : video.status === 'archived'
          ? 0.45
          : video.decay;
    const newViews = Math.max(
      0,
      Math.round(prevWeekly * mult * rng.float(0.85, 1.2)),
    );
    commitRng(state, rng);

    video.weeklyViews.push(newViews);
    if (newViews <= 0) {
      video.status = 'archived';
      continue;
    }

    const oldViews = video.views;
    video.views += newViews;
    video.likes += Math.round(newViews * 0.045);
    video.comments += Math.round(newViews * 0.005);

    const rev = Math.round((newViews / 1000) * video.cpm);
    video.adRevenueTotal += rev;
    totalAdRevenue += rev;
    state.lifetime.totalViews += newViews;

    const battleRes = state.battles.results[video.battleId];
    if (battleRes) {
      for (const id of [
        ...battleRes.setup.sides.A.mcIds,
        ...battleRes.setup.sides.B.mcIds,
      ]) {
        const mc = state.mcs[id];
        if (mc) {
          mc.record.totalViews += newViews;
        }
      }
    }

    if (age <= 2 && (newViews >= 3000 || video.viralScore >= 70)) {
      video.status = 'trending';
    } else if (newViews >= 350) {
      video.status = 'steady';
    } else {
      video.status = 'archived';
    }

    if (oldViews < 100_000 && video.views >= 100_000) {
      feed.push({ type: 'video_viral', videoId: video.id, views: video.views });
      pushNotification(
        state,
        'viral',
        '100K Views Milestone!',
        `Umabot na sa ${video.views.toLocaleString('en-PH')} views ang "${video.title}"!`,
        video.id,
      );
    }
  }

  if (totalAdRevenue > 0) {
    applyCash(
      state,
      'ad_revenue',
      totalAdRevenue,
      'Weekly YouTube Ad Revenue',
      feed,
    );
  }
}

function maybeSpawnScoutingEvent(state: GameState): void {
  if (state.clock.date.week !== 2) return;
  const freeAgents = Object.values(state.mcs).filter(
    (m) => m.status === 'free_agent',
  );
  if (freeAgents.length === 0) return;

  const rng = takeRng(state);
  const spotlight = rng.pick(freeAgents);
  commitRng(state, rng);

  state.calendar.push({
    id: nextId(state, 'cal-scout'),
    date: { ...state.clock.date },
    kind: 'scouting_cypher',
    title: `Kanto Cypher Spotlight: ${spotlight.stageName}`,
    refId: spotlight.id,
    resolved: false,
  });

  if (state.calendar.length > 80) {
    state.calendar = state.calendar.slice(-80);
  }

  pushNotification(
    state,
    'info',
    `Scouting Cypher: ${spotlight.stageName}`,
    `May bagong talentong umagaw ng eksena mula ${spotlight.hometown} (${spotlight.archetype}). Silipin sa Scouting Board!`,
    spotlight.id,
  );
}

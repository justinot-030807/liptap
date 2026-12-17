import {
  GEAR,
  MC_POOL_BY_ID,
  STAFF_CANDIDATES,
  STATION_LIST,
  TOURNAMENTS,
  VENUES,
} from '@/data';
import { DIFFICULTY_BALANCE, ISABUHAY_ID, STUDIO_WEEKLY_UPKEEP } from '@/data/balance';
import { YEAR_END_DATE } from '@/data/career';
import { STARTER_MCS } from '@/data/starterMcs';
import { hashSeed } from '@/lib/rng';
import type { ActionResult, GameFeedEvent } from '@/types/actions';
import {
  SAVE_VERSION,
  TICKS_PER_WEEK,
  type CareerProgress,
  type GameSpeed,
  type GameState,
  type ID,
  type MC,
  type NewGameOptions,
} from '@/types/game';
import { syncAchievements } from './achievements';
import { recordYearEndAwards, scheduleYearEndAwards } from './awards';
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
  cloneState,
  commitRng,
  err,
  getAllKnownMcs,
  getStaffSkillSum,
  getWeekIndex,
  instantiateMc,
  isMcInTraining,
  nextId,
  ok,
  pushNotification,
  takeRng,
} from './utils';

export function createCareerProgress(difficulty: NewGameOptions['difficulty']): CareerProgress {
  return {
    difficulty, generation: 0, legacyMcId: null, achievements: {}, hallOfFame: [],
    lastAwardsYear: 0, pendingAwardsYear: null, pendingUnlocks: [],
  };
}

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
  if (starterTpl.leagueStatus === 'memoriam') {
    return err('invalid_input', `${starterTpl.stageName} cannot be selected as a starter.`);
  }

  const difficulty = Object.hasOwn(DIFFICULTY_BALANCE, opts.difficulty) ? opts.difficulty : 'standard';
  const preset = DIFFICULTY_BALANCE[difficulty];
  const seed =
    opts.seed ??
    hashSeed(`${labelName}:${managerName}:${opts.starterMcId}:${opts.difficulty}`);
  const now = new Date().toISOString();
  const startDate = { year: 1, month: 1 as const, week: 1 as const };

  const initialTemplates = STARTER_MCS.some((tpl) => tpl.id === starterTpl.id)
    ? STARTER_MCS
    : [...STARTER_MCS, starterTpl];
  const mcs: Record<ID, MC> = {};
  for (const tpl of initialTemplates) {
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
      events: [],
    },
    lifetime: {
      battlesHosted: 0,
      battlesWon: 0,
      bodybags: 0,
      tournamentsWon: 0,
      totalViews: 0,
      combosTriggered: 0,
    },
    career: createCareerProgress(difficulty),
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
  scheduleYearEndAwards(state);
  refreshRankings(state);

  pushNotification(
    state,
    'info',
    `Welcome sa ${labelName}!`,
    `Naka-sign na si ${starterTpl.stageName}. Mag-ensayo sa studio at sumabak sa barangay battle!`,
    starterTpl.id,
  );

  return ok(state);
}

export function createNewGamePlusState(previous: GameState, legacyMcId: ID, feed: GameFeedEvent[]): ActionResult<GameState> {
  if (!previous.tournaments.trophies.some((trophy) => trophy.tournamentDefId === ISABUHAY_ID)) {
    return err('locked', 'Win the Isabuhay belt in this career to unlock New Game+.');
  }
  if (previous.battles.live || previous.career.pendingAwardsYear !== null) {
    return err('busy', 'Finish the current battle or ceremony first.');
  }
  const legacy = previous.mcs[legacyMcId];
  if (!legacy || legacy.status !== 'signed' || !previous.rosterOrder.includes(legacyMcId)) {
    return err('invalid_input', 'Choose one signed MC as your legacy starter.');
  }

  const generation = previous.career.generation + 1;
  const legacyTpl = MC_POOL_BY_ID[legacyMcId];
  const template = legacyTpl && legacyTpl.leagueStatus !== 'memoriam' ? legacyTpl : STARTER_MCS[0]!;
  const fresh = createNewGameState({
    managerName: previous.meta.managerName, labelName: previous.studio.labelName,
    starterMcId: template.id, difficulty: previous.career.difficulty,
    seed: hashSeed(`new-game-plus:${previous.rngSeed}:${generation}:${legacyMcId}`), startPaused: true,
  });
  if (!fresh.ok) return fresh;

  const state = fresh.value;
  const starter = state.mcs[template.id]!;
  if (legacyMcId !== template.id) state.mcs[template.id] = instantiateMc(template);
  state.mcs[legacyMcId] = {
    ...legacy,
    appearance: { ...legacy.appearance },
    stats: { ...legacy.stats },
    potential: { ...legacy.potential },
    hidden: { ...legacy.hidden, clout: starter.hidden.clout },
    record: { ...starter.record },
    energy: legacy.maxEnergy,
    mood: 'fired_up',
    equippedGear: {},
    traits: [...legacy.traits],
    knownTactics: [...legacy.knownTactics],
    signatureLines: [...legacy.signatureLines],
    contract: starter.contract,
    rivalries: {},
    rivalIds: [],
    restWeeks: 0,
  };
  state.rosterOrder = [legacyMcId];
  state.settings = { ...previous.settings };
  state.career = {
    ...state.career,
    generation,
    legacyMcId,
    achievements: structuredClone(previous.career.achievements),
    hallOfFame: structuredClone(previous.career.hallOfFame),
  };
  refreshRankings(state);
  state.notifications = [];
  pushNotification(state, 'trophy', 'New Game+', `${legacy.stageName} is back. The rivals have stepped up their game.`, legacyMcId);
  syncAchievements(state, feed);
  return ok(state);
}

function nextIdSafe(seed: number): ID {
  return `save-${(seed >>> 0).toString(16).padStart(8, '0')}`;
}

export const FAST_FORWARD_UNLOCK_MESSAGE =
  'Fast-forward (2x/3x) unlocks at T5 Major Label Tower or Isabuhay Champion.';

export function isFastForwardUnlocked(
  state: Pick<GameState, 'studio' | 'career' | 'tournaments'>,
): boolean {
  if (state.studio.tier >= 5) return true;
  if (state.career.generation > 0) return true;
  if (Object.hasOwn(state.career.achievements, 'studio-5') && state.career.achievements['studio-5']) {
    return true;
  }
  if (Object.hasOwn(state.career.achievements, 'isabuhay') && state.career.achievements['isabuhay']) {
    return true;
  }
  if (state.career.hallOfFame.some((entry) => entry.kind === 'isabuhay')) return true;
  return state.tournaments.trophies.some((trophy) => trophy.tournamentDefId === ISABUHAY_ID);
}

export function setClockSpeed(
  state: GameState,
  speed: GameSpeed,
): { ok: true } | { ok: false; message: string } {
  if ((speed === 2 || speed === 3) && !isFastForwardUnlocked(state)) {
    return { ok: false, message: FAST_FORWARD_UNLOCK_MESSAGE };
  }
  state.clock.speed = speed;
  state.clock.paused = speed === 0;
  return { ok: true };
}

export function toggleClockPause(state: GameState): void {
  if (state.clock.paused) {
    state.clock.paused = false;
    if (state.clock.speed === 0) {
      state.clock.speed = 1;
    } else if (state.clock.speed > 1 && !isFastForwardUnlocked(state)) {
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
  } else if (!canAdvanceClock(state)) {
    return;
  }

  const steps = Number.isFinite(ticks) ? Math.max(0, Math.floor(ticks)) : 0;
  for (let i = 0; i < steps; i++) {
    stepSingleTick(state, feed);
    if (!duringBattlePrep && state.career.pendingAwardsYear !== null) break;
  }
}

export function canAdvanceClock(state: GameState): boolean {
  return !state.clock.paused && state.clock.speed !== 0 && state.battles.live === null
    && state.career.pendingAwardsYear === null;
}

function canRecoverEnergy(state: GameState, mc: MC | undefined): mc is MC {
  return Boolean(mc && mc.status === 'signed' && mc.restWeeks === 0 && !isMcInTraining(state, mc.id));
}

/** Between training and calendar checkpoints, only the clock and resting energy can change. */
export function cloneForClockTicks(state: GameState, ticks: number): GameState {
  if (state.clock.tick + ticks >= TICKS_PER_WEEK ||
    state.training.active.some((session) => session.endTick <= state.clock.totalTicks + ticks)) {
    return cloneState(state);
  }
  let mcs = state.mcs;
  for (const id of state.rosterOrder) {
    const mc = state.mcs[id];
    if (canRecoverEnergy(state, mc) && (mc.energy < mc.maxEnergy || (mc.mood === 'tired' && mc.energy >= 60))) {
      if (mcs === state.mcs) mcs = { ...mcs };
      mcs[id] = { ...mc };
    }
  }
  return { ...state, clock: { ...state.clock }, mcs };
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
    if (!canRecoverEnergy(state, mc)) continue;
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
        scheduleYearEndAwards(state);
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
    const { year, month, week } = state.clock.date;
    if (month === YEAR_END_DATE.month && week === YEAR_END_DATE.week) {
      recordYearEndAwards(state, year, feed);
      const event = state.calendar.find((entry) => entry.kind === 'year_end_awards' && entry.date.year === year);
      if (event) event.resolved = true;
    }
    syncAchievements(state, feed);

  } else if (finished.length) {
    syncAchievements(state, feed);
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

  const upkeep = Math.round(STUDIO_WEEKLY_UPKEEP[state.studio.tier] *
    DIFFICULTY_BALANCE[state.career.difficulty].upkeepMultiplier);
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
  const freeAgents = getAllKnownMcs(state).filter(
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

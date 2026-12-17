import {
  BEATS,
  getFlipTopProfile,
  JUDGES,
  MC_POOL_BY_ID,
  PEN_PREP,
  PEN_PREP_LIMIT,
  TACTICS,
  VENUES_BY_ID,
  VIDEO_TITLE_TEMPLATES,
} from '@/data';
import { DIFFICULTY_BALANCE, SHOWCASE_TICKET_PURSE_CAP, SHOWCASE_TICKET_SHARE } from '@/data/balance';
import { hashSeed } from '@/lib/rng';
import type { ActionResult, GameFeedEvent } from '@/types/actions';
import {
  BATTLE_ROUNDS,
  TICKS_PER_WEEK,
  type BattleFormat,
  type BattlePrepChoice,
  type BattleResult,
  type BattleSetup,
  type BattleTactic,
  type BattleState,
  type BattleTimingInput,
  type GameState,
  type ID,
  type MC,
  type RoundNumber,
  type Side,
  type ViralVideo,
} from '@/types/game';
import { syncAchievements } from './achievements';
import {
  chooseAiTactic,
  generateBattleRound,
  getBattleReplay,
  getBattleRoundBeat,
  judgeBattle,
  recordTeamChemistry,
  roundRng,
  simulateBattlePure,
} from './battleSim';
import { advanceSimulationTicks } from './clock';
import {
  getShowcaseGrudge,
  GRUDGE_PURSE_MULTIPLIER,
  GRUDGE_VIEWS_MULTIPLIER,
  recordBattleRivalries,
} from './rivalry';
import { getMcById } from './selectors';
import { handleTournamentMatchFinished } from './tournament';
import {
  applyCash,
  awardMcXp,
  checkUnlocks,
  clamp,
  commitRng,
  ensureMcFromPool,
  err,
  getStaffSkillSum,
  getWeekIndex,
  isMcInLiveBattle,
  isMcInTraining,
  nextId,
  ok,
  okVoid,
  pushNotification,
  takeRng,
} from './utils';

const MEMORIAM_MESSAGE = 'In Memoriam emcees are honored in the directory only.';

function isMemoriamMc(id: ID): boolean {
  return MC_POOL_BY_ID[id]?.leagueStatus === 'memoriam'
    || getFlipTopProfile(id)?.leagueStatus === 'memoriam';
}

export function scheduleShowcase(
  state: GameState,
  sideA: ID[],
  sideB: ID[],
  venueId: ID,
  format: BattleFormat,
): ActionResult<BattleSetup> {
  const expected = format === '1v1' ? 1 : 2;
  if (sideA.length !== expected || sideB.length !== expected) {
    return err(
      'invalid_input',
      `Kailangan ng ${expected} MC bawat panig para sa ${format}.`,
    );
  }

  const allIds = [...sideA, ...sideB];
  if (new Set(allIds).size !== allIds.length) {
    return err('invalid_input', 'Hindi pwedeng maulit ang parehong MC sa matchup.');
  }

  const sideAMcs: MC[] = [];
  for (const id of sideA) {
    if (isMemoriamMc(id)) return err('invalid_state', MEMORIAM_MESSAGE);
    const mc = getMcById(state, id);
    if (!mc) return err('not_found', 'Hindi mahanap ang napiling MC sa Side A.');
    if (mc.status !== 'signed') {
      return err('invalid_state', `Hindi naka-sign sa label si ${mc.stageName}.`);
    }
    if (mc.restWeeks > 0) {
      return err('busy', `Nagpapahinga pa si ${mc.stageName}.`);
    }
    if (isMcInTraining(state, id)) {
      return err('busy', `Nag-eensayo pa si ${mc.stageName}.`);
    }
    if (isMcInLiveBattle(state, id)) {
      return err('busy', `Nasa live battle pa si ${mc.stageName}.`);
    }
    sideAMcs.push(mc);
  }

  const sideBMcs: MC[] = [];
  for (const id of sideB) {
    if (isMemoriamMc(id)) return err('invalid_state', MEMORIAM_MESSAGE);
    const mc = getMcById(state, id);
    if (!mc) return err('not_found', 'Hindi mahanap ang kalaban sa Side B.');
    if (mc.status === 'retired') {
      return err('invalid_state', `Nagretiro na si ${mc.stageName}.`);
    }
    sideBMcs.push(mc);
  }

  const venue = VENUES_BY_ID[venueId];
  if (!venue) {
    return err('not_found', `Hindi mahanap ang venue ("${venueId}").`);
  }
  if (state.studio.labelFame < venue.unlockFame) {
    return err(
      'locked',
      `Kailangan ng ${venue.unlockFame} Label Fame para ma-book ang ${venue.name}.`,
    );
  }
  if (venue.bookingCost > 0 && state.finances.cash < venue.bookingCost) {
    return err(
      'insufficient_funds',
      `Kulang ang pondo para sa booking ng ${venue.name} (₱${venue.bookingCost.toLocaleString('en-PH')}).`,
    );
  }

  const rng = takeRng(state);
  const pickedJudges = rng.shuffle(JUDGES).slice(0, 3);
  const beatmakerSkill = getStaffSkillSum(state, 'beatmaker');

  // Beatmaker helps pick beats that suit Side A's known tactics
  const preferredBeats = BEATS.filter((b) =>
    sideAMcs.some((m) => m.knownTactics.some((t) => b.suits.includes(t))),
  );
  let pickedBeats = rng.shuffle(BEATS).slice(0, 3);
  if (beatmakerSkill >= 3 && preferredBeats.length > 0 && rng.chance(0.7)) {
    const fav = rng.pick(preferredBeats);
    const others = rng.shuffle(BEATS.filter((b) => b.id !== fav.id)).slice(0, 2);
    pickedBeats = [fav, ...others];
  }

  const battleId = nextId(state, 'btl');
  const seed = hashSeed(`${state.rngSeed}:${battleId}:${state.clock.totalTicks}`);
  commitRng(state, rng);

  const displayNameA =
    sideAMcs.length === 2
      ? `${sideAMcs[0]!.stageName} & ${sideAMcs[1]!.stageName}`
      : sideAMcs[0]!.stageName;
  const displayNameB =
    sideBMcs.length === 2
      ? `${sideBMcs[0]!.stageName} & ${sideBMcs[1]!.stageName}`
      : sideBMcs[0]!.stageName;
  const grudge = getShowcaseGrudge(state, sideA, sideB);

  return ok({
    id: battleId,
    format,
    venueId: venue.id,
    date: { ...state.clock.date },
    sides: {
      A: {
        side: 'A',
        mcIds: [...sideA],
        displayName: displayNameA,
        isPlayer: true,
      },
      B: {
        side: 'B',
        mcIds: [...sideB],
        displayName: displayNameB,
        isPlayer: false,
      },
    },
    isTitleMatch: false,
    ...(grudge ? { grudge } : {}),
    judgeIds: [pickedJudges[0]!.id, pickedJudges[1]!.id, pickedJudges[2]!.id],
    beatIds: [pickedBeats[0]!.id, pickedBeats[1]!.id, pickedBeats[2]!.id],
    seed,
  });
}

export function startGrudgeMatch(state: GameState, mcId: ID, rivalId: ID, venueId: ID, prepare = false): ActionResult {
  if (!getShowcaseGrudge(state, [mcId], [rivalId])) {
    return err('invalid_state', 'Hindi pa sapat ang init para sa Grudge Match.');
  }
  const booking = scheduleShowcase(state, [mcId], [rivalId], venueId, '1v1');
  return booking.ok ? startBattle(state, booking.value, prepare) : booking;
}

export function startBattle(
  state: GameState,
  setup: BattleSetup,
  prepare = false,
): ActionResult {
  if (state.battles.live !== null) {
    return err('busy', 'May kasalukuyang battle pang nagaganap!');
  }

  const venue = VENUES_BY_ID[setup.venueId];
  if (!venue) {
    return err('not_found', 'Hindi mahanap ang venue para sa battle.');
  }

  const expected = setup.format === '1v1' ? 1 : 2;
  if (
    setup.sides.A.mcIds.length !== expected ||
    setup.sides.B.mcIds.length !== expected
  ) {
    return err('invalid_input', 'Hindi tugma ang bilang ng MCs sa format.');
  }

  const stamina: Record<ID, number> = {};
  const mcIds = [...setup.sides.A.mcIds, ...setup.sides.B.mcIds];
  if (new Set(mcIds).size !== mcIds.length) {
    return err('invalid_input', 'The same MC cannot appear twice in a battle.');
  }
  for (const side of [setup.sides.A, setup.sides.B]) {
    for (const id of side.mcIds) {
      if (isMemoriamMc(id)) {
        return err('invalid_state', MEMORIAM_MESSAGE);
      }
      const mc = getMcById(state, id);
      if (!mc || mc.status === 'retired') {
        return err('not_found', `MC "${id}" is unavailable for this battle.`);
      }
      if (side.isPlayer && (mc.status !== 'signed' || mc.restWeeks > 0 || isMcInTraining(state, id))) {
        return err('busy', `${mc.stageName} is unavailable. Finish their drill or let them recover first.`);
      }
      const ratio = mc.maxEnergy > 0 ? mc.energy / mc.maxEnergy : 1;
      stamina[id] = Math.round(60 + ratio * 40);
    }
  }

  if (!setup.tournamentInstanceId && venue.bookingCost > 0) {
    if (state.finances.cash < venue.bookingCost) {
      return err('insufficient_funds', `Kulang ang pondo para sa booking ng ${venue.name}.`);
    }
  }

  // Materialize all participants into `state.mcs` only after every check passes.
  for (const id of mcIds) {
    const mc = ensureMcFromPool(state, id);
    if (!mc) {
      return err('not_found', `MC "${id}" is unavailable for this battle.`);
    }
  }

  if (!setup.tournamentInstanceId && venue.bookingCost > 0) {
    applyCash(state, 'booking', -venue.bookingCost, `Venue booking: ${venue.name}`);
  }

  const avgAppeal = (ids: ID[]) =>
    ids.reduce((s, id) => s + (state.mcs[id]?.hidden.crowdAppeal ?? 50), 0) /
    Math.max(1, ids.length);
  const hypeManBonus = getStaffSkillSum(state, 'hype_man');
  const grudge = setup.sides.A.isPlayer && !setup.sides.B.isPlayer && !setup.tournamentInstanceId
    ? getShowcaseGrudge(state, setup.sides.A.mcIds, setup.sides.B.mcIds)
    : undefined;
  const liveSetup = { ...setup };
  if (grudge) liveSetup.grudge = grudge;
  else delete liveSetup.grudge;
  const startingHype = clamp(
    Math.round(
      (avgAppeal(setup.sides.A.mcIds) - avgAppeal(setup.sides.B.mcIds)) * 0.25 +
        hypeManBonus + (grudge?.crowdBias ?? 0),
    ),
    -30,
    30,
  );

  state.battles.live = {
    setup: liveSetup,
    phase: prepare ? 'prep' : 'choose_tactic',
    currentRound: 1,
    crowdHype: startingHype,
    stamina,
    pendingTactics: {},
    rounds: [],
    log: [],
    playbackCursor: 0,
  };

  return okVoid();
}

export function spendBattlePrep(
  state: GameState,
  choice: BattlePrepChoice,
  feed: GameFeedEvent[],
): ActionResult {
  const live = state.battles.live;
  if (live?.phase !== 'prep') return err('invalid_state', 'Prep is only available before Round 1.');
  const prep = live.setup.penPrep ?? [];
  if (!Object.hasOwn(PEN_PREP, choice) || prep.includes(choice)) {
    return err('invalid_input', 'Choose an unused prep activity.');
  }
  if (prep.length >= PEN_PREP_LIMIT) return err('limit_reached', 'All prep days are used.');

  const ticksAfterDays = (days: number) => Math.floor(days * TICKS_PER_WEEK / 7);
  advanceSimulationTicks(state, ticksAfterDays(prep.length + 1) - ticksAfterDays(prep.length), feed, true);
  live.setup.penPrep = [...prep, choice];
  live.setup.date = { ...state.clock.date };
  for (const side of [live.setup.sides.A, live.setup.sides.B]) {
    for (const id of side.mcIds) {
      const mc = state.mcs[id];
      if (mc) live.stamina[id] = Math.round(60 + 40 * (mc.maxEnergy > 0 ? mc.energy / mc.maxEnergy : 1));
    }
  }
  return okVoid();
}

export function enterBattle(state: GameState): ActionResult {
  const live = state.battles.live;
  if (live?.phase !== 'prep') return err('invalid_state', 'There is no matchup in prep.');
  live.phase = 'choose_tactic';
  return okVoid();
}

function playerSide(setup: BattleSetup): Side {
  return setup.sides.B.isPlayer && !setup.sides.A.isPlayer ? 'B' : 'A';
}

export function chooseTactic(
  state: GameState,
  tactic: BattleTactic,
): ActionResult {
  const live = state.battles.live;
  if (!live) {
    return err('invalid_state', 'Walang active na battle ngayon.');
  }
  if (live.phase !== 'choose_tactic') {
    return err('invalid_state', 'Hindi pa oras pumili ng tactic.');
  }
  if (!Object.hasOwn(TACTICS, tactic) || (TACTICS[tactic].teamOnly && live.setup.format !== '2v2')) {
    return err('invalid_input', 'That tactic is unavailable in this battle format.');
  }

  const roundNum = live.currentRound;
  const beat = getBattleRoundBeat(live.setup, roundNum);
  const player = playerSide(live.setup);
  const opponent = player === 'A' ? 'B' : 'A';

  const opponentMcs = live.setup.sides[opponent].mcIds
    .map((id) => state.mcs[id])
    .filter((m): m is MC => Boolean(m));
  const aiTactic = chooseAiTactic(opponentMcs, beat, roundNum,
    roundRng(live.setup, roundNum, opponent), state, live.setup.format === '2v2');
  const tactics = player === 'A' ? { A: tactic, B: aiTactic } : { A: aiTactic, B: tactic };

  const usedBarIds = live.log.flatMap(({ barId }) => barId ? [barId] : []);
  const generate = (staminaMap: BattleState['stamina'], missedPunch = false) => generateBattleRound({
    state,
    setup: live.setup,
    roundNumber: roundNum,
    beat,
    tactics,
    staminaMap,
    currentCrowdHype: live.crowdHype,
    startSeq: live.log.length,
    usedBarIds: new Set(usedBarIds),
    rng: roundRng(live.setup, roundNum, 'performance'),
    missedPunch,
    previousOpponentTactic: live.rounds.at(-1)?.performances[opponent].tactic,
  });
  const staminaBefore = { ...live.stamina };
  const gen = generate(live.stamina);
  live.timing = { resolved: {} };
  if (gen.round.events.some((event) => event.timingCue === 'punchline')) {
    const missRound = generate(staminaBefore, true).round;
    if (missRound.performances[player].choke !== gen.round.performances[player].choke) {
      live.timing.missRound = missRound;
    }
  }

  live.rounds.push(gen.round);
  live.log.push(...gen.round.events);
  live.crowdHype = gen.round.hypeAfter;
  live.pendingTactics = tactics;
  live.phase = 'round_playing';

  return okVoid();
}

export function getBattleTimingCue(live?: BattleState | null) {
  if (live?.phase !== 'round_playing' || !live.timing) return undefined;
  const event = live.log[live.playbackCursor - 1];
  const kind = event?.timingCue;
  return kind && !live.timing.resolved[kind] ? { kind, event } : undefined;
}

export function submitBattleTiming(state: GameState, input: BattleTimingInput): ActionResult {
  const live = state.battles.live;
  const cue = getBattleTimingCue(live);
  const round = live?.rounds.at(-1);
  if (!live?.timing || !cue || !round) return err('invalid_state', 'There is no open timing window.');
  live.timing.resolved[cue.kind] = input;

  const player = playerSide(live.setup);
  const opponent = player === 'A' ? 'B' : 'A';
  const punchBoost = 1.06;
  const rebuttalBoost = live.currentRound === 3 && live.setup.penPrep?.includes('rebuttals') ? 1.1 : 1.07;
  const applyMultiplier = (multiplier: number) => {
    const performance = round.performances[player];
    performance.score = Math.round(performance.score * multiplier * 10) / 10;
  };
  const cueIndex = round.events.findIndex(({ id }) => id === cue.event.id);
  if (input === 'hit' && cue.kind === 'punchline') {
    applyMultiplier(punchBoost);
    const punchline = round.events.find((event) => event.kind === 'punchline' && event.side === player);
    if (punchline) punchline.popup = 'On beat!';
  } else if (input === 'miss' && cue.kind === 'punchline' && live.timing.missRound) {
    const alternate = live.timing.missRound;
    const alternateIndex = alternate.events.findIndex(({ id }) => id === cue.event.id);
    round.events.splice(cueIndex + 1, Infinity, ...alternate.events.slice(alternateIndex + 1));
    round.performances[player] = alternate.performances[player];
    round.hypeAfter = alternate.hypeAfter;
    live.crowdHype = alternate.hypeAfter;
    if (live.timing.resolved.rebuttal === 'hit') applyMultiplier(rebuttalBoost);
  } else if (input === 'hit' && cue.kind === 'rebuttal') {
    applyMultiplier(rebuttalBoost);
    const opposingTactic = TACTICS[round.performances[opponent].tactic].name;
    round.events.splice(cueIndex + 1, 0, {
      id: `${cue.event.id}-flip`,
      round: round.number,
      seq: 0,
      beat: 0,
      kind: 'rebuttal',
      side: player,
      mcId: live.setup.sides[player].mcIds[0],
      text: `${live.setup.sides[opponent].displayName}, kabisado na namin ’yang ${opposingTactic}. Salamat sa setup, amin na ang sagot.`,
      popup: 'Live flip!',
      hypeDelta: 0,
      impact: 0.8,
    });
  }
  if (cue.kind === 'punchline') delete live.timing.missRound;
  const startSeq = round.events[0]!.seq;
  round.events.forEach((event, index) => {
    event.seq = startSeq + index;
    event.beat = index * 4;
  });
  live.log.splice(startSeq, Infinity, ...round.events);
  return okVoid();
}

export function advancePlayback(state: GameState, events = 1): void {
  const live = state.battles.live;
  if (!live || live.phase !== 'round_playing') return;

  const step = Number.isFinite(events) ? Math.max(1, Math.floor(events)) : live.log.length;
  // Direct playback callers automatically pass any unused timing cue at baseline.
  if (getBattleTimingCue(live)) submitBattleTiming(state, 'skip');
  live.playbackCursor = Math.min(live.log.length, live.playbackCursor + step);

  if (live.playbackCursor >= live.log.length) {
    delete live.timing;
    if (live.currentRound < BATTLE_ROUNDS || judgeBattle(live.setup, live.rounds).needsOvertime) {
      live.currentRound = (live.currentRound + 1) as RoundNumber;
      live.pendingTactics = {};
      live.phase = 'choose_tactic';
    } else {
      live.phase = 'judging';
    }
  }
}

export function skipRound(state: GameState): void {
  const live = state.battles.live;
  if (!live) return;

  if (live.phase === 'choose_tactic') {
    const leadId = live.setup.sides[playerSide(live.setup)].mcIds[0];
    const leadMc = leadId ? state.mcs[leadId] : undefined;
    const fallbackTactic = leadMc?.signatureTactic ?? 'haymaker';
    chooseTactic(state, fallbackTactic);
  }

  if (live.phase === 'round_playing') advancePlayback(state, live.log.length);
}

function createViralVideo(
  state: GameState,
  result: BattleResult,
  feed: GameFeedEvent[],
): ViralVideo {
  const rng = takeRng(state);
  const venue = VENUES_BY_ID[result.setup.venueId];
  const videographerSkill = getStaffSkillSum(state, 'videographer');
  const quality = Math.min(100, 40 + videographerSkill * 7);

  const sideAIds = result.setup.sides.A.mcIds;
  const sideBIds = result.setup.sides.B.mcIds;
  const maxClout = Math.max(
    ...[...sideAIds, ...sideBIds].map((id) => state.mcs[id]?.hidden.clout ?? 10),
  );
  const hasViralFace = [...sideAIds, ...sideBIds].some((id) =>
    state.mcs[id]?.traits.includes('viral_face'),
  );

  const peakAbsHype = Math.abs(result.crowd.peakHype);
  const punchlines = result.rounds.reduce(
    (s, r) =>
      s +
      r.performances.A.punchlinesLanded +
      r.performances.B.punchlinesLanded,
    0,
  );
  const bodybagBonus = result.verdict.bodybag ? 12 : 6;
  const viralScore = clamp(
    Math.round(
      20 +
        peakAbsHype * 0.35 +
        punchlines * 2 +
        bodybagBonus +
        (hasViralFace ? 14 : 0) +
        videographerSkill * 3 +
        Math.min(20, maxClout * 0.05),
    ),
    15,
    100,
  );

  const baseViews = Math.round(
    (1200 + maxClout * 45 + (venue?.capacity ?? 150) * 1.6) *
      (0.7 + viralScore / 100) *
      (1 + videographerSkill * 0.05) *
      rng.float(0.85, 1.2) *
      (result.setup.grudge ? GRUDGE_VIEWS_MULTIPLIER : 1),
  );

  const cpm = Math.round((35 + videographerSkill * 4) * (1 + state.studio.tier * 0.1));
  const initialRevenue = Math.round((baseViews / 1000) * cpm);

  const allEvents = result.rounds.flatMap((r) => r.events);
  const bestHighlight =
    allEvents.find((e) => e.kind === 'punchline') ??
    allEvents.find((e) => e.kind === 'rebuttal') ??
    allEvents.find((e) => e.kind === 'bar');

  const eventTitle = venue?.name ?? 'LIPTAP Underground';
  const titleTemplate = rng.pick(VIDEO_TITLE_TEMPLATES);
  const title = titleTemplate
    .replaceAll('{a}', result.setup.sides.A.displayName)
    .replaceAll('{b}', result.setup.sides.B.displayName)
    .replaceAll('{event}', eventTitle);

  commitRng(state, rng);

  const weekIndex = getWeekIndex(state.clock.date);
  const video: ViralVideo = {
    id: result.videoId,
    battleId: result.id,
    title,
    uploadedOn: { ...state.clock.date },
    uploadedWeekIndex: weekIndex,
    views: baseViews,
    likes: Math.round(baseViews * 0.05),
    comments: Math.round(baseViews * 0.006),
    weeklyViews: [baseViews],
    cpm,
    adRevenueTotal: initialRevenue,
    viralScore,
    decay: clamp(0.45 + viralScore * 0.0035, 0.45, 0.8),
    status: viralScore >= 60 ? 'trending' : 'premiere',
    highlightLine: bestHighlight?.text ?? `${result.verdict.callout}`,
    productionQuality: quality,
  };

  state.videos[video.id] = video;
  state.lifetime.totalViews += baseViews;
  for (const id of [...sideAIds, ...sideBIds]) {
    const mc = state.mcs[id];
    if (mc) {
      mc.record.totalViews += baseViews;
    }
  }

  if (initialRevenue > 0) {
    applyCash(
      state,
      'ad_revenue',
      initialRevenue,
      `Video premiere: ${video.title}`,
      feed,
    );
  }

  if (viralScore >= 65) {
    feed.push({ type: 'video_viral', videoId: video.id, views: video.views });
    pushNotification(
      state,
      'viral',
      'Trending sa YouTube!',
      `"${video.title}" pumalo agad ng ${baseViews.toLocaleString('en-PH')} views!`,
      video.id,
    );
  }

  return video;
}

export function finishBattle(
  state: GameState,
  feed: GameFeedEvent[],
): ActionResult<BattleResult> {
  const live = state.battles.live;
  if (!live) {
    return err('invalid_state', 'Walang active na battle na tatapusin.');
  }
  if (live.phase !== 'judging') {
    return err(
      'invalid_state',
      'Hindi pa tapos ang tatlong rounds ng battle.',
    );
  }

  const scored = judgeBattle(live.setup, live.rounds);
  const venue = VENUES_BY_ID[live.setup.venueId];
  const tier = venue?.tier ?? 1;
  const managerSkill = getStaffSkillSum(state, 'manager');
  const managerMult = 1 + managerSkill * 0.04;

  const playerSide: 'A' | 'B' = live.setup.sides.A.isPlayer ? 'A' : 'B';
  const playerWon = scored.verdict.winner === playerSide;

  let purse = 0;
  if (!live.setup.tournamentInstanceId && venue) {
    const cloutSum = [...live.setup.sides.A.mcIds, ...live.setup.sides.B.mcIds].reduce(
      (s, id) => s + (state.mcs[id]?.hidden.clout ?? 10),
      0,
    );
    const occupancy = clamp(0.35 + cloutSum / 600 + Math.abs(scored.crowd.peakHype) / 250, 0.35, 1.0);
    const ticketShare = Math.round(Math.min(
      venue.capacity * occupancy * venue.ticketPrice * SHOWCASE_TICKET_SHARE,
      venue.basePurse * SHOWCASE_TICKET_PURSE_CAP,
    ));
    const grudgeMultiplier = live.setup.grudge ? GRUDGE_PURSE_MULTIPLIER : 1;
    const rawPurse = (venue.basePurse + ticketShare) * managerMult * grudgeMultiplier;
    purse = Math.round(playerWon ? rawPurse : rawPurse * 0.35);
  } else if (venue) {
    // Tournament matches give a small appearance ticket share; main prize comes from bracket finish
    purse = Math.round((venue.basePurse * 0.4) * managerMult * (playerWon ? 1 : 0.4));
  }

  const xpByMc: Record<ID, number> = {};
  const cloutByMc: Record<ID, number> = {};
  const fameBase = playerWon
    ? tier * 5 + (scored.verdict.bodybag ? 5 : 2)
    : Math.max(1, tier);
  const labelFameGain = Math.max(1, Math.round(fameBase * DIFFICULTY_BALANCE[state.career.difficulty].fameMultiplier));

  const applySideUpdate = (side: 'A' | 'B') => {
    const won = scored.verdict.winner === side;
    for (const id of live.setup.sides[side].mcIds) {
      const mc = state.mcs[id];
      if (!mc) continue;

      const xp = won ? 32 + tier * 6 : 16 + tier * 2;
      const cloutGain = won
        ? tier * 6 + (scored.verdict.bodybag ? 6 : 2)
        : Math.max(1, tier);

      xpByMc[id] = xp;
      cloutByMc[id] = cloutGain;

      mc.record.battlesPlayed += 1;
      if (won) {
        mc.record.wins += 1;
        mc.record.currentStreak += 1;
        mc.record.bestStreak = Math.max(mc.record.bestStreak, mc.record.currentStreak);
        if (scored.verdict.bodybag) {
          mc.record.koWins += 1;
        }
        mc.mood = 'fired_up';
      } else {
        mc.record.losses += 1;
        mc.record.currentStreak = 0;
        mc.mood = scored.verdict.bodybag ? 'tilted' : 'steady';
      }

      mc.hidden.clout += cloutGain;
      mc.energy = Math.max(0, mc.energy - 20);
      if (mc.energy <= 15 && !won) {
        mc.mood = 'tired';
      }

      if (mc.status === 'signed') {
        awardMcXp(state, mc, xp, feed);
      }
    }
  };

  applySideUpdate('A');
  applySideUpdate('B');

  state.studio.labelFame += labelFameGain;
  state.lifetime.battlesHosted += 1;
  if (playerWon) {
    state.lifetime.battlesWon += 1;
    if (scored.verdict.bodybag) {
      state.lifetime.bodybags += 1;
    }
  }

  if (purse > 0) {
    applyCash(
      state,
      'purse',
      purse,
      `${live.setup.grudge ? 'Grudge Match' : 'Battle'} purse: ${live.setup.sides.A.displayName} vs ${live.setup.sides.B.displayName}`,
      feed,
    );
  }

  const resultId = nextId(state, 'res');
  const videoId = nextId(state, 'vid');

  const result: BattleResult = {
    id: resultId,
    setup: live.setup,
    rounds: live.rounds,
    judges: scored.judges,
    crowd: scored.crowd,
    verdict: scored.verdict,
    rewards: {
      purse,
      xpByMc,
      cloutByMc,
      labelFame: labelFameGain,
    },
    videoId,
    replay: getBattleReplay(live.rounds),
  };

  state.battles.results[result.id] = result;
  state.battles.history.unshift(result.id);
  state.battles.live = null;
  recordTeamChemistry(state, result.setup);
  recordBattleRivalries(state, result);

  createViralVideo(state, result, feed);

  pushNotification(
    state,
    'battle',
    scored.verdict.callout,
    `${live.setup.sides.A.displayName} vs ${live.setup.sides.B.displayName} sa ${venue?.name ?? 'Stage'} (+₱${purse.toLocaleString('en-PH')}, +${labelFameGain} Fame).`,
    result.id,
  );

  feed.push({ type: 'battle_finished', result });

  if (result.setup.tournamentInstanceId && result.setup.matchId) {
    handleTournamentMatchFinished(state, result, feed);
  }

  checkUnlocks(state, feed);
  syncAchievements(state, feed);

  return ok(result);
}

export function simulateBattle(
  state: GameState | null,
  setup: BattleSetup,
): BattleResult {
  return simulateBattlePure(state ?? undefined, setup);
}

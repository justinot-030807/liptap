import {
  BEATS,
  BRACKET_ROUNDS,
  getFlipTopProfile,
  JUDGES,
  MC_POOL,
  MC_POOL_BY_ID,
  TOURNAMENTS,
  TOURNAMENTS_BY_ID,
  VENUES,
} from '@/data';
import { archiveIsabuhayChampion } from './awards';
import { hashSeed } from '@/lib/rng';
import type { ActionResult, GameFeedEvent } from '@/types/actions';
import {
  ARCHETYPES,
  type BattleResult,
  type BattleSetup,
  type BracketEntrant,
  type BracketMatch,
  type BracketRoundName,
  type BracketSize,
  type GameDate,
  type GameState,
  type ID,
  type MC,
  type TournamentDef,
  type TournamentInstance,
  type Trophy,
} from '@/types/game';
import { recordTeamChemistry, simulateBattlePure } from './battleSim';
import { personalityFor } from './personality';
import { getEffectiveHidden, getMcOverall, getNextPlayerMatch } from './selectors';
import {
  addWeeks,
  applyCash,
  checkUnlocks,
  commitRng,
  ensureMcFromPool,
  err,
  getAllKnownMcs,
  getWeekIndex,
  isMcInLiveBattle,
  nextId,
  ok,
  okVoid,
  pushNotification,
  recordContentUnlock,
  takeRng,
} from './utils';

const ROUND_ORDER_PAIRINGS: Record<BracketSize, [number, number][]> = {
  4: [
    [0, 3],
    [1, 2],
  ],
  8: [
    [0, 7],
    [3, 4],
    [1, 6],
    [2, 5],
  ],
  16: [
    [0, 15],
    [7, 8],
    [3, 12],
    [4, 11],
    [1, 14],
    [6, 9],
    [2, 13],
    [5, 10],
  ],
};

function generateContenderMc(state: GameState, targetLevel: number, index: number): MC {
  const rng = takeRng(state);
  const templatePool = MC_POOL.filter((m) => m.leagueStatus !== 'memoriam');
  const templateBase = rng.pick(templatePool.length ? templatePool : MC_POOL);
  const prefixes = ['Kanto', 'Batang', 'Gabi', 'Araw', 'Sining', 'Bala', 'Kidlat', 'Alon'];
  const suffixes = ['Bara', 'Tinta', 'Bagyo', 'Talim', 'Kalye', 'Silakbo', 'Sigaw', 'Puno'];
  const stageName = `${rng.pick(prefixes)} ${rng.pick(suffixes)} ${index}`;
  const baseStat = Math.min(82, 28 + targetLevel * 5);
  const id = nextId(state, 'mc-ai');
  const archetype = rng.pick(ARCHETYPES);
  const age = rng.int(19, 30);

  const mc: MC = {
    id,
    name: `${stageName} Cruz`,
    stageName,
    hometown: templateBase.hometown,
    archetype,
    age,
    bio: 'Local underground tournament contender hungry for a bracket upset.',
    appearance: {
      ...templateBase.appearance,
      seed: rng.int(500, 99999),
    },
    stats: {
      bars: baseStat + rng.int(-4, 6),
      delivery: baseStat + rng.int(-4, 6),
      flow: baseStat + rng.int(-4, 6),
      freestyle: baseStat + rng.int(-4, 6),
      presence: baseStat + rng.int(-4, 6),
      stamina: baseStat + rng.int(-4, 6),
    },
    potential: {
      bars: 80,
      delivery: 80,
      flow: 80,
      freestyle: 80,
      presence: 80,
      stamina: 80,
    },
    hidden: {
      chokeRisk: rng.int(6, 15),
      crowdAppeal: rng.int(45, 65),
      clout: Math.max(10, targetLevel * 20),
    },
    record: {
      wins: rng.int(0, 4),
      losses: rng.int(0, 3),
      koWins: 0,
      championships: 0,
      battlesPlayed: 2,
      totalViews: 0,
      bestStreak: 1,
      currentStreak: 0,
    },
    energy: 100,
    maxEnergy: 100,
    mood: 'steady',
    personality: personalityFor(id, age),
    rivalries: {},
    xp: 0,
    level: targetLevel,
    equippedGear: {},
    traits: [...templateBase.traits.slice(0, 1)],
    knownTactics: [...templateBase.knownTactics],
    signatureTactic: templateBase.signatureTactic,
    signatureLines: [`${stageName} sa bracket — walang aatras!`],
    status: 'rival',
    contract: null,
    restWeeks: 0,
    rivalIds: [],
  };
  commitRng(state, rng);
  state.mcs[mc.id] = mc;
  return mc;
}

function createBracketMatches(
  instanceId: ID,
  def: TournamentDef,
  entrants: BracketEntrant[],
  startsOn: GameDate,
): BracketMatch[] {
  const rounds = BRACKET_ROUNDS[def.bracketSize];
  const byRound: BracketMatch[][] = [];

  for (let rIdx = 0; rIdx < rounds.length; rIdx++) {
    const roundName = rounds[rIdx]!;
    const matchCount = def.bracketSize / Math.pow(2, rIdx + 1);
    const roundDate = addWeeks(startsOn, rIdx * def.weeksBetweenRounds);
    const roundMatches: BracketMatch[] = [];

    for (let slot = 0; slot < matchCount; slot++) {
      roundMatches.push({
        id: `${instanceId}-${roundName}-${slot}`,
        round: roundName,
        slot,
        entrantA: null,
        entrantB: null,
        winner: null,
        score: null,
        battleResultId: null,
        next: null,
        scheduledOn: roundDate,
        status: rIdx === 0 ? 'ready' : 'pending',
      });
    }
    byRound.push(roundMatches);
  }

  for (let rIdx = 0; rIdx < byRound.length - 1; rIdx++) {
    const curr = byRound[rIdx]!;
    const nextRound = byRound[rIdx + 1]!;
    for (let slot = 0; slot < curr.length; slot++) {
      const targetMatch = nextRound[Math.floor(slot / 2)]!;
      curr[slot]!.next = {
        matchId: targetMatch.id,
        as: slot % 2 === 0 ? 'entrantA' : 'entrantB',
      };
    }
  }

  const pairings = ROUND_ORDER_PAIRINGS[def.bracketSize];
  const r1Matches = byRound[0]!;
  for (let slot = 0; slot < pairings.length; slot++) {
    const [seedAIdx, seedBIdx] = pairings[slot]!;
    r1Matches[slot]!.entrantA = entrants[seedAIdx]?.id ?? null;
    r1Matches[slot]!.entrantB = entrants[seedBIdx]?.id ?? null;
  }

  return byRound.flat();
}

function buildEntrants(
  state: GameState,
  def: TournamentDef,
  playerMcIds: ID[],
  instanceId: ID,
): BracketEntrant[] {
  const tierLevel =
    def.tier === 'local'
      ? 2
      : def.tier === 'regional'
        ? 4
        : def.tier === 'national'
          ? 6
          : 8;

  const playerMcs = playerMcIds.map((id) => state.mcs[id]!);
  const playerDisplayName =
    playerMcs.length === 2
      ? `${playerMcs[0]!.stageName} & ${playerMcs[1]!.stageName}`
      : playerMcs[0]!.stageName;

  const rawEntrants: { mcIds: ID[]; displayName: string; isPlayer: boolean; rating: number }[] = [
    {
      mcIds: [...playerMcIds],
      displayName: playerDisplayName,
      isPlayer: true,
      rating:
        playerMcs.reduce((s, m) => s + getMcOverall(m, state) + getEffectiveHidden(m, state).clout * 0.1, 0) /
        playerMcs.length,
    },
  ];

  const playerSet = new Set(playerMcIds);
  const eligible = getAllKnownMcs(state).filter(
    (m) =>
      m.status !== 'signed' &&
      m.status !== 'retired' &&
      !playerSet.has(m.id) &&
      MC_POOL_BY_ID[m.id]?.leagueStatus !== 'memoriam' &&
      getFlipTopProfile(m.id)?.leagueStatus !== 'memoriam',
  );

  const isActiveContender = (m: MC) => {
    const status = MC_POOL_BY_ID[m.id]?.leagueStatus;
    return status === undefined || status === 'active';
  };

  const rng = takeRng(state);
  const pickByDistance = (pool: MC[], limit: number): MC[] => {
    if (limit <= 0 || pool.length === 0) return [];
    const buckets = new Map<number, MC[]>();
    for (const mc of pool) {
      const dist = Math.abs(mc.level - tierLevel);
      const bucket = buckets.get(dist);
      if (bucket) bucket.push(mc);
      else buckets.set(dist, [mc]);
    }
    const picked: MC[] = [];
    for (const dist of [...buckets.keys()].sort((a, b) => a - b)) {
      for (const mc of rng.shuffle(buckets.get(dist)!)) {
        picked.push(mc);
        if (picked.length >= limit) return picked;
      }
    }
    return picked;
  };

  const neededMcs = (def.bracketSize - 1) * (def.format === '2v2' ? 2 : 1);
  const activePool = eligible.filter(isActiveContender);
  const fallbackPool = eligible.filter((m) => !isActiveContender(m));
  const selected = pickByDistance(activePool, neededMcs);
  if (selected.length < neededMcs) {
    selected.push(...pickByDistance(fallbackPool, neededMcs - selected.length));
  }
  commitRng(state, rng);

  const chosenAi: MC[] = [];
  for (const candidate of selected) {
    const spawned = ensureMcFromPool(state, candidate.id) ?? state.mcs[candidate.id];
    if (spawned) chosenAi.push(spawned);
  }

  let genIdx = 1;
  while (chosenAi.length < neededMcs) {
    chosenAi.push(generateContenderMc(state, tierLevel, genIdx++));
  }

  if (def.format === '1v1') {
    for (const ai of chosenAi) {
      rawEntrants.push({
        mcIds: [ai.id],
        displayName: ai.stageName,
        isPlayer: false,
        rating: getMcOverall(ai, state) + ai.hidden.clout * 0.1,
      });
    }
  } else {
    for (let i = 0; i < chosenAi.length; i += 2) {
      const a = chosenAi[i]!;
      const b = chosenAi[i + 1]!;
      rawEntrants.push({
        mcIds: [a.id, b.id],
        displayName: `${a.stageName} & ${b.stageName}`,
        isPlayer: false,
        rating:
          (getMcOverall(a, state) + getMcOverall(b, state)) / 2 +
          (a.hidden.clout + b.hidden.clout) * 0.05,
      });
    }
  }

  rawEntrants.sort((a, b) => b.rating - a.rating);

  return rawEntrants.map((entry, idx) => ({
    id: `${instanceId}-ent-${idx + 1}`,
    mcIds: entry.mcIds,
    displayName: entry.displayName,
    seed: idx + 1,
    isPlayer: entry.isPlayer,
  }));
}

function buildMatchSetup(
  state: GameState,
  instance: TournamentInstance,
  def: TournamentDef,
  match: BracketMatch,
  entrantA: BracketEntrant,
  entrantB: BracketEntrant,
): BattleSetup {
  const seed = hashSeed(`${state.rngSeed}:${instance.id}:${match.id}`);
  const venueId =
    def.venueByRound[match.round] ??
    VENUES.find((v) => v.unlockFame <= def.minLabelFame)?.id ??
    'venue-barangay-court';

  const rng = takeRng(state);
  const judges = rng.shuffle(JUDGES).slice(0, 3);
  const beats = rng.shuffle(BEATS).slice(0, 3);
  commitRng(state, rng);

  // If one side is player, always place player on Side A so BattleStage works cleanly
  const playerOnB = !entrantA.isPlayer && entrantB.isPlayer;
  const sideAEntrant = playerOnB ? entrantB : entrantA;
  const sideBEntrant = playerOnB ? entrantA : entrantB;

  return {
    id: `btl-${match.id}`,
    format: def.format,
    venueId,
    date: { ...state.clock.date },
    sides: {
      A: {
        side: 'A',
        mcIds: [...sideAEntrant.mcIds],
        displayName: sideAEntrant.displayName,
        isPlayer: sideAEntrant.isPlayer,
      },
      B: {
        side: 'B',
        mcIds: [...sideBEntrant.mcIds],
        displayName: sideBEntrant.displayName,
        isPlayer: sideBEntrant.isPlayer,
      },
    },
    tournamentInstanceId: instance.id,
    matchId: match.id,
    isTitleMatch: match.round === 'finals',
    judgeIds: [judges[0]!.id, judges[1]!.id, judges[2]!.id],
    beatIds: [beats[0]!.id, beats[1]!.id, beats[2]!.id],
    seed,
  };
}

function propagateWinner(
  instance: TournamentInstance,
  match: BracketMatch,
  winnerEntrantId: ID,
  score: { a: number; b: number },
  battleResultId: ID | null,
): void {
  match.winner = winnerEntrantId;
  match.score = score;
  match.battleResultId = battleResultId;
  match.status = 'done';

  if (match.next) {
    const nextMatch = instance.matches.find((m) => m.id === match.next!.matchId);
    if (nextMatch) {
      nextMatch[match.next.as] = winnerEntrantId;
      if (nextMatch.entrantA && nextMatch.entrantB) {
        nextMatch.status = 'ready';
      }
    }
  }
}

function simulateAiMatchesInRound(
  state: GameState,
  instance: TournamentInstance,
  def: TournamentDef,
  roundName: BracketRoundName,
): void {
  const playerIds = new Set(
    instance.entrants.filter((e) => e.isPlayer).map((e) => e.id),
  );

  const roundMatches = instance.matches.filter(
    (m) =>
      m.round === roundName &&
      m.status === 'ready' &&
      m.entrantA &&
      m.entrantB &&
      !playerIds.has(m.entrantA) &&
      !playerIds.has(m.entrantB),
  );

  for (const m of roundMatches) {
    const entA = instance.entrants.find((e) => e.id === m.entrantA)!;
    const entB = instance.entrants.find((e) => e.id === m.entrantB)!;
    const setup = buildMatchSetup(state, instance, def, m, entA, entB);
    const simResult = simulateBattlePure(state, setup);
    state.battles.results[simResult.id] = simResult;
    recordTeamChemistry(state, setup);

    const aVotes = simResult.judges.filter((j) => j.overall === 'A').length;
    const bVotes = 3 - aVotes;
    const winnerEntrant = simResult.verdict.winner === 'A' ? entA : entB;

    // Update AI records lightly
    for (const id of entA.mcIds) {
      const mc = state.mcs[id];
      if (mc) {
        mc.record.battlesPlayed += 1;
        if (winnerEntrant.id === entA.id) mc.record.wins += 1;
        else mc.record.losses += 1;
      }
    }
    for (const id of entB.mcIds) {
      const mc = state.mcs[id];
      if (mc) {
        mc.record.battlesPlayed += 1;
        if (winnerEntrant.id === entB.id) mc.record.wins += 1;
        else mc.record.losses += 1;
      }
    }

    propagateWinner(
      instance,
      m,
      winnerEntrant.id,
      { a: aVotes, b: bVotes },
      simResult.id,
    );
  }
}

function simulateRemainingAiTournament(
  state: GameState,
  instance: TournamentInstance,
  def: TournamentDef,
): void {
  for (const roundName of instance.rounds) {
    const readyMatches = instance.matches.filter(
      (m) => m.round === roundName && m.status === 'ready' && m.entrantA && m.entrantB,
    );
    for (const m of readyMatches) {
      const entA = instance.entrants.find((e) => e.id === m.entrantA)!;
      const entB = instance.entrants.find((e) => e.id === m.entrantB)!;
      const setup = buildMatchSetup(state, instance, def, m, entA, entB);
      const simResult = simulateBattlePure(state, setup);
      recordTeamChemistry(state, setup);
      const aVotes = simResult.judges.filter((j) => j.overall === 'A').length;
      const bVotes = 3 - aVotes;
      const winnerEntrant = simResult.verdict.winner === 'A' ? entA : entB;
      propagateWinner(
        instance,
        m,
        winnerEntrant.id,
        { a: aVotes, b: bVotes },
        simResult.id,
      );
    }
  }

  const finals = instance.matches.find((m) => m.round === 'finals');
  if (finals?.winner) {
    instance.championId = finals.winner;
    instance.status = 'completed';
  }
  delete state.tournaments.registrations[def.id];
}

export function seedYearlyTournaments(state: GameState): void {
  const year = state.clock.date.year;
  for (const def of TOURNAMENTS) {
    const exists = Object.values(state.tournaments.instances).some(
      (inst) => inst.defId === def.id && inst.year === year,
    );
    if (!exists) {
      const id = `tinst-${def.id}-y${year}`;
      state.tournaments.instances[id] = {
        id,
        defId: def.id,
        year,
        status:
          def.opensOn.month === state.clock.date.month &&
          def.opensOn.week === state.clock.date.week
            ? 'registration'
            : 'upcoming',
        entrants: [],
        matches: [],
        rounds: [...BRACKET_ROUNDS[def.bracketSize]],
        championId: null,
        startsOn: { year, month: def.opensOn.month, week: def.opensOn.week },
      };
    }

    const calId = `cal-tourney-${def.id}-y${year}`;
    if (!state.calendar.some((c) => c.id === calId)) {
      state.calendar.push({
        id: calId,
        date: { year, month: def.opensOn.month, week: def.opensOn.week },
        kind: 'tournament_registration',
        title: `${def.name} Registration Opens`,
        refId: def.id,
        resolved: false,
      });
    }
  }
}

export function openTournamentsForCurrentWeek(
  state: GameState,
  feed: GameFeedEvent[],
): void {
  const { year, month, week } = state.clock.date;
  for (const def of TOURNAMENTS) {
    if (def.opensOn.month !== month || def.opensOn.week !== week) continue;

    const inst = Object.values(state.tournaments.instances).find(
      (i) => i.defId === def.id && i.year === year,
    );
    if (inst && inst.status === 'upcoming') {
      inst.status = 'registration';
    }

    const cal = state.calendar.find(
      (c) => c.refId === def.id && c.date.year === year && c.kind === 'tournament_registration',
    );
    if (cal) {
      cal.resolved = true;
    }

    if (state.studio.labelFame >= def.minLabelFame) {
      pushNotification(
        state,
        'tournament',
        `Bukas na ang ${def.name}!`,
        `${def.tagline} Entry Fee: ₱${def.entryFee.toLocaleString('en-PH')}.`,
        inst?.id ?? def.id,
      );
      if (!state.unlocks.tournaments.includes(def.id)) {
        state.unlocks.tournaments.push(def.id);
        recordContentUnlock(state, feed, 'tournament', def.id);
      }
    }
  }
}

export function registerTournament(
  state: GameState,
  defId: ID,
  mcIds: ID[],
): ActionResult<ID> {
  const def = TOURNAMENTS_BY_ID[defId];
  if (!def) {
    return err('not_found', `Hindi mahanap ang tournament ("${defId}").`);
  }

  if (state.tournaments.registrations[defId]) {
    return err('invalid_state', `Naka-rehistro ka na sa ${def.name}.`);
  }

  const year = state.clock.date.year;
  if (Object.values(state.tournaments.instances).some((instance) =>
    instance.defId === defId && instance.year === year && instance.status === 'completed' &&
    instance.entrants.some((entrant) => entrant.isPlayer),
  )) {
    return err('locked', 'You already competed in this edition. Registration returns next year.');
  }

  if (state.studio.labelFame < def.minLabelFame) {
    return err(
      'locked',
      `Kailangan ng ${def.minLabelFame} Label Fame para sumali sa ${def.name}.`,
    );
  }

  const requiredCount = def.format === '2v2' ? 2 : 1;
  const uniqueIds = Array.from(new Set(mcIds));
  if (uniqueIds.length !== requiredCount) {
    return err(
      'invalid_input',
      `Kailangan ng eksaktong ${requiredCount} MC(s) para sa ${def.format} format.`,
    );
  }

  for (const id of uniqueIds) {
    const mc = state.mcs[id];
    if (!mc) {
      return err('not_found', 'Hindi mahanap ang napiling MC.');
    }
    if (mc.status !== 'signed') {
      return err('invalid_state', `Hindi naka-sign sa label si ${mc.stageName}.`);
    }
    if (mc.restWeeks > 0) {
      return err('busy', `Nagpapahinga pa si ${mc.stageName}.`);
    }
    if (isMcInLiveBattle(state, id)) {
      return err('busy', `Nasa live battle pa si ${mc.stageName}.`);
    }
  }

  const avgClout =
    uniqueIds.reduce(
      (s, id) => s + getEffectiveHidden(state.mcs[id]!, state).clout,
      0,
    ) / uniqueIds.length;
  if (avgClout < def.minClout) {
    return err(
      'locked',
      `Kailangan ng ${def.minClout} MC Clout para makapasok sa ${def.name}.`,
    );
  }

  if (state.finances.cash < def.entryFee) {
    return err(
      'insufficient_funds',
      `Kulang ang pondo para sa entry fee ng ${def.name} (₱${def.entryFee.toLocaleString('en-PH')}).`,
    );
  }

  applyCash(state, 'entry_fee', -def.entryFee, `Tournament entry: ${def.name}`);

  let instance = Object.values(state.tournaments.instances).find(
    (i) =>
      i.defId === defId &&
      i.year === year &&
      (i.status === 'upcoming' || i.status === 'registration'),
  );

  if (!instance) {
    const id = nextId(state, `tinst-${def.id}`);
    instance = {
      id,
      defId,
      year,
      status: 'in_progress',
      entrants: [],
      matches: [],
      rounds: [...BRACKET_ROUNDS[def.bracketSize]],
      championId: null,
      startsOn: { ...state.clock.date },
    };
    state.tournaments.instances[id] = instance;
  }

  instance.status = 'in_progress';
  instance.startsOn = { ...state.clock.date };
  instance.entrants = buildEntrants(state, def, uniqueIds, instance.id);
  instance.matches = createBracketMatches(
    instance.id,
    def,
    instance.entrants,
    instance.startsOn,
  );
  instance.championId = null;

  state.tournaments.registrations[defId] = instance.id;

  pushNotification(
    state,
    'tournament',
    `Pasok sa ${def.name}!`,
    `Naka-lock na ang bracket (${def.bracketSize} entrants). Handa na ang Round 1 matchup mo!`,
    instance.id,
  );

  return ok(instance.id);
}

export function withdrawTournament(
  state: GameState,
  instanceId: ID,
): ActionResult {
  const instance = state.tournaments.instances[instanceId];
  if (!instance) {
    return err('not_found', 'Hindi mahanap ang tournament.');
  }
  const def = TOURNAMENTS_BY_ID[instance.defId];
  if (!def) {
    return err('not_found', 'Hindi mahanap ang tournament definition.');
  }

  if (instance.status === 'completed') {
    return err('invalid_state', 'Tapos na ang tournament na ito.');
  }

  const anyDone = instance.matches.some((m) => m.status === 'done' || m.status === 'live');
  if (anyDone) {
    return err(
      'invalid_state',
      'Hindi na pwedeng mag-withdraw kapag nagsimula na ang mga laban.',
    );
  }

  applyCash(state, 'entry_fee', def.entryFee, `Withdrew from ${def.name}`);
  delete state.tournaments.registrations[def.id];
  instance.status = 'registration';
  instance.entrants = [];
  instance.matches = [];

  return okVoid();
}

export function nextTournamentMatch(
  state: GameState,
  instanceId: ID,
): ActionResult<BattleSetup> {
  const instance = state.tournaments.instances[instanceId];
  if (!instance) {
    return err('not_found', 'Hindi mahanap ang tournament.');
  }
  const def = TOURNAMENTS_BY_ID[instance.defId];
  if (!def) {
    return err('not_found', 'Hindi mahanap ang tournament definition.');
  }
  if (instance.status !== 'in_progress') {
    return err('invalid_state', 'Hindi active ang tournament na ito.');
  }

  const match = getNextPlayerMatch(instance, state);
  if (!match || !match.entrantA || !match.entrantB) {
    return err('not_found', 'Walang nakahandang laban sa tournament ngayon.');
  }

  const entrantA = instance.entrants.find((e) => e.id === match.entrantA);
  const entrantB = instance.entrants.find((e) => e.id === match.entrantB);
  if (!entrantA || !entrantB) {
    return err('not_found', 'Kulang ang bracket entrants sa match na ito.');
  }

  return ok(buildMatchSetup(state, instance, def, match, entrantA, entrantB));
}

export function handleTournamentMatchFinished(
  state: GameState,
  result: BattleResult,
  feed: GameFeedEvent[],
): void {
  const instanceId = result.setup.tournamentInstanceId;
  const matchId = result.setup.matchId;
  if (!instanceId || !matchId) return;

  const instance = state.tournaments.instances[instanceId];
  if (!instance) return;
  const def = TOURNAMENTS_BY_ID[instance.defId];
  if (!def) return;

  const match = instance.matches.find((m) => m.id === matchId);
  if (!match || !match.entrantA || !match.entrantB) return;

  const entA = instance.entrants.find((e) => e.id === match.entrantA)!;
  const entB = instance.entrants.find((e) => e.id === match.entrantB)!;

  // Determine which bracket entrant corresponds to BattleSetup Side A
  const sideAIsEntA = result.setup.sides.A.mcIds.every((id) =>
    entA.mcIds.includes(id),
  );
  const winnerSide = result.verdict.winner;
  const playerWon =
    (winnerSide === 'A' && result.setup.sides.A.isPlayer) ||
    (winnerSide === 'B' && result.setup.sides.B.isPlayer);

  const aVotes = result.judges.filter((j) => j.overall === 'A').length;
  const bVotes = 3 - aVotes;

  const winnerEntrant =
    (winnerSide === 'A' && sideAIsEntA) || (winnerSide === 'B' && !sideAIsEntA)
      ? entA
      : entB;
  const bracketScore = sideAIsEntA
    ? { a: aVotes, b: bVotes }
    : { a: bVotes, b: aVotes };

  propagateWinner(instance, match, winnerEntrant.id, bracketScore, result.id);

  // Simulate all AI-vs-AI matches in this same round
  simulateAiMatchesInRound(state, instance, def, match.round);

  const playerEntrant = entA.isPlayer ? entA : entB.isPlayer ? entB : null;

  if (playerWon && playerEntrant) {
    // Award per-win clout
    for (const mcId of playerEntrant.mcIds) {
      const mc = state.mcs[mcId];
      if (mc) {
        mc.hidden.clout += def.cloutReward.perWin;
      }
    }

    if (match.round === 'finals') {
      instance.championId = winnerEntrant.id;
      instance.status = 'completed';
      delete state.tournaments.registrations[def.id];

      const championPrize = def.prizes.champion;
      if (championPrize > 0) {
        applyCash(
          state,
          'prize',
          championPrize,
          `${def.name} Champion Prize!`,
          feed,
        );
      }

      state.studio.labelFame += def.labelFameReward;
      state.lifetime.tournamentsWon += 1;

      for (const mcId of playerEntrant.mcIds) {
        const mc = state.mcs[mcId];
        if (mc) {
          mc.hidden.clout += def.cloutReward.champion;
          mc.record.championships += 1;
          mc.mood = 'fired_up';
        }
      }

      const trophy: Trophy = {
        id: nextId(state, 'trp'),
        tournamentDefId: def.id,
        tournamentInstanceId: instance.id,
        name: def.trophy.name,
        year: instance.year,
        mcIds: [...playerEntrant.mcIds],
        awardedOn: { ...state.clock.date },
      };
      state.tournaments.trophies.push(trophy);
      archiveIsabuhayChampion(state, trophy);
      feed.push({ type: 'trophy', trophyId: trophy.id });
      pushNotification(
        state,
        'trophy',
        `KAMPEON! ${def.name}`,
        `${playerEntrant.displayName} ang kampeon! Nakuha ang ${def.trophy.name} at ₱${championPrize.toLocaleString('en-PH')}!`,
        trophy.id,
      );
      checkUnlocks(state, feed);
    } else {
      // Advance state clock reminder if next round is later
      const nextRoundIdx = instance.rounds.indexOf(match.round) + 1;
      const nextRoundName = instance.rounds[nextRoundIdx];
      pushNotification(
        state,
        'tournament',
        `Pasok sa ${nextRoundName?.replaceAll('_', ' ') ?? 'Next Round'}!`,
        `Panalo si ${playerEntrant.displayName} sa ${def.name}! Handa na ang susunod na matchup.`,
        instance.id,
      );
    }
  } else {
    // Player eliminated! Pay placement prize based on round reached
    let placementPrize = 0;
    let cloutBonus = 0;
    if (match.round === 'finals') {
      placementPrize = def.prizes.runnerUp;
      cloutBonus = def.cloutReward.runnerUp;
    } else if (match.round === 'semifinals') {
      placementPrize = def.prizes.semifinalist;
    } else if (match.round === 'quarterfinals') {
      placementPrize = def.prizes.quarterfinalist;
    }

    if (placementPrize > 0) {
      applyCash(
        state,
        'prize',
        placementPrize,
        `${def.name} (${match.round}) prize`,
        feed,
      );
    }
    if (cloutBonus > 0 && playerEntrant) {
      for (const mcId of playerEntrant.mcIds) {
        const mc = state.mcs[mcId];
        if (mc) mc.hidden.clout += cloutBonus;
      }
    }

    // Complete remaining AI bracket matches cleanly
    simulateRemainingAiTournament(state, instance, def);

    const champName =
      instance.entrants.find((e) => e.id === instance.championId)?.displayName ??
      'kalaban';
    pushNotification(
      state,
      'tournament',
      `Natapos ang ${def.name}`,
      `Laglag sa ${match.round.replaceAll('_', ' ')}. Si ${champName} ang nagkampeon.${placementPrize > 0 ? ` Panalo pa rin ng ₱${placementPrize.toLocaleString('en-PH')}.` : ''}`,
      instance.id,
    );
  }
}

export function getTournamentWeekAge(state: GameState, instance: TournamentInstance): number {
  return getWeekIndex(state.clock.date) - getWeekIndex(instance.startsOn);
}

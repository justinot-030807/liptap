import {
  BAR_LINES,
  BEATS,
  JUDGE_COMMENTS,
  JUDGES,
  MC_POOL_BY_ID,
  PEN_PREP,
  POPUP_LINES,
  RIVAL_CALLBACK_BARS,
  TACTICS,
  TIEBREAKER_BARS,
  TRAITS,
  VENUES_BY_ID,
  beatsTactic,
} from '@/data';
import { DIFFICULTY_BALANCE, ISABUHAY_ID, ISABUHAY_OPPONENT_MULTIPLIER, LEGACY_RIVAL_BONUS } from '@/data/balance';
import { createRng, hashSeed, type Rng } from '@/lib/rng';
import {
  BATTLE_ROUNDS,
  BATTLE_TACTICS,
  HYPE_MAX,
  HYPE_MIN,
  type BarLine,
  type BarLanguage,
  type BattleEvent,
  type BattleResult,
  type BattleRound,
  type BattleSetup,
  type BattleTactic,
  type BattleVerdict,
  type BeatDef,
  type ChokeSeverity,
  type CrowdScorecard,
  type GameState,
  type ID,
  type JudgeDef,
  type JudgeScorecard,
  type MC,
  type PopupLine,
  type RoundNumber,
  type RoundPerformance,
  type Side,
  type VenueDef,
} from '@/types/game';
import { getEffectiveHidden, getEffectiveStats, getMcById } from './selectors';
import { MOOD_IMPACT } from './personality';
import { grudgeCallback, GRUDGE_PURSE_MULTIPLIER } from './rivalry';
import { clamp, getStaffSkillSum } from './utils';

const TACTIC_BARS = Object.fromEntries(BATTLE_TACTICS.map((tactic) => [
  tactic, BAR_LINES.filter((bar) => bar.tactic === tactic),
])) as Record<BattleTactic, BarLine[]>;
const VERSE_LANGUAGES: BarLanguage[] = ['taglish', 'tagalog', 'english', 'bisaya'];
type VerseSpeaker = Pick<MC, 'id' | 'stageName' | 'hometown' | 'traits' | 'signatureLines'>;

export function teamKey(ids: readonly ID[]): string {
  return JSON.stringify([...ids].sort());
}

export function getTeamChemistry(state: GameState | undefined, ids: readonly ID[]): number {
  return ids.length === 2 ? state?.battles.chemistry[teamKey(ids)] ?? 0 : 0;
}

export function recordTeamChemistry(state: GameState, setup: BattleSetup): void {
  if (setup.format !== '2v2') return;
  for (const side of [setup.sides.A, setup.sides.B]) {
    const key = teamKey(side.mcIds);
    state.battles.chemistry[key] = Math.min(100, (state.battles.chemistry[key] ?? 0) + 8);
  }
}

export function getBattleRoundBeat(setup: BattleSetup, round: RoundNumber): BeatDef {
  return BEATS.find((beat) => beat.id === setup.beatIds[round - 1]) ?? BEATS[0]!;
}

export function getBattleReplay(rounds: BattleRound[]): BattleResult['replay'] {
  const firstRound = rounds[0];
  const openingHype = firstRound
    ? firstRound.hypeAfter - firstRound.events.reduce((sum, event) => sum + event.hypeDelta, 0)
    : 0;
  return { openingHype };
}

function pickPopup(
  rng: Rng,
  trigger: PopupLine['trigger'],
  roundNumber?: RoundNumber,
): string | undefined {
  if (trigger === 'round_start' && roundNumber) {
    const exactId = `pop-round-${roundNumber}`;
    const exact = POPUP_LINES.find((p) => p.id === exactId);
    if (exact) return exact.text;
  }
  const matches = POPUP_LINES.filter((p) => p.trigger === trigger);
  if (matches.length === 0) return undefined;
  return rng.pick(matches).text;
}

function interpolateBar(
  text: string,
  selfMc: Pick<MC, 'stageName' | 'hometown'>,
  oppMc: Pick<MC, 'stageName' | 'hometown'>,
  stat: number,
): string {
  return text
    .replaceAll('{self}', selfMc.stageName)
    .replaceAll('{opp}', oppMc.stageName)
    .replaceAll('{opponent}', oppMc.stageName)
    .replaceAll('{hometown}', selfMc.hometown)
    .replaceAll('{oppHometown}', oppMc.hometown)
    .replaceAll('{stat}', String(Math.round(stat)));
}

function pickBarLine(
  rng: Rng,
  tactic: BattleTactic,
  powerTarget: 1 | 2 | 3,
  mc: VerseSpeaker,
  usedBarIds: Set<ID>,
): BarLine {
  const pool = TACTIC_BARS[tactic].filter((bar) => bar.power === powerTarget);
  const unused = pool.filter((bar) => !usedBarIds.has(bar.id));
  const candidates = unused.length ? unused : pool;
  const hometownLower = mc.hometown.toLowerCase();
  const division = MC_POOL_BY_ID[mc.id]?.division;
  const isBisayaRegion =
    hometownLower.includes('cebu') ||
    hometownLower.includes('davao') ||
    hometownLower.includes('cagayan de oro') ||
    division === 'Visayas' ||
    division === 'Mindanao';
  const preferred = mc.traits.includes('bisaya_bars') || isBisayaRegion
    ? 'bisaya'
    : mc.traits.includes('english_heavy') ? 'english' : 'taglish';
  const mixedLanguage = rng.pick(VERSE_LANGUAGES);
  const chosenLanguage = rng.chance(0.65) ? preferred : mixedLanguage;
  const preferredBars = candidates.filter((bar) => bar.language === chosenLanguage);
  const chosen = rng.pick(preferredBars.length ? preferredBars : candidates);
  usedBarIds.add(chosen.id);
  return chosen;
}

export function chooseAiTactic(
  mcs: MC[],
  beat: BeatDef,
  roundNumber: RoundNumber,
  rng: Rng,
  state?: GameState,
  teamBattle = mcs.length === 2,
): BattleTactic {
  const tactics = BATTLE_TACTICS.filter((tactic) => teamBattle || !TACTICS[tactic].teamOnly);
  const lead = mcs[0];
  if (!lead) return rng.pick(tactics);

  const weights = new Map<BattleTactic, number>();
  const stats = getEffectiveStats(lead, state);

  for (const tactic of tactics) {
    const def = TACTICS[tactic];
    let w = 1;
    if (lead.signatureTactic === tactic) w += 2.2;
    if (lead.knownTactics.includes(tactic)) w += 1.2;
    if (beat.suits.includes(tactic)) w += 1.0;
    if (def.favoredBy.includes(lead.archetype)) w += 1.0;
    if (def.teamOnly) w += getTeamChemistry(state, mcs.map((mc) => mc.id)) / 25;
    w += (stats[def.primaryStat] + stats[def.secondaryStat]) / 80;
    if (roundNumber === 1 && tactic === 'rebuttal_counter') w *= 0.6;
    if (roundNumber === 3 && tactic === 'haymaker') w *= 1.3;
    weights.set(tactic, w);
  }

  const total = Array.from(weights.values()).reduce((a, b) => a + b, 0);
  let roll = rng.float(0, total);
  for (const [tactic, w] of weights.entries()) {
    roll -= w;
    if (roll <= 0) return tactic;
  }
  return tactics[tactics.length - 1]!;
}

interface SideRoundRoll {
  performance: RoundPerformance;
  mcs: MC[];
  oppMcs: MC[];
  rawHypeShift: number;
  usedSignature: boolean;
  primaryStat: number;
}

function evaluateSideRound(
  state: GameState | undefined,
  side: Side,
  mcIds: ID[],
  oppIds: ID[],
  tactic: BattleTactic,
  oppTactic: BattleTactic,
  beat: BeatDef,
  venue: VenueDef,
  roundNumber: RoundNumber,
  staminaMap: Record<ID, number>,
  rng: Rng,
  roundMultiplier: number,
  missedPunch: boolean,
): SideRoundRoll {
  const mcs = mcIds
    .map((id) => (state ? getMcById(state, id) : undefined))
    .filter((m): m is MC => Boolean(m));
  const oppMcs = oppIds
    .map((id) => (state ? getMcById(state, id) : undefined))
    .filter((m): m is MC => Boolean(m));

  const tacticDef = TACTICS[tactic];

  const statList = mcs.map((m) => getEffectiveStats(m, state));
  const hiddenList = mcs.map((m) => getEffectiveHidden(m, state));

  const avgStat = (key: keyof (typeof statList)[0]) => {
    if (statList.length === 0) return 35;
    return statList.reduce((s, x) => s + x[key], 0) / statList.length;
  };
  const avgHidden = (key: keyof (typeof hiddenList)[0]) => {
    if (hiddenList.length === 0) return key === 'chokeRisk' ? 12 : 50;
    return hiddenList.reduce((s, x) => s + x[key], 0) / hiddenList.length;
  };

  const staminaBefores = mcIds.map((id) => staminaMap[id] ?? 100);
  const avgStaminaBefore =
    staminaBefores.length > 0
      ? staminaBefores.reduce((a, b) => a + b, 0) / staminaBefores.length
      : 100;

  let baseScore =
    avgStat(tacticDef.primaryStat) * 0.65 +
    avgStat(tacticDef.secondaryStat) * 0.35 +
    avgStat('delivery') * 0.15 +
    avgStat('presence') * 0.15;

  const chemistry = getTeamChemistry(state, mcIds);
  if (mcs.length === 2 && mcs[0]!.archetype !== mcs[1]!.archetype) {
    baseScore *= 1.05;
  }
  baseScore *= 1 + chemistry * (tacticDef.teamOnly ? 0.0022 : 0.0007);

  // RPS counter
  let rpsMult = 1.0;
  let rpsHypeBonus = 0;
  if (beatsTactic(tactic, oppTactic)) {
    rpsMult = 1.18;
    rpsHypeBonus = 6;
  } else if (beatsTactic(oppTactic, tactic)) {
    rpsMult = 0.92;
    rpsHypeBonus = -4;
  }

  // Beat synergy
  const beatMult = beat.suits.includes(tactic) ? 1.1 : 1.0;

  // Archetype, known tactic & signature bonuses
  const archetypeMult = mcs.some((m) => tacticDef.favoredBy.includes(m.archetype))
    ? 1.1
    : 1.0;
  const knownMult = mcs.some((m) => m.knownTactics.includes(tactic)) ? 1.08 : 1.0;
  const sigMult = mcs.some((m) => m.signatureTactic === tactic) ? 1.05 : 1.0;

  // Traits
  let traitMult = 1.0;
  let stageFrightExtra = 0;
  let bisayaVenueBonus = 0;

  for (const mc of mcs) {
    for (const traitId of mc.traits) {
      const trait = TRAITS[traitId];
      if (!trait) continue;
      const tBonus = trait.tacticBonus?.[tactic];
      if (tBonus) traitMult *= tBonus;
      if (traitId === 'slow_starter') {
        traitMult *= roundNumber === 1 ? 0.88 : 1.1;
      }
      if (traitId === 'clutch_closer' && roundNumber === 3) {
        traitMult *= 1.18;
      }
      if (traitId === 'stage_fright') {
        stageFrightExtra += venue.chokePressure * 0.75;
      }
      if (
        traitId === 'bisaya_bars' &&
        (venue.city.includes('Cebu') || venue.city.includes('Davao'))
      ) {
        bisayaVenueBonus += 5;
      }
    }
  }

  // Mood
  let moodMult = 1.0;
  if (mcs.length > 0) {
    const moodSum = mcs.reduce((acc, mc) => {
      if (mc.mood === 'fired_up') return acc + 1.08;
      if (mc.mood === 'confident') return acc + 1.04;
      if (mc.mood === 'tired') return acc + 0.92;
      if (mc.mood === 'tilted') return acc + 0.88;
      if (mc.mood === 'slump') return acc + 0.84;
      return acc + 1.0;
    }, 0);
    moodMult = moodSum / mcs.length;
  }

  // Stamina fatigue
  const staminaMult =
    avgStaminaBefore < 30 ? 0.84 : avgStaminaBefore < 50 ? 0.94 : 1.0;

  // Choke check
  const lowStaminaRisk = avgStaminaBefore < 35 ? 10 : 0;
  const freestyleRelief =
    tactic === 'rebuttal_counter' ? avgStat('freestyle') * 0.05 : 0;
  const moodRisk = mcs.reduce((sum, mc) => sum + MOOD_IMPACT[mc.mood].choke, 0) / Math.max(1, mcs.length);
  const chokePct = clamp(
    avgHidden('chokeRisk') + moodRisk +
      tacticDef.chokeModifier +
      venue.chokePressure +
      stageFrightExtra +
      lowStaminaRisk -
      avgStaminaBefore * 0.1 -
      freestyleRelief -
      chemistry * (tacticDef.teamOnly ? 0.06 : 0.025) +
      (missedPunch ? 4 : 0),
    1,
    55,
  );

  let choke: ChokeSeverity = 'none';
  const chokeRoll = rng.next() * 100;
  if (chokeRoll < chokePct * 0.35) {
    choke = 'blank';
  } else if (chokeRoll < chokePct) {
    choke = 'stumble';
  }

  const chokeMult = choke === 'blank' ? 0.62 : choke === 'stumble' ? 0.85 : 1.0;
  const variance = rng.float(0.92, 1.08);

  const score = Math.max(
    10,
    Math.round(
      (baseScore *
        rpsMult *
        beatMult *
        archetypeMult *
        knownMult *
        sigMult *
        traitMult *
        moodMult *
        staminaMult *
        roundMultiplier *
        chokeMult *
        variance +
        bisayaVenueBonus) *
        10,
    ) / 10,
  );

  // Stamina drain per MC
  const staminaAfters: number[] = [];
  mcIds.forEach((id, idx) => {
    const mcStat = statList[idx]?.stamina ?? 40;
    const drain = Math.max(
      5,
      Math.round(tacticDef.staminaCost * (1 - mcStat / 220)),
    );
    const nextVal = clamp((staminaMap[id] ?? 100) - drain, 0, 100);
    staminaMap[id] = nextVal;
    staminaAfters.push(nextVal);
  });

  const avgStaminaAfter =
    staminaAfters.length > 0
      ? Math.round(
          staminaAfters.reduce((a, b) => a + b, 0) / staminaAfters.length,
        )
      : 85;

  // Hype generation
  let rawHype = rng.int(tacticDef.hypeSwing.min, tacticDef.hypeSwing.max);
  rawHype += rpsHypeBonus;
  rawHype += Math.round((avgHidden('crowdAppeal') - 50) * 0.15);
  rawHype += bisayaVenueBonus;
  if (choke === 'blank') rawHype = -18;
  else if (choke === 'stumble') rawHype = Math.max(-8, Math.round(rawHype * 0.25) - 6);
  rawHype = Math.round(rawHype * venue.hypeMultiplier);

  const barsDelivered = choke === 'blank' ? 2 : 4;
  const punchlinesLanded =
    choke === 'blank' ? 0 : choke === 'stumble' ? 1 : rpsMult > 1 ? 3 : 2;

  return {
    performance: {
      side,
      mcIds: [...mcIds],
      tactic,
      score,
      barsDelivered,
      punchlinesLanded,
      choke,
      staminaBefore: Math.round(avgStaminaBefore),
      staminaAfter: avgStaminaAfter,
      hypeGenerated: rawHype,
      penGame: avgStat('bars') * chokeMult,
    },
    mcs,
    oppMcs,
    rawHypeShift: rawHype,
    usedSignature: rng.chance(0.45) && roundNumber >= 2,
    primaryStat: avgStat(tacticDef.primaryStat),
  };
}

export function generateBattleRound(params: {
  state?: GameState;
  setup: BattleSetup;
  roundNumber: RoundNumber;
  beat: BeatDef;
  tactics: Record<Side, BattleTactic>;
  staminaMap: Record<ID, number>;
  currentCrowdHype: number;
  startSeq: number;
  usedBarIds: Set<ID>;
  rng: Rng;
  missedPunch?: boolean;
  previousOpponentTactic?: BattleTactic;
}): { round: BattleRound; nextSeq: number } {
  const {
    state,
    setup,
    roundNumber,
    beat,
    tactics,
    staminaMap,
    currentCrowdHype,
    usedBarIds,
    rng,
  } = params;
  const venue =
    VENUES_BY_ID[setup.venueId] ??
    ({
      id: setup.venueId,
      name: 'Barangay Court',
      city: 'Manila',
      tier: 1,
      capacity: 150,
      description: '',
      unlockFame: 0,
      bookingCost: 0,
      ticketPrice: 0,
      hypeMultiplier: 1,
      chokePressure: 0,
      basePurse: 500,
      backdrop: 'court',
    } satisfies VenueDef);

  const r1First: Side = hashSeed(`${setup.seed}:coin`) % 2 === 0 ? 'A' : 'B';
  const firstSide: Side = roundNumber % 2 === 0 ? (r1First === 'A' ? 'B' : 'A') : r1First;
  const secondSide: Side = firstSide === 'A' ? 'B' : 'A';
  const playerSide = setup.sides.A.isPlayer ? 'A' : setup.sides.B.isPlayer ? 'B' : undefined;
  const prepActivity = setup.penPrep?.map((choice) => PEN_PREP[choice])
    .find((activity) => activity?.round === roundNumber);
  const prep = prepActivity?.scoreMultiplier ?? 1;
  const career = state?.career;
  const isabuhay = setup.tournamentInstanceId &&
    state?.tournaments.instances[setup.tournamentInstanceId]?.defId === ISABUHAY_ID;
  const rival = career
    ? DIFFICULTY_BALANCE[career.difficulty].opponentMultiplier *
      (isabuhay ? ISABUHAY_OPPONENT_MULTIPLIER : 1) *
      (1 + (career.generation > 0 ? LEGACY_RIVAL_BONUS + Math.min(career.generation - 1, 3) * 0.04 : 0))
    : 1;
  const verseSeed = rng.int(0, 0xffffffff);

  const rollA = evaluateSideRound(
    state,
    'A',
    setup.sides.A.mcIds,
    setup.sides.B.mcIds,
    tactics.A,
    tactics.B,
    beat,
    venue,
    roundNumber,
    staminaMap,
    rng,
    playerSide === 'A' ? prep : playerSide === 'B' ? rival : 1,
    playerSide === 'A' && Boolean(params.missedPunch),
  );

  const rollB = evaluateSideRound(
    state,
    'B',
    setup.sides.B.mcIds,
    setup.sides.A.mcIds,
    tactics.B,
    tactics.A,
    beat,
    venue,
    roundNumber,
    staminaMap,
    rng,
    playerSide === 'B' ? prep : playerSide === 'A' ? rival : 1,
    playerSide === 'B' && Boolean(params.missedPunch),
  );

  const rolls: Record<Side, SideRoundRoll> = { A: rollA, B: rollB };
  const events: BattleEvent[] = [];
  let seq = params.startSeq;
  let beatStep = 0;
  let runningHype = currentCrowdHype;

  const pushEvent = (
    partial: Omit<BattleEvent, 'id' | 'round' | 'seq' | 'beat'>,
  ) => {
    const prev = runningHype;
    runningHype = clamp(runningHype + partial.hypeDelta, HYPE_MIN, HYPE_MAX);
    const actualDelta = runningHype - prev;
    events.push({
      id: `bev-${setup.id}-r${roundNumber}-${seq}`,
      round: roundNumber,
      seq: seq++,
      beat: beatStep,
      ...partial,
      hypeDelta: actualDelta,
    });
    beatStep += 4;
  };

  if (roundNumber === 1) {
    pushEvent({
      kind: 'host_call',
      text: `${setup.grudge ? 'Grudge Match! ' : ''}${setup.sides.A.displayName} vs ${setup.sides.B.displayName} sa ${venue.name}!`,
      hypeDelta: 0,
      impact: 0.4,
      popup: setup.grudge ? 'Grudge Match!' : pickPopup(rng, 'battle_start'),
    });
  }

  pushEvent({
    kind: 'round_start',
    text: `${roundNumber === 4 ? 'Overtime' : `Round ${roundNumber}`} (${beat.name}) — unang babanat: ${setup.sides[firstSide].displayName}!`,
    hypeDelta: 0,
    impact: 0.35,
    popup: roundNumber === 4 ? 'Overtime!' : pickPopup(rng, 'round_start', roundNumber),
  });

  const emitSideVerse = (side: Side) => {
    const rng = createRng(hashSeed(`${verseSeed}:${side}`));
    const roll = rolls[side];
    const dir = side === 'A' ? 1 : -1;
    const tactic = roll.performance.tactic;
    const oppMcs = roll.oppMcs;
    const totalHypeMagnitude = Math.abs(roll.rawHypeShift);
    const sign = roll.rawHypeShift >= 0 ? dir : -dir;
    const callback = roundNumber <= 2 ? grudgeCallback(setup, side) : undefined;
    const combo = TACTICS[tactic].teamOnly;

    const getSpeaker = (idx: number): VerseSpeaker =>
      roll.mcs[idx % Math.max(1, roll.mcs.length)] ??
      {
        id: setup.sides[side].mcIds[idx % Math.max(1, setup.sides[side].mcIds.length)] ?? 'mc-unknown',
        stageName: setup.sides[side].displayName,
        hometown: 'Tondo',
        traits: [],
        signatureLines: [],
      };

    const oppLead: Pick<MC, 'stageName' | 'hometown'> =
      oppMcs[0] ?? {
        stageName: setup.sides[side === 'A' ? 'B' : 'A'].displayName,
        hometown: 'Manila',
      };

    const bar1Mc = getSpeaker(0);
    const bar2Mc = getSpeaker(1);
    const closerMc = getSpeaker(combo ? 1 : 2);
    const line = (text: string, speaker: VerseSpeaker) => interpolateBar(text, speaker, oppLead, roll.primaryStat);

    // Draw every verse slot before branching on a choke or the player's timing input.
    const bar1 = pickBarLine(rng, tactic, 1, bar1Mc, usedBarIds);
    const bar2 = pickBarLine(rng, tactic, 2, bar2Mc, usedBarIds);
    const closerBar = pickBarLine(rng, tactic, 3, closerMc, usedBarIds);
    const signature = closerMc.signatureLines.length ? rng.pick(closerMc.signatureLines) : undefined;
    const rebuttalPopup = pickPopup(rng, 'rebuttal');
    const chokePopup = pickPopup(rng, 'choke');
    const booPopup = pickPopup(rng, 'crowd_boo');
    const punchPopup = pickPopup(rng, 'big_punchline');
    const crowdPopup = pickPopup(rng, 'crowd_pop');
    const timePopup = pickPopup(rng, 'time_call');
    const callbackKind = !setup.grudge?.previousWinner ? 'callout'
      : setup.grudge.previousWinner === side ? 'defend' : 'avenge';
    const alternateCallback = rng.pick(RIVAL_CALLBACK_BARS[callbackKind]);
    const overtimeLine = rng.pick(TIEBREAKER_BARS);
    let openingText = line(bar1.text, bar1Mc);
    if (roundNumber === 4) {
      openingText = line(overtimeLine, bar1Mc);
    } else if (callback && roundNumber === 1) {
      openingText = callback.text;
    } else if (callback) {
      const speaker = roll.mcs.find((mc) => mc.id === callback.speakerId) ?? bar1Mc;
      const rivalId = side === 'A' ? setup.grudge?.rivalId : setup.grudge?.mcId;
      const rival = oppMcs.find((mc) => mc.id === rivalId) ?? oppLead;
      openingText = interpolateBar(alternateCallback, speaker, rival, roll.primaryStat);
    }
    const firstKind = tactic === 'rebuttal_counter' ? 'rebuttal' : 'bar';
    pushEvent({
      kind: firstKind,
      side,
      mcId: callback?.speakerId ?? bar1Mc.id,
      text: openingText,
      barId: bar1.id,
      hypeDelta: dir * 2,
      impact: firstKind === 'rebuttal' ? 0.7 : 0.4,
      popup: firstKind === 'rebuttal' ? rebuttalPopup : undefined,
    });
    pushEvent({
      kind: setup.format === '2v2' ? 'handoff' : 'bar',
      side,
      mcId: bar2Mc.id,
      text: line(bar2.text, bar2Mc),
      barId: bar2.id,
      hypeDelta: dir * 2,
      impact: 0.45,
      timingCue: side === playerSide && roll.performance.choke !== 'blank' ? 'punchline' : undefined,
      popup: combo ? 'Mic handoff' : undefined,
    });

    if (roll.performance.choke === 'blank') {
      pushEvent({
        kind: 'choke',
        side,
        mcId: bar2Mc.id,
        text: `Nablangko si ${bar2Mc.stageName}! Tahimik ang mic sa gitna ng verse...`,
        hypeDelta: -dir * 12,
        impact: 0.85,
        popup: chokePopup,
      });
      pushEvent({
        kind: 'crowd',
        side,
        text: 'Napa-ubo ang crowd — sayang ang momentum!',
        hypeDelta: -dir * 6,
        impact: 0.6,
        popup: booPopup,
      });
      pushEvent({
        kind: 'time_call',
        side,
        text: 'Time! Bitiwan ang mic!',
        hypeDelta: 0,
        impact: 0.3,
        popup: timePopup,
      });
      return;
    }

    if (roll.performance.choke === 'stumble') {
      pushEvent({
        kind: 'choke',
        side,
        mcId: bar2Mc.id,
        text: `Nadulas sa linya si ${bar2Mc.stageName} — sandaling napahinto!`,
        hypeDelta: -dir * 7,
        impact: 0.6,
        popup: chokePopup,
      });
      pushEvent({
        kind: 'recover',
        side,
        mcId: bar2Mc.id,
        text: `Nakabawi agad si ${bar2Mc.stageName} at ibinalik ang cadence!`,
        hypeDelta: dir * 3,
        impact: 0.45,
      });
    }

    const closerText = roll.usedSignature && signature && !combo ? signature : line(closerBar.text, closerMc);

    pushEvent({
      kind: 'punchline',
      side,
      mcId: closerMc.id,
      text: closerText,
      barId: closerBar.id,
      hypeDelta: sign * Math.max(3, Math.round(totalHypeMagnitude * 0.6)),
      impact: 0.9,
      popup: punchPopup,
    });

    pushEvent({
      kind: 'crowd',
      side,
      text:
        roll.rawHypeShift >= 12
          ? `Sumabog ang ${venue.name}!`
          : `Nag-ingay ang crowd para kay ${setup.sides[side].displayName}!`,
      hypeDelta: sign * Math.max(1, Math.round(totalHypeMagnitude * 0.4)),
      impact: roll.rawHypeShift >= 12 ? 0.8 : 0.45,
      popup: crowdPopup,
    });

    pushEvent({
      kind: 'time_call',
      side,
      text: 'Time! Oras na!',
      hypeDelta: 0,
      impact: 0.3,
      popup: timePopup,
      timingCue: playerSide && side !== playerSide &&
        (tactic === 'personals' || tactic === params.previousOpponentTactic) ? 'rebuttal' : undefined,
    });
  };

  emitSideVerse(firstSide);
  emitSideVerse(secondSide);

  pushEvent({
    kind: 'round_end',
    text: roundNumber === 4 ? 'Time! Tapos ang overtime!' : `Tapos ang Round ${roundNumber}!`,
    hypeDelta: 0,
    impact: 0.35,
    popup: pickPopup(rng, 'round_end'),
  });

  // Slight stamina recovery between rounds 1->2 and 2->3
  if (roundNumber < BATTLE_ROUNDS) {
    for (const id of [...setup.sides.A.mcIds, ...setup.sides.B.mcIds]) {
      staminaMap[id] = clamp((staminaMap[id] ?? 100) + 8, 0, 100);
    }
  }

  return {
    round: {
      number: roundNumber,
      beat,
      firstSide,
      performances: {
        A: rollA.performance,
        B: rollB.performance,
      },
      hypeAfter: runningHype,
      events,
    },
    nextSeq: seq,
  };
}

export function scoreBattleRounds(
  setup: BattleSetup,
  rounds: BattleRound[],
  rng: Rng,
): {
  judges: JudgeScorecard[];
  crowd: CrowdScorecard;
  verdict: BattleVerdict;
  needsOvertime: boolean;
} {
  const judgeDefs = [0, 1, 2].map((index) =>
    JUDGES.find((judge) => judge.id === setup.judgeIds[index]) ?? JUDGES[index]!,
  );

  const scorePerformance = (p: RoundPerformance, judge: JudgeDef) => {
    const chokePenalty = p.choke === 'blank' ? judge.blankPenalty : p.choke === 'stumble' ? judge.stumblePenalty : 0;
    return p.score * (judge.tacticWeights[p.tactic] ?? 1) +
      (p.penGame ?? p.score * 0.5) * (judge.barsWeight ?? 0) +
      p.hypeGenerated * judge.crowdInfluence * 0.8 -
      (chokePenalty ?? 0);
  };

  const judges: JudgeScorecard[] = judgeDefs.map((judge) => {
    const jitterRange = judge.persona === 'wildcard' ? 12 : 3;
    const vote = (round: BattleRound | undefined): Side => {
      const jitter = rng.float(-jitterRange, jitterRange);
      if (!round) return 'A';
      const { A, B } = round.performances;
      return scorePerformance(A, judge) + jitter >= scorePerformance(B, judge) ? 'A' : 'B';
    };
    const roundWinners: JudgeScorecard['roundWinners'] = [vote(rounds[0]), vote(rounds[1]), vote(rounds[2])];
    const overtime = rounds[3];
    const overtimeWinner = vote(overtime);
    const aRounds = roundWinners.filter((w) => w === 'A').length;
    const overall: Side = overtime ? overtimeWinner : aRounds >= 2 ? 'A' : 'B';
    const winnerName = setup.sides[overall].displayName;
    const comment = rng.pick(JUDGE_COMMENTS).replaceAll('{winner}', winnerName);

    return {
      judgeId: judge.id,
      roundWinners,
      ...(overtime ? { overtimeWinner } : {}),
      overall,
      comment,
    };
  });

  const votesA = judges.filter((j) => j.overall === 'A').length;
  const winner: Side = votesA >= 2 ? 'A' : 'B';
  const split = votesA === 3 || votesA === 0 ? '3-0' : '2-1';
  const bodybag = split === '3-0';
  const overtime = rounds[3];
  const winnerName = setup.sides[winner].displayName;
  const callout = overtime ? `${split} in Overtime! Panalo si ${winnerName}!` : bodybag
    ? `3-0 Bodybag! Panalo si ${winnerName}!`
    : `2-1 Split Decision! Panalo si ${winnerName}!`;

  const hypeByRound: [number, number, number] = [
    rounds[0]?.hypeAfter ?? 0,
    rounds[1]?.hypeAfter ?? 0,
    rounds[2]?.hypeAfter ?? 0,
  ];
  const peakHype = [...hypeByRound, ...(overtime ? [overtime.hypeAfter] : [])].reduce(
    (best, h) => (Math.abs(h) > Math.abs(best) ? h : best),
    0,
  );
  const finalHype = overtime?.hypeAfter ?? hypeByRound[2];
  const favorite: Side = finalHype >= 0 ? 'A' : 'B';
  const aBallots = judges.flatMap((judge) => judge.roundWinners).filter((side) => side === 'A').length;
  const regulationMargin = rounds.slice(0, BATTLE_ROUNDS).reduce(
    (margin, { performances: { A, B } }) => margin + A.score - B.score, 0,
  );
  const needsOvertime = rounds.length === BATTLE_ROUNDS && split === '2-1' &&
    (aBallots === 4 || aBallots === 5) && Math.abs(regulationMargin) < 12;

  return {
    judges,
    needsOvertime,
    crowd: {
      hypeByRound,
      favorite,
      peakHype,
      ...(overtime ? { overtimeHype: overtime.hypeAfter } : {}),
    },
    verdict: {
      winner,
      split,
      bodybag,
      callout,
      ...(overtime ? { overtime: true as const } : {}),
    },
  };
}

export function roundRng(setup: BattleSetup, round: RoundNumber, lane: Side | 'performance'): Rng {
  return createRng(hashSeed(`${setup.seed}:r${round}:${lane}`));
}

export function judgeBattle(setup: BattleSetup, rounds: BattleRound[]) {
  return scoreBattleRounds(setup, rounds, createRng(hashSeed(`${setup.seed}:judging`)));
}

export function simulateBattlePure(
  state: GameState | undefined,
  setup: BattleSetup,
): BattleResult {
  const staminaMap: Record<ID, number> = {};
  for (const id of [...setup.sides.A.mcIds, ...setup.sides.B.mcIds]) {
    staminaMap[id] = 100;
  }

  const mcsA = setup.sides.A.mcIds
    .map((id) => (state ? getMcById(state, id) : undefined))
    .filter((m): m is MC => Boolean(m));
  const mcsB = setup.sides.B.mcIds
    .map((id) => (state ? getMcById(state, id) : undefined))
    .filter((m): m is MC => Boolean(m));

  const avgAppealA =
    mcsA.length > 0
      ? mcsA.reduce((s, m) => s + getEffectiveHidden(m, state).crowdAppeal, 0) /
        mcsA.length
      : 50;
  const avgAppealB =
    mcsB.length > 0
      ? mcsB.reduce((s, m) => s + getEffectiveHidden(m, state).crowdAppeal, 0) /
        mcsB.length
      : 50;
  const hypeManBonus =
    state && setup.sides.A.isPlayer ? getStaffSkillSum(state, 'hype_man') : 0;

  let crowdHype = clamp(
    Math.round((avgAppealA - avgAppealB) * 0.25 + hypeManBonus + (setup.grudge?.crowdBias ?? 0)),
    -30,
    30,
  );

  const rounds: BattleRound[] = [];
  const usedBarIds = new Set<ID>();
  let nextSeq = 0;

  const playRound = (r: RoundNumber) => {
    const beat = getBattleRoundBeat(setup, r);
    const teamBattle = setup.format === '2v2';
    const tacticA = chooseAiTactic(mcsA, beat, r, roundRng(setup, r, 'A'), state, teamBattle);
    const tacticB = chooseAiTactic(mcsB, beat, r, roundRng(setup, r, 'B'), state, teamBattle);
    const opponent = setup.sides.B.isPlayer ? 'A' : 'B';
    const gen = generateBattleRound({
      state,
      setup,
      roundNumber: r,
      beat,
      tactics: { A: tacticA, B: tacticB },
      staminaMap,
      currentCrowdHype: crowdHype,
      startSeq: nextSeq,
      usedBarIds,
      rng: roundRng(setup, r, 'performance'),
      previousOpponentTactic: rounds.at(-1)?.performances[opponent].tactic,
    });

    rounds.push(gen.round);
    nextSeq = gen.nextSeq;
    crowdHype = gen.round.hypeAfter;
  };

  for (const round of [1, 2, 3] as const) playRound(round);
  if (judgeBattle(setup, rounds).needsOvertime) playRound(4);
  const scored = judgeBattle(setup, rounds);
  const venue = VENUES_BY_ID[setup.venueId];
  const tier = venue?.tier ?? 1;

  const xpByMc: Record<ID, number> = {};
  const cloutByMc: Record<ID, number> = {};
  for (const id of setup.sides.A.mcIds) {
    xpByMc[id] = scored.verdict.winner === 'A' ? 35 : 15;
    cloutByMc[id] =
      scored.verdict.winner === 'A'
        ? tier * 6 + (scored.verdict.bodybag ? 6 : 2)
        : tier * 2;
  }
  for (const id of setup.sides.B.mcIds) {
    xpByMc[id] = scored.verdict.winner === 'B' ? 35 : 15;
    cloutByMc[id] =
      scored.verdict.winner === 'B'
        ? tier * 6 + (scored.verdict.bodybag ? 6 : 2)
        : tier * 2;
  }

  return {
    id: `res-${setup.id}`,
    setup,
    rounds,
    judges: scored.judges,
    crowd: scored.crowd,
    verdict: scored.verdict,
    rewards: {
      purse: Math.round((venue?.basePurse ?? 500) * (setup.grudge ? GRUDGE_PURSE_MULTIPLIER : 1)),
      xpByMc,
      cloutByMc,
      labelFame: tier * 4,
    },
    videoId: `vid-${setup.id}`,
    replay: getBattleReplay(rounds),
  };
}

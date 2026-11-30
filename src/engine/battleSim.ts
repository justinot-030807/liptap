import {
  BAR_LINES,
  BEATS,
  JUDGE_COMMENTS,
  JUDGES,
  POPUP_LINES,
  TACTICS,
  TRAITS,
  VENUES_BY_ID,
} from '@/data';
import { createRng, hashSeed, type Rng } from '@/lib/rng';
import {
  BATTLE_ROUNDS,
  BATTLE_TACTICS,
  HYPE_MAX,
  HYPE_MIN,
  type BarLine,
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
import { getEffectiveHidden, getEffectiveStats } from './selectors';
import { MOOD_IMPACT } from './personality';
import { grudgeCallback, GRUDGE_PURSE_MULTIPLIER } from './rivalry';
import { clamp, getStaffSkillSum } from './utils';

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
): string {
  return text
    .replaceAll('{self}', selfMc.stageName)
    .replaceAll('{opp}', oppMc.stageName)
    .replaceAll('{hometown}', selfMc.hometown)
    .replaceAll('{oppHometown}', oppMc.hometown);
}

function pickBarLine(
  rng: Rng,
  tactic: BattleTactic,
  powerTarget: 1 | 2 | 3,
  mc: MC,
  usedBarIds: Set<ID>,
): BarLine {
  const pool = BAR_LINES.filter((b) => b.tactic === tactic);
  const unused = pool.filter((b) => !usedBarIds.has(b.id));
  const candidates = unused.length > 0 ? unused : pool;

  const archetypeMatches = candidates.filter(
    (b) => b.archetype === mc.archetype && b.power >= powerTarget - 1,
  );
  const powerMatches = candidates.filter((b) => b.power === powerTarget);

  let chosen: BarLine;
  if (archetypeMatches.length > 0 && rng.chance(0.55)) {
    chosen = rng.pick(archetypeMatches);
  } else if (powerMatches.length > 0) {
    chosen = rng.pick(powerMatches);
  } else {
    chosen = rng.pick(candidates);
  }

  usedBarIds.add(chosen.id);
  return chosen;
}

export function chooseAiTactic(
  mcs: MC[],
  beat: BeatDef,
  roundNumber: RoundNumber,
  rng: Rng,
  state?: GameState,
): BattleTactic {
  const lead = mcs[0];
  if (!lead) return rng.pick(BATTLE_TACTICS);

  const weights = new Map<BattleTactic, number>();
  const stats = getEffectiveStats(lead, state);

  for (const tactic of BATTLE_TACTICS) {
    const def = TACTICS[tactic];
    let w = 1;
    if (lead.signatureTactic === tactic) w += 2.2;
    if (lead.knownTactics.includes(tactic)) w += 1.2;
    if (beat.suits.includes(tactic)) w += 1.0;
    if (def.favoredBy.includes(lead.archetype)) w += 1.0;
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
  return lead.signatureTactic;
}

interface SideRoundRoll {
  performance: RoundPerformance;
  mcs: MC[];
  oppMcs: MC[];
  rawHypeShift: number;
  usedSignature: boolean;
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
): SideRoundRoll {
  const mcs = mcIds
    .map((id) => state?.mcs[id])
    .filter((m): m is MC => Boolean(m));
  const oppMcs = oppIds
    .map((id) => state?.mcs[id])
    .filter((m): m is MC => Boolean(m));

  const tacticDef = TACTICS[tactic];
  const oppDef = TACTICS[oppTactic];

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

  // 2v2 synergy when teammates complement each other
  if (mcs.length === 2 && mcs[0]!.archetype !== mcs[1]!.archetype) {
    baseScore *= 1.05;
  }

  // RPS counter
  let rpsMult = 1.0;
  let rpsHypeBonus = 0;
  if (tacticDef.beats.includes(oppTactic)) {
    rpsMult = 1.18;
    rpsHypeBonus = 6;
  } else if (oppDef.beats.includes(tactic)) {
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
      freestyleRelief,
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
    },
    mcs,
    oppMcs,
    rawHypeShift: rawHype,
    usedSignature: roundNumber >= 2 && rng.chance(0.45),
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
  const firstSide: Side =
    roundNumber === 2 ? (r1First === 'A' ? 'B' : 'A') : r1First;
  const secondSide: Side = firstSide === 'A' ? 'B' : 'A';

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
    text: `Round ${roundNumber} (${beat.name}) — unang babanat: ${setup.sides[firstSide].displayName}!`,
    hypeDelta: 0,
    impact: 0.35,
    popup: pickPopup(rng, 'round_start', roundNumber),
  });

  const emitSideVerse = (side: Side) => {
    const roll = rolls[side];
    const dir = side === 'A' ? 1 : -1;
    const tactic = roll.performance.tactic;
    const oppMcs = roll.oppMcs;
    const totalHypeMagnitude = Math.abs(roll.rawHypeShift);
    const sign = roll.rawHypeShift >= 0 ? dir : -dir;
    const callback = roundNumber === 1 ? grudgeCallback(setup, side) : undefined;

    const getSpeaker = (idx: number): MC =>
      roll.mcs[idx % Math.max(1, roll.mcs.length)] ??
      ({
        id: setup.sides[side].mcIds[0] ?? 'mc-unknown',
        name: setup.sides[side].displayName,
        stageName: setup.sides[side].displayName,
        hometown: 'Tondo',
        archetype: 'lyricist',
        signatureLines: [],
      } as unknown as MC);

    const oppLead: Pick<MC, 'stageName' | 'hometown'> =
      oppMcs[0] ?? {
        stageName: setup.sides[side === 'A' ? 'B' : 'A'].displayName,
        hometown: 'Manila',
      };

    if (roll.performance.choke === 'blank') {
      const speaker = getSpeaker(0);
      const opener = pickBarLine(rng, tactic, 1, speaker, usedBarIds);
      pushEvent({
        kind: 'bar',
        side,
        mcId: callback?.speakerId ?? speaker.id,
        text: callback?.text ?? interpolateBar(opener.text, speaker, oppLead),
        hypeDelta: dir * 2,
        impact: 0.25,
      });
      pushEvent({
        kind: 'choke',
        side,
        mcId: speaker.id,
        text: `Nablangko si ${speaker.stageName}! Tahimik ang mic sa gitna ng verse...`,
        hypeDelta: -dir * 12,
        impact: 0.85,
        popup: pickPopup(rng, 'choke'),
      });
      pushEvent({
        kind: 'crowd',
        side,
        text: 'Napa-ubo ang crowd — sayang ang momentum!',
        hypeDelta: -dir * 6,
        impact: 0.6,
        popup: pickPopup(rng, 'crowd_boo'),
      });
      pushEvent({
        kind: 'time_call',
        side,
        text: 'Time! Bitiwan ang mic!',
        hypeDelta: 0,
        impact: 0.3,
        popup: pickPopup(rng, 'time_call'),
      });
      return;
    }

    const bar1Mc = getSpeaker(0);
    const bar1 = pickBarLine(rng, tactic, 2, bar1Mc, usedBarIds);
    const firstKind =
      tactic === 'rebuttal_counter' ? 'rebuttal' : 'bar';
    pushEvent({
      kind: firstKind,
      side,
      mcId: callback?.speakerId ?? bar1Mc.id,
      text: callback?.text ?? interpolateBar(bar1.text, bar1Mc, oppLead),
      hypeDelta: sign * Math.max(2, Math.round(totalHypeMagnitude * 0.25)),
      impact: firstKind === 'rebuttal' ? 0.7 : 0.4,
      popup: firstKind === 'rebuttal' ? pickPopup(rng, 'rebuttal') : undefined,
    });

    const bar2Mc = getSpeaker(1);
    const bar2 = pickBarLine(rng, tactic, 2, bar2Mc, usedBarIds);
    pushEvent({
      kind: 'bar',
      side,
      mcId: bar2Mc.id,
      text: interpolateBar(bar2.text, bar2Mc, oppLead),
      hypeDelta: sign * Math.max(2, Math.round(totalHypeMagnitude * 0.25)),
      impact: 0.45,
    });

    if (roll.performance.choke === 'stumble') {
      pushEvent({
        kind: 'choke',
        side,
        mcId: bar2Mc.id,
        text: `Nadulas sa linya si ${bar2Mc.stageName} — sandaling napahinto!`,
        hypeDelta: -dir * 7,
        impact: 0.6,
        popup: pickPopup(rng, 'choke'),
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

    const closerMc = getSpeaker(2);
    let closerText: string;
    if (
      roll.usedSignature &&
      closerMc.signatureLines &&
      closerMc.signatureLines.length > 0
    ) {
      closerText = rng.pick(closerMc.signatureLines);
    } else {
      const closerBar = pickBarLine(rng, tactic, 3, closerMc, usedBarIds);
      closerText = interpolateBar(closerBar.text, closerMc, oppLead);
    }

    pushEvent({
      kind: 'punchline',
      side,
      mcId: closerMc.id,
      text: closerText,
      hypeDelta: sign * Math.max(3, Math.round(totalHypeMagnitude * 0.35)),
      impact: 0.9,
      popup: pickPopup(rng, 'big_punchline'),
    });

    pushEvent({
      kind: 'crowd',
      side,
      text:
        roll.rawHypeShift >= 12
          ? `Sumabog ang ${venue.name}!`
          : `Nag-ingay ang crowd para kay ${setup.sides[side].displayName}!`,
      hypeDelta: sign * Math.max(1, Math.round(totalHypeMagnitude * 0.15)),
      impact: roll.rawHypeShift >= 12 ? 0.8 : 0.45,
      popup: pickPopup(rng, 'crowd_pop'),
    });

    pushEvent({
      kind: 'time_call',
      side,
      text: 'Time! Oras na!',
      hypeDelta: 0,
      impact: 0.3,
      popup: pickPopup(rng, 'time_call'),
    });
  };

  emitSideVerse(firstSide);
  emitSideVerse(secondSide);

  pushEvent({
    kind: 'round_end',
    text: `Tapos ang Round ${roundNumber}!`,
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
} {
  const judgeDefs = setup.judgeIds
    .map((id) => JUDGES.find((j) => j.id === id))
    .filter((j): j is JudgeDef => Boolean(j));

  while (judgeDefs.length < 3) {
    judgeDefs.push(JUDGES[judgeDefs.length % JUDGES.length]!);
  }

  const judges: JudgeScorecard[] = judgeDefs.slice(0, 3).map((judge) => {
    const roundWinners: Side[] = [];
    let prevHype = 0;

    for (const round of rounds) {
      const pA = round.performances.A;
      const pB = round.performances.B;
      const wA = judge.tacticWeights[pA.tactic] ?? 1.0;
      const wB = judge.tacticWeights[pB.tactic] ?? 1.0;

      const hypeDeltaThisRound = round.hypeAfter - prevHype;
      prevHype = round.hypeAfter;

      const jitter = judge.persona === 'wildcard' ? rng.float(-12, 12) : rng.float(-3, 3);
      const scoreA =
        pA.score * wA + Math.max(0, hypeDeltaThisRound) * judge.crowdInfluence * 0.45;
      const scoreB =
        pB.score * wB + Math.max(0, -hypeDeltaThisRound) * judge.crowdInfluence * 0.45;

      let winner: Side;
      if (Math.abs(scoreA + jitter - scoreB) < 0.01) {
        winner = pA.score >= pB.score ? 'A' : 'B';
      } else {
        winner = scoreA + jitter > scoreB ? 'A' : 'B';
      }
      roundWinners.push(winner);
    }

    const aRounds = roundWinners.filter((w) => w === 'A').length;
    const overall: Side = aRounds >= 2 ? 'A' : 'B';
    const winnerName = setup.sides[overall].displayName;
    const comment = rng.pick(JUDGE_COMMENTS).replaceAll('{winner}', winnerName);

    return {
      judgeId: judge.id,
      roundWinners: [
        roundWinners[0] ?? 'A',
        roundWinners[1] ?? 'A',
        roundWinners[2] ?? 'A',
      ],
      overall,
      comment,
    };
  });

  const votesA = judges.filter((j) => j.overall === 'A').length;
  const winner: Side = votesA >= 2 ? 'A' : 'B';
  const split = votesA === 3 || votesA === 0 ? '3-0' : '2-1';
  const bodybag = split === '3-0';
  const winnerName = setup.sides[winner].displayName;
  const callout = bodybag
    ? `3-0 Bodybag! Panalo si ${winnerName}!`
    : `2-1 Split Decision! Panalo si ${winnerName}!`;

  const hypeByRound: [number, number, number] = [
    rounds[0]?.hypeAfter ?? 0,
    rounds[1]?.hypeAfter ?? 0,
    rounds[2]?.hypeAfter ?? 0,
  ];
  const peakHype = hypeByRound.reduce(
    (best, h) => (Math.abs(h) > Math.abs(best) ? h : best),
    0,
  );
  const finalHype = hypeByRound[2];
  const favorite: Side = finalHype >= 0 ? 'A' : 'B';

  return {
    judges,
    crowd: {
      hypeByRound,
      favorite,
      peakHype,
    },
    verdict: {
      winner,
      split,
      bodybag,
      callout,
    },
  };
}

export function simulateBattlePure(
  state: GameState | undefined,
  setup: BattleSetup,
): BattleResult {
  const rng = createRng(setup.seed);
  const staminaMap: Record<ID, number> = {};
  for (const id of [...setup.sides.A.mcIds, ...setup.sides.B.mcIds]) {
    staminaMap[id] = 100;
  }

  const mcsA = setup.sides.A.mcIds
    .map((id) => state?.mcs[id])
    .filter((m): m is MC => Boolean(m));
  const mcsB = setup.sides.B.mcIds
    .map((id) => state?.mcs[id])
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

  for (const r of [1, 2, 3] as RoundNumber[]) {
    const beatId = setup.beatIds[r - 1] ?? BEATS[0]!.id;
    const beat = BEATS.find((b) => b.id === beatId) ?? BEATS[0]!;
    const tacticA = chooseAiTactic(mcsA, beat, r, rng, state);
    const tacticB = chooseAiTactic(mcsB, beat, r, rng, state);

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
      rng,
    });

    rounds.push(gen.round);
    nextSeq = gen.nextSeq;
    crowdHype = gen.round.hypeAfter;
  }

  const scored = scoreBattleRounds(setup, rounds, rng);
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
  };
}

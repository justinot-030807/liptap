import { getFlipTopProfile, MC_POOL_BY_ID } from '@/data';
import type { BattleResult, BattleSetup, GameState, ID, Rivalry, Side } from '@/types/game';
import { getMcById } from './selectors';
import { clamp, ensureMcFromPool } from './utils';

export const GRUDGE_HEAT = 60;
export const GRUDGE_PURSE_MULTIPLIER = 1.35;
export const GRUDGE_VIEWS_MULTIPLIER = 1.45;

function isMemoriamMc(id: ID): boolean {
  return MC_POOL_BY_ID[id]?.leagueStatus === 'memoriam'
    || getFlipTopProfile(id)?.leagueStatus === 'memoriam';
}

export function changeRivalryHeat(state: GameState, mcId: ID, rivalId: ID, delta: number): Rivalry {
  if (isMemoriamMc(mcId) || isMemoriamMc(rivalId)) return { heat: 0 };
  const mc = ensureMcFromPool(state, mcId) ?? state.mcs[mcId];
  if (!mc) return { heat: 0 };
  if (delta > 0) ensureMcFromPool(state, rivalId);
  const rivalry = mc.rivalries[rivalId] ??= { heat: 0 };
  const previous = rivalry.heat;
  rivalry.heat = clamp(previous + delta, 0, 100);
  if (previous < GRUDGE_HEAT || rivalry.heat < GRUDGE_HEAT) delete rivalry.calledOut;
  return rivalry;
}

export function rivalryHeat(state: GameState, mcId: ID, rivalId: ID): number {
  return Math.max(
    state.mcs[mcId]?.rivalries[rivalId]?.heat ?? 0,
    state.mcs[rivalId]?.rivalries[mcId]?.heat ?? 0,
  );
}

export function getRivalryOpponents(state: GameState, mcId: ID) {
  return Object.values(state.mcs)
    .filter((mc) => mc.status === 'rival' || mc.status === 'free_agent')
    .map((rival) => ({ rival, heat: rivalryHeat(state, mcId, rival.id) }))
    .filter(({ heat }) => heat > 0)
    .sort((a, b) => b.heat - a.heat);
}

export function findRivalCallout(state: GameState) {
  let candidate: { mcId: ID; rivalId: ID; heat: number } | undefined;
  for (const mcId of state.rosterOrder) {
    for (const { rival } of getRivalryOpponents(state, mcId)) {
      const feelings = [state.mcs[mcId]?.rivalries[rival.id], rival.rivalries[mcId]];
      for (const rivalry of feelings) {
        if (rivalry && !rivalry.calledOut && rivalry.heat >= GRUDGE_HEAT &&
            (!candidate || rivalry.heat > candidate.heat)) {
          candidate = { mcId, rivalId: rival.id, heat: rivalry.heat };
        }
      }
    }
  }
  return candidate;
}

export function markCallout(state: GameState, mcId: ID, rivalId: ID): void {
  const feelings = [state.mcs[mcId]?.rivalries[rivalId], state.mcs[rivalId]?.rivalries[mcId]];
  for (const rivalry of feelings) {
    if (rivalry && rivalry.heat >= GRUDGE_HEAT) rivalry.calledOut = true;
  }
}

export function getShowcaseGrudge(
  state: GameState,
  sideA: ID[],
  sideB: ID[],
): BattleSetup['grudge'] {
  let grudge: BattleSetup['grudge'];
  for (const mcId of sideA) {
    const mc = state.mcs[mcId];
    if (mc?.status !== 'signed') continue;
    for (const rivalId of sideB) {
      if (isMemoriamMc(rivalId)) continue;
      const rival = getMcById(state, rivalId);
      if (!rival || rival.status === 'signed' || rival.status === 'retired') continue;
      const heat = rivalryHeat(state, mcId, rivalId);
      if (heat < GRUDGE_HEAT || (grudge && grudge.heat >= heat)) continue;
      const lastResultId = mc.rivalries[rivalId]?.lastResultId ?? rival.rivalries[mcId]?.lastResultId;
      const previous = lastResultId ? state.battles.results[lastResultId] : undefined;
      if (previous) {
        const previousWinner = previous.setup.sides[previous.verdict.winner].mcIds.includes(mcId) ? 'A' : 'B';
        grudge = {
          mcId, rivalId, heat, previousWinner, previousSplit: previous.verdict.split,
          crowdBias: previousWinner === 'A' ? -12 : 12,
        };
      } else {
        const mcHeat = mc.rivalries[rivalId]?.heat ?? 0;
        grudge = { mcId, rivalId, heat, crowdBias: mcHeat >= heat ? 10 : -10 };
      }
    }
  }
  return grudge;
}

export function recordBattleRivalries(state: GameState, result: BattleResult): void {
  const { setup, verdict, rounds } = result;
  const { A, B } = setup.sides;
  if (A.isPlayer === B.isPlayer) return;
  const personals = (side: Side) =>
    rounds.filter((round) => round.performances[side].tactic === 'personals').length * 8;
  const heatA = personals('B') + (verdict.split === '2-1' && verdict.winner === 'B' ? 20 : 0);
  const heatB = personals('A') + (verdict.split === '2-1' && verdict.winner === 'A' ? 20 : 0);

  for (const a of A.mcIds) {
    for (const b of B.mcIds) {
      if (isMemoriamMc(a) || isMemoriamMc(b)) continue;
      const viewA = getMcById(state, a);
      const viewB = getMcById(state, b);
      const player = A.isPlayer ? viewA : viewB;
      const opponent = A.isPlayer ? viewB : viewA;
      if (player?.status !== 'signed' || !opponent || opponent.status === 'signed' || opponent.status === 'retired') continue;
      if (!ensureMcFromPool(state, a) || !ensureMcFromPool(state, b)) continue;
      const rematch = setup.grudge?.mcId === a && setup.grudge.rivalId === b;
      if (rematch) {
        changeRivalryHeat(state, a, b, -50);
        changeRivalryHeat(state, b, a, -50);
      }
      changeRivalryHeat(state, a, b, heatA).lastResultId = result.id;
      changeRivalryHeat(state, b, a, heatB).lastResultId = result.id;
    }
  }
}

export function grudgeCallback(setup: BattleSetup, side: Side): { speakerId: ID; text: string } | undefined {
  const grudge = setup.grudge;
  if (!grudge) return undefined;
  const speakerId = side === 'A' ? grudge.mcId : grudge.rivalId;
  if (!grudge.previousWinner) {
    const text = side === 'A'
      ? 'Sa comments ka naghamon, heto na ang sagot sa mic. Dito walang edit button.'
      : 'Tinawag kita sa feed, dumating ka rin sa court. Ngayon maririnig mo ang buo kong sagot.';
    return { speakerId, text };
  }
  const split = grudge.previousSplit ?? '2-1';
  const text = grudge.previousWinner === side
    ? `Naalala mo ’yung ${split}? Nasa ’kin pa ang scorecard. May bakante sa likod para sa round na ’to.`
    : `Nasa ’yo ’yung ${split} nung huli. Itupi mo na ’yang scorecard, bagong papel ang hawak ng hurado.`;
  return { speakerId, text };
}

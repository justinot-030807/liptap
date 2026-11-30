import { MC_POOL_BY_ID } from '@/data';
import { formatPeso } from '@/lib/utils';
import type { ActionResult } from '@/types/actions';
import type { GameState, ID, MC } from '@/types/game';
import { isUnhappy } from './personality';
import { isMcInActiveTournament, removeMcFromRoster } from './roster';
import { err, getWeekIndex, isMcInLiveBattle, isMcInTraining, okVoid, pushNotification } from './utils';

const RENEWAL_WINDOW = 4;
const GRACE_WEEKS = 4;
const FULL_TERM = 52;
const COUNTER_TERM = 26;

export type RenewalChoice = 'accept' | 'counter';

export function getRenewalTerms(state: GameState, mc: MC) {
  const contract = mc.contract;
  if (mc.status !== 'signed' || !contract) return null;

  const elapsed = getWeekIndex(state.clock.date) - getWeekIndex(contract.signedOn);
  const weeksLeft = contract.lengthWeeks - elapsed;
  const unhappy = isUnhappy(mc.mood);
  const base = MC_POOL_BY_ID[mc.id]?.askingSalary ?? Math.max(500, mc.level * 450);
  const form = mc.record.wins * 24 + Math.sqrt(state.studio.labelFame) * 12;
  const marketAsk = Math.ceil((base + form + (unhappy ? contract.salary * 0.12 : 0)) / 25) * 25;
  const salaryAsk = Math.max(contract.salary, marketAsk);
  const counterSalary = Math.min(salaryAsk, Math.max(contract.salary, Math.ceil(salaryAsk * 0.88 / 25) * 25));

  return {
    weeksLeft,
    reason: contract.raiseRequested ? 'raise' : weeksLeft <= RENEWAL_WINDOW ? 'expiry' : null,
    salaryAsk,
    counterSalary,
    fullTerm: FULL_TERM,
    counterTerm: COUNTER_TERM,
    willCounter: counterSalary === salaryAsk || (!unhappy && mc.personality !== 'cocky'),
    canDemandRaise: elapsed >= 8 && unhappy && salaryAsk >= contract.salary * 1.15,
  } as const;
}

export function processWeeklyContracts(state: GameState): void {
  for (const mcId of state.rosterOrder) {
    const mc = state.mcs[mcId];
    if (!mc?.contract) continue;
    const terms = getRenewalTerms(state, mc);
    if (!terms) continue;

    const unhappy = isUnhappy(mc.mood);
    const mustLeave = terms.weeksLeft <= (unhappy ? 0 : -GRACE_WEEKS);
    if (mustLeave) {
      if (isMcInActiveTournament(state, mcId) || isMcInTraining(state, mcId) || isMcInLiveBattle(state, mcId)) {
        continue;
      }
      removeMcFromRoster(state, mc);
      pushNotification(
        state, 'warning', `${mc.stageName} left the label`,
        'Tapos na ang kontrata. Nasa scouting board na ulit siya.', mcId,
      );
    } else if (terms.weeksLeft > 0 && terms.canDemandRaise && !mc.contract.raiseRequested) {
      mc.contract.raiseRequested = true;
      pushNotification(
        state, 'warning', `Humihingi ng raise si ${mc.stageName}`,
        `${formatPeso(terms.salaryAsk)} kada linggo ang hiling niya. Buksan ang kontrata sa roster.`, mcId,
      );
    } else if (terms.weeksLeft === RENEWAL_WINDOW) {
      pushNotification(
        state, 'info', `Kontrata ni ${mc.stageName}`,
        'Apat na linggo na lang. Pwede nang mag-negotiate sa roster.', mcId,
      );
    } else if (terms.weeksLeft === 0) {
      pushNotification(
        state, 'warning', `Expired ang kontrata ni ${mc.stageName}`,
        'Binigyan ka niya ng apat na linggo para mag-renew.', mcId,
      );
    }
  }
}

export function renewContract(state: GameState, mcId: ID, choice: RenewalChoice): ActionResult {
  const mc = state.mcs[mcId];
  if (!mc?.contract) return err('not_found', 'Walang aktibong kontrata para sa MC na ito.');
  const terms = getRenewalTerms(state, mc);
  if (!terms?.reason) return err('invalid_state', 'Maaga pa para buksan ang negotiation.');
  if (choice !== 'accept' && choice !== 'counter') return err('invalid_input', 'Pumili ng alok.');
  if (choice === 'counter' && !terms.willCounter) {
    return err('invalid_input', 'Hindi pumayag sa counter. Bukas pa rin ang original na alok.');
  }

  const counter = choice === 'counter';
  mc.contract = {
    salary: counter ? terms.counterSalary : terms.salaryAsk,
    signedOn: { ...state.clock.date },
    lengthWeeks: counter ? terms.counterTerm : terms.fullTerm,
    revenueShare: mc.contract.revenueShare,
  };
  mc.mood = 'confident';
  pushNotification(
    state, 'info', `${mc.stageName} renewed`,
    `${mc.contract.lengthWeeks} linggo sa ${formatPeso(mc.contract.salary)} kada linggo.`, mcId,
  );
  return okVoid();
}

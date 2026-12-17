import { beforeEach, describe, expect, it } from 'vitest';
import { TOURNAMENTS_BY_ID } from '@/data';
import { STARTER_MCS } from '@/data/starterMcs';
import {
  clearAllSaves,
  getEligibleTournaments,
  getNextPlayerMatch,
  useGame,
} from '@/engine';

describe('tournament brackets, AI simulation, and trophies', () => {
  beforeEach(() => {
    clearAllSaves();
    useGame.getState().actions.newGame({
      managerName: 'Boss',
      labelName: 'Tondo Champions',
      starterMcId: 'mc-lodi-kalabaw',
      seed: 8888,
      difficulty: 'chill',
    });
  });

  it('filters eligible tournaments by fame and clout gates', () => {
    const state = useGame.getState().state!;
    const eligible = getEligibleTournaments(state);
    expect(eligible.some((t) => t.id === 'tourney-rookie-cypher-open')).toBe(
      true,
    );
    expect(eligible.some((t) => t.id === 'tourney-isabuhay')).toBe(false);
  });

  it('supports withdraw before first match with full entry fee refund', () => {
    const actions = useGame.getState().actions;
    const cashBefore = useGame.getState().state!.finances.cash;

    const reg = actions.registerTournament('tourney-rookie-cypher-open', [
      'mc-lodi-kalabaw',
    ]);
    expect(reg.ok).toBe(true);
    if (!reg.ok) return;

    expect(useGame.getState().state!.finances.cash).toBe(cashBefore - 500);
    expect(
      useGame.getState().state!.tournaments.registrations[
        'tourney-rookie-cypher-open'
      ],
    ).toBe(reg.value);

    const wRes = actions.withdrawTournament(reg.value);
    expect(wRes.ok).toBe(true);
    expect(useGame.getState().state!.finances.cash).toBe(cashBefore);
    expect(
      useGame.getState().state!.tournaments.registrations[
        'tourney-rookie-cypher-open'
      ],
    ).toBeUndefined();
  });

  it('runs a full 8-slot tournament from Quarterfinals to Champion/Completion', () => {
    const actions = useGame.getState().actions;

    // Train starter MC slightly so they compete strongly in Rookie Cypher Open
    const desk = useGame
      .getState()
      .state!.studio.stations.find((s) => s.type === 'writing_desk')!;
    for (let i = 0; i < 6; i++) {
      actions.startTraining('mc-lodi-kalabaw', 'drill-punchline-lab', desk.id);
      actions.tick(8);
      actions.restMc('mc-lodi-kalabaw');
      actions.tick(24);
    }

    const reg = actions.registerTournament('tourney-rookie-cypher-open', [
      'mc-lodi-kalabaw',
    ]);
    expect(reg.ok).toBe(true);
    if (!reg.ok) return;

    const instanceId = reg.value;
    let inst = useGame.getState().state!.tournaments.instances[instanceId]!;
    expect(inst.entrants.length).toBe(8);
    expect(inst.matches.length).toBe(7); // 4 QF + 2 SF + 1 F
    expect(inst.status).toBe('in_progress');

    let roundsPlayed = 0;
    while (useGame.getState().state!.tournaments.instances[instanceId]!.status === 'in_progress') {
      const currentInst =
        useGame.getState().state!.tournaments.instances[instanceId]!;
      const nextMatch = getNextPlayerMatch(currentInst, useGame.getState().state!);
      expect(nextMatch).not.toBeNull();
      if (!nextMatch) break;

      const setupRes = actions.nextTournamentMatch(instanceId);
      expect(setupRes.ok).toBe(true);
      if (!setupRes.ok) break;

      expect(actions.startBattle(setupRes.value).ok).toBe(true);
      while (useGame.getState().state?.battles.live?.phase === 'choose_tactic') {
        actions.chooseTactic('haymaker');
        actions.skipRound();
      }
      const fin = actions.finishBattle();
      expect(fin.ok).toBe(true);
      roundsPlayed += 1;
      if (roundsPlayed > 3) break;
    }

    inst = useGame.getState().state!.tournaments.instances[instanceId]!;
    expect(inst.status).toBe('completed');
    expect(inst.championId).not.toBeNull();
    expect(
      inst.matches.every((m) => m.status === 'done'),
    ).toBe(true);
    expect(
      useGame.getState().state!.tournaments.registrations[
        'tourney-rookie-cypher-open'
      ],
    ).toBeUndefined();

    // If player won Finals, trophy and championship must be awarded
    const playerEntrant = inst.entrants.find((e) => e.isPlayer)!;
    if (inst.championId === playerEntrant.id) {
      expect(useGame.getState().state!.tournaments.trophies.length).toBe(1);
      expect(
        useGame.getState().state!.tournaments.trophies[0]!.name,
      ).toBe('Rookie Cypher Plaque');
      expect(
        useGame.getState().state!.mcs['mc-lodi-kalabaw']!.record.championships,
      ).toBe(1);
    }
  });

  it('supports 2v2 Dos Por Dos tournament registration with generated AI pairs when needed', () => {
    const actions = useGame.getState().actions;

    const team = ['mc-lodi-kalabaw', 'mc-tito-barbs'];
    expect(actions.signMc(team[1]!).ok).toBe(true);
    const state = structuredClone(useGame.getState().state!);
    state.studio.labelFame = 80;
    for (const id of team) state.mcs[id]!.hidden.clout = 50;
    useGame.setState({ state });

    const reg = actions.registerTournament('tourney-dos-por-dos', team);
    if (!reg.ok) throw new Error(reg.message);
    const started = useGame.getState().state!;
    const instance = started.tournaments.instances[reg.value]!;
    expect(instance.entrants).toHaveLength(8);
    for (const entrant of instance.entrants) {
      expect(entrant.mcIds).toHaveLength(2);
      for (const mcId of entrant.mcIds) expect(started.mcs[mcId]).toBeDefined();
    }
    const nextMatch = actions.nextTournamentMatch(instance.id);
    if (!nextMatch.ok) throw new Error(nextMatch.message);
    expect(actions.startBattle(nextMatch.value, true).ok).toBe(true);
    expect(actions.spendBattlePrep('scheme').ok).toBe(true);
    expect(actions.enterBattle().ok).toBe(true);
    while (useGame.getState().state?.battles.live?.phase === 'choose_tactic') {
      expect(actions.chooseTactic('relay_scheme').ok).toBe(true);
      actions.skipRound();
    }
    const result = actions.finishBattle();
    expect(result.ok && result.value.setup.penPrep).toEqual(['scheme']);
  });

  it('supports 16-slot Isabuhay bracket generation and full R16-to-Finals progression', () => {
    const actions = useGame.getState().actions;

    useGame.setState((prev) => {
      if (!prev.state) return prev;
      const next = structuredClone(prev.state);
      const isabuhay = TOURNAMENTS_BY_ID['tourney-isabuhay']!;
      next.studio.labelFame = isabuhay.minLabelFame;
      next.finances.cash = 100000;
      const starter = next.mcs['mc-lodi-kalabaw']!;
      starter.hidden.clout = isabuhay.minClout;
      starter.stats = {
        bars: 88,
        delivery: 92,
        flow: 84,
        freestyle: 82,
        presence: 90,
        stamina: 92,
      };
      return { state: next };
    });

    const reg = actions.registerTournament('tourney-isabuhay', [
      'mc-lodi-kalabaw',
    ]);
    expect(reg.ok).toBe(true);
    if (!reg.ok) return;

    const instanceId = reg.value;
    let inst = useGame.getState().state!.tournaments.instances[instanceId]!;
    expect(inst.entrants.length).toBe(16);
    expect(inst.matches.length).toBe(15); // 8 R16 + 4 QF + 2 SF + 1 F
    expect(inst.rounds).toEqual([
      'round_of_16',
      'quarterfinals',
      'semifinals',
      'finals',
    ]);

    let guard = 0;
    while (
      useGame.getState().state!.tournaments.instances[instanceId]!.status ===
      'in_progress'
    ) {
      const setupRes = actions.nextTournamentMatch(instanceId);
      expect(setupRes.ok).toBe(true);
      if (!setupRes.ok) break;
      expect(actions.startBattle(setupRes.value).ok).toBe(true);
      while (useGame.getState().state?.battles.live?.phase === 'choose_tactic') {
        actions.chooseTactic('haymaker');
        actions.skipRound();
      }
      expect(actions.finishBattle().ok).toBe(true);
      guard += 1;
      if (guard > 4) break;
    }

    inst = useGame.getState().state!.tournaments.instances[instanceId]!;
    expect(inst.status).toBe('completed');
    expect(inst.championId).not.toBeNull();
    expect(inst.matches.every((m) => m.status === 'done')).toBe(true);
    const cash = useGame.getState().state!.finances.cash;
    expect(actions.registerTournament('tourney-isabuhay', ['mc-lodi-kalabaw'])).toMatchObject({
      ok: false, code: 'locked',
    });
    expect(useGame.getState().state!.finances.cash).toBe(cash);
  }, 20_000);

  it('materializes only chosen bracket entrants into state.mcs when registering', () => {
    const actions = useGame.getState().actions;
    expect(Object.keys(useGame.getState().state!.mcs)).toHaveLength(STARTER_MCS.length);

    const reg = actions.registerTournament('tourney-rookie-cypher-open', ['mc-lodi-kalabaw']);
    expect(reg.ok).toBe(true);
    if (!reg.ok) return;

    const state = useGame.getState().state!;
    const inst = state.tournaments.instances[reg.value]!;
    for (const entrant of inst.entrants) {
      for (const mcId of entrant.mcIds) {
        expect(state.mcs[mcId]).toBeDefined();
      }
    }
    expect(Object.keys(state.mcs).length).toBeLessThanOrEqual(STARTER_MCS.length + 7);
  });
});
